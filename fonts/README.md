# Fonts

Self-hosted so pages make no requests to Google (privacy, one fewer origin).
All three families are under the SIL Open Font License 1.1; the licence texts
are the `OFL-*.txt` files here and ship with the site.

| Family | Styles | Axes kept |
|---|---|---|
| Fraunces | normal, italic | opsz 9–144, wght 400–600, SOFT, WONK |
| Source Serif 4 | normal, italic | opsz 8–60, wght 400–600 |
| JetBrains Mono | normal | wght 400–500 |

Each style has a `latin` file and a `latin-ext` file; browsers only download
`latin-ext` when a page uses one of its characters (`unicode-range` in `site.css`).

## How these files were made (2026-12-12)

1. Downloaded the woff2 files Google Fonts serves for the stylesheet URL that
   `index.html` used to load (latin and latin-ext subsets only).
2. Narrowed the weight axis to the weights the CSS uses (15–35% smaller):

```python
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
font = instancer.instantiateVariableFont(TTFont(path), {"wght": (400, 600)})  # (400, 500) for JetBrains Mono
font.flavor = "woff2"; font.save(path)
```

If the CSS starts using another weight or style, regenerate rather than letting
the browser synthesise it.
