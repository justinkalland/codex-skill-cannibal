# UI Patching Patterns

Use this reference for toolbar, side panel, message renderer, and webview changes.

## Patch Style

- Prefer marker-based replacements with explicit validation.
- Use small helper functions such as `replaceOnce` and `replaceSection`.
- Generate a task-specific patch script in the temp work dir instead of baking every UI mutation into the skill itself.

## Main Process

- `webviewTag: true` belongs in the main `BrowserWindow` `webPreferences` when the feature needs an embedded webview.
- Reuse existing IPC where possible instead of inventing new channels for simple URL opens.

## Renderer Patterns

- For top-right toolbar buttons, follow the existing button and tooltip primitives already in the bundle.
- Keep custom icons simple and stroke-based so they inherit `currentColor` and render like native toolbar icons.
- Keep diff state and custom side-panel state separate. Do not make the diff button look active for a non-diff panel.

## Message Rendering

- Sanitize or transform assistant message content before render rather than trying to hide DOM after the fact.
- When matching embedded control blocks, require a standalone block format so inline code or prose does not trigger the parser accidentally.
- If content is hidden from the chat UI, use the same sanitized content for copy actions.

## Embedded Webviews

- Listen to `did-start-loading`, `did-stop-loading`, `did-finish-load`, `dom-ready`, and `did-fail-load`.
- Ignore non-main-frame failures and transient cancellation errors such as `-3`.
- Clear loading overlays from the webview's current state on mount so cached pages do not leave stale loading UI behind.

## Task Workflow

1. Extract the current renderer and main bundle files from the installed app.
2. Write a temp patch script that targets the discovered markers.
3. Patch extracted files.
4. Repack `app.asar`.
5. Install, sign, relaunch, and verify.
