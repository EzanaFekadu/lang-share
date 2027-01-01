drop function public.fv_create_family();
drop function public.fv_list(text);
drop function public.fv_put_card(text,text,text,text,text,text,text,bigint);
drop function public.fv_put_recording(text,text,text,text,text);
drop function public.fv_get_recording(text,text);
drop function public.fv_delete_recording(text,text);
drop function public.fv_delete_family(text);

create sequence fv.seq;
alter table fv.families add column owner_hash bytea, add column last_active timestamptz not null default now();
alter table fv.cards add column deleted boolean not null default false, add column seq bigint not null default 0;
alter table fv.recordings drop column audio, add column size int not null default 0,
  add column ready boolean not null default false, add column seq bigint not null default 0;
create table fv.hits (key text, day date, n int not null default 1, primary key (key, day));
alter table fv.hits enable row level security;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('fv-audio','fv-audio',false,1048576,array['audio/*','video/mp4','video/webm','application/ogg']);

create function fv.hit(p_key text, p_max int) returns void language plpgsql set search_path='' as $$
declare v int;
begin
  insert into fv.hits as h(key,day) values (p_key,current_date)
  on conflict (key,day) do update set n=h.n+1 returning n into v;
  if v > p_max then raise exception 'too many requests today'; end if;
end $$;

-- Finds the family and locks its row, so changes within one family are numbered in commit order.
create function fv.enter(p_code text) returns uuid language plpgsql set search_path='' as $$
declare f uuid;
begin
  update fv.families set last_active=now() where code_hash=sha256(convert_to(p_code,'UTF8')) returning id into f;
  if f is null then raise exception 'unknown family code'; end if;
  return f;
end $$;

create function public.fv_create_family() returns json language plpgsql security definer set search_path='' as $$
declare c text := encode(extensions.gen_random_bytes(16),'hex');
  o text := encode(extensions.gen_random_bytes(16),'hex');
  h json := nullif(current_setting('request.headers',true),'')::json;
  ip text := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for',',',1), 'unknown');
begin
  delete from fv.hits where day < current_date - 2;
  delete from fv.families f where f.last_active < now() - interval '30 days'
    and not exists (select 1 from fv.cards x where x.family_id=f.id)
    and not exists (select 1 from fv.recordings r where r.family_id=f.id);
  perform fv.hit('create:'||md5(ip),5);
  perform fv.hit('create:all',50);
  if (select count(*) from fv.families) >= 1000 then raise exception 'family limit reached'; end if;
  insert into fv.families(code_hash,owner_hash) values (sha256(convert_to(c,'UTF8')), sha256(convert_to(o,'UTF8')));
  return json_build_object('code',c,'owner',o);
end $$;

create function public.fv_sync(p_code text, p_since bigint) returns json language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code);
begin
  return json_build_object(
    'seq', greatest(p_since,
      coalesce((select max(seq) from fv.cards where family_id=f),0),
      coalesce((select max(seq) from fv.recordings where family_id=f),0)),
    'cards', coalesce((select json_agg(json_build_object('id',id,'lang',lang,'cat',cat,'en',en,'word',word,'sound',sound,'deleted',deleted))
      from fv.cards where family_id=f and seq>p_since),'[]'::json),
    'recs', coalesce((select json_agg(json_build_object('id',id,'card',card,'who',who,'deleted',deleted))
      from fv.recordings where family_id=f and seq>p_since),'[]'::json));
end $$;

create function public.fv_put_card(p_code text, p_id text, p_lang text, p_cat text, p_en text, p_word text, p_sound text, p_deleted boolean)
returns void language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code);
begin
  if (select count(*) from fv.cards where family_id=f) >= 1000 and not exists (select 1 from fv.cards where family_id=f and id=p_id)
    then raise exception 'card limit reached'; end if;
  insert into fv.cards(family_id,id,lang,cat,en,word,sound,updated,deleted,seq)
  values (f,p_id,p_lang,p_cat,p_en,p_word,p_sound,(extract(epoch from now())*1000)::bigint,p_deleted,nextval('fv.seq'))
  on conflict (family_id,id) do update set cat=excluded.cat, en=excluded.en, word=excluded.word, sound=excluded.sound,
    updated=excluded.updated, deleted=excluded.deleted, seq=excluded.seq;
end $$;

-- The functions below are only for the fv-audio server function.
create function public.fv_reserve(p_code text, p_id text, p_card text, p_who text, p_size int) returns text
language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code); r fv.recordings;
begin
  select * into r from fv.recordings where family_id=f and id=p_id;
  if found then
    if r.deleted then raise exception 'recording was deleted'; end if;
    if r.ready then return null; end if;
    if r.size <> p_size then raise exception 'recording mismatch'; end if;
    return f::text||'/'||p_id;
  end if;
  if p_id !~ '^[A-Za-z0-9_-]{1,60}$' then raise exception 'bad id'; end if;
  if p_size is null or p_size < 1 or p_size > 1048576 then raise exception 'recording too large'; end if;
  if (select count(*) from fv.recordings where family_id=f and not deleted) >= 300
     or (select count(*) from fv.recordings where family_id=f) >= 2000 then raise exception 'recording limit reached'; end if;
  if (select coalesce(sum(size),0) from fv.recordings where family_id=f and not deleted) + p_size > 52428800 then raise exception 'family storage is full'; end if;
  if (select coalesce(sum(size),0) from fv.recordings where not deleted) + p_size > 524288000 then raise exception 'server storage is full'; end if;
  insert into fv.recordings(family_id,id,card,who,size) values (f,p_id,p_card,p_who,p_size);
  return f::text||'/'||p_id;
end $$;

create function public.fv_confirm(p_code text, p_id text) returns void language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code);
begin
  update fv.recordings set ready=true, seq=nextval('fv.seq') where family_id=f and id=p_id and not deleted and not ready;
end $$;

create function public.fv_path(p_code text, p_id text) returns text language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code);
begin
  return (select f::text||'/'||id from fv.recordings where family_id=f and id=p_id and ready and not deleted);
end $$;

create function public.fv_delete_recording(p_code text, p_id text) returns text language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code); p text;
begin
  update fv.recordings set deleted=true, who='', seq=nextval('fv.seq') where family_id=f and id=p_id
  returning f::text||'/'||id into p;
  return p;
end $$;

create function public.fv_family_paths(p_code text, p_owner text) returns json language plpgsql security definer set search_path='' as $$
declare f uuid := fv.enter(p_code);
begin
  if not exists (select 1 from fv.families where id=f and owner_hash=sha256(convert_to(p_owner,'UTF8')))
    then raise exception 'wrong owner key'; end if;
  return coalesce((select json_agg(f::text||'/'||id) from fv.recordings where family_id=f),'[]'::json);
end $$;

create function public.fv_delete_family(p_code text, p_owner text) returns void language plpgsql security definer set search_path='' as $$
declare f uuid;
begin
  perform public.fv_family_paths(p_code,p_owner);
  f := fv.enter(p_code);
  delete from fv.families where id=f;
end $$;

revoke all on function fv.hit(text,int), fv.enter(text) from public, anon, authenticated;
revoke all on function public.fv_reserve(text,text,text,text,int), public.fv_confirm(text,text), public.fv_path(text,text),
  public.fv_delete_recording(text,text), public.fv_family_paths(text,text), public.fv_delete_family(text,text) from public, anon, authenticated;
grant execute on function public.fv_reserve(text,text,text,text,int), public.fv_confirm(text,text), public.fv_path(text,text),
  public.fv_delete_recording(text,text), public.fv_family_paths(text,text), public.fv_delete_family(text,text) to service_role;
drop function fv.family(text);
