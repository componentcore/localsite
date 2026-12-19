# AGENTS.md

Localsite Lite, for the `/core/` and `/net/` pages of the Georgia webroot. It's a small, separate version of ModelEarth/localsite. Keep it small: add a function only when a core or net page needs it, and don't add navigation, header, map, theme, settings or sign-in code.

## Files

- `js/localsite.js` is written for this repo. Don't overwrite it with the full version.
- `css/base.css`, `css/menu.css`, `js/menu.js` and `info/data/partner-menu.json` are unchanged copies from the full version. Make changes there, then copy them here.
- `js/showdown.min.js` is the full version's copy, without its source map link.
- `menu.js` and its files are only for `core/item/menu/EditMenu.ascx`, which also requests `js/d3.v5.min.js`. The menu doesn't use D3, so it isn't included and that request returns 404.

## Pages

- Start new pages from `index.html`. Include `<meta charset="UTF-8">`.
- Use the styles in `css/base.css` (`:root`, `.dark`, `.btn`, `.card`) before adding page styles, and base responsive layouts on the parent div's width.
- Keep `alert()` text on one line, since line breaks stop it from being copied.

## URL hash

| Function | What it does |
| --- | --- |
| `getHash()` | The hash as an object. Only `%26` is decoded. |
| `getHashString(object)` | The object as a hash, without the `#`. |
| `goHash(object, remove)` | Changes the hash, adds a Back button step and triggers `hashChangeEvent`. |
| `goHashNoHistory(object, remove)` | The same without the Back button step. |
| `updateHash(object, addToExisting, remove)` | Changes the hash with no event and no Back button step. |

A `null` or `''` value removes its key. `remove` is an array of keys or a comma-separated list.

```javascript
document.addEventListener('hashChangeEvent', function () {
  const hash = getHash();
  if (hash.show !== window.priorHash.show) updateView(hash.show);
});
```

`hashChangeEvent` also follows Back, Forward and hash edits in the address bar. `priorHash` is the hash as of the event before.

`core/js/lite.js` has `getHash()`, `updateHash()` and `getHashString()` with the same behavior, so a page can use either file or both. The exception is a key with a dot: `a.b=1` is `{a: {b: '1'}}` here and `{'a.b': '1'}` there.

## Loading and waiting

- `loadMarkdown(path, divID, target, attempts, callback)` shows a Markdown file from the same site. It keeps only basic tags and attributes, so scripts, inline styles, forms and iframes in the file aren't added to the page.
- `waitForElm(selector)` returns a Promise, and `onElmReady(selector, callback)` runs a function. Use them, not `setTimeout()`, to wait for an element.
- `loadScript(url, callback)` and `includeCSS3(url)` load a file once.
- `isLocalhostPage()` is true on `localhost`, `127.0.0.1` and `*.localhost`, where a link to http://localhost/ is added.

## Differences from the full version

- `updateHash()` replaces the current history entry. The full version adds one.
- `null` removes a key from the hash. The full version ignores it.
- `getHash()` has only what's in the URL, with no values from the script tag or a `param` object. There is no `param` or `hiddenhash`.
- Pages are light unless `?sitelook=computer` (or `dark`) is on the script tag or a `sitelook` cookie is set. The full version starts dark.
- jQuery and D3 aren't loaded.

## Git commits

Don't add credit for Claude or other AI agents to commits or pull requests.
