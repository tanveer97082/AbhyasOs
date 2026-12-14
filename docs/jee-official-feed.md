# JEE — PYQ Archive + Official Notification Auto-Fetch

JEE track (`jee_main_adv`) ke andar abhi **sirf PYQ archive + official notifications**
hain (full notes/revision/test pack baad mein). Dono app (web `src/main.ts` aur Android
`src/portal/portalRuntime.js`) mein ek common card dikhta hai —
`renderJeeOfficialCardHtml` (`src/utils/examPackUiShared.ts`).

## History / Coverage (verified)

- **JEE (Main) lineage:** AIEEE 2002–2012 → renamed JEE (Main), first JEE Main exam **2013**.
- **JEE (Advanced) lineage:** IIT-JEE first conducted **1961** → renamed JEE (Advanced) in 2013.
- **Official online archives (what the app can honestly cover):**
  - JEE Advanced: official archive at https://jeeadv.ac.in/archive.html — **2007–present**,
    Paper 1 & 2 (English; Hindi from 2019).
  - JEE Main: NTA site https://jeemain.nta.nic.in/ — question-paper PDFs currently published
    there (2025–26 shifts at the time of writing; older years appear when NTA publishes them).

Pre-2007 Advanced / pre-NTA Main papers are not published in these official online
archives, so the app does not invent/fake them.

## Auto-Fetch System

Script: `scripts/fetch-jee-official.mjs` (Node, no dependencies)

```bash
npm run sync:jee
```

1. Fetches JEE Advanced archive page and parses year → Paper 1/2 PDF links.
2. Fetches JEE Main (NTA) homepage, discovers/probes year categories
   (`<year>-public-notices`, `<year>-question-papers`), collects notification PDFs
   and question-paper PDFs (official NIC CDN / NTA hosts only).
3. Merges with the previous feed — **a failed source never wipes good data**
   (previous entries are kept and the source is marked `error`/`empty`).
4. Writes `public/notes_data/jee_official_feed.json` +
   `android/app/src/main/assets/notes_data/jee_official_feed.json`.

Schedule: `.github/workflows/jee-official-sync.yml` runs daily (08:47 IST) and
commits feed updates (`[skip ci]`). The app reads the bundled JSON at runtime;
after a script run + app rebuild/OTA the new feed reaches users.

## App behaviour when offline / source down

The JEE card first renders a shell with official source links. If the bundled
feed cannot be loaded, the shell stays (links still work when online) instead of
showing a blank/broken section.
