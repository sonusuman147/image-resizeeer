# PixelFit Studio 3.0 release checklist

- [x] Run unit tests, browser tests, build, and SEO checks on the feature branch.
- [x] Check route metadata, sitemap entries, social images, and duplicate rewrites.
- [x] Check file rejection, exports, themes, responsive layouts, and accessibility with Playwright.
- [x] Review local storage, object URL cleanup, and optional model loading.
- [ ] Review the pull request and approve the merge.
- [ ] Deploy the merged commit to Vercel.
- [ ] Check direct routes and social previews against the deployed URL.
- [ ] Run a physical Android and iOS smoke test.

The preview can verify generated Vercel route HTML locally. A deployed route check requires a deployment of the reviewed commit. Current automated browser coverage uses Chromium and emulated viewport widths. Physical Safari and Android browser results remain unverified.
