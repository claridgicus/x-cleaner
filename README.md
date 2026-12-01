# X Cleaner

A Chrome extension that hides posts on X from accounts based in countries you choose. It uses the "Account based in" field from X's *About this account* page.

## Install
1. Go to `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Click the toolbar icon to set your countries (default: India) and choose collapse or remove.

## How it works
- `content.js` finds each post's author and checks their country with X's `AboutAccountQuery` (one call per new account, about one a second). Results are cached for 30 days.
- `sniff.js` runs inside the page and picks up the current query id and token from X's own requests. `background.js` searches X's JS bundles for the id. `core.js` has a built-in id to fall back on, and you can set one yourself under **Advanced**.
- If X rate-limits lookups (HTTP 429), they pause until the limit resets. Posts from accounts that haven't been checked yet stay visible.

## Tests
`bun test`

## License
Public domain under [the Unlicense](LICENSE): take it, change it, use it for anything. No warranty.
