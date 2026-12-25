# Theatre of War: Battles of Europe, North Africa and the Middle East, 100–1945

An interactive 3D atlas of land, naval and siege battles from 100 AD to 1945. The map runs from the Atlantic to Iran and from the Sahara to the North Cape. It has two tiers of battles:

- **359 full dossiers.** Each has forces, casualties, commanders, a narrative and an analysis. Where sources disagree, figures are given as ranges. 230 of them have animated tactical replays, and every one has a real-terrain ground view.
- **6,276 catalogue entries from Wikidata (CC0).** Each carries a name, date, place, war and participants as recorded there. No figures are added to them.

The basemap is NASA Blue Marble satellite imagery over real elevation and bathymetry. Borders for every era are redrawn from *Cliopatria* (Seshat Global History Databank, CC BY 4.0). Everything is bundled, so the app needs no API keys, accounts or tile servers at run time. Built with React, Three.js (react-three-fiber), GSAP, Framer Motion and Web Audio.

## Running the release folder

The release folder (`TheatreOfWar/`) runs with no installation:

- **Simplest:** open `index.html` in Chrome, Edge or Firefox. Everything works from disk, including music, ground views and replays.
- **Through a local web server** (recommended for Safari). From inside the folder, run:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

`theatre-of-war.html` is a small file that opens the newest version from the internet.

## Developing

The source is the `source/` folder of the website's repository. Clone the whole repository, because the data (about 740 MB) lies next to it in `data/`. You need Node.js 20 or newer.

```bash
git clone --depth 1 https://github.com/Hatsu57/theatre-of-war.git
cd theatre-of-war/source
npm install            # also makes public/data point to ../data
npm run dev            # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run check` | Checks the data: dossiers (schema, ids, coordinates, viewpoints) and replays. |
| `npm run build:folder` | Builds the website into `release/TheatreOfWar/`, which opens without the internet. |
| `npm run check:battles` | Plays all 230 replays of that build and lists errors. Needs Playwright; about 40 minutes. |
| `bash scripts/publish.sh "What changed"` | Checks, builds and publishes the website (needs write access to the repository). |

The Blender and music tools are in `tools/` at the top of the repository, described in `TOOLS.md`. The commentator is recorded with `scripts/voice/`: `script.mjs`, `record.py`, `index.py`.

## What's on screen

| Area | What it does |
| --- | --- |
| **Top bar** | Menu (☰ or Esc: resume, zoom out to the whole map, graphics quality, music and battle-sound levels, sources, exit), title, current year and era, search (name, alternative names, war) and sound controls. |
| **Left panel** | Filters: war, era, type, belligerent group, decisive only, minimum troops, and a switch for the Wikidata catalogue. Layer toggles for borders, frontlines and campaign arcs. Legend. |
| **Bottom** | Battles per decade (click a bar to jump there), year slider, era bookmarks, play/pause, speed, and the ±N-year time window. |
| **Right / bottom sheet** | Battle dossier. On desktop it opens on the right; on phones it is a bottom sheet you can drag down to collapse. |
| **Map** | Satellite imagery (NASA Blue Marble, sharpening to ~0.5 km per pixel as you zoom) over real relief, with Natural Earth coastlines, rivers and lakes. Historical borders are bold vector lines with tinted territories, and cross-fade between snapshots as the year changes. Battles are stars: the brighter and larger the star, the more major the battle. The score combines troops engaged, decisiveness, casualties and how widely the battle is documented (Wikipedia language editions). Catalogue entries are fainter stars. Animated frontlines for both World Wars. Campaign arcs appear when a war is selected. |
| **Ground view** | The real landscape of the site: 24 × 24 km of Sentinel-2 satellite imagery (~23 m per pixel) draped over a ~94 m elevation model, with a 96 km horizon ring. Terrain is lit per pixel (no facets), a dense patch of real relief follows you, close ground is drawn with procedural grass, soil, litter and rock matched to the imagery, real grass blades move in the wind, trees are grown procedurally (branching trunks and leaf-card crowns, impostors in the distance) and cast sun shadows; depth of field focuses on what is at the centre of the view. Walk with WASD or arrow keys, drag to look, scroll to change height. The camera can never go below the ground. Imagery is modern (2016), so present-day towns and roads are visible. |
| **Tactical replay** | A board-game diorama for 230 major battles. Terrain is built from the replay's features, and units are formations of miniature figures that move phase by phase. Physics run throughout: figures keep formation with springs and collide with each other. Ballistic arrows, ricochets, shells and volleys hit with impulses, and the fallen ragdoll. A director camera cuts between wide shots and close-ups of the heaviest fighting. Unit positions are schematic and follow the dossier; the fighting between phases is illustrative. |
| **Music and battle sound** | On the map there is music only. In a tactical replay, and on a battlefield in Ground View, battle sounds synthesised in code join it: steel on steel, shields, mail, arrow volleys and bowstrings, muskets, rifles and machine guns, cannon and shells, galloping cavalry, war cries and the din of the melee, each placed in stereo and distance from the simulation. With nothing selected, music of the era under the timeline cursor plays. When a battle is opened, the music turns to the cultures that fought it. Two sources alternate: free-licence period recordings (credited in *Sources & licence*), and original music composed live in the browser in the style of 16 traditions (chant, Byzantine, maqam, mehter, steppe, Norse, estampie, renaissance, baroque, fife-and-drum and others). |
| **Sources & licence** | Bottom-right link: data sources and licence. |

Keyboard: **Space** play/pause (play/pause the replay while one is running), **←/→** step one year (**Shift** for ten, or step replay phases), **Esc** close the POV player, then the replay, then the ground view, then the dossier; with nothing open it opens the menu.

Mouse: drag to pan, right-drag to rotate, scroll to zoom. Touch: one finger pans, two fingers pinch-zoom and rotate.

## Project layout

```
src/
  App.jsx                 layout, error boundary, global hooks
  audio/                  engine.js (Web Audio buses), battleSfx.js and warcries.js (sounds made in code), music.js, composer.js
  render/                 rendering pipeline: gfx.js (quality levels, graphics card), RenderPipeline.js, shaders, sky
  components/
    Map.jsx, Terrain.jsx, Borders.jsx, Stars.jsx, landmarks/    the map
    TacticalReplay.jsx, commentary.js                           the replay's captions, controls and commentator
    diorama/              the replay's board: ground, towns, ships, machines, simulation, and the soldiers:
      troops.js, kits.js      who wears and carries what, by army and year
      uniforms.js, headgear.js, helmets.js, shoes.js, shields.js, fieldkit.js, straps.js   how each piece is put together
      soldierRig.js, soldierSim.js, soldiers.js   skeleton, movement and drawing
    ground/               Ground View: terrain.js, grass.js, trees.js, town.js, camp.js, tents.js, fortifications.js, army.js
    Dossier.jsx, Timeline.jsx, Filters.jsx, Menu.jsx, GraphicsPanel.jsx, MobileDock.jsx, ...
  data/
    battles/              full dossiers by era; index.js merges them and adds derived fields
    replays.js, replays/  tactical replays;  narration.js  what the commentator says
    generated/            packed data built by the scripts below
  hooks/, store/, utils/
scripts/                  builds the data and the website; voice/ records the commentator
```

## Adding a battle

1. Open the era file in `src/data/battles/` that matches the battle's date (for example `gunpowder.js` for 1500–1648). The era comes from the file, not from the date.
2. Add an object to the array:

```js
{
  id: 'example-1600',                 // unique, kebab-case, usually name-year
  name: 'Battle of Example',
  altNames: ['Other name'],
  war: 'Example War',                 // reuse an existing war label so filters and campaign arcs group it
  startDate: '1600-07-02',            // ISO date; prefix "-" for BC, e.g. '-0052-09-01'
  endDate: '1600-07-02',
  datePrecision: 'day',               // 'day' | 'month' | 'year'
  lat: 50.12, lon: 4.56,              // about 0.1° accuracy is enough
  type: 'land',                       // land | naval | siege | air | amphibious
  belligerents: { sideA: ['…'], sideB: ['…'] },
  commanders:   { sideA: ['…'], sideB: ['…'] },
  forces:     { sideA: [8000, 10000], sideB: [12000, 12000], note: EV + '.' },  // [min, max] or null if unknown
  casualties: { sideA: [500, 1500],   sideB: null,           note: '…' },
  terrain: '…', weather: '…',
  tactics: '3–5 sentences.',
  keyMoment: '…',
  outcome: 'sideA',                   // sideA | sideB | inconclusive
  decisive: true,
  significance: '…', aftermath: '…',
  relatedBattles: ['other-id'],
  pov: pov(50.12, 4.55, 2, 90, 0, 55, 'Scene description for the first-person view…'),
}
```

3. Run `node scripts/check-data.mjs`. Nothing else needs to change: the markers, histogram, filters, search and campaign arcs all read from the merged list.

Accuracy rules used throughout the data:
- Give disputed numbers as ranges and explain them in `note`. The `EV` constant ("Estimates vary") is there for this.
- Use `null` when no reliable figure exists. The UI shows "Unknown", and marker size falls back to casualties (flagged as estimated).
- Never invent commanders, figures or outcomes.

### Adding a tactical replay

Add an entry keyed by the battle id in `src/data/replays.js`. Board coordinates run from −1 to 1 (x east, y north). A replay has terrain `features`, `units` (`u(id, 'A'|'B', label, kind, x, y)`) and 3–6 `phases`. Each phase can `move` units, draw `arrows` and mark units as `broken` or `hidden`. The "Tactical Replay" button appears automatically. Run `node scripts/check-replays.mjs` afterwards.

## Regenerating the data

Everything generated is already in `public/data/` and `src/data/generated/`, so you only need this to rebuild. Downloads are cached in `.cache/`. The Python scripts need numpy, Pillow, shapely and mapshaper (`npx mapshaper`). The music script also needs ffmpeg.

| Step | Command | Source |
| --- | --- | --- |
| Relief (elevation + bathymetry, 4096 px) | `npm run data:relief` | Terrain Tiles on AWS (Mapzen; SRTM, GMTED2010, ETOPO1…) |
| Satellite basemap | `npm run data:satellite` | NASA Blue Marble Next Generation, June 2004 (public domain) |
| Coastlines, lakes, rivers | `npm run data:geo` | Natural Earth 10m (public domain) |
| Historical borders | `npm run data:borders` | Cliopatria, Seshat Global History Databank (CC BY 4.0), redrawn as described in the script (clone the repository and unzip `cliopatria.geojson` into `.cache/clio/`) |
| Ground views (359 sites) | `npm run data:ground` | Sentinel-2 cloudless 2016 by EOX (CC BY 4.0) + Terrain Tiles |
| Music recordings | `npm run data:music` | Internet Archive / Wikimedia Commons; licence checked per item |
| Catalogue | `npm run data:catalog`, then `npm run data:sitelinks` | Wikidata (CC0) |
| Pack into `public/data/` | `npm run data:pack` (or `node scripts/pack-assets.mjs audio` and so on) | — |

## Technical notes

- **Projection:** Lambert azimuthal equal-area centred on 19° E, 46° N; one world unit is about one degree. The region runs 25° W to 63° E and 20° N to 72° N.
- **Basemap:** the satellite layer has two levels of detail (a 4096 px overview and 16 tiles at ~0.5 km per pixel). Relief shading comes from a 4096 px normal map of the real elevation. Close up, a light decorative micro-relief is added.
- **Borders:** vector lines (shared borders, and edges of unclaimed land) drawn with screen-space width so they stay crisp at every zoom. Territories are tinted per polity.
- **Stars:** one `THREE.Points` draw call with a custom shader (core, halo and diffraction spikes). Brightness and size follow the combined importance score.
- **Ground view:** a separate canvas with its own camera controller. The eye is clamped above the terrain, sampled from the same height grid that builds the mesh, at 1.5× vertical exaggeration.
- **Diorama physics:** spring-to-slot formation keeping, collisions through a spatial hash, impulse-driven hits, and ragdoll casualties. The director camera follows a heat list of the hardest fighting.
- **Offline packing:** large assets are classic `<script>` files (`data/*.js`) that register data URLs. This is why the app runs from `file://`, where browsers block `fetch()` and WebGL textures from disk.
- **Robustness:** WebGL context loss shows an overlay and the canvas remounts on restore. There is a WebGL capability check and a React error boundary. Audio starts only after a user gesture. DPR is capped at 2.
- **Frame rate:** Ground View has three quality tiers (shadows, depth of field and bloom, render resolution) and, on Auto, steps down or up to hold the display's frame rate. Browsers have no DLSS; resolution scaling plus SMAA is the equivalent available on the web.
- **Mobile:** lighter textures and effects, and a bottom-sheet dossier that steps aside for the ground view.

## Data caveats

- **Borders** follow Cliopatria. Snapshots are taken wherever the dataset records a change (at most 10 years apart before 1450, yearly from 1912); composite and alliance layers are left out, and contested or nomadic areas are simplified in the source. The redrawing (river and crest snapping, smoothing, real coastlines) changes how lines look, not which territory belongs to whom.
- **Satellite and ground imagery** show modern land cover (2004 and 2016), not the landscape of the battle's day.
- **Relief** is vertically exaggerated: strongly on the overview map, 1.5× in the ground view.
- **Catalogue entries** carry only what Wikidata records. Two coordinates found to be wrong there (Siege of Belgrade 1440, Siege of Manzikert 1054) are corrected in `build-catalog.mjs`. Any entry placed far from all its namesakes is left out and listed by the script. Many have no participants, and none has an outcome or troop figures, so the troop slider and "decisive" switch hide them.
- **Full dossiers:** force and casualty figures follow mainstream modern scholarship and are given as ranges where sources disagree.
- **Tactical replays** are schematic: positions and movements follow the dossier narrative, not surveyed coordinates.
- **Music:** the composed pieces are original music *in the style of* each tradition, not reconstructions. Recordings are matched to cultures and years; most pre-1925 recordings are early 20th-century performances of older music.
- **Frontlines** are approximate keyframes, interpolated between dates.

## Licence

GPL-3.0-or-later (see `LICENSE`). Bundled data keep their own licences:

- Cliopatria (Seshat Global History Databank): CC BY 4.0, © Bennett, J. S., et al. Changes made: see the borders row above.

- NASA Blue Marble and Natural Earth: public domain. Wikidata: CC0.
- Terrain Tiles: © Mapzen and their sources (SRTM, GMTED2010, ETOPO1 and others).
- Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016): CC BY 4.0.
- Music recordings: public domain, CC0 or CC BY-SA, as listed per track in the app (*Sources & licence*) and in `src/data/generated/music-credits.json`.
