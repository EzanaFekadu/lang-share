# Family Voices
Family recordings and flashcards for Amharic, Tigrinya and Afaan Oromo.

## Put it online
Upload these files to any HTTPS static host (GitHub Pages, Netlify, Cloudflare Pages).
Open the address on a phone, then choose "Add to Home screen". After the first visit it is meant to work offline.

## Sharing
**Family sync (optional).** Share tab: "Start a family", then send the invite link. Words and recordings are stored in Supabase.
There are no accounts: **anyone with the link can hear, add and delete**, and a lost link cannot be recovered
unless another device still has it. "Delete online copy" removes the family from the server.

**Family packs.** Without sync, send a pack file; the relative adds it under Share. Packs hold voices and names.

Without sync, recordings live only in the browser, so save a pack as a backup.

## Database
Supabase project `iyxzgfxtogrblliikghn`, migration `family_voices_sync`. Tables are in the private `fv` schema and are
reached only through the `fv_*` functions. Limits: 200 families, 300 recordings per family, about 300 MB of audio in total.

## Before real use
- Ask fluent speakers to check every starter word.
- Get consent from each person recorded (and a parent's consent for children).
- Test recording and playback between the actual phones your family uses.
