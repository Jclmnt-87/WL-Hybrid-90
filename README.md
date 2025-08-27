# WL Hybrid — 90‑Day Planner (PWA) — v2.1

A web app for a 12‑week Olympic weightlifting + hypertrophy hybrid program. Percent‑based sessions with optional deloads, set‑by‑set logging, plate math with visualization, warm‑up generator, and offline PWA support.

## What’s new
- **Program tab (12‑week grid)**: jump to any week/day.
- **Program data externalized** to `assets/program.json` (easier edits).
- **Set checkboxes** per primary lift (progress tracking).
- **Cue chips** (editable) + **video link** per session.
- **Plate visualization** per side.
- **CSV export** of training log.
- **Theme toggle** (dark / light).
- Root‑scoped **service worker** + **404.html** for GitHub Pages SPA fallback.

## Deploy on GitHub Pages
1. Create a repo and upload this folder as-is.
2. Enable **Settings → Pages → Build and deployment → Deploy from branch**. Choose branch `main` and folder `/ (root)`.
3. Visit your Pages URL (e.g., `https://yourname.github.io/wl-hybrid-app/`).  
4. iPhone Safari: **Share → Add to Home Screen**. Works offline.

## Local Dev
```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Structure
- `index.html` — App shell
- `404.html` — GH Pages SPA fallback
- `assets/style.css` — Styles + theme
- `assets/app.js` — Logic, rendering, logging, exports
- `assets/program.json` — Sessions, phases, percent map
- `assets/manifest.webmanifest` — PWA manifest
- `service-worker.js` — Offline cache
- `assets/icon-192.png`, `assets/icon-512.png` — App icons

## License
MIT © 2025
