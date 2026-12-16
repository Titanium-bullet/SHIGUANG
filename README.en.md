# 拾光 SHIGUANG

简体中文 · [English](README.en.md)

> **Note: the app is currently Chinese-only.** The interface, the built-in content and this project's documentation are all in Simplified Chinese, and there is no English UI yet. You are welcome to try it, but you will need to read Chinese to use it. An English interface is not on the roadmap for now.

拾光 ("picking up light") is a personal journal for everyday life: daily check-ins, a timetable board, a lab for ideas / to-dos / slow letters / moods / reviews / wishes, a yearly time tree, focus and habit trees, and mindful breaks. It is a purely front-end application: there is no server, and your data never leaves your device. **One code base, two forms:**

- **Web app**: hosted on GitHub Pages, open the link and start. Data lives in the browser's localStorage.
- **Desktop app**: packaged with Tauri. Data is stored as a plain file that Time Machine / iCloud back up for you.

## Web app (GitHub Pages)

URL: `https://<GitHub username>.github.io/<repository>/`

Pushing to `main` builds and deploys automatically (`.github/workflows/pages.yml`). **Pages must be enabled once per repository:**

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Wait for the "Deploy to GitHub Pages" workflow to finish (a minute or two). The site is then served at the URL above.

### Where the data lives, and why it can seem to "forget"

Everything is stored in the browser's **localStorage**, which is isolated per origin (protocol + host + path). The Pages URL *is* your data store: a different URL means a different, empty store.

| Situation | Result |
| --- | --- |
| Same browser, same URL | Data persists |
| Repository or username renamed, custom domain added | The URL changes, so you get **a new empty store** (old data is still there under the old URL, but export a backup first) |
| Different browser or computer | Cannot see the other store's data |
| "Site data" cleared in the browser | The store is wiped |

Three habits that keep your records safe:

1. **Always use the same URL** and bookmark it.
2. **Answer the in-app backup reminder** (every 7 days on the web). Keep the exported `aurora-backup-*.json` somewhere safe.
3. **Export a backup before** switching browser or computer, renaming the repository, or clearing site data.

## Desktop app

```bash
npm install                        # first time only (needs the Rust toolchain: rustup)
npm run app                        # run in development (first build takes a few minutes)
npm run app:build                  # produces a .app and a .dmg under src-tauri/target/release/bundle/macos/
```

Data is kept in a file called `shiguang-data.json` in the app's data directory (inside macOS's "Application Support" folder). It is a plain JSON file that Time Machine / iCloud back up automatically; copy it to move to another Mac. Exported backups and pre-import snapshots are written to your Downloads folder. Only a macOS (Apple silicon) build is provided at the moment.

## Backup and restore

- **Export**: the ↓ icon at the top right → "导出备份" (Export backup), or ⌘/Ctrl + K → export.
- **Import** (any of these):
  1. the ↓ icon → "导入备份" (Import backup);
  2. ⌘/Ctrl + K → import;
  3. drag and drop a backup JSON file anywhere onto the page.
- When the app opens empty, a "restore from backup" card appears at the bottom left.
- **Safety net**: before an import overwrites existing data, a snapshot of the current data (`aurora-snapshot-*.json`) is downloaded automatically, so a wrong import can be undone.

## Moving to another place

1. Open the app in the **old** place (where the data still is) and export a backup.
2. Open the app in the **new** place and import that file.
3. Reload. Everything is back.

## Home background: Four Seasons Train

The home page is a steam train crossing a suspension bridge above a sea of clouds. Every 20 seconds it breaks through into the next season (spring, summer, autumn, winter). Use the side arrows or the arrow keys to switch by hand, and press and hold the locomotive to sound the whistle. Animation and sound pause automatically once the first screen is scrolled out of view.

From the open-source project [Four Seasons Train](https://github.com/fourzkw/four-seasons-train) (MIT License, © fourzkw); see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Development

```bash
npm run dev         # local dev server (http://localhost:5173)
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # vitest
npm run build       # build → dist/ (index.html + images/ + four-seasons-train.html)
```

The local dev server has its own data store, separate from your Pages site; it starts empty and is only for debugging. Typecheck, lint, tests and build run on every push via GitHub Actions. The maintainer's guide, [MAINTENANCE.md](MAINTENANCE.md), is in Chinese.

## Tech stack

React 19 + Vite 7 + Tailwind 4 + framer-motion + Tauri 2, built as a single-file SPA (vite-plugin-singlefile) with relative asset paths, so it can be hosted under any sub-path. No backend, no uploads: your data never leaves your device.

## License

**All Rights Reserved.** The code is published for viewing and learning only and is **not** open source. Do not copy, modify, distribute or use it commercially without the author's written permission. Full terms in [LICENSE](LICENSE); third-party licenses in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
