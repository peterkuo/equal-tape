# Equal Tape

A precision offline tape-measure spacing calculator for hanging frames, shelves, hooks, and evenly spaced wall holes.

- **Live site:** [https://peterkuo.github.io/equal-tape/](https://peterkuo.github.io/equal-tape/)
- **More tools:** [TaiOne Web Apps directory](https://peterkuo.github.io/webApps/)
- **Current status:** `v001 · Beta`

## Features

- **Exact cumulative marks:** Enter wall width, item count (`1–24`), and item width (`0` for nails/hooks only) to see every cumulative mark on a high-contrast SVG tape measure.
- **Three margin rules:** **Equal** (outer margins match inner gaps), **Half edge** (outer margins equal half the inner gap), and **Custom** left/right margins.
- **Dual-hook mode:** Places symmetric left/right hooks (**A / B**) inside every frame or shelf using your center-to-center hook spacing.
- **Flip zero direction (`0 →` / `← 0`):** Measure from either end of the real wall without subtracting in your head.
- **Tabulated checklist & ticks:** Fixed-width tabular numbers with step-from-previous distances, interactive highlight synced with the SVG diagram, and check-off ticks with Undo.
- **Units & precision:** `cm`, `mm`, and `in` with standard or fine decimal precision in **? → Preferences**.
- **Zoom & export:** Switch **Fit / 2× / 3×** on narrow screens, copy a plain-text drilling list, export a crisp printable SVG diagram, or share a setup link containing only dimension parameters in the URL fragment (`#`).
- **100% offline & private:** Zero external runtime CDN dependencies. All calculations and preferences stay on your device with zero uploads.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page views under the fixed path `/equal-tape/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user dimensions, ticks, and actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release when opened or reloaded online. Installed home-screen apps keep a separate copy; open **? → Check for updates and install** to upgrade. Both modes keep the last complete copy offline.

Press `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a fixed standalone copy that never auto-updates. Download again after updating the site to get a newer release.

- **iPhone / iPad:** Open the live site in Safari, tap **Share → Add to Home Screen → Add**.
- **Android:** Open the live site in Chrome, tap **⋮ → Install** or **Add to Home screen**, and follow the prompts.

## Languages

Automatic detection uses the browser's primary language (falling back to English if unsupported), with manual selection across 18 languages.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the repository root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

After authorization on clean `main` with configured `origin`, run `node tools/publish.mjs` to validate directory names, verify tests, push to GitHub, and sync the public directory (or enqueue via `webapp-kit/tools/publish-app.mjs equal-tape --publish --queue`).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
