# LICENSES

Права на авторский код и 3D-модели не передаются по открытой лицензии автоматически. Для распространения сборки сохраняйте файлы уведомлений в dist.

- Three.js, Three.js Authors, https://github.com/mrdoob/three.js - MIT, public/three.txt.
- idb-keyval, Jake Archibald, https://github.com/jakearchibald/idb-keyval - Apache 2.0, public/idb.txt.
- meshoptimizer, Arseny Kapoulkine, https://github.com/zeux/meshoptimizer - MIT, public/meshoptimizer.txt.
- Шрифты - ASSET_REGISTRY.md, public/zen.txt и public/barlow.txt.
- Фотограмметрические PBR-текстуры (Poly Haven, CC0 1.0 Public Domain) - полный перечень авторов и правок в ASSET_REGISTRY.md и public/textures/manifest.json.
- Снимки референса предназначены только для локального анализа. Исключены из dist и архива.

Ishi Cut: Mossy Stone Wall by Amal Kumar (Poly Haven, CC0 1.0), https://polyhaven.com/a/mossy_stone_wall . Derivative albedo/normal/ORM/height textures; origin and conversion record: models/surface/ishi-provenance.json.

Kaidō timber base/normal/roughness: Wood Planks, Amal Kumar, Poly Haven, CC0. https://polyhaven.com/a/wood_planks — exact source files in models/kaido/wood-license.json. Shapes and signage were authored independently; no Pioneer assets used. Atlas kanji/Latin rendered from Noto Sans/Serif CJK (SIL Open Font License); fonts not newly embedded in the model.

### Tanigawa natural stone
Poly Haven Rock Face 04 (Dimitrios Savva) and Rock Face 02 (Dario Barresi, Rico Cilliers): CC0, https://polyhaven.com/license . Individual source links and credits are included under models/tanigawa/. Neither source is evidence that the scan was taken in Gunma.

# VIII · Physical Field Recordings

1. Adam Vrtílka, [SR20DET 200SX S13 - Straight pipe sound](https://www.youtube.com/watch?v=QF3N_McYdwk). [Wikimedia Commons copy](https://commons.wikimedia.org/?curid=202319281); [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Input SHA256 582224a714d31d0367412945fe7525a3f2d2c85888fbe6f4d9ce22602361efae. Modified for this game: mono fold, filtering, excerpts, firing-period tracking/phase alignment, multi-grain adaptive replay. Source and derivative samples retain CC BY 3.0. No endorsement implied.
2. fredless, [Audi A4 1.8T acceleration in third gear](https://freesound.org/people/fredless/sounds/181165/), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Input Freesound MP3 preview SHA256 26c468de3f038b2b909caffd66008de681890c89a240161e0e0790c2f5ab306d. Mono four non-tonal excerpts, wind/electrical-line rejection, common gain, granular reconstruction on boost/positive torque only. No assertion of isolated turbo/intake or independently calibrated levels.
3. Normal game > controls > “Звук · Sound credits · 録音” links both authors, originals and license records and describes modifications. Runtime loads no outside audio.

Original files distributed here on the above free terms. Decoder/QA utilities need standard FFmpeg, Python+NumPy+SciPy+Playwright and a running WebGL2-capable Chromium for integration tests.


### Recorded Japanese roadside field · Forest XV (CC0 1.0)

- [RutgerMuller, Freesound #364860](https://freesound.org/people/RutgerMuller/sounds/364860/) — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Author’s public HQ preview, separate non-overlapping stereo excerpts; filtered for rumble and resampled. Source SHA-256: `0daf5ff348fd36bdb97636f3c4868fade381209d0ac0ea51edd969e568d43799`.
- [tcpp, Freesound #223960](https://freesound.org/people/tcpp/sounds/223960/) — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Author’s public HQ preview, separate non-overlapping stereo excerpts; filtered for rumble and resampled. Source SHA-256: `10e1e590202c3768573ca6ec586897a5e061776bc121fbbcef4ee7ee369ebba1`.
- [macdaddyno1, Freesound #320060](https://freesound.org/people/macdaddyno1/sounds/320060/) — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Author’s public HQ preview, separate non-overlapping stereo excerpts; filtered for rumble and resampled. Source SHA-256: `869dfd0a86c6850b1fe533f8f24ea60ab9bc0c574160b13c1a643ad4a9d892ad`.
- [markystar, Freesound #79086](https://freesound.org/people/markystar/sounds/79086/) — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Author’s public HQ preview, separate non-overlapping stereo excerpts; filtered for rumble and resampled. Source SHA-256: `9385af609c2809827173a231100581e953c2373e85fc26c3ba145aa1aff00b00`.

Recordings were made in Japan, not asserted to be the Gunma route in 2004. Preserve original stereo perspectives; no claim of independent four-channel source from a two-channel preview. See spec/JAPANESE-FIELD-PROVENANCE.json for the exact ranges, levels, and delivered hashes.
