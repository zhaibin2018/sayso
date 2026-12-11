# Third-party licensing and scope

The root FSL-1.1-ALv2 grant covers original SaySo software offered by ZHAI BIN in this repository. It does not replace upstream licenses, remove attribution or claim ownership of third-party work.

- `mcp/vendor/shadcn-tailwind-4.13.0.css` retains the accompanying MIT license and shadcn copyright notice.
- `mcp/scripts/vite/sites-vite-plugin.ts` retains the adjacent `sites-vite-plugin.LICENSE` (MIT, Copyright 2026 OpenAI).
- Existing Sites scaffold/UI support material retains any upstream notices and terms; the FSL claim is for original SaySo additions, not an assertion of ownership over upstream templates.
- npm dependencies are identified by each application's package-lock.json and retain their package licenses. Dependency source is not relicensed merely because a package imports it.
- The website and installer bundle third-party notice files under their respective public directories. Those files apply to the named dependencies, separately from SaySo's FSL and trademark notice.
- `sayso-website/public/flash/vendor/esptool-js-0.7.1.bundle.js` bundles [esptool-js 0.7.1](https://github.com/espressif/esptool-js) (Apache-2.0, including the upstream flasher stubs), spark-md5 3.0.2 (WTFPL OR MIT), pako 2.2.0 (MIT AND Zlib) and atob-lite 2.0.0 (MIT). The inputs and esbuild 0.25.12 are pinned in `sayso-website/sayso-install/package-lock.json`. The full notices are in `sayso-website/public/flash/TOOL_NOTICES.txt`. The bundle SHA-256 is `13cb44cc2574b0bcdd56f37509d3fac7c818f23e3333f22e9743acbe0780b53a`.
- The SaySo brand is governed separately by TRADEMARK.md; third-party marks are not owned by this project.

The iOS application, ESP firmware implementation, device backups, runtime databases and production secrets are excluded. A future stable DIY firmware source release requires its own complete linked-component license audit. No native firmware is covered or distributed merely because the browser installer is present.
