# World time-zone atlas

The `zones` geometry in `world.json` is derived from © OpenStreetMap contributors and [Timezone Boundary Builder release 2026f](https://github.com/evansiroky/timezone-boundary-builder/releases/tag/2026f). The simplified zone database is available under the [Open Data Commons Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The `land` coastline uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public-domain data, version 5.1.2 at 1:110m scale.

To reproduce the committed atlas, download the [comprehensive time-zone polygons including oceans](https://github.com/evansiroky/timezone-boundary-builder/releases/download/2026f/timezones-with-oceans.geojson.zip) and the [Natural Earth land GeoJSON](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_land.geojson). With Python 3 and mapshaper 0.8.16 available, run from the date-time package:

```sh
python3 scripts/generate-map.py timezones-with-oceans.geojson.zip ne_110m_land.geojson
```

The script verifies the inputs' checksums, simplifies shared boundaries to world-map scale and projects them into a 36,000-unit square Web Mercator plane. Projection clips the polar caps at ±85.05113°. Historical times use the zone identified by each contemporary boundary.
