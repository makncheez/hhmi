# Web Guidelines generator

`guidelines.html` is generated. Edit `template.html`, then rebuild.

| File | What it does |
|---|---|
| `template.html` | The guidelines page: layout, written guidance, type scale, colours. |
| `build.py` | Fills the template from the real source files: component CSS for the examples, markup snippets, page class families, the Known differences table, and the build line. Writes `/guidelines.html`. |
| `capture.py` | Screenshots each page's sections into `assets/guidelines/` for the Page-specific styles section. |
| `cssparse.py` | Small CSS parser used by `build.py`. |

## Rebuild

```sh
python3 tools/guidelines/build.py
```

Run it after changing `assets/css/hhmi.css`, `build_3.html`, `careers_2.html` or `AI.html`.

## Refresh the section images

Only needed when a page's look changes. Needs Python Playwright and Chrome, and
a local server on the built site (with the menu and footer includes filled in,
the way GitHub Pages builds it):

```sh
python3 tools/guidelines/capture.py http://localhost:8767/
```

Set `CDN_DIR` to a local `node_modules` folder if cdn.jsdelivr.net isn't reachable.

## Adding a page

1. Add it to `PAGES` in `build.py`.
2. Add its sections to `FAMILY_NOTES` in `build.py` and `SHOTS` in `capture.py`.
3. Add a nav link under Page-specific styles in `template.html`.
