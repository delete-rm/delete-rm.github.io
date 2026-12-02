# Figma handoff

`home-1440.svg` is an editable-vector design board for the homepage. Import it into Figma with **File → Place image** or drag it onto a new design file; every shape, text layer, and border is retained as SVG.

The board is 1440 × 1000 and follows the current live page:

- Light editorial surface, 13px/500 labels, 12px chips, ink-soft secondary text.
- One glass surface system: 1px rim, 5px backdrop blur, local environment tint, low-opacity specular.
- The performance budget keeps one backdrop-filtered surface and two 1px rim layers per viewport, rather than stacking several blurs.

The SVG is a design source, not a replacement for the live implementation. The live site uses the same tokens and dimensions where the platform allows.
