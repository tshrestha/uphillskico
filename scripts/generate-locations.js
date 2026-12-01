/**
 * Map locations: writes src/data/resort-locations.json, where each resort on
 * the hero map stands, and src/data/map-places.json, the cities labelled on
 * it for orientation. Locations live apart from resorts.json, which holds
 * only facts from each resort's official site.
 *
 * Usage: node scripts/generate-locations.js
 *   e.g. npm run locations
 *
 * Sources:
 *   - OpenStreetMap ski areas (landuse=winter_sports), via the Overpass API.
 *     Data © OpenStreetMap contributors, ODbL; the home page credits it.
 *   - USGS GNIS (public domain), for resorts OpenStreetMap doesn't map.
 * Each entry keeps its source and record id, so anyone can check it.
 *
 * Every resort is listed explicitly below: no fuzzy matching. When a resort
 * has several OpenStreetMap areas, use the one named for the resort entry.
 * The script fails if a record's name doesn't match, a resort is missing, or
 * a lookup doesn't return exactly one record. Coordinates are the area's
 * centre (or the GNIS point), rounded to 3 decimals (about 100 m).
 *
 * The owner checks every pin on a preview before a location change merges.
 */

import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { slugify } from "../src/shared.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const resorts = JSON.parse(readFileSync(join(root, "resorts.json"), "utf8"));
const out = join(root, "src/data/resort-locations.json");
const placesOut = join(root, "src/data/map-places.json");

// Cities labelled on the map for orientation, from USGS GNIS populated places
const PLACES = [
  { name: "Denver", county: "Denver" },
  { name: "Boulder", county: "Boulder" },
  { name: "Colorado Springs", county: "El Paso" },
];
const USER_AGENT = "location-build-script/1.0";

// Resort name (as in resorts.json) → its source record and that record's name
const SOURCES = {
  "Winter Park": { osm: "way/460246666", name: "Winter Park Resort" },
  "Aspen Snowmass": { osm: "way/1144096092", name: "Aspen Snowmass" },
  "Copper Mountain": { osm: "way/531005986", name: "Copper Mountain" },
  "Arapahoe Basin": { osm: "way/461239598", name: "Arapahoe Basin" },
  "Monarch Mountain": { osm: "way/308152532", name: "Monarch Mountain" },
  Telluride: { osm: "way/528965906", name: "Telluride Ski Area" },
  "Ski Cooper": { osm: "way/531009606", name: "Ski Cooper" },
  "Eldora Mountain Resort": { osm: "way/427517284", name: "Eldora" },
  Vail: { osm: "way/531009607", name: "Vail" },
  Breckenridge: { osm: "way/531005985", name: "Breckenridge Resort" },
  Steamboat: { osm: "way/530998526", name: "Steamboat Ski Resort" },
  Keystone: { osm: "way/531000583", name: "Keystone" },
  "Beaver Creek": { osm: "way/531009608", name: "Beaver Creek Resort" },
  "Crested Butte": {
    osm: "way/530521512",
    name: "Crested Butte Mountain Resort",
  },
  Loveland: { osm: "way/184326673", name: "Loveland Basin Ski Area" },
  "Granby Ranch": { osm: "way/1266097397", name: "Granby Ranch" },
  "Echo Mountain": { osm: "way/530998534", name: "Echo Mountain" },
  "Wolf Creek": { osm: "way/530503256", name: "Wolf Creek Ski Area" },
  Powderhorn: { osm: "way/460247056", name: "Powderhorn Ski Area" },
  "Sunlight Mountain Resort": {
    osm: "way/530530657",
    name: "Sunlight Mountain Resort",
  },
  "Kendall Mountain": {
    osm: "way/528962955",
    name: "Kendall Mountain Recreation Area",
  },
  "Silverton Mountain": { osm: "way/528964433", name: "Silverton Mountain" },
  Purgatory: { osm: "way/529997955", name: "Purgatory Resort" },
  // Not mapped as a ski area in OpenStreetMap; GNIS has the hill itself
  "Howelsen Hill": {
    gnis: { name: "Howelsen Hill", county: "Routt", featureClass: "Summit" },
    name: "Howelsen Hill",
  },
};

const round = (n) => Math.round(n * 1000) / 1000;

async function getJson(url, init = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(90_000),
      });
      if (res.ok) return await res.json();
      console.warn(`Attempt ${attempt}: HTTP ${res.status} from ${url}`);
    } catch (error) {
      console.warn(`Attempt ${attempt}: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, attempt * 3000));
  }
  throw new Error(`Couldn't fetch ${url}`);
}

// Every resort must be listed, and every listing must be a resort
const names = resorts.map((r) => r.name);
const unlisted = names.filter((n) => !SOURCES[n]);
const stale = Object.keys(SOURCES).filter((n) => !names.includes(n));
if (unlisted.length || stale.length) {
  throw new Error(
    [
      unlisted.length && `No source listed for: ${unlisted.join(", ")}`,
      stale.length && `Listed but not in resorts.json: ${stale.join(", ")}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

/* ---- OpenStreetMap ski areas, one Overpass request for all ---- */
const osmRefs = Object.values(SOURCES)
  .map((s) => s.osm)
  .filter(Boolean);
const query = `[out:json][timeout:60];(${osmRefs
  .map((ref) => {
    const [type, id] = ref.split("/");
    return `${type}(${id});`;
  })
  .join("")});out tags center;`;
const overpass = await getJson("https://overpass-api.de/api/interpreter", {
  method: "POST",
  body: new URLSearchParams({ data: query }),
});
const osm = new Map(overpass.elements.map((e) => [`${e.type}/${e.id}`, e]));

/* ---- USGS GNIS features ---- */
async function gnisLookup({ name, county, featureClass, layer = 5 }) {
  const where = `state_alpha='CO' AND gaz_name='${name}' AND county_name='${county}' AND gaz_featureclass='${featureClass}'`;
  const params = new URLSearchParams({
    where,
    outFields: "gaz_id,gaz_name,county_name,gaz_featureclass",
    returnGeometry: "true",
    outSR: "4326",
    f: "json",
  });
  // Layer 5 holds landforms (including summits), layer 3 populated places
  const result = await getJson(
    `https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer/${layer}/query?${params}`,
  );
  if (result.features?.length !== 1) {
    throw new Error(
      `GNIS lookup for ${name} (${county} County) returned ${result.features?.length ?? 0} records, expected 1`,
    );
  }
  const f = result.features[0];
  const [lng, lat] = f.geometry.points?.[0] ?? [f.geometry.x, f.geometry.y];
  return { id: f.attributes.gaz_id, name: f.attributes.gaz_name, lat, lng };
}

const locations = {};
const problems = [];
for (const resort of resorts) {
  const source = SOURCES[resort.name];
  const slug = slugify(resort.name);
  if (source.osm) {
    const el = osm.get(source.osm);
    if (!el) {
      problems.push(`${resort.name}: ${source.osm} not found in OpenStreetMap`);
      continue;
    }
    if (el.tags?.name !== source.name || el.tags?.landuse !== "winter_sports") {
      problems.push(
        `${resort.name}: ${source.osm} is "${el.tags?.name}" (landuse=${el.tags?.landuse}), expected "${source.name}"`,
      );
      continue;
    }
    locations[slug] = {
      lat: round(el.center.lat),
      lng: round(el.center.lon),
      source: "osm",
      ref: source.osm,
      name: el.tags.name,
    };
  } else {
    const g = await gnisLookup(source.gnis);
    locations[slug] = {
      lat: round(g.lat),
      lng: round(g.lng),
      source: "gnis",
      ref: String(g.id),
      name: g.name,
    };
  }
}
if (problems.length) throw new Error(problems.join("\n"));

writeFileSync(out, `${JSON.stringify(locations, null, 2)}\n`);
for (const [slug, l] of Object.entries(locations)) {
  console.log(
    `${slug.padEnd(26)} ${l.lat.toFixed(3)}, ${l.lng.toFixed(3)}  ${l.source}:${l.ref}  ${l.name}`,
  );
}
console.log(`✓ ${Object.keys(locations).length} resort locations`);

const places = {};
for (const place of PLACES) {
  const g = await gnisLookup({
    ...place,
    featureClass: "Populated Place",
    layer: 3,
  });
  places[slugify(place.name)] = {
    name: g.name,
    lat: round(g.lat),
    lng: round(g.lng),
    source: "gnis",
    ref: String(g.id),
  };
  console.log(
    `${slugify(place.name).padEnd(26)} ${round(g.lat).toFixed(3)}, ${round(g.lng).toFixed(3)}  gnis:${g.id}  ${g.name}`,
  );
}
writeFileSync(placesOut, `${JSON.stringify(places, null, 2)}\n`);
console.log(`✓ ${Object.keys(places).length} places`);
