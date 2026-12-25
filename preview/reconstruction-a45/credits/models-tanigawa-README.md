# Tanigawa terrain and crowns

The watershed is an original, seeded fictional Gunma environment: no surveyed real-world Gunma coordinates, copied Pioneer assets, or height-map reproductions are claimed. Near ground and flora roots use the same live route deformation. Distant ground is welded to both outer banks, and its rock and canopy roots sample the actual ground triangles.

The six tree and tree-group studies are original procedural Blender geometry. The included Cycles setup is in bake_trees.py and uses project-owned botanical prototypes. Run Blender in background from project root with that script, then convert-plate.py for the runtime UV plate. The transparent PNG is an intermediate, not needed to run the game.

Rock Face 04 surface from Poly Haven (Dimitrios Savva), and Rock Face 02 rock model (Dario Barresi and Rico Cilliers), are CC0. Their original URLs and separate roles are documented in the two license manifests. get-rock.py / get-face.py retrieve originals for asset production; neither the game nor its normal build needs those downloads. prepare-face.py and pack-face.mjs create two mesh LODs from the scanned form, preserving original UVs. These are scan-based rock materials, not Japanese site-specific geological evidence.

The runtime and portable launcher ship all required bytes. No web requests for third-party textures.
