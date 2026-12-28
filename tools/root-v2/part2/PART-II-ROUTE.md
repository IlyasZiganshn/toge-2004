# Part II: authored control-course topology

This isolated continuation targets the exact fuel-only c003 blob. It creates
a graph from the existing native road geometry, rather than generating a new
road or drawing a fictitious real-world map. The driving camera and vehicle
remain on the unchanged original physics and scenery.

- Main path: seed 2004, normal profile, 0–2048 m chainage, nominal left lane.
- Existing paved lay-by: graph junctions at 207 m and 241 m, parking destination
  at 224 m, lateral offset -5.35 m. Access is via actual original pavement
  widened in c003 between 192 and 256 m, behind the original rails.
- Choose the course map in the normal pause menu, select a destination and
  set route. Resume/free/endless continues ordinary driving. The distance
  and instruction are recalculated from actual vehicle position, and reaching
  the parking target requires stopping inside its bounds. The current build
  cannot turn the car around; a target behind the player is indicated as a
  reverse return, not as a fabricated navigation maneuver.
- Outside the first control corridor, or in a different seed/profile/event,
  this authored atlas is unavailable. Other seeds and later 2048 m shuffled
  feature sectors are not connected geographic roads.

## Provenance

The native route is fictional. No external roadway dataset is added by this
step, and no modern map is represented as historical 2004 geography. The
existing measured surrounding terrain is contextual: Copernicus 30 m DSM
(2011–2018-era surface shapes, not a surveyed centreline), and WorldCover 2021
used only for land-cover site filtering.

The existing credits in the frozen resource manifest remain authoritative:
`root-v2-10/credits/haruna-geo-roadside-source.json`,
`root-v2-10/credits/haruna-geo-siting.json`, and
`root-v2-10/models/gunma/Haruna-terrain-provenance.txt`.

Copernicus data [registry and license](https://registry.opendata.aws/copernicus-dem/);
conditions [Copernicus DEM description](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM).
Inherited attribution: produced using Copernicus WorldDEM-30 © DLR e.V.
2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under
COPERNICUS by the European Union and ESA; all rights reserved.

[ESA WorldCover 2021 data access](https://esa-worldcover.org/en/data-access)
and [dataset DOI](https://doi.org/10.5281/zenodo.7254221), CC BY 4.0.
© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data
(2021) processed by ESA WorldCover consortium.

## Native geometry and connectivity test

```sh
python3 -B tools/root-v2/part2/test_astra_part2_route.py qa/production/assets/game-fuel-c003c01f750f6ebb.js
```

The test extracts the actual compiled road point/angle function, original
road-surface classification, clearance function and entire AE86 body/wheel
collision hull. It checks that the two endpoints are the same graph vertices
as the main path, every edge is measured and follows neighboring points, all
nine destinations are reachable, both directions approach the lay-by using
connected edges, and reaching parking requires stopping. At 69 sample
stations, each with three steering angles, the actual native body clearance
was at least 1.016 m and all four wheel centers were on native pavement.
Measured path length was 2050.19 m main and 38.84 m access, max branch grade
7.13% and max heading change relative to the road 23.33 degrees.

This is geometry/connectivity evidence, not a real-driver/browser completion
claim, a 1,000 km regional map, invisible streaming verification, or full Part
II acceptance. Further world expansion requires connected, verified roads,
authorable junctions and historical/physical evidence. The actual preview and
browser playability are separate QA gates.
