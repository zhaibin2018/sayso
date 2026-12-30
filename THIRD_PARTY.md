# Third-party licensing and scope

The root FSL-1.1-ALv2 grant covers original SaySo software offered by BIN ZHAI in this repository. It does not replace upstream licenses, remove attribution or claim ownership of third-party work.

- npm dependencies are identified by `sayso-website/package-lock.json` and retain their package licenses. Dependency source is not relicensed merely because a package imports it.
- The website bundles third-party notice files in `sayso-website/public/`. Those files apply to the named dependencies, separately from SaySo's FSL and trademark notice.
- `sayso-website/public/flash/vendor/esptool-js-0.7.1.bundle.js` bundles [esptool-js 0.7.1](https://github.com/espressif/esptool-js) (Apache-2.0, including the upstream flasher stubs), spark-md5 3.0.2 (WTFPL OR MIT), pako 2.2.0 (MIT AND Zlib) and atob-lite 2.0.0 (MIT). It was built with esbuild 0.25.12. That build's inputs are pinned in `sayso-website/sayso-install/package-lock.json`, which was removed later and is still in this repository's history, for example at commit `e26f8fa`. The full notices are in `sayso-website/public/flash/TOOL_NOTICES.txt`. The bundle SHA-256 is `13cb44cc2574b0bcdd56f37509d3fac7c818f23e3333f22e9743acbe0780b53a`.
- `sayso-website/public/count.js` is an unmodified copy of [GoatCounter's count.js](https://gc.zgo.at/count.js) (ISC), taken on December 30, 2026. Its notice is in `sayso-website/public/flash/TOOL_NOTICES.txt`. Its SHA-256 is `792b7abd26c1fb6ae62906833e09a301251e2641816e69e4f95aba518f3fe3f0`.
- The SaySo brand is governed separately by TRADEMARK.md; third-party marks are not owned by this project.

The iOS app, the accessory software source code, device backups, runtime databases and production secrets are not included in this repository. The website distributes the accessory software in compiled form only. It is not licensed under the FSL; the [SaySo terms](https://zhaibin2018.github.io/sayso/terms/en/) apply to it. Its third-party notices are in `sayso-website/public/flash/TOOL_NOTICES.txt`.
