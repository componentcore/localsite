# Localsite Lite

A small version of [localsite](https://github.com/ModelEarth/localsite) for the Georgia webroot. It has only what the `/core/` and `/net/` pages use, to keep the public site's code small.

## What's included

| File | Used for |
| --- | --- |
| `js/localsite.js` | URL hash values, loading README files, and small page helpers |
| `css/base.css` | Shared styles, copied unchanged from the full version, with the fonts it loads |
| `js/showdown.min.js` | Markdown to HTML, loaded only by pages that show a README |
| `js/menu.js`, `css/menu.css`, `info/data/partner-menu.json` | The admin Edit Menu on `/core/item/info.aspx` and related pages |

Site navigation, headers, maps, themes, settings and sign-in are left out.

## Add a README page

1. Copy `index.html` into a folder.
2. Add a `README.md` next to it.

The page shows the README, with a panel for each `##` heading.

## View it locally

Open [georgia.localhost](http://georgia.localhost/localsite/) and press Start if the site is stopped. On a local site, a **Localhost** link at the lower left opens the [list of local sites](http://localhost/). It isn't added on other domains.

The functions are described in [AGENTS.md](AGENTS.md).
