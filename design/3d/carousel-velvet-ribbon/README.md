# Carousel top: Velvet Ribbon

Scalloped-skirt top for the Petal base, with the V3 tight-end (TE) lock copied exactly from
`Awora_V3_Female_020_Tight_End_Test.stl` (moved up by 5 mm, nothing else changed).

## Files
- `..._PART1_plate_cream.stl`: serving plate, Ø210 × 5 mm (cream)
- `..._PART2_skirt_lock_green.stl`: skirt, ribs, hub and lock (green)
- `..._single_body.stl`: both merged, for a one-colour print
- `preview-3d.html`: 3D viewer (run `npm run dev`, open http://localhost:5173/design/3d/carousel-velvet-ribbon/preview-3d.html)
- `source/build_top.py`: parametric generator; `source/audit.py`: fit and print checks

## Two colours in Bambu Studio
Drag both PART files in at once and answer **Yes** to "load as a single object with multiple parts".
Give PART1 the cream filament and PART2 the green one. The colour split is a flat plane at Z = 5 mm,
so the whole print has **one** filament change.

## Print (face-down, as exported)
P2S, 0.4 nozzle, PLA Lite, 0.2 mm layers (0.12 for the best lock finish), Arachne, 4 walls,
4 bottom / 3 top layers, 10–15 % gyroid infill, no supports, 100 % scale, no XY compensation.
The 1.8 mm skirt wall prints as solid perimeters; the arches are a hollow shell.

## Key numbers (mm)
Plate Ø210 × 5 · lock datum T = 5, entry plane E = 13 · skirt 30 deep (+2 at each scallop), 20 arches,
5 mm relief, 1.8 mm wall · 10 ribs 2 × 7 + ring rib · rests on the skirt hem at Z = 37 (> E).
