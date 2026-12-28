# World 06 · native road network

A source-pinned addition to the separate Haruna region, not a rewrite of the car. The date and source limits belong to the [geodata record](../geo/DATA-LICENCES.md). The physical loop uses the numbered-road detour east of the lake. It **does not** treat the driveway as a through route or the northern World 05 test cap as the historical junction.

- The existing five centreline arrays remain in their original order. For topology only, the north arm is split at its real interior OSM node, while the original arm and station coordinates remain available to old checkpoint poses. Six centreline records, seven topological segments, seven topological vertices, one independent cycle. One added unique centreline: 4,850.156 m. Its cycle with the existing east and west legs totals 6,884.102 m; total unique road 12,019.518 m.
- At the western junction the turning apron uses 19 indices from the existing **outer rail**, and uses all five first cross-section indices from the new road. No old through-road triangle is removed or moved. The old hardline is opened locally. Real contact still crosses the original gravel shoulder, not an invisible curb.
- At the eastern connection the five existing old road-end indices are the new road's endpoint, in reverse order. The last 24 metres of new strip blend their width and tangent to the old endpoint. The cap is no longer an invisible stop.
- At the sharpest mapped corner two historic ways meet at about 141°. An unconstrained offset strip there folds back on itself. A single graded turning pad replaces the local overlapping strip, preserving the mapped apex and both exact section rings. Surface widths, marking and the apron are **modelled**; neither exact survey dimensions nor 2004 traffic rules are asserted.
- Numerical peak of the new modelled surface: 16.5123% on a gravel-shoulder triangle approximately 3.52 m from centreline at new station 2257.69 m (source centreline slope there approximately 9.677%). The separate 140.63° turning pad spans stations 3871.03–3916.54 m. These are model measurements, not claims about the real road.
- The World 05 save key, input loop, native solver, vehicle models, bridge and original lake remain. Extension tiles are split at all old terrain grid boundaries instead of regridding the old surface. Ecology distance tests preserve the previous footprint while its actual contact exclusions also include new pavement.
- No map/menu branch selection, forced teleport or pose correction. There is no new driving mechanic. No frame-rate or live human visual claim.

## Reproduction

After a verified full build, from the root of the checkout:

```sh
RT=tools/root-v2/part2/haruna-world06/runtime
node "$RT/check-geometry.mjs" "$WORLD05_ASSETS" "$WORLD06_ASSETS"
for direction in clockwise counterclockwise northToShore shoreToNorth southToShore shoreToSouth turnForward turnReverse cornerForward cornerReverse; do
  node "$RT/check-circuit-drive.mjs" "$WORLD06_ASSETS" "$direction" || break
done
```

Each driving test instantiates the actual compiled AE86, places the initial pose **once**, then supplies normal gas, brake and rack inputs only. The test checks four tyre coordinates and body footprint at **every** step. Minimum simulated load can be zero; the geometric coverage count is not a claim that every wheel carries load at all times. Repeated travelled distances are QA evidence only, never new map kilometres. The geometry test independently verifies all old indexed faces/attributes, projected overlap, interior height and normal, all joins, whole-network footprint and single connected component. It does not estimate real-world surveying accuracy.
