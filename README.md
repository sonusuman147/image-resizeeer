# PixelFit Studio 3.1 release candidate

PixelFit Studio is an installable, browser-based image editing workspace. Image editing and document generation run locally in the browser; the app has no image upload API or account system. The [hosted site](https://image-resizeeer.vercel.app/) provides application files and an optional background-removal model.

## Features

| Area | Tools |
| --- | --- |
| Image essentials | Resize, Compress, Crop, Rotate & Flip, Convert, Batch Processing |
| Creative | Passport Photo Maker, Background Remover, Photo Editor, Screenshot Editor, Collage & Merge, Watermark |
| Documents | Image to PDF, PDF Toolkit, OCR Image to Text, Metadata Viewer & Remover, Document Tools (signature, exam photo, document compression, photo and signature joining, custom KB) |

Batch Processing also includes saved workflows with resize, crop, compress, convert, and text watermark steps. Jobs show per-file results and can be downloaded as ZIP files. Background removal supports a manual mask and gradient backgrounds. Generative object removal is not part of this release.

The studio also includes searchable tools and help, light/dark/system themes, recent-tool history, local presets and favorites, responsive layouts, and an offline-capable PWA. Each tool has a dedicated URL with instructions and FAQs. Background removal uses on-device person segmentation after an initial model download of about 15 MB; results depend on the image and device.

The 3.1 Screenshot Editor can capture a screen, window, or tab after browser permission, or import, drop, and paste an image. It supports editable annotations, shapes, text, layers, crop and rotation, effects, solid redaction, OCR, beautification, bounded undo/redo, optional local project saving, and PNG/JPG/WebP/PDF export. The Assistant uses local pixel rules and OCR to suggest crops, contrast changes, visual regions, private-text redactions, and presentation layouts. Every suggestion has a preview and an accept or reject action. Translation is offered only through a supported on-device browser Translator API; language models may need a first download. OCR, rule-based detection, and translation can be inaccurate, so review results before sharing.

OCR-assisted replacement text remains an editable layer for design work. The AI panel reuses the on-device person segmentation model and supports a manually painted transparency mask with undo. The bundled model detects people; it does not remove arbitrary objects or reconstruct image content. No verified local inpainting model is included. Modified screenshots are labeled and should not be represented as original records.

Most image exports are PNG, JPG, or WebP. The converter offers AVIF export only when the browser passes an encoder check. HEIC, TIFF, and other uncommon inputs depend on browser decoder support. PDF and ZIP export are available in the relevant tools. Each upload control states its accepted formats and limits. Exact target sizes and official document requirements cannot be guaranteed; users enter and verify their own application requirements.

## Screenshots

![PixelFit Studio home page](docs/screenshots/home-desktop.png)

![Resize tool on a narrow screen](docs/screenshots/resize-mobile.png)

## Install and run

Use Node.js 20.19+ (Node 22 or 24 recommended) and npm.

```bash
git clone https://github.com/sonusuman147/image-resizeeer.git
cd image-resizeeer
npm ci
npm run dev
```

Vite prints the development URL. For a production build and local preview:

```bash
npm run build
npm run preview
```

`dist/` contains the deployable app, route-specific HTML in `dist/seo/`, `sitemap.xml`, `robots.txt`, a service worker, and the web app manifest. The app can be installed from a supported browser over HTTPS or localhost.

## Tests and audit

```bash
npm test                 # Vitest, Playwright, production build, SEO checks
npm run test:unit       # image and filename utilities
npm run test:e2e        # browser workflows and accessibility
npm run build            # production bundle and SEO HTML
npm run test:seo         # route metadata and social image checks
npm audit --omit=dev    # production dependency audit
```

The Playwright suite defaults to Chromium at `/usr/bin/chromium`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` when Chromium is elsewhere. Browser tests cover navigation, uploads, downloads, corrupted files, repeated uploads, themes, responsive layouts, batch errors, and accessibility. The SEO check validates route HTML, metadata, social images, and Vercel rewrites.

## Technology

React 18, React Router, Vite 7, Tailwind CSS, Lucide icons, Canvas and browser file APIs, MediaPipe Tasks Vision for local background removal, jsPDF for PDF export, JSZip for batch ZIP downloads, exifr for metadata inspection, DOMPurify for SVG sanitization, and Workbox through `vite-plugin-pwa`. Vitest and Playwright provide automated tests.

## Privacy and offline architecture

- Selected images, signatures, and documents are decoded and processed in the browser. They are not sent to a PixelFit processing server.
- Theme, recent tools, filenames, non-text settings, presets, favorites, and timestamps are saved in `localStorage`. Original uploads are not retained by default. History has an explicit opt-in to save downloaded image outputs of up to 10 MB in IndexedDB; PDFs and ZIPs are excluded. Screenshot Editor projects are a separate, explicit IndexedDB save that includes the original screenshot and editable objects. Autosave is off by default. Delete projects from the Screenshot Editor History tab.
- The service worker caches application assets for offline use after an initial visit, and may cache AI runtime/model files after first use. It does not automatically cache private uploaded images. Browsers can evict cached content.
- Opening the site requests assets from the host and fonts from Google Fonts. The optional AI model is downloaded from the site. These providers may receive ordinary network request data such as an IP address. The current app has no analytics script or authentication service.
- SVG uploads are sanitized before decoding. Export filenames and dimensions are validated; uploads have size and pixel-count limits to reduce browser memory pressure.

See the in-app [Privacy Policy](https://image-resizeeer.vercel.app/privacy) for the user-facing explanation.

## Deploy to Vercel

1. Import this GitHub repository into Vercel with the **Vite** framework preset.
2. Use `npm run build` as the build command and `dist` as the output directory. No environment variables or server functions are required.
3. Deploy over HTTPS. `vercel.json` rewrites direct tool and information URLs to route-specific HTML, applies short caching to HTML and long caching to hashed assets, and sets security headers. The service worker manages offline assets separately.
4. If the public domain changes, update `SITE_URL` in `src/utils/seoPages.js` and canonical/social metadata in `index.html`, then rebuild. Check the generated sitemap, robots file, and a direct tool URL such as `/resize` on the deployed site.

Other static hosts need equivalent direct-route rewrites and headers. Serving every route as the same `index.html` loses route-specific social metadata.

## Project links

- [Source repository](https://github.com/sonusuman147/image-resizeeer)
- [Report an issue or suggest a change](https://github.com/sonusuman147/image-resizeeer/issues)

No organization identity, support email, or official photo compliance is implied by this project.
