# Blackwater realism review

## Scene plan

The integration owner keeps matched cameras and the release build. Three Sol 6.2 workers can edit in parallel with separate ownership of furnishings, first-person models and effects, and outdoor geometry. The integration owner handles shared lighting, rain, combined verification and publishing.

| Scene | What to change | What would reject the change |
| --- | --- | --- |
| Mariner’s Rest, uphill from spawn | Separate blue skylight from warmer direct light. Preserve directional shadows through the material pass. | A wet road that reads as a mirror, lost sight contrast, or foliage that turns black in shade |
| Arrival house, looking toward the evacuation board | Shape room light with the shell openings and keep rain outside the walls. | A drop crosses the board, the floor glows through a wall, or the cases disappear in shadow |
| Alder General Store, inside and at the ramp | Ground furniture with contact shadows. Add window reveals, floor detail and believable planters. | Shadows float over rugs, wood flickers in motion, or foliage blocks the entry |
| Camp bench and a full pack | Test both approach directions, crafting, taking a partial stack and reloading. | A blocked prompt, an accidental discard or a missing remainder |
| Carbine and alternate firearms | Keep the muzzle effect on the animated socket and let the gas dissipate. Inspect both sleeves during reload. | The flash stays on screen, hides the sight after recoil or detaches from the barrel |

## Integration

1. Capture the same camera and time before and after. Use the actual game renderer and keep the HUD outside the grade.
2. Test geometry bounds, interaction reach, save state, draw batching, shader compilation and effect lifetime. Check the combined build for changes outside the assigned files.
3. Measure combat separately from the visual captures. Use the same hardware, resolution, enemy count and input sequence. Report the share of frames under 16.67 ms alongside average FPS and the 95th percentile frame time.
4. Verify the main revision, Worker route, recovery version and dry run. Compare served module hashes to the tested build after publishing.

## Lighting limits

The room shader estimates skylight from the closest shell and its window spacing. It does not trace rays through partitions. The next comparison should include adjoining storefronts and tall lobbies. Keep the existing HDR output path and check window highlights before adding any exposure adaptation.
