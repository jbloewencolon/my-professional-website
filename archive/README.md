# Archive

Not built, not deployed. Kept for reference since 2026-12-12.

- `tweaks-panel.jsx` — the design-tool editor that switched themes live.
- `theme-variants.css` — every theme the editor could switch to (paper mode,
  cool palette, alternative faces, name and J treatments, stripe off),
  extracted verbatim from `site.css`.
- `site-jsx-removed.jsx` — the editor defaults and controls, the "surfaced"
  al colibrí notes and the flat-nav labels, removed from `site.jsx`.

To bring a theme back: append its rules to `site.css` and set the matching
`data-*` attribute on `<html>` in `index.html`.
