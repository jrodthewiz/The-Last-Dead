# Blackwater study · December 12, 2026

## Round 3 · Last Ferry

[Watch the chase](http://127.0.0.1:57138/blackwater-study.html?watch=1#GG) or [compare GG against DE](http://127.0.0.1:57138/blackwater-study.html#GG). If the server is closed, run [Blackwater Study.cmd](Blackwater%20Study.cmd). G pairs the Last Ferry street with Broken Rush, built from the earlier D lighting and E motion. This standalone study predates the playable update. The capture links below reference local QA output and are available only on the capture machine.

Press **Space** in the chase to pause. **Esc** restores the study and the pose you left. Enable **Sound** in the study before entering the chase for rain and distance-filtered footsteps. **Compare DE** switches to the earlier favorite. Select **Restore GG** to return. Saving records the pair in the browser.

![The approaching figure and its wet street reflection](output/playwright/blackwater-hill-study/last-approach.jpg)

Inspect the [reach](output/playwright/blackwater-hill-study/last-reach.jpg), [side view](output/playwright/blackwater-hill-study/last-side.jpg) and [portrait layout](output/playwright/blackwater-hill-study/last-mobile.jpg). Compare [GG](output/playwright/blackwater-hill-study/last-GG.jpg) and [DE](output/playwright/blackwater-hill-study/last-DE.jpg) at 36.5% of their respective loops.

### What changed

- G renders the moving skinned exterior into a separate reflection texture over a cached street. Rain rings, foot impacts and road texture distort both. Refreshing the skeleton before the mirror pass fixed a one-pose delay during seeks.
- The camera lifts the overhead cable clear of the head in the close view. A sagging awning moves in the wind above the pharmacy. A case lies open across the curb from the ferry notice.
- The new gait uses sampled sole heights, toe travel during stance and a delayed reach. At the tested right-foot plant, maximum horizontal travel fell from 155 mm in E to 11 mm in G. Left-foot travel stayed at 12 mm. Flight is retained.

### AAA Judge

**Premium-indie gap**, stylized coastal horror, medium confidence. Conditional capture validity. Edge rendered the WebGL study at 1280 × 715. The camera height and upper-body pose differ between rounds. The comparison shows the complete direction and cannot isolate a single lighting change.

| GG still | Score | Visible evidence |
| --- | --- | --- |
| D1 Light | 3 | The canopy and brick receive warm light, but the inner shop lacks bounce. |
| D2 Exposure | 3 | Detail survives on the coat. The brightest strip of wet road on the left competes with the face. |
| D3 Depth | 4 | The gantry and water tower sit in separate layers behind the van. |
| D4 Materials | 3 | Broken reflections describe the asphalt. Luggage surfaces remain plain. |
| D5 Reflections | 4 | The approach frame shows the figure below the planted foot and its cast shadow traveling to the right. |
| D6 Geometry | 3 | The open case, posts and rails still have sharp straight edges. |
| D7 Character | 3 | The fingers separate clearly in the reach. The folded rear leg nearly disappears head-on. |
| D8 Environment | 4 | The sailing notice, case and scattered tickets connect the entrance to the street. |
| D9 Effects | 3 | Rain reads against the facade and the road shows local rings. |
| D10 Composition | 4 | The silhouette clears the wire and leaves the pharmacy readable. |

The main visible limit is D7. Test a slight diagonal approach to separate the rear boot from the thigh. Then soften the case edges and add wear where handles meet the lid. The 480 × 270 figure reflection uses simplified shading. The cached street does not reflect the moving cloth every frame.

### Checks

Run `node --test tests/blackwater-study-motion.test.mjs` to repeat the pose, travel and ground-contact tests. All three passed. The exterior scan checked 96 phases. The lowest sampled vertices stayed about 1 mm above the pavement. This is a flat-road preview with authored travel.

Edge returned 978 opaque reflection pixels at 74% of the approach after seeks through 86% and 50%, and zero with the actor hidden. Sound initialization and mute, approach playback, three-quarter inspection, theatre mode, restore and a 390 × 844 portrait layout ran without browser errors. Audio balance was not assessed by ear. Stills do not establish motion quality or sustained gameplay performance. Earlier rounds below describe the controls and limitations at the time of each review.

## Round 2 · Last boat

Open [the live study](http://127.0.0.1:57138/blackwater-study.html#DE) or run [Blackwater Study.cmd](Blackwater%20Study.cmd). D, E and F extend the original four choices. The first letter sets the street and the second sets the chase. Pause and scrub, then use Compare B to switch to the first round's Storm Squall and restore your pairing at the same phase. Save pairing writes to the local browser and URL. No choice changes a game save.

| Pair | Direction | What to look for |
| --- | --- | --- |
| [DD](http://127.0.0.1:57138/blackwater-study.html#DD) | Sodium Undertow · Dragging Limp | The light beside the shutter catches the ferry notice. The figure leans into one step with its right arm trailing. |
| [EE](http://127.0.0.1:57138/blackwater-study.html#EE) | Copper Fever · Feral Twitch | Mint lamps cut through copper haze. Watch for a sharp head turn and a reaching hand. |
| [FF](http://127.0.0.1:57138/blackwater-study.html#FF) | Pale Alarm · Swaying Drift | A red lamp marks the pharmacy in sea fog. Compare the slower shoulder and head movement. |
| [DE](http://127.0.0.1:57138/blackwater-study.html#DE) | Suggested combination | Click Approach for four cycles of forward travel. The chase restarts at the far end. Use ¾ view to examine a single stride from an angle. |

Gemini supplied the palette, weather and motion directions through the local Google AI CLI free tier. Only a text description went to Gemini. The local study renders the existing district and v07 rig using Three.js. The scene, rain, lamp fittings, reflective road, ferry notice, debris, gait shaping and controls are implemented in the study modules. The main game and public build are unchanged.

### AAA Judge · matched stills

Local evidence from the study is in [the capture folder](output/playwright/blackwater-hill-study/). The seven JPEGs occupy 1.74 MiB and stay outside version control.

| First round · BB | Second round · DD |
| --- | --- |
| ![Storm Squall](output/playwright/blackwater-hill-study/BB.jpg) | ![Sodium Undertow](output/playwright/blackwater-hill-study/DD.jpg) |
| **Copper Fever · EE** | **Pale Alarm · FF** |
| ![Copper Fever](output/playwright/blackwater-hill-study/EE.jpg) | ![Pale Alarm](output/playwright/blackwater-hill-study/FF.jpg) |

Inspect the [approach at 74%](output/playwright/blackwater-hill-study/approach-DE.jpg), [planted stride](output/playwright/blackwater-hill-study/three-quarter-DD.jpg) and [airborne stride](output/playwright/blackwater-hill-study/three-quarter-DE.jpg). These three views use different poses.

**Premium-indie gap** for stylized coastal horror. Medium confidence, conditional validity. The frames show an isolated staging camera in Edge, WebGL on a GTX 1650, 1280 × 715 canvas, JPEG, native drawing dimensions, chase phase 31.5%. The first-round control below was recaptured at the same size. This view lacks the game's HUD and shipping WebGPU processing.

| Dimension | BB | DD | EE | FF |
| --- | --- | --- | --- | --- |
| D1 Lighting | 2 | 3 | 3 | 3 |
| D2 Exposure | 3 | 3 | 3 | 3 |
| D3 Atmosphere | 3 | 4 | 4 | 3 |
| D4 Materials | 2 | 3 | 3 | 3 |
| D5 Shadows and reflections | 2 | 3 | 3 | 3 |
| D6 Geometry | 2 | 3 | 3 | 3 |
| D7 Character | 3 | 3 | 3 | 3 |
| D8 Environment | 2 | 4 | 4 | 3 |
| D9 Visible effects | n/a | 3 | 3 | 3 |
| D10 Composition | 3 | 3 | 3 | 3 |

**Decisive tells.** In BB the pharmacy side is a flat slab and the road has a single crisp white dash. DD resolves the side into a lit service shutter, trolley, cases and final sailing notice. Rain breaks up the warm reflection across the right lane. The water tower and gantry stay distinct on the left. EE gives the hand a strong outline but the orange road competes for attention. FF silhouettes the head well and loses the gantry first. D5 caps the result. The standing figure casts a shadow yet the puddles only reflect the static street.

**What changed after inspection**

1. The first reflective pass looked like glass. Broken coverage, aggregate, finer distortion and worn paint now interrupt long reflected edges.
2. Sampling 16 positions revealed roughly 1–4 cm of space beneath the boots during the loaded part of the original stride. The new gaits adjust the root height and place a soft contact shadow under each boot. Flight intervals remain.
3. The first upper-body pass raised an elbow beside the head. The current pass guides the arm segments separately and keeps the captured twist. A 96-phase check per new motion found finite joint transforms, no drift across 60 repeated evaluations of one pose and a maximum loop seam under 1e-12 in the sampled matrices.

**Remaining checks in order of impact**

1. D5 · For the wet area below the legs, composite a moving character reflection over the cached street. Compare a mid-distance approach against the current shadow alone.
2. D10 · The overhead wire crosses the head at some phases. Try a lower wire sag or change the actor's lane while keeping the shop sign in frame.
3. D6 · The sharp edges around the right-hand luggage and the square fascia need bevels to catch grazing light.

Stills cannot prove cadence, input feel, stability or frame rate. Use Approach for travel and the in-place view for a repeatable pose. These clips use authored stride travel and have no gameplay collision, foot locking or terrain IK. The short browser sample does not establish sustained performance.

### Verification

- Edge exercised Compare B and restore at phase 31.5%, mixed-pair saving, visibility, scrubbing and the mutually exclusive approach and three-quarter views without console errors. The layout fit both 1280 × 880 and 390 × 844 viewports.
- A short sample of 21 animation frame intervals during the approach ranged from 14 to 28 ms. This was a desktop headless preview.
- A follow-up check of the sampled sole vertices at 37.5% and 43.75% of the cycle found contact within 4 mm of road height. Across 96 phases, the deepest sampled sole penetration was 9 mm for each new gait. This is an approximate contact adjustment.

## Round 1

Open Blackwater Study.cmd. Choose map first and motion second. Save pairing records the two characters in this browser and the URL. Keep the code for the next round. A new port has separate browser storage.

Gemini supplied numeric directions through the Google AI CLI free tier. The scene uses the existing Blackwater district and Ash Witness v07 chase in place. 0 uses the review lighting values and original clip timing on the same study stage. All four share the revised road, material response and camera. This is an isolated WebGL study without the shipping WebGPU post-processing pipeline.

## AAA Judge · matched stills

**Prototype look** for stylized, gritty horror. Medium confidence, conditional validity. Edge on GTX 1650, fixed camera, 820 × 422 canvas area, phase 31.5%, JPEG review. The first pass showed an overbright face and a featureless road. The second reduced self-illumination and added curbs, paving and lane paint. D4 still caps all four. A broad area of asphalt below the pharmacy reads as one uniform color.

| Dimension | 0 | A | B | C |
| --- | --- | --- | --- | --- |
| D1 Lighting | 2 | 3 | 3 | 2 |
| D2 Exposure | 3 | 3 | 3 | 3 |
| D3 Depth | 2 | 3 | 4 | 3 |
| D4 Materials | 2 | 2 | 2 | 2 |
| D5 Shadows | 3 | 3 | 3 | 3 |
| D6 Geometry | 2 | 2 | 2 | 2 |
| D7 Character | 3 | 3 | 3 | 3 |
| D8 Environment | 3 | 3 | 3 | 2 |
| D9 Effects | n/a | n/a | n/a | n/a |
| D10 Composition | 3 | 3 | 3 | 3 |

0 leaves the distant gantry as sharp as the van. A keeps a trace of the water tower, with orange light spilling across the whole road. B separates the pale face from the blue street and retains the pharmacy sign and several rows of windows. C loses the distant storefronts earliest. In every view the bent arms and dark eye sockets read clearly, the shadow meets the planted foot, and the right storefront has an uninterrupted blank panel with sharp rectangular edges. Ambient shade there remains nearly uniform.

## Next comparison

1. D4 and D1. Break up the road with patched aggregate and muted wheel tracks. Keep the van and skin tones distinct from the sky color.
2. D6 and D8. Recess the blank bay beside the pharmacy and give its sill a contact shadow so the wall gains depth.
3. D7. Compare the selected chase with smaller neck offsets at the same phase. Check foot sliding with actual forward travel and inspect shoulder motion over several strides.

The stills cannot establish cadence, playability, temporal artifacts or performance. Judge rhythm in the live loop. Confirm movement and frame times in gameplay before promotion. Keep the chosen pair as the control for the next set.
