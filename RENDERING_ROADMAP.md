# Blackwater Rendering Roadmap R39–R46 (plan, awaiting approval)

## Rendering study · 22 December 2026

[Source baseline dc1dd1f2](https://github.com/jrodthewiz/The-Last-Dead/tree/dc1dd1f227743502cb6ed27940477de7151bc29f) · Planning only. Work can proceed in parallel. The target is a coherent, physically grounded scene that stays responsive throughout play. Existing behavior, art direction and release gates remain in force.

### The Last Dead • Keep the island readable in crowded streets and dark rooms

**Baseline.** The [island entry](index.html) runs the [WebGL 2 island renderer](island/game.js) with Three.js r184, ACES, sRGB, PCF shadows, hardware antialiasing disabled and reversed or logarithmic depth. [Environment lighting](island/environment.js) already prefilters the sky. [Water reflections](island/planar-reflection.js) own a 384 × 216 target and refresh logic. The earlier R39–R46 constraints continue to govern the shipping path. New full-screen experiments belong in an isolated comparison with a separate architecture decision before adoption.

| Parallel experiment | What to change in isolation | Reject when |
|---|---|---|
| Island and interior light | Compare a sky-aligned HDRI with the existing filtered environment. Limit the outdoor contribution in a roofed room. Test window-facing bounce separately from flashlights and local lamps. Preserve the painterly sky and dark adaptation cues. | A closed room receives open sky, corners turn gray, or a nearby infected silhouette becomes readable through a wall. |
| Surface coverage | Inventory terrain, masonry, rust, wet asphalt, wood, cloth, glass, trees, pickup weapons, held weapons, hands and all infected LODs. Add restrained normals and roughness at a plausible scale. Respect [console materials](island/retro-materials.js) and the separate skinned infected path. Preserve the small atlas language and inspect an actual close-up before a skin change. | Wet cloth looks like metal, a weapon merges into the floor, mip transitions shimmer, a horde creates one new material per actor or the island loses its distinctive shapes. |
| Contact and fog | Extend [contact receivers](island/contact-shadow.js) across feet, props and doorway transitions, with a simpler distant group response. Tie the near range to actual support height. Fog only the appropriate depth and medium. | Projected feet float over steps, fog enters a sealed room, a muzzle reveals a horde through cover or a pickup cue stays after exit. |
| Reflections and highlight control | Keep the bounded water reflection and its invalidation on plane changes. Blend toward filtered environment as roughness rises. Compare one view-dependent wet street highlight instead of another scene draw. Keep one ACES transform. Try small material-local lamp halos as the low-cost bloom comparison. | A reflection shows a culled enemy, a doorway flashes white, the reflected sun drifts or the planar pass invalidates every frame. |
| Temporal AA, bloom and velocity blur study | Keep the existing forward path as control. Test mip stability and specular filtering there. In a separate opt-in prototype measure true linear bloom, then a velocity-aware temporal resolve, then optional short background blur. Test both depth encodings, skinned motion and horde LOD changes. Preserve unfiltered weapon, reticle, pickups and threats. | History follows blood or a dead actor, damage and hit cues smear, or the experiment violates the forward-path budget. Keep it out of the runtime if it fails. |

**Proof.** Replay one fixed route from sunlit street into a shop, pick up and swap a weapon, fire beside a lamp, exit through the doorway and turn toward reflective water. Repeat day and night with 128 and 256 infected, plus a sparse control. Separate AI, animation, submission, shader warm-up and GPU time. Check [crowds](tests/blackwater-crowd.test.mjs), [skin shadows](tests/blackwater-skin-shadow.test.mjs), [environment](tests/island-environment-performance.test.mjs) and the [city performance route](tests/island-city-performance-browser.mjs). Keep the existing GTX 1650 ceiling of 0.30 ms added GPU cost per iteration. Measure cumulative cost too. Keep spawn decisions, detection, pickup distance, damage, hit timing and co-op state identical.

### Shared rendering checks

Every visible object gets an explicit treatment, including instanced and skinned meshes, LODs, sky, glass, foliage, decals, particles and overlays. Record mesh class, shader or material, color and data spaces, direct and indirect light, cast and receive flags, contact receiver, reflection source, fog response, motion history, fallback and responsible owner. Check every level and quality tier. Report unclassified surfaces and visual exceptions. A reticle needs stable display color. A road needs a scale and a roughness response.

- **Image-based light and PBR.** Use a licensed or original high dynamic range panorama, orient the key and prevent a second solar contribution. Keep scene lighting linear. Decode color textures appropriately and keep normals, roughness, metalness and occlusion as data. Check tangent direction, UV density, mip behavior, material sharing and roughness scalar multiplication. Prefilter radiance once per lighting change. Check diffuse and chrome reference objects at fixed exposure. [Three.js material contract](https://threejs.org/docs/pages/MeshStandardMaterial.html) and [environment filtering and disposal](https://threejs.org/docs/pages/PMREMGenerator.html).
- **Depth, reflections and finishing.** Check receiver bias and penumbra in motion. Couple atmospheric color to the actual horizon. Use roughness and view angle to govern specular response. A distant probe cannot reproduce near-field parallax. A planar reflection needs a suitable plane. Any tested screen-space reflection must fall back cleanly off screen. Keep optical effects in linear light, apply tone mapping and output transfer once, and composite crisp display UI. [Three.js reflected scenes](https://threejs.org/docs/pages/Reflector.html), [bloom](https://threejs.org/docs/pages/UnrealBloomPass.html) and [output conversion](https://threejs.org/docs/pages/OutputPass.html).
- **Motion.** Before temporal AA, inspect signed per-pixel velocity. Use previous and current camera and object transforms, with a defined jitter convention, previous skinning and instance identity. Reject history on depth mismatch, disocclusion, transparency changes and invalid motion. Clamp history against its neighborhood. Clear on cuts, resize, large resolution changes, respawn, teleports and restoration. Keep jitter out of game logic. Test capped, depth-aware velocity blur independently, subtract projection jitter, disable on invalid history, respect reduced motion and keep a player switch. [Temporal resolve inputs](https://threejs.org/docs/pages/TRAANode.html) illustrate the data required. Verify compatibility with the pinned engine before selecting an implementation. [GPU Gems motion vectors](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect) explain the camera component.
- **Performance and rollback.** Use parallel owners for materials, lighting, temporal experiments and replay checks. Keep one integrator for the renderer. Pin the build, camera, seed, device, renderer, resolution, preset and exposure. Profile an unchanged run twice to measure normal variation. Compare one switch at a time and repeat with all accepted changes together. Record cold time to control, first-use worst frame, warmed median, p95, p99, missed frames, GPU timing when available, draw calls, texture and render target bytes and three restarts. Separate hardware results from emulation. At 60 Hz there are 16.67 ms for the whole frame. Preserve stricter project limits. On constrained hardware remove optional blur and extra reflection updates first, retain coherent lighting and contact, then use the existing AA fallback. Do not compensate by lowering simulation frequency or hiding an object.
- **Decision.** Require normal-speed uncut motion, the worst adjacent frames, one unseen angle, HUD readability and gameplay replay parity. Preserve inputs, collision, fixed ticks, camera controls and network authority. Record the build hash, measured change and the smallest reversible flag. Retain only the accepted production resources with the game. Keep comparisons and rejected assets outside the release. No pass is accepted by this document.

---

## Earlier planning record

Synthesized from two independent Gemini planning drafts — `gemini-4-neon` ([full draft](.codex-temp/gemini-neon-plan/reply.md), 526 lines) and `gemini-4-hydrogen` ([full draft](.codex-temp/gemini-hydrogen-plan/reply.md), 266 lines) — which **converged on identical architecture independently**. Both were fed the project handoff methodology, the Hydrogen frame critique, the full ship inventory R15–R38, and the renderer constraints. Implementation by swe-2.1 with instabox A/B validation per iteration.

## Governing constraints (every iteration)

- Forward WebGL renderer, no composer: no SSAO/bloom/SSR/TAA passes, ever. ACES + sRGB, `antialias:false` is identity.
- ≤ 0.30 ms added GPU per iteration on GTX 1650; total worst-case cumulative delta ~+0.40–0.64 ms (12.0 → ~12.4–12.6 ms city median).
- One iteration = one attributable change set = one commit, independently revertable (each design names its kill flag).
- Painterly identity: big calm masses + medium structural variation + sparse fine detail. Never uniform noise at one frequency. High-frequency detail distance-fades (temporal stability).
- Matched-view A/B on the instabox harness before shipping; visual judgment decides, numeric region deltas are directional evidence only.

## Architecture decisions (both models converged)

1. **Contact grounding = hybrid two-tier.** (A) One instanced `sdRoundedBox` decal draw call darkens the *receiving surface* under rectangular props (radial gradients can't do rectangles — corners float); (B) a per-material local-Y base damp/AO skirt darkens the *prop's own bottom rim* — neither half alone seals the seam. Cap: stacked upper crates get tier-B only.
2. **Retire the `lampPools` decal system; inject analytical lamp lighting into the ground shaders.** Decals can only brighten diffuse albedo additively — wet asphalt needs a view-directed GGX specular streak, which only a real lighting term in `<lights_fragment_end>` can produce. Confirmed codebase fact: existing pools cover only the city street grid (`x=400+col*76`) — harbor lamps have nothing at all.
3. **CUT: scene-color refraction / underwater caustics** (needs a scene copy pass >1.2 ms — violates the no-composer rule) and **real-time shadow-mapped lamps** (+2.5–4 ms — blows the budget). Beer-Lambert + analytic cones achieve the reads in forward rendering.
4. **Zombie figures are a verification GATE, not a rewrite.** No shader edits until close-up captures prove an actual defect.
5. **Scope cap on wood grain/herringbone**: no fine procedural grain (aliasing shimmer under `antialias:false`); no heightfield re-tessellation or triplanar terrain lookups (>0.8 ms). Macro/medium values only; analytic band-limiting for the periodic terms.

## Iteration sequence (visual impact × screen frequency)

| Iter | Target | Est. cost | Validation poses |
|---|---|---|---|
| **R39** | Viewmodel material separation: vertex-baked cavity AO + edge convexity (`aVmMeta`, CPU-baked once), gunmetal edge wear, cloth fold roughness + wet porosity darkening, rain-film roughness collapse + streak normals, view-space cool rim micro-rig scaled by ambient | +0.08–0.12 ms | spawn, civic, forest, waterfront |
| **R40** | Water Beer-Lambert depth absorption (heightfield packed into one `DataTexture`, no depth prepass), Schlick fresnel reflection mix (F0≈0.02), shoreline foam band 0.08–0.65 m animated, alpha fade depth<0.08 erases the jagged seam, instanced piling foam collars vertex-locked to the same swell function | +0.18–0.25 ms (water views only) | waterfront, keeper, island, spawn-road |
| **R41** | Analytic streetlamp pools: 12 nearest lamps packed into shared uniforms, windowed inverse-square falloff `(1-(d/r)^4)²/(d²+1)`, downward cone mask, warm diffuse pool + wet GGX specular streak elongated by wet-mask ripple normals. Retire decals after audit | ~+0.10–0.14 ms net | civic, oldtown, spawn-road, waterfront |
| **R42** | Hybrid contact grounding per architecture decision 1. `contactShadow()` helper already exists (proven on vehicles/generator) — extend into the instanced SDF system; per-instance `(halfW, halfL, cornerRadius, strength)`; fog-matched decal tint; base-skirt `applyBaseGrounding` onBeforeCompile helper | +0.12–0.16 ms | waterfront, keeper, civic, generator |
| **R43** | Zombie verification gate: add `zombie-closeup-day` + `zombie-closeup-lamp` capture poses, audit silhouette/banded-spec/rim/texture filtering against TF2-style illustrative shading criteria. Conditional `stylizeModel` calibration only if defects proven | 0.00–0.03 ms | zombie-closeup ×2 |
| **R44** | Directional rust: anisotropic gravity-aligned drip streaks anchored at seams/ridges replacing isotropic blotch noise; blend with isotropic pitting on top faces (`abs(N.y)>0.7`); rust keeps roughness 0.9/metalness 0 coupling | +0.02–0.05 ms | generator, waterfront, civic |
| **R45** | Keeper stilt house: plank-course tonal modulation (quantized plank index hash, `fwidth` anti-alias filtered), tide-line damp + algae stain 0–1.4 m above water, boardwalk fascia geometry strip (merged, 0 extra draw calls) + plank-end variation. NO fine wood grain | +0.04–0.06 ms | keeper, waterfront |
| **R46** | Herringbone residual kill: replace periodic `sin(vGround.y*0.65)` strata with domain-warped aperiodic 1D value noise + analytic `fwidth` Nyquist band-limiting (IQ box-filtered sine), dual distance fade 45–125 m | +0.01–0.03 ms | forest, island, spawn-road |

Ordering rationale: viewmodel first (100% of frames), then water (huge screen area in coastal gameplay), lamps (the wet-city night read), contact grounding (cross-scene), then verification/ refinements. R40/R41/R42 all touch ground/water shaders — sequenced separately to keep attribution clean per the methodology.

## Consolidated source list (what each technique rests on)

- **PBR material separation, GGX specular, AO formulations** — Google Filament PBR docs §4.8/§4.11/§5.x: https://google.github.io/filament/Filament.html
- **PBR theory fundamentals** — LearnOpenGL: https://learnopengl.com/PBR/Theory
- **Wet-surface porosity darkening, windowed light falloff, specular occlusion (Lagarde)** — Lagarde & de Rousiers, *Moving Frostbite to PBR 3.0*, SIGGRAPH 2014
- **Fresnel approximation** — Schlick (1994), *An Inexpensive BRDF Model for Physically-Based Rendering*, CGF 13(3)
- **Water surface construction** — GPU Gems Ch. 1 (Finch, Cyan Worlds): https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
- **Beer-Lambert transmittance / depth absorption** — pbr-book.org + Catlike Coding *Looking Through Water*
- **Rounded-box SDF decals** — Inigo Quilez, 2D distance functions: https://iquilezles.org/articles/distfunctions2d/
- **Analytic filtering of procedural patterns (herringbone kill, plank anti-aliasing)** — Inigo Quilez, *Filtering Procedurals*: https://iquilezles.org/articles/filterableprocedurals/
- **Stylized entity shading criteria (R43 audit)** — Mitchell et al., *Illustrative Rendering in Team Fortress 2*, NPAR 2007
- **Color pipeline discipline** — three.js color management: https://threejs.org/manual/en/color-management.html
- **Project methodology** — `threejs-rendering-quality-handoff.md` (LanternTown contact hierarchy, Rewind region-compare workflow, false-positive discipline)
- **Frame critique driving the backlog** — `.codex-temp/gemini-hydrogen-r38/reply.md`

## Validation & budget gates

1. Full 9-pose SwiftShader baseline refresh before R39 (plus 2 new zombie poses so R43 evidence exists early).
2. GPU frame checkpoints after R40, R41, R42 on the local machine **when it recovers** — city median must stay ≤ 12.6 ms. If machine stays loaded, document analytic justification instead per established practice.
3. After R42 lands: second Hydrogen/Neon paid frame review of fresh captures (closes the outer critique loop; ~sub-cent per call).
4. Every iteration: visual pass/fail criteria named in the drafts are the acceptance tests; fail = iterate or revert, never ship-and-forget.
