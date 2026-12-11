# park-render

The **Theme park** theme's Blender renders, kept as finished art: the strips in `public/themes/park/` (each subject's
picture, its `-tint`, `-snow` and `-lit` strips and its `<name>.json`), `sprites.json` and the console's
`console.webp`. They were rendered in Blender from the owner's models, which aren't in this repository
([ADR 0003](../../docs/adr/0003-parks-blender-sources-arent-published.md) says why). What's here works on the finished
strips. Not part of the app.

```sh
cd tools/park-render
python3 -I post.py --repack ../../public/themes/park  # each strip saved again as an indexed PNG, checked
python3 -I post.py --index ../../public/themes/park   # sprites.json put together again from every <name>.json
python3 -I sheet.py ../../public/themes/park carousel /tmp/carousel.png --color '#e0623e' --scale 2  # a contact sheet
open test.html                                        # a preview from disk (reads out/sprites.js)
node shot.mjs --url http://127.0.0.1:<port> --out /tmp/park.png  # the theme on a scratch server, with made-up agents
```

- Each subject's frames sit side by side in one strip, cropped to the box they all fit in, with the anchor (the ground
  under the model's middle) in `sprites.json`. The remap parts, which wear a colour at runtime, are a grey ramp in a
  separate `-tint` strip; where snow settles in winter is a `-snow` strip, in snow's own shades; what shines of its own
  at night is a `-lit` strip.
- Strips are saved as indexed PNGs of exactly their own colours (the same pixels as RGBA, well under half the bytes).
  `post.py --repack` does that to the strips in a folder, keeping each only if it reads back the same.
- `post.py --index` puts `sprites.json`, which is what the page loads, together again from each subject's `<name>.json`.
- `sheet.py` draws a subject's strip as a contact sheet: its colour parts tinted, on grass, scaled up, each frame's name
  under it (`--frames stage0,idle,…` for some of them). It needs Pillow; `post.py` needs numpy and Pillow.
- `test.html` previews the carousel's and the Ferris wheel's strips from disk. It reads `out/sprites.js`: the strips and
  `sprites.json` with the pictures inlined, as `post.py --inline` wrote them.
- `shot.mjs` screenshots the theme in a running server with made-up chats (its head lists the options). It drives
  `http://127.0.0.1:4747` unless it's given `--url`, so point it at a scratch server.
- In the page, `themes/park/js/sprites.js` (`tinted`) multiplies each tint strip by the agent's model colour (or the
  area's colour, for the kiosk) and draws it over the base strip, with smoothing off, and in winter the snow strip over
  both.

The art is the owner's own. Nothing comes from any commercial game.
