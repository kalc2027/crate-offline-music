# Crate — Offline Music Player

A public, installable web app (PWA) for importing playlists from other music apps and listening to saved audio **offline and without ads**.

Live demo / repository: built with React 19, TypeScript, Vite and Tailwind CSS. No backend server required — deploys straight to **GitHub Pages**.

## What it does

- **Import playlists from other apps**
  - Paste a **Spotify playlist link** to fetch its real title and cover (via Spotify's public oEmbed endpoint).
  - Paste tracklists (`Title - Artist` or `Artist - Title`, numbered lists, Spotify desktop tab-separated copy-paste) or upload **CSV / JSON / TXT** exports from Exportify, Soundiiz, TuneMyMusic, etc.
  - Import **your own audio files** (MP3, FLAC, M4A, WAV, OGG) with automatic ID3 tag reading (title, artist, album, embedded cover art) and duration measurement.
- **Store audio offline (IndexedDB)**
  - **Your own MP3s**: matched automatically to imported tracks by title & artist similarity, or attached manually to any track. Full length, offline, ad-free.
  - **Full-length indie tracks**: search and download full MP3s from independent artists on the open **Audius** catalog. Also use "Find full track" on any playlist row to find full versions offline.
  - **30s licensed previews**: match artwork and 30-second previews via the **iTunes Search API** and save previews offline (clearly labeled as 30s previews).
  - **Built-in starter tracks**: 4 original tracks composed for Crate are included so the app plays offline immediately on first launch.
- **Real music player**
  - Persistent mini player + full-screen Now Playing screen with a spinning vinyl and live audio spectrum visualizer.
  - Play queue, add to queue, reorder/remove, shuffle, repeat (off/all/one), seek, volume/mute, keyboard Space shortcut, and **Media Session** lock-screen controls.
  - **Crate / Grid** playlist views, including an interactive 3D vinyl crate browser and per-playlist accent colors.
  - Installable PWA with service worker caching and a storage-protection button (`navigator.storage.persist()`).

## Honest scope note

Crate does **not** rip DRM-protected streams or download copyrighted songs from Spotify, Apple Music, or YouTube Music. Those services don't license full downloads to third-party web apps. Offline audio comes from files you own, openly served independent tracks on Audius, or clearly labeled 30-second licensed previews.

All data is stored **locally in your browser's IndexedDB** on that device/browser only (not synced across devices). Clearing browser site data removes saved audio.

## Run locally

Requires Node 20+ and `ffmpeg` (with `libmp3lame`, used once to synthesize the four built-in original starter tracks).

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. On first run / build, `predev` / `prebuild` runs `scripts/ensure-audio.mjs`, which generates `src/data/track_*.ts` from `scripts/generate-audio.mjs` if they are missing (pure procedural synthesis — no external music samples).

Production build:

```bash
npm run build
npm run preview
```

`npm run build` outputs a static site into `dist/` with relative asset paths (`base: './'`), so it works under a GitHub project Pages subpath like `https://<user>.github.io/<repo>/`.

## Publish on GitHub Pages

A ready-to-use GitHub Pages workflow is saved at the repo root as `github-pages-workflow.yml` (the connected OAuth app used to create this repo didn't have permission to write into `.github/workflows/` directly, so you add it once from GitHub's web UI):

1. Click **Add file → Create new file** in the GitHub repo, name it `.github/workflows/deploy-pages.yml`, and paste the contents of `github-pages-workflow.yml` into the editor. Commit directly to `main`.
   (Or open `https://github.com/<your-username>/crate-offline-music/new/main?filename=.github/workflows/deploy-pages.yml` and paste it in.)
2. Open **Settings → Pages** and under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab and run **Deploy to GitHub Pages** (or push any commit to `main`). Your public URL will be `https://<your-username>.github.io/crate-offline-music/` (shown at the top of the workflow run).

## Tech & credits

- React 19, Vite, TypeScript, Tailwind CSS, `lucide-react` icons.
- Fonts: Anton, Instrument Sans, Space Mono (Google Fonts).
- Metadata & previews: iTunes Search API (public endpoint).
- Full independent tracks: Audius public API.
- Spotify playlist name/cover lookup: Spotify public oEmbed endpoint.
- Four original starter tracks were procedurally composed and synthesized specifically for this project (no third-party samples, royalty-free).
