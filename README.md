# X Cleaner

![Your feed. Your filter.](media/banner.jpg)

A small Chrome extension that hides posts on X from accounts based in countries you choose.

X now shows where each account is based ("Account based in …" on the *About this account* page). X Cleaner looks up that country for the people in your feed, remembers it, and either collapses their posts to a one-line "Hidden post · Show" notice or removes them completely. You pick the countries; nothing is filtered until you do.

A sibling extension for LinkedIn, which works from profile locations without sending any extra requests, is on the way.

## Install
1. Download or clone this repo.
2. Go to `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Click the toolbar icon to set your countries and choose collapse or remove.

## How it works
- `content.js` finds each post's author and checks their country with X's `AboutAccountQuery` (one call per new account, about one a second). Results are cached for 30 days.
- `sniff.js` runs inside the page and picks up the current query id and token from X's own requests. `background.js` searches X's JS bundles for the id. `core.js` has a built-in id to fall back on, and you can set one yourself under **Advanced**.
- If X rate-limits lookups (HTTP 429), they pause until the limit resets. Posts from accounts that haven't been checked yet stay visible.
- Everything stays in your browser. There is no server and no tracking.

## Tests
`bun test`

## License, warranty and liability
Released into the public domain under [the Unlicense](LICENSE). Take it, copy it, change it, sell it, use it for anything, with or without credit.

In plain English:
- **No warranty.** It is provided as is. It may break whenever X changes its site, and it may hide posts it shouldn't or miss ones it should.
- **No claims.** The authors are not liable for anything that comes from using it, including anything X does to your account.
- **No support** is promised.
- **Not affiliated** with X Corp. "X" is X Corp's trademark, used here only to say which site this works on.
