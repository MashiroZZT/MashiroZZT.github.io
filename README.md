# MashiroZZT.github.io

Zitao Zhang’s bilingual personal site. GitHub Pages serves the static HTML, CSS and JavaScript at the repository root. No build step or package install is required.

## Local development

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Visit `http://127.0.0.1:3000/`. The current pages are [Home](index.html), [Academic](academic/index.html) and the [place pages](places/). The older R Markdown sources, `_site/` and versioned design experiments are separate from these pages.

- Edit English text directly. Put the Chinese translations in `data-zh` on text-only elements, `data-zh-alt` on images and `data-zh-label` on controls. Shared behavior and preferences live in `assets/site.js`.
- The homepage uses native scrolling. `assets/cinema.js` keeps the crop, focus marks and scan beam in sync with the photo using transforms in `assets/cinema.css`. The footer motion control and the system reduced-motion setting restore the static layout.
- `assets/home.js` animates the aurora and keeps its last frame ready for the return scroll. `assets/lens.js` caches the background gradient and draws the stars, dial and sparks behind the photo on the same animation frame as the crop. If the hero gradient in `assets/cinema.css` changes, update the cached gradient too.
- Each cover in `assets/scenes/` has two landscape AVIF sizes (2048 × 1152 and 3840 × 2160), a WebP fallback and a 1440 × 2160 portrait crop. If you recrop the Lofoten photograph, update `composeSky()` in `assets/home.js` to keep the animated light aligned.
- The Little Dipper pivots around Polaris as the cover contracts. When moving Polaris in `index.html`, update `--pole-x` and `--pole-y` in `assets/home.css` to match the SVG coordinates. Test the star labels in both languages and scroll back up to check the alignment.
- The six floating photographs use JPEG copies in `assets/prints/` with the same filenames as the originals in `photos/`. When replacing one, resize the copy to fit within 928 × 944 pixels and preserve its aspect ratio. The gallery opens the original. Check the animation in both directions at 1920 × 1080 and on a phone.
- Edit the SVG markers, the directed routes in `.atlas-flights` and the photography collection in `index.html`. Add `data-place-id` to a photo link when its location matches a marker’s `data-city`. Keep the displayed counts consistent with the collection.
- After changing the atlas, linked photos, or shared header and footer, run `python3 tools/build-atlas.py` with Python 3.10 or newer. It rewrites `assets/land.js` and `places/*/index.html` from the homepage and template. Edit the generator for place-page layout changes. The academic page is maintained separately.
- Check that the generated output is current with `python3 tools/build-atlas.py --check`. Try the map, globe and gallery at desktop and mobile widths. Check keyboard controls, both languages and the reduced-motion setting.

See the [atlas and cover photography credits](assets/TRAVEL-MAP-CREDITS.md), [campus photography credits](assets/CAMPUS-CREDITS.md) and [font licenses](assets/FONT-CREDITS.md).
