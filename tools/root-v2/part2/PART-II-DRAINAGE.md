# Native control-course cross-drains (§8/9/12)

Two original visual engineering assemblies at the existing storm-grate
stations 364 m and 860 m of the authored Haruna control course. These are
generic metric reinforced-concrete road drainage structures, not
measurements or photographs of two named real-world culverts in 2004.
Each connects beneath an existing uphill gutter/grate to a hollow round
440 mm nominal inner-diameter pipe, annular headwall and downhill cast
chute. The pipe is geometrically below the carriageway; the exposed
outlet is fitted to the native adaptive terrain. Inlet excavation and
full fluid simulation are deliberately not included. Wet chute film
uses the existing rain-channel material and rain visibility.

The original meshes are generated in `astra-part2-drainage.mjs`.
Existing concrete and water PBR materials are retained (inherit original
project and scan attribution, no new textures, photos, music or external
runtime dependencies). Only two authored source-course sites are
enabled, no arbitrary repetitions in endless segments. Road surface,
collision functions, route and terrain triangles are untouched.
The new meshes are members of the native road-cell lifecycle.

Run `python -B tools/root-v2/part2/test_astra_part2_drainage.py qa/production/assets/game-fuel-c003c01f750f6ebb.js`.
The test extracts actual native coordinate/ground functions, checks the
two sites' existing grate stations, pipe drop and cover, chute gradient
and terrain clearance, finite vertices and UVs, and nondegenerate
triangles. Browser appearance and site-specific historical verification
remain separate acceptance gates.
