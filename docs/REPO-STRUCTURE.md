# AbhyasOS repo structure — source-of-truth vs generated

## Source of truth (edit these by hand)

| Path | What it is |
|------|------------|
| `src/` | Web app source: `main.ts`, `portal/`, `utils/`, `data/`, `services/`, `ui/`, `types/`, `styles/`. Single source for the web runtime and the compiled portal bundle. |
| `scripts/` | Build, sync, fetch, verify, and security scripts (`sync-and-manifest.mjs`, `fetch-jee-official.mjs`, `verify-local.mjs`, …). |
| `android/app/src/main/assets/notes_data/` | Shipped notes/practice-bank/model-paper JSON that bundles into the APK. This is the master copy; `public/notes_data/` is synced from here. |
| `ota_manifest.json` (root) | OTA manifest source; signed and mirrored to `public/` and `android/assets/`. Regenerate with `npm run sync:android`. |
| `update_router.json` (root) | OEM store router config source; mirrored to `public/` and `android/assets/`. |
| `firestore.rules` | Firestore security rules; feature-id list must match `APP_FEATURES_CATALOG` in `src/utils/profileBuilderShared.ts`. |
| `package.json` | Dependency + npm script declarations. |
| `.github/workflows/` | CI workflow definitions. |

## Generated (do NOT edit by hand)

| Path | How it's produced | Why hands-off |
|------|-------------------|---------------|
| `dist/` | `vite build` (part of `npm run build`). Web preview / production bundle. | Overwritten on every build; edits are lost. |
| `public/notes_data/` | `npm run sync:android` copies from `android/.../assets/notes_data/`. | Mirror of the Android assets; edits drift from the APK bundle. |
| `public/ota_manifest.json` | Copy of root `ota_manifest.json` via `sync-and-manifest`. | Must stay byte-identical to root; signed together. |
| `android/app/src/main/assets/ota_manifest.json` | Copy of root `ota_manifest.json` via `sync-and-manifest`. | Must stay byte-identical to root; signed together. |
| `android/app/src/main/assets/update_router.json` | Copy of root `update_router.json` via `sync-and-manifest`. | Must stay byte-identical to root. |
| `android/app/src/main/assets/portal/exam_portal.js` | `npm run build:portal` compiles `src/portal/index.ts` + `portalRuntime.js` into a classic IIFE. | Compiled output; `sync-and-manifest --check` fails if it contains ESM import/export or stale content. |
| `android/app/src/main/assets/portal/exam_portal.css` | Built from `src/styles/*.css` via the portal build. | Compiled output; must keep CSS parity with web styles. |

## Key rule

**Never hand-edit anything under `dist/`, `public/ota_manifest.json`, `public/notes_data/`,
`android/app/src/main/assets/portal/`, or the Android `ota_manifest.json` / `update_router.json` copies.**
Change the source (`src/`, `scripts/`, root manifest/router, Android `notes_data/`), then run
`npm run sync:android` (and `npm run build` for portal assets) so the generated copies are regenerated
and stay in sync. `npm run build` ends with `sync-and-manifest --check`, which enforces this parity.

## Ignored locally (not committed)

- `node_modules/`, `dist/`, `*.bak`, `cdn_content/`, `cloudflare_r2_content/`, `.env*`, Gradle build outputs, APK/AAB/keystore files — see `.gitignore`.
