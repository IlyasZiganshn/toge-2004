# World 06: Lake Haruna circuit / 榛名湖

Новый участок: [источники, условия и ограничения реконструкции](world06-geodata/DATA-LICENCES.md). [Прокат лодок](environment/CONCESSION-SOURCES.md) и [игровая насыпь](terrain-detail/EARTHWORKS-NOTICE.md) являются художественной реконструкцией. На новой дуге заложены земляные боковины: местами дорога стоит примерно на 8,4 м выше модели поверхности. Это игровая аппроксимация, не высота реальной насыпи. Картография и высоты не являются обмером 2004 года. Ниже сохранена исходная памятка World 05.

# World 05 data guide

Road geometry: OpenStreetMap contributors (ODbL); heights: Copernicus GLO-30 (DSM), not a road survey. World 05 adds the two mapped roads and a separately derived lake polygon; the old jurisdictional and historical caveats still apply.

Профиль насыпи на восточной ветви приблизительный. На участке около 0,8 км от развилки исходная цифровая модель поверхности оказывается примерно на 8–9 м ниже обочин; модель показывает здесь боковые стенки из грунта, а не подтверждённый откос, мост или историческую конструкцию. Около 60 м пути имеют разность выше 8 м хотя бы с одной стороны. Положение и профиль не являются обмером дороги 2004 года.

- [New road extracts, changes and licence](world05-geodata/DATA-LICENCES.md)
- [Rebuild the two new road branches](world05-geodata/README.md)
- [Unmodified prior road data and licence](world04-geodata/DATA-LICENCES.md)
- [Lake source, modifications and licence](lake/LAKE-LICENCES.md)
- [Terrain terms](COPERNICUS-NOTICE.txt)

---

# Haruna extension · attribution and redistribution

**Road centreline and junction evidence: © OpenStreetMap contributors.** The historical 11-way / 258-node road extract in `osm-snapshot.json`, `junction-evidence.json`, and the graph, horizontal coordinates, cuts, and lengths in `haruna-road.json` are made available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [OSM copyright and attribution](https://www.openstreetmap.org/copyright). Keep these notices with the machine-readable data and show the OSM attribution in the map/driving UI or a readily accessible on-screen credit. The separate junction evidence records two additional connecting highway memberships, not two more travelled ways, and are not counted in distance. This licence applies to the database; it does not relicense independent game code.

**Elevation:** `cop-dem-crop.json` is a compact source window of the public 2021 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) DSM. The derived `terrain-grid.json` and road heights are separately subject to the [Copernicus WorldDEM-30 licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf). Retain the [full modified-data attribution and non-liability notice](COPERNICUS-NOTICE.txt), including for adapted values. Road coordinates and source DEM samples are distributed separately so the height layer can be replaced. An independent game-data licence does not supersede the terms of the original DSM.

No aerial photos, GSI tiles, historical map artwork, restricted MLIT shapefiles, other parties' meshes or water boundary geometry are reproduced. Mention of the agencies or contributors is not endorsement.
