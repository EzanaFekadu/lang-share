create schema if not exists fv;
revoke all on schema fv from public, anon, authenticated;

create table fv.families (
  id uuid primary key default gen_random_uuid(),
  code_hash bytea not null unique,
  created_at timestamptz not null default now()
);
create table fv.cards (
  family_id uuid not null references fv.families on delete cascade,
  id text not null check (length(id) between 1 and 60),
  lang text not null check (lang in ('am','ti','om')),
  cat text not null check (length(cat) <= 60),
  en text not null check (length(en) between 1 and 200),
  word text not null check (length(word) between 1 and 200),
  sound text not null default '' check (length(sound) <= 200),
  updated bigint not null,
  primary key (family_id, id)
);
create table fv.recordings (
  family_id uuid not null references fv.families on delete cascade,
  id text not null check (length(id) between 1 and 60),
  card text not null check (length(card) <= 60),
  who text not null check (length(who) <= 80),
  audio text check (length(audio) <= 1400000 and audio ~ '^data:(audio|video|application/ogg)'),
  deleted boolean not null default false,
  primary key (family_id, id)
);
alter table fv.families enable row level security;
alter table fv.cards enable row level security;
alter table fv.recordings enable row level security;

create function fv.family(p_code text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare f uuid;
begin
  select id into f from fv.families where code_hash = sha256(convert_to(p_code,'UTF8'));
  if f is null then raise exception 'unknown family code'; end if;
  return f;
end $$;

create function public.fv_create_family() returns text
language plpgsql security definer set search_path = '' as $$
declare c text := encode(extensions.gen_random_bytes(16),'hex');
begin
  if (select count(*) from fv.families) >= 200 then raise exception 'family limit reached'; end if;
  insert into fv.families(code_hash) values (sha256(convert_to(c,'UTF8')));
  return c;
end $$;

create function public.fv_list(p_code text) returns json
language plpgsql security definer set search_path = '' as $$
declare f uuid := fv.family(p_code);
begin
  return json_build_object(
    'cards', coalesce((select json_agg(json_build_object('id',id,'lang',lang,'cat',cat,'en',en,'word',word,'sound',sound,'updated',updated)) from fv.cards where family_id=f),'[]'::json),
    'recs', coalesce((select json_agg(json_build_object('id',id,'card',card,'who',who,'deleted',deleted)) from fv.recordings where family_id=f),'[]'::json));
end $$;

create function public.fv_put_card(p_code text, p_id text, p_lang text, p_cat text, p_en text, p_word text, p_sound text, p_updated bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := fv.family(p_code);
begin
  if (select count(*) from fv.cards where family_id=f) >= 1000 and not exists (select 1 from fv.cards where family_id=f and id=p_id)
    then raise exception 'card limit reached'; end if;
  insert into fv.cards as c values (f,p_id,p_lang,p_cat,p_en,p_word,p_sound,p_updated)
  on conflict (family_id,id) do update set cat=excluded.cat, en=excluded.en, word=excluded.word, sound=excluded.sound, updated=excluded.updated
  where c.updated < excluded.updated;
end $$;

create function public.fv_put_recording(p_code text, p_id text, p_card text, p_who text, p_audio text) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := fv.family(p_code);
begin
  if p_audio is null then raise exception 'audio required'; end if;
  if (select count(*) from fv.recordings where family_id=f and not deleted) >= 300 then raise exception 'recording limit reached'; end if;
  if (select coalesce(sum(length(audio)),0) from fv.recordings) + length(p_audio) > 300000000 then raise exception 'storage limit reached'; end if;
  insert into fv.recordings(family_id,id,card,who,audio) values (f,p_id,p_card,p_who,p_audio)
  on conflict (family_id,id) do nothing;
end $$;

create function public.fv_get_recording(p_code text, p_id text) returns text
language plpgsql security definer set search_path = '' as $$
declare f uuid := fv.family(p_code);
begin
  return (select audio from fv.recordings where family_id=f and id=p_id and not deleted);
end $$;

create function public.fv_delete_recording(p_code text, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := fv.family(p_code);
begin
  update fv.recordings set deleted=true, audio=null, who='' where family_id=f and id=p_id;
end $$;

create function public.fv_delete_family(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := fv.family(p_code);
begin
  delete from fv.families where id=f;
end $$;

revoke all on function fv.family(text) from public, anon, authenticated;
