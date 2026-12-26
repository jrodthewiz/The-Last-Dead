# PBR texture credits

These texture sets are CC0 from Poly Haven, copied from the Opus 5.5 HIGHLINE parkour reference's asset set:

- `plaster_grey_04` — Poly Haven, CC0.
- `red_brick_03` — Poly Haven, CC0.
- `asphalt_02` — Poly Haven, CC0.
- `concrete_floor_worn_001` — Poly Haven, CC0.

Each set has diff (sRGB), nor (linear tangent-space normal), and arm (AO in R, roughness in G, metalness in B). They are used as detail layers over the existing vertex-coloured kit, not as a wholesale art-direction replacement.

## Blackwater storm

- [Kloppenheim 07 Pure Sky](https://polyhaven.com/a/kloppenheim_07_puresky) from Poly Haven, [CC0](https://polyhaven.com/license). The 4K Radiance source has SHA-256 `98a94dc8c290a89de0147642750beb9dae4c791ee33c1689bebbf58126e97f22`. Only the sky hemisphere ships, converted to sRGB WebP at quality 90. The game shades it in linear space.

## Blackwater tracks and banks

Both pairs use the 1K sRGB diffuse and linear OpenGL normal textures from Poly Haven under [CC0](https://polyhaven.com/license). Encoded as WebP at quality 83 for delivery.

- [Forrest Ground 01](https://polyhaven.com/a/forrest_ground_01) supplies the fallen needles and damp stems in `pine-duff`.
- [Grass Path 2](https://polyhaven.com/a/grass_path_2) supplies exposed earth and stones in `track-grit`.

## Blackwater understory

- [Fern 02](https://polyhaven.com/a/fern_02) from Poly Haven, [CC0](https://polyhaven.com/license). The four fronds in `forest-fronds.webp` use the 1K diffuse and opacity maps, cropped and packed root down with transparent gutters. The greener lower shoot occupies the third slot.
- [Bermuda Grass 01](https://polyhaven.com/a/grass_bermuda_01) from Poly Haven, [CC0](https://polyhaven.com/license). `wind-grass.webp` packs the 1K diffuse and opacity maps at 768 pixels. The game samples individual tufts and long blades as references for the structure of a wet verge.
- [Shrub 02](https://polyhaven.com/a/shrub_02) from Poly Haven, [CC0](https://polyhaven.com/license). The spotted leaf in `salal-leaf.webp` uses the 1K diffuse and opacity maps. The branched habit and broader proportions are inspired by evergreen coastal thickets.
- [Pine Bark](https://polyhaven.com/a/pine_bark) from Poly Haven, [CC0](https://polyhaven.com/license). `red-pine-scales.webp` is a 768 px conversion of the 1K diffuse map for coastal trunks. The game varies rotation and wet response per tree.
