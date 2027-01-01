# Family Voices
Family recordings and flashcards for Amharic, Tigrinya and Afaan Oromo.

## Put it online
Upload these files to any HTTPS static host (GitHub Pages, Netlify, Cloudflare Pages).
Open the address on a phone, then choose "Add to Home screen". After the first visit it is meant to work offline.

## Sharing
**Family sync (optional).** Share tab: "Start a family", then send the invite link. There are no accounts:
**anyone with the link can hear, add and delete single items**, and a lost link cannot be recovered unless a phone still has it.
Deleting the whole family also needs the **owner key**, kept on the phone that started it (Share, Manage this family).

**Family packs.** Without sync, send a file; the relative adds it under Share. Packs hold voices and names.

**iPhone.** The Home screen app does not share data with Safari. Join in Safari, copy the link, add to Home screen,
then paste the link in the new app.

## Database
Supabase project `iyxzgfxtogrblliikghn`. Migrations are in `supabase/migrations` (the first one, `family_voices_sync`,
was applied directly and is replaced by v2). Audio is in the private `fv-audio` bucket, reached through the
`fv-audio` edge function (`supabase/functions`), deployed with JWT checks off because it checks the family code itself.

Limits: 5 new families a day per network address and 50 a day overall; 1000 families; per family 300 recordings and
50 MB; 500 MB of audio overall (your plan's own storage limit may be higher or lower). Empty families unused for
30 days are removed when someone next starts a family.

The interface translations in `i18n.js` are unchecked drafts.

## Before real use
- Ask fluent speakers to check every starter word.
- Get consent from each person recorded (and a parent's consent for children).
- Test recording and playback between the actual phones your family uses.
