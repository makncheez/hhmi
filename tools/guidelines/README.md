# Web Guidelines generator

`guidelines.html` is generated. Edit `template.html`, then rebuild.

| File | What it does |
|---|---|
| `template.html` | The guidelines page: layout, written guidance, type scale, colours. |
| `build.py` | Fills the template from the real source files: component CSS for the examples, markup snippets and the build line. Writes `/guidelines.html`. |
| `capture.py` | Screenshots the shared menu and footer into `assets/guidelines/`. |
| `cssparse.py` | Small CSS parser used by `build.py`. |

## Rebuild

```sh
python3 tools/guidelines/build.py
```

Run it after changing `assets/css/hhmi.css`, `build_3.html`, `careers_2.html` or `AI.html`.

## Refresh the menu and footer images

Only needed when the menu or footer changes. Needs Python Playwright and Chrome, and
a local server on the built site (with the menu and footer includes filled in,
the way GitHub Pages builds it):

```sh
python3 tools/guidelines/capture.py http://localhost:8767/
```

Set `CDN_DIR` to a local `node_modules` folder if cdn.jsdelivr.net isn't reachable.
