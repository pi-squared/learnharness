# Deploying the self-hosted fork

The fork's `production` branch carries the web deployment. To upgrade, merge the new upstream release tag into a branch from `production`, resolve conflicts there, and build that commit in a new release directory. Keep the existing app profile outside the release directory so uploaded files, sessions, and enabled plugins carry over. Deploy after the checks below pass.

## Build and run

1. Use the supported Node.js version. Run `npm ci` and `npm run plugins:setup`.
2. Set `NEXT_PUBLIC_BASE_PATH` to the served URL path before `npm run build`. Set `LH_DICTATION_RELAY_PORT` at build time as well when using the optional loopback relay.
3. Set `LH_DATA_DIR` to the absolute path to the persistent profile's data directory. Set `LH_AUTH_FILE` to the profile's auth file. Keep credentials and profile data outside Git.
4. Run `node scripts/install-pdf-viewer.mjs` before starting Next.js. The installer uses the pinned bundle in this repository, works offline, and keeps plugin data and activation settings. On a new profile, enable PDF Viewer once in **Settings → Plugins**.
5. Start `next start` with the same base path and relay configuration used at build time. With the optional relay enabled, run `node scripts/dictation-relay.mjs` from the release directory with `LH_DICTATION_APP_PORT`, `LH_DICTATION_RELAY_PORT`, and `LH_ALLOWED_HOSTS` set for the deployment.

The uploader uses the web composer's paperclip and stores files under `$LH_DATA_DIR/attachments/`. The viewer opens those uploaded PDFs in the lesson. Place the browser build behind the existing authenticated gateway.

## Validate an upgrade

- Run `npm run build` and the attachment, file access, and base-path tests.
- Through the served URL, attach a small PDF with the paperclip, send a teaching message, and open the PDF chip. Verify that the paper renders beside the lesson and a PDF page citation jumps to the cited page.
- Verify an existing saved lesson and a Claude Code turn before retiring the previous release. Rollback selects the previous build with the same live profile so recent session data stays available.
