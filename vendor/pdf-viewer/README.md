# PDF Viewer

The archive contains the community PDF Viewer distribution, its corresponding source and build files, and its license notices. Both come from the pinned [upstream plugin revision](https://github.com/yummy2212cookie/learnharness/tree/98655f9098391532df0ccd059ed1f45836ff9497/plugins/pdf-viewer).

`scripts/install-pdf-viewer.mjs` verifies the archive and installs its `dist` into the LearnHarness profile. It adds `scripts/pdf-viewer-backend.cjs` to restrict the viewer's direct file reads to that profile's uploads. The archive itself uses the upstream distribution unchanged.
