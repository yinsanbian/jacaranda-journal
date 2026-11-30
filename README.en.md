<p align="center">
  <img src="public/icons/icon-512.png" width="112" height="112" alt="Jacaranda Journal app icon" />
</p>

<h1 align="center">Jacaranda Journal</h1>

<p align="center"><em>A local-first digital journal for slow, tactile note-taking.</em></p>

<p align="center">
  <a href="README.md">All languages</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/yinsanbian/jacaranda-journal/releases/latest">Downloads</a> ·
  <a href="https://jacaranda-journal-ygvbeobkpjx.qoder.zone">Live demo</a> ·
  <a href="#features">Features</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#license">License</a>
</p>

---

## What is Jacaranda Journal?

Jacaranda Journal is a browser-based journal that treats the screen like paper. You bind a book, choose its cover and ruling, paste in small keepsakes, write with a stylus, turn pages with a paper curl, and export a finished spread.

The visual language is quiet: cream paper, ink-dark type, muted jacaranda lavender, generous negative space, and motion with weight and damping. There is no account, no feed, and no cloud dependency — your notebooks live in local storage on your device.

The same codebase runs as:

- a web app / installable PWA,
- a Windows portable desktop app (Electron),
- an Android app (Capacitor).

## Downloads

Prebuilt packages are attached to [Releases](https://github.com/yinsanbian/jacaranda-journal/releases/latest):

- Windows portable EXE (unsigned; SmartScreen may warn)
- Android debug APK (allow unknown sources)
- `SHA256SUMS.txt`

## Screenshots

Screenshots show the current Chinese-first interface; the documentation is available in English and Chinese.

| Library | Binding & cover |
| --- | --- |
| ![Fan-shaped bookshelf](demo-screenshots/01-bookshelf-fan.png) | ![Binding wizard](demo-screenshots/02-binding-wizard.png) |

| Editor & pen palette | Living jacaranda branch |
| --- | --- |
| ![Inner page editing with handwriting tools](demo-screenshots/04-inner-page-creation.png) | ![Three.js jacaranda branch growing from the sketch](demo-screenshots/06b-living-paper-bloom.png) |

## Features

### A shelf, not a list

- Multiple notebooks arranged as a fan or a shelf, with GSAP Flip transitions.
- New notebooks sit at the right edge of the shelf and pull out on hover.
- Covers open in a full-screen book body with a real spine, rings, and stitching — never cropped inside a card.
- Categories can be created inline; ambient petals keep moving while you browse.

### Make the book yours

- Choose a cover from built-in art, custom colors, textures, and patterns, or upload your own image.
- Bind with rings, stitching, or an exposed spine.
- Pick grid, lined, dot, or blank paper; nine paper colors and an optional margin rule.
- Five spine styles: classic rings, minimal, ribbon, botanical, and stitch.
- Cover Studio: drag, scale, rotate, and save stickers or uploaded images onto the cover. The same cover is used on the shelf, in the opening animation, and in exports.
- Set a page count and a first-page template (blank, title, or date).

### Write on paper, not in a form

- Display mode keeps the page clean; edit mode brings out a floating tool rail and hides the sidebar.
- Drag assets across the gutter, zoom with `Ctrl` + wheel, and stretch washi tape without distorting its pattern.
- Text, images, stickers, layers, duplicate, delete, undo, and redo.
- Full-screen note workspace: two pages on wide screens, one page on phones, adapting to portrait and landscape.
- Pressure-sensitive ink with variable-width strokes, pen-priority palm rejection, ink colors, widths, and whole-stroke erasing.
- Auto page turn and a page capsule that stays vertically centered.

### A page that behaves like paper

- Page turns use a strip-chain paper curl with real bending, shading, and a paper back.
- Ambient petals never pause during a turn.
- Exports: single-page PNG, left/right or stitched two-page spreads with an optional inner spine, and PDF with a selectable page range.
- Android exports open the native share sheet (Filesystem + Share plugins).

### Leave something alive

- Deleting a notebook dissolves it into violet watercolor and cream paper petals; the shelf waits for the petals to finish before reflowing. Undo is available.
- A faint line-art sprig at the lower left of the library is clickable. It grows a Three.js jacaranda branch from the drawing's original screen position, with side branches and blossoms. Ambient petals keep falling around it.

### Local-first by default

- Notebooks, stickers, and uploaded images are stored in `localStorage` on the current device.
- There is no account, sync server, or analytics pipeline.
- Clearing site data deletes the notebooks — export a PDF occasionally if a journal matters.

## Design language

- **Palette**: warm paper `#F6F2EA`, ink `#28241F`, jacaranda `#7A7FBE` / `#B4B8E8`, with restrained gold, rose, and sage accents.
- **Type**: `Cormorant Garamond` + `Noto Serif SC` for display; `Manrope` + `Noto Sans SC` for UI.
- **Composition**: paper edges as frames, off-center subjects, large areas of quiet space.
- **Motion**: damping over bounce; paper has weight; petals keep breathing; the 3D branch stays anchored to its sketch.
- **Sound**: a synthesized glass chime, paper, pen, and room tone — no whooshes or impact risers.

## Tech stack

| Layer | Technology |
| --- | --- |
| Build | Vite 5, vanilla ES modules |
| Motion | GSAP 3 + Flip |
| 3D | Three.js (paper curl, branch bloom, petal dissolve) |
| Export | html-to-image, jsPDF |
| Desktop | Electron 33 + electron-builder |
| Android | Capacitor 6, Android SDK 34 |
| Storage | Browser `localStorage` |

## Getting started

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/yinsanbian/jacaranda-journal.git
cd jacaranda-journal
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://127.0.0.1:5173`).

Production build:

```bash
npm run build
npm run preview
```

### Windows desktop

```bash
cd desktop
npm install
npm run start   # development shell
npm run dist    # portable Windows build in desktop/release
```

The portable build is unsigned; Windows SmartScreen may warn. The packaged app uses a privileged `jacaranda://app/` scheme so local storage keeps a stable origin.

### Android

Build the web output first, then sync the Capacitor project:

```bash
npm run build
cd mobile
npm install
npm run copy:web
npx cap sync android
cd android
./gradlew assembleDebug
```

On Windows use `gradlew.bat`. Requirements: JDK 17 and Android SDK 34. The debug APK is written to `mobile/android/app/build/outputs/apk/debug/`.

## Project structure

```text
src/
  core/        store, notebook model, materials, export, fonts, utilities
  screens/     library, binding studio, editor
  ui/          page curl, cover opening, petals, branch bloom, dissolve, sidebar
  styles/      paper, editor, cover, platform and responsive rules
public/
  assets/      covers, stickers, washi, petals, chime
  icons/       PWA and app icons
desktop/       Electron shell and portable packaging
mobile/        Capacitor Android shell and native assets
demo-screenshots/
```

## Known limitations

- The interface is currently Chinese-first; the documentation is multilingual.
- The Windows portable EXE is unsigned.
- The Android build is a debug build, not a Play Store release.
- iOS is not packaged in this repository.
- Pressure-sensitive ink requires a stylus that reports pointer pressure; mouse/touch strokes use a fixed width.
- Data is device-local only. There is no sync or account recovery.

## Contributing

Issues and pull requests are welcome. Please keep the visual and interaction principles intact: quiet materials, damped motion, continuous ambient petals, and a page that feels like paper.

## License

[MIT](LICENSE) © 2026 Qian Yin.

## Acknowledgements

Built with Vite, GSAP, Three.js, html-to-image, jsPDF, Electron, and Capacitor. The cover art, watercolor stickers, washi, petals, chime, and app icon were created for this project.
