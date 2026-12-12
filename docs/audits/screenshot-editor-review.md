# Screenshot Editor review

Review performed before application changes, 2026-12-12.

## Confirmed findings

- High: transparent PNG export hides the original background layer even without a segmentation mask, exporting empty pixels instead of the screenshot.
- High: history capture is skipped when deletion removes the last editable object, so undo cannot reliably restore that deletion.
- High: project validation examines top-level image URLs only; nested groups and fill resources require recursive validation to prevent unexpected external requests.
- Medium: preview/export invalidation and history use different events; layer changes need to invalidate prepared exports too.
- Medium: project saving resolves an IndexedDB request before the transaction commits, so success can be reported before storage is durable.
- Remaining review: effects preview is separate from the interactive canvas; crop/transform replaces the source and resets object state; local fonts/background assets are not portable in project files. These require further integration testing.

## Capability limits

Arbitrary AI object removal/inpainting is unsupported. Person segmentation and manual cleanup are available. Translation depends on the browser Translator API and installed language pairs. Screen capture requires browser permission; native sharing and clipboard depend on secure-context browser support.

This document records verified findings and does not certify every control or device as tested.

## Verification evidence

The live route and local route loaded in headless Chromium without initial page errors. The environment's certificate chain was not trusted by Chromium, so the live inspection used an isolated context with certificate errors ignored. This does not change application security settings. Before and after screenshots are captured as `/tmp/screenshot-live-before.png` and `/tmp/screenshot-local-after.png`; these show initial workspace appearance, not proof of every editing operation.

The first test attempts overlapped and collided with shared Playwright artifacts/server lifetime; those results are discarded. A subsequent isolated full run is the relevant regression result. Unit tests including nested-resource validation: 22 passed.

Fixes implemented: keep source screenshot visible on transparent export without a mask; capture history and invalidate previews after layer deletion; recursively reject external project resources; report IndexedDB success only after transaction completion.

No critical issue was established by the initial-load checks. The high findings above are fixed, but this audit remains incomplete for full-image preview integration, transform undo across source replacements, custom asset project portability, real mobile devices, native screen capture permission, and browser-specific sharing/translation. These are release limitations, not certified working capabilities.

Isolated verification completed: 38 Playwright tests passed; production build passed; SEO verified for 25 routes. The full run's 20 existing unit tests passed; the subsequent unit run including the two new security regressions passed 22 tests.
