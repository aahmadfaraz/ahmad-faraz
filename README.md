# Ahmad Faraz — rendered from source

Portfolio of Ahmad Faraz, Senior Mobile Engineer (Flutter), Dubai.
Three versions, all hand-built with no libraries:

- 3D (default): https://aahmadfaraz.github.io/ahmad-faraz/ · 1,200 WebGL2 blocks morph through five scroll chapters
- Classic: https://aahmadfaraz.github.io/ahmad-faraz/classic/ · rendered from source (below)
- Recruiter mode: https://aahmadfaraz.github.io/ahmad-faraz/cv/ · one printable page

The classic version's idea: Flutter turns code into UI, so the whole site exists twice, as **source** and as **render**.
A squircle lens compiles one into the other.

## What's inside

- **Compile**: a hand-written WebGL shader composites two canvas-drawn layers (a live layout blueprint and the typeset page) through a refractive superellipse with spring physics.
- **How I think**: a superellipse dial, a Fourier epicycle low-pass, and a scratch-off fourth box.
- **Releases**: the career as nested release notes; every frame contains the next one (a Droste zoom driven by scroll).
- **Shipped**: drag two native phones together to fuse them into one Flutter app, run an agent flow, run an extractor.
- **Receipts**: skills wired to where they were used. No percentages.
- **Highlights**: numbers that stretch (Roboto Flex width axis + the iOS rubber-band formula + an underdamped spring).
- **Contact**: a home-screen icon with long-press quick actions.

The page also answers to `flutter run` key commands: `r` hot reload, `R` hot restart, `p` debug paint, `P` performance overlay, `o` platform, `b` brightness, `s` slow animations, `w` dump the widget tree, `h` help.

## Stack

No framework, no bundler, no dependencies: semantic HTML, CSS, ES modules, WebGL 1, Canvas 2D and SVG.
Fonts: Instrument Serif, Roboto Flex, JetBrains Mono (Google Fonts).

```
index.html            the 3D version, readable without JavaScript or WebGL
assets/3d/            its renderer (gl.js), formations (scenes.js), page logic and styles
classic/index.html    the classic version, readable without JavaScript
cv/index.html         recruiter mode, printable
assets/css/main.css   design tokens and every chapter
assets/js/main.js     bootstrap: nav, chrome theme, reveals, cursor, memory
assets/js/core/       ticker (with timeDilation), springs, environment, memory
assets/js/scenes/     one module per chapter
assets/js/tools/      debug paint, performance overlay, key commands
```

## Run locally

Any static server works, for example `python3 -m http.server` in this folder, then open http://localhost:8000.

Respects `prefers-reduced-motion`, works with keyboard and screen readers, and falls back to static layouts without WebGL or JavaScript.
