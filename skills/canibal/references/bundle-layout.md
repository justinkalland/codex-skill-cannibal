# Bundle Layout

Use this reference before touching the installed app bundle.

## Default Target

- App bundle: `/Applications/Codex.app`
- Main binary: `Contents/MacOS/Codex`
- ASAR: `Contents/Resources/app.asar`
- Integrity plist: `Contents/Info.plist`
- Rollbacks: `/tmp/cannibal-backups/`
- Checkpoints: `/tmp/cannibal-checkpoints/`

## Files to Inspect First

Confirm the real bundle asset names before writing patch logic. In the Railway patch, the relevant files were:

- `.vite/build/main-DqhOESks.js`
- `webview/assets/index-Dc10NZPO.js`

Do not assume those hashed names are unchanged in future builds. Extract the actual files you need from the installed app first.

## ASAR Integrity

`ElectronAsarIntegrity` does not use the hash of the whole `app.asar`. It uses the SHA-256 of the ASAR header bytes:

- read the header size from byte offset `12`
- read the header bytes from offset `16`
- hash exactly those bytes

Use `scripts/compute_asar_header_hash.js` instead of improvising this.

## Signing Notes

The known-good local flow is:

1. replace `Contents/Resources/app.asar`
2. update `Contents/Info.plist` with the new `ElectronAsarIntegrity` hash
3. re-sign the root app bundle with `scripts/codex_demo.entitlements.plist`
4. verify with `codesign --verify --deep --strict`

On this machine, re-signing the root app bundle recursively prepared nested helpers and frameworks successfully. Stop immediately if verification fails.

## Safety Notes

- Back up the current `app.asar` and `Info.plist` before installing anything.
- Patch extracted temp files, not the live bundle.
- Do not intentionally kill the currently controlling Codex process.
