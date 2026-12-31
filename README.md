# MashiroZZT.github.io

Zitao Zhang’s bilingual personal site. GitHub Pages serves the static HTML, CSS and JavaScript at the repository root. No build step or package install is required.

## Local development

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Visit `http://127.0.0.1:3000/`. The current pages are [Home](index.html), [Academic](academic/index.html) and the [place pages](places/). The older R Markdown sources, `_site/` and versioned design experiments are separate from these pages.

- Edit English text directly. Put the Chinese translations in `data-zh` on text-only elements, `data-zh-alt` on images and `data-zh-label` on controls. Shared behavior and preferences live in `assets/site.js`.
- The homepage uses native scrolling. `assets/cinema.js` measures the section positions and drives the transitions in `assets/cinema.css`. `assets/home.js` shares the same crop coordinates for the canvas overlay. The footer motion control and the system reduced-motion setting restore the static layout.
- Keep the three cover formats in `assets/scenes/` together. Each `<picture>` selects a vertical WebP for narrow screens, a high-quality AVIF on wider screens, and a landscape WebP as the fallback.
- Edit the SVG markers, the directed routes in `.atlas-flights` and the photography collection in `index.html`. Add `data-place-id` to a photo link when its location matches a marker’s `data-city`. Keep the displayed counts consistent with the collection.
- After changing the atlas, linked photos, or shared header and footer, run `python3 tools/build-atlas.py` with Python 3.10 or newer. It rewrites `assets/land.js` and `places/*/index.html` from the homepage and template. Edit the generator for place-page layout changes. The academic page is maintained separately.
- Check that the generated output is current with `python3 tools/build-atlas.py --check`. Try the map, globe and gallery at desktop and mobile widths. Check keyboard controls, both languages and the reduced-motion setting.

See the [atlas and illustration notes](assets/TRAVEL-MAP-CREDITS.md), [campus photography credits](assets/CAMPUS-CREDITS.md) and [font licenses](assets/FONT-CREDITS.md).
