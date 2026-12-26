# SaySo website

The source of the [SaySo website](https://zhaibin2018.github.io/sayso/), including the [accessory setup page](https://zhaibin2018.github.io/sayso/flash/). For SaySo itself, see the [project overview](../README.md).

## Build and preview

Use Node.js 24, the version the publishing workflow uses. Run from this folder:

```sh
npm ci
npm run build:integrated
npm run preview:integrated
```

The build runs the tests and puts the finished site in `dist/pages/`. The preview serves it at http://127.0.0.1:4320/sayso/.

`npm run dev` shows changes to the middle of the home page as you make them, in English and in Chinese at `/zh/`. Everything else needs a new build.

## What to edit

- `src/` holds the words and layout of the pages. `src/pages.js` lists every page with its address, title and description.
- `public/` is copied to the site. The accessory setup page is in `public/flash/`, with the compiled accessory software in `public/flash/firmware/`.
- `public/site-config.json` holds public settings such as the App Store link and the service version. Leave anything not available yet as `null`. This file is published, so never put credentials or private data in it.

The build writes `index.html`, `zh/index.html`, most `index.html` files under `public/`, `public/404.html`, `public/sitemap.xml` and `public/THIRD_PARTY_NOTICES*.txt`. Edit their sources in `src/` and `scripts/` instead. `public/flash/index.html` and `public/flash/zh.html` are edited by hand, but the build fills in their header, footer, title, description, texts and accessory software version.

## Service package

The install page links to `public/install/sayso-<serviceVersion>.zip`. The version comes from `serviceVersion` in `public/site-config.json`. If the file is missing, the build stops.

## App Store badges

The badges in `public/assets/app-store-badge/` are Apple’s official artwork, downloaded on December 19, 2026, through Apple’s [marketing guidelines](https://developer.apple.com/app-store/marketing/guidelines/). Don’t edit, recolor or animate them. Show them at least 40 px high, with clear space of at least a quarter of their height, and use one per layout.

| File | Source | SHA-256 |
| --- | --- | --- |
| `en-us.svg` | [Apple, English](https://toolbox.marketingtools.apple.com/api/badges/download-on-the-app-store/black/en-us) | `a26fc5b38380272c92e9019a2eb8b45542a66814b3e2b203772db8904b9fb99f` |
| `zh-cn.svg` | [Apple, Simplified Chinese](https://toolbox.marketingtools.apple.com/api/badges/download-on-the-app-store/black/zh-cn) | `65191b2d1182a194e510b27c9985b1367b60ed6ef565f86fc492f585a27bc932` |

## Checks

`npm test` checks the source files. With the preview running, two more checks look at the finished site:

```sh
node scripts/check-integrated-http.mjs
node tests/flash-browser.mjs http://127.0.0.1:4320/sayso/
```

The second one needs Google Chrome and [Playwright](https://playwright.dev/). If Playwright is installed elsewhere, set `SAYSO_PLAYWRIGHT` to its folder. No accessory is needed.

After a build, `npm run release:check -- --integrated --channel=release` lists what is still missing for a formal release.

## Publishing

The [workflow](../.github/workflows/pages.yml) builds the site on pushes and pull requests that change it. Only a manual run on the default branch, with `deploy` selected, publishes `dist/pages/` to GitHub Pages. The `release` channel publishes only if the formal release checks pass. The `preview` channel skips those checks and works even if the service package is missing.
