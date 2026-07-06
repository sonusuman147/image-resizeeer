# PixelFit — Image Resize Tool

A fast, private, browser-based image resizer. Drop in an image, pick a
social-media preset or type exact pixel dimensions, preview a before/after
comparison, and download the result — all processed locally with the
Canvas API. **No image is ever uploaded to a server.**

## Features

- Drag & drop, click-to-browse, or paste-from-clipboard upload
- Resize by custom width/height with optional aspect-ratio lock
- One-click presets: Instagram, Facebook, LinkedIn, YouTube, X (Twitter),
  WhatsApp, Passport photo
- Export as PNG, JPG, or WEBP with adjustable quality
- Before/after comparison slider
- Rename file before download
- Original vs. new file size, with space-saved percentage
- Light/dark mode, keyboard-accessible, responsive on mobile
- 100% client-side — works offline once loaded

## Tech Stack

- React 18 + Vite
- Tailwind CSS
- Native Canvas API for resizing (no external image libraries)

## Project Structure

```
image-resize-app/
├── index.html              # HTML entry, fonts, meta tags
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── src/
│   ├── main.jsx             # React entry point
│   ├── App.jsx               # Main app: state + layout
│   ├── index.css             # Tailwind + custom styles
│   ├── components/
│   │   ├── Header.jsx        # Logo + dark mode toggle
│   │   ├── UploadZone.jsx    # Drag/drop/paste upload
│   │   ├── PresetGrid.jsx    # Platform size presets
│   │   ├── ResizePanel.jsx   # Width/height/format/quality controls
│   │   └── PreviewCompare.jsx # Before/after slider
│   └── utils/
│       ├── presets.js        # Preset dimension data
│       └── resizeImage.js    # Canvas resize + download helpers
└── README.md
```

## How to Run

### 1. Prerequisites

Install [Node.js](https://nodejs.org/) version **18 or later** (includes npm).
Check your version:

```bash
node -v
```

### 2. Install dependencies

From inside the `image-resize-app` folder:

```bash
cd image-resize-app
npm install
```

### 3. Start the dev server

```bash
npm run dev
```

This prints a local URL (usually `http://localhost:5173`). Open it in your
browser — the page hot-reloads as you edit files.

### 4. Build for production

```bash
npm run build
```

Output is written to the `dist/` folder. To preview the production build
locally:

```bash
npm run preview
```

### 5. Deploy

`dist/` is a static site — you can host it on any static host (Vercel,
Netlify, GitHub Pages, Cloudflare Pages, S3, etc.). No backend/server is
required since all processing happens in the browser.

## Notes

- Supported input formats: PNG, JPG/JPEG, WEBP, GIF, BMP, SVG (up to 25MB).
- Output formats: PNG, JPG, WEBP.
- JPG export fills transparent areas with white, since JPG has no alpha
  channel.
- Everything (decoding, resizing, encoding) happens in your browser tab via
  the HTML5 Canvas API — refreshing the page clears the image, since nothing
  is persisted or sent to a server.
