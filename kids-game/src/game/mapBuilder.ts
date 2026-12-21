import { withPierDoughnutSite } from './pierDoughnutSite';
import { pierDeckSize } from './pierWalking';
import { drawComicHospital } from './comicHospital';
import { loadLandscaping } from './landscaping';
import type { HouseStyle } from './houseStyles';
import { drawComicStreetShop } from './comicStreetShop';
import { drawComicYardWorkshop } from './comicYardWorkshop';
import { drawComicLandmark } from './comicLandmarks';
import { cottageFootprint, cottagePlot, drawStreetTerrain, drawStreetBuildSite, type StreetEdge } from './comicStreet';
import { drawComicHouseRoof } from './comicHouse';
import { COMIC_CENTRE_LINE, COMIC_KERB } from './comicRoadPalette';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { streetCarShapes, faceStreetVehicle } from './carShapes';
import { drawComicShopfront } from './comicShopfront';
import { drawComicPetrol } from './comicPetrol';
import { comicTree } from './comicScenery';
import { loadBuiltHouses, loadDemolished, loadExtraExits, loadExtraRoads, loadExtraSites, loadFleet, loadGeneratedMaps, loadPendingSpecialBuilding, loadPlayerName, loadUnlockedTowns, loadVisitedHouses, saveBuiltHouses, saveDemolished, saveExtraRoads, saveExtraSite, saveExtraSites, savePendingSpecialBuilding } from './storage';

import { savedRoadIsPaved, tunnelsEnabled } from './features';

export const TILE = 200;
export const CAR_RADIUS = 34;
export const EDGE_ENTRY_INSET = 44;

//  Every map keeps at least this many plots available to build on
const MIN_SITES = 3;

export const MAP_IDS = [ 'home-town', 'hill-town', 'beach-town', 'cove-town' ];

//  Bonus towns, invisible until a player-built road reaches their unlock
//  stub — see Stage 5 of the roads/bridges/tunnels plan
export const EXTRA_TOWN_IDS = [ 'orchard-town' ];

export const DEFAULT_MAP = 'home-town';

export function mapCacheKey (id: string): string
{
    return `map-${id}`;
}

//  Towns generated on the fly (see generateAdjacentMap) live only in
//  storage until injected here — scene.cache.json.add makes an in-memory
//  map indistinguishable from a normally file-loaded one to every consumer
//  in the codebase, and this survives scene.restart() since the cache is
//  Game-level, not scene state.
function ensureGeneratedMapsLoaded (scene: Scene)
{
    const generated = loadGeneratedMaps();

    for (const [ id, data ] of Object.entries(generated))
    {
        if (!scene.cache.json.has(mapCacheKey(id)))
        {
            scene.cache.json.add(mapCacheKey(id), data);
        }
    }
}

//  Every map currently in play: the fixed set plus whichever bonus towns
//  have been unlocked, plus any procedurally generated towns, each with its
//  exits overlaid by any a road has since earned. The one shared source
//  Driving/MiniMap/DeliveryBoard all read instead of each keeping its own
//  near-identical MAP_IDS loop.
export function loadActiveMaps (scene: Scene): Record<string, MapData>
{
    ensureGeneratedMapsLoaded(scene);

    const unlocked = new Set(loadUnlockedTowns());
    const generatedIds = Object.keys(loadGeneratedMaps());
    const ids = [ ...MAP_IDS, ...EXTRA_TOWN_IDS.filter(id => unlocked.has(id)), ...generatedIds ];
    const extraExits = loadExtraExits();

    const maps: Record<string, MapData> = {};

    for (const id of ids)
    {
        const data = scene.cache.json.get(mapCacheKey(id)) as MapData | undefined;

        if (!data)
        {
            continue; //  Not loaded yet — same silent skip the old per-scene loops used
        }

        const resolved = { ...data, exits: { ...data.exits, ...extraExits[id] } };
        maps[id] = id === 'beach-town' ? withPierDoughnutSite(resolved, loadExtraRoads()[id] ?? []) : resolved;
    }

    return maps;
}

export type Edge = 'north' | 'south' | 'east' | 'west';

export const EDGE_DELTA: Record<Edge, [number, number]> = {
    north: [ 0, -1 ], south: [ 0, 1 ], east: [ 1, 0 ], west: [ -1, 0 ]
};

export const EDGE_ROTATION: Record<Edge, number> = {
    north: 0, south: Math.PI, east: Math.PI / 2, west: -Math.PI / 2
};

export const OPPOSITE_EDGE: Record<Edge, Edge> = {
    north: 'south', south: 'north', east: 'west', west: 'east'
};

//  Custom characters a map can define for its tile grid
export interface LegendEntry
{
    type: 'house';
    colour?: string;
    facing?: Edge;
    sign?: string;
}

//  Free-standing things with properties, placed on top of the tile grid.
//  A 'site' is an empty plot the player can build a house on.
export interface MapObject
{
    id?: string;
    type: 'house' | 'site' | 'yard' | 'landmark';
    col: number;
    row: number;
    w?: number;
    h?: number;
    colour?: string;
    facing?: Edge;
    sign?: string;

    //  A signed building with a sells list is a shop. 'grocery' sells
    //  cooking ingredients; 'treat' is an eat-it-now shop like ice cream.
    sells?: string[];
    shopType?: 'grocery' | 'treat' | 'cafe' | 'petrol' | 'chippy' | 'chinese' | 'hospital' | 'bakery' | 'doughnut';

    //  The player's own home: painted his car colour, name over the door,
    //  and never demolished.
    player?: boolean;

    //  Which landmark to draw, when type is 'landmark' — one distinctive,
    //  solid, non-interactive structure per town
    kind?: 'clock-tower' | 'windmill' | 'pier' | 'lighthouse';
}

//  Parked cars: obstacles the player weaves around, drawn with the same
//  builder as the player's own car
export interface CarPlacement
{
    col: number;
    row: number;
    colour?: string;
    model?: string;
    facing?: Edge;
}

//  An edge tile that, once the player paves a road onto it in build mode,
//  reveals a whole new town (see the road-building feature). `edge` is which
//  map boundary it sits on; `unlocksMap` is the town it opens up.
export interface RoadStub
{
    id: string;
    col: number;
    row: number;
    edge: Edge;
    unlocksMap: string;
}

export interface MapData
{
    id: string;
    name: string;
    tiles: string[];
    legend?: Record<string, LegendEntry>;
    objects?: MapObject[];
    cars?: CarPlacement[];
    exits?: Partial<Record<Edge, string>>;
    start?: { col: number; row: number };
    roadStubs?: RoadStub[];
}

export interface PlacedHouse
{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    colour: number;
    sign?: string;
    sells?: string[];
    shopType?: 'grocery' | 'treat' | 'cafe' | 'petrol' | 'chippy' | 'chinese' | 'hospital' | 'bakery' | 'doughnut';

    //  His own home — never a target for the demolish tool
    player?: boolean;
    style?: HouseStyle;
}

//  A construction site that hasn't been built on yet
export interface PlacedSite
{
    id: string;
    restoresSpecialBuilding: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
}

//  An edge tile the player can pave a road onto to unlock a new town —
//  col/row is the tile itself, edge is the boundary it sits on
export interface PlacedUnlockMarker
{
    col: number;
    row: number;
    edge: Edge;
    unlocksMap: string;
}

//  The builders' yard: where the fleet parks. `spawn*` is the road tile the
//  player drives out from; `slots` are the parking spots for home vehicles.
export interface PlacedYard
{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    spawnX: number;
    spawnY: number;
    spawnHeading: number;
    slots: { x: number; y: number }[];
}

//  A car that drives itself around the roads once the scene is running.
//  col/row is its starting tile; heading is which way it's initially facing
//  (see the CarPlacement.facing it came from).
export interface PlacedNpcCar
{
    container: Phaser.GameObjects.Container;
    col: number;
    row: number;
    heading: number;
}

//  A distinctive, solid, non-interactive per-town structure (clock tower,
//  windmill, pier, lighthouse) — see mapBuilder's placeLandmark
export interface PlacedLandmark
{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    kind: 'clock-tower' | 'windmill' | 'pier' | 'lighthouse';
}

export interface BuiltMap
{
    obstacles: Phaser.Physics.Arcade.StaticGroup;
    edgePassages: EdgePassages;
    width: number;
    height: number;
    start: { x: number; y: number };
    houses: PlacedHouse[];
    sites: PlacedSite[];
    npcCars: PlacedNpcCar[];
    yard: PlacedYard | null;
    landmarks: PlacedLandmark[];

    //  Edge tiles that unlock a new town once paved (only those whose town
    //  isn't unlocked yet), so build mode knows which placements to reward
    unlockMarkers: PlacedUnlockMarker[];

    //  Tiles taken by something the player can't pave over — house/site/yard/
    //  landmark footprints — so build mode can reject a tap there
    blockedTiles: Set<string>;

    //  "col,row" keys the player has paved since — the same overlay tileAt()
    //  consults, exposed so traffic routing can see player-built road too
    //  instead of only ever reading the static tile grid
    extraRoads: Set<string>;

    //  Which of those paved tiles are tunnels (a subset of extraRoads) —
    //  dug regardless of the terrain that was there, hidden from view
    //  unless they're where the tunnel meets ordinary surface road
    tunnelTiles: Set<string>;

    //  Which tunnel tiles are actually hidden underground (as opposed to an
    //  entrance/exit, which still shows as real road) — so Driving.ts can
    //  hide a car while it's genuinely "underground" instead of leaving it
    //  visibly driving across whatever terrain the tunnel runs beneath
    hiddenTunnelTiles: Set<string>;
}

const HOUSE_COLOURS = [0xef9a9a, 0x90caf9, 0xffcc80, 0xa5d6a7, 0xce93d8, 0xfff59d, 0x80cbc4, 0xffab91];

//  A house that's just a tile-grid character ('H' or a legend entry) rather
//  than an authored object — shared between buildMap()'s data pass and
//  anything else that needs to know where these are (e.g. delivery targets)
export interface GridHouseSpec
{
    id: string;
    col: number;
    row: number;
    colour?: string;
    facing?: Edge;
    sign?: string;
}

export function scanGridHouses (map: MapData): GridHouseSpec[]
{
    const rows = map.tiles.length;
    const cols = map.tiles[0].length;
    const found: GridHouseSpec[] = [];

    for (let r = 0; r < rows; r++)
    {
        for (let c = 0; c < cols; c++)
        {
            const t = map.tiles[r][c];

            if (t === 'H')
            {
                found.push({ id: `${map.id}-house-${c}x${r}`, col: c, row: r });
            }
            else if (t !== '.' && map.legend?.[t]?.type === 'house')
            {
                const entry = map.legend[t];
                found.push({ id: `${map.id}-house-${c}x${r}`, col: c, row: r, colour: entry.colour, facing: entry.facing, sign: entry.sign });
            }
        }
    }

    return found;
}

export const NAMED_COLOURS: Record<string, number> = {
    red: 0xe53935,
    orange: 0xfb8c00,
    yellow: 0xfdd835,
    green: 0x43a047,
    blue: 0x1e88e5,
    purple: 0x8e24aa,
    pink: 0xf06292,
    teal: 0x26a69a,
    brown: 0x8d6e63,
    grey: 0x90a4ae
};

export function parseColour (name: string | undefined, fallback: number): number
{
    if (!name)
    {
        return fallback;
    }

    if (name.startsWith('#'))
    {
        return parseInt(name.slice(1), 16);
    }

    return NAMED_COLOURS[name.toLowerCase()] ?? fallback;
}

const GRID_SIZE = 12;

//  Which edge (if any) a map's coastline sits on — checked by looking for a
//  boundary row/column that's entirely sand/water, matching how every
//  hand-authored coastal town (beach-town, cove-town) is drawn.
export function getCoastEdge (map: MapData): Edge | null
{
    const rows = map.tiles.length;
    const cols = map.tiles[0].length;

    const isCoastRow = (r: number) => map.tiles[r].split('').every(t => t === 'S' || t === 'W');
    const isCoastCol = (c: number) => map.tiles.every(row => (row[c] === 'S' || row[c] === 'W'));

    if (isCoastRow(rows - 1)) return 'south';
    if (isCoastRow(0)) return 'north';
    if (isCoastCol(cols - 1)) return 'east';
    if (isCoastCol(0)) return 'west';

    return null;
}

//  Whether growing out of `parentMap` in `edge` direction continues the
//  parent's own coastline (rather than heading inland from it) — a
//  coastline running along a north/south edge is continued by growing
//  east/west, and vice versa. See beach-town/cove-town, already joined
//  this exact way along their shared south coast.
function isParallelToCoast (coastEdge: Edge, edge: Edge): boolean
{
    const coastRunsEastWest = coastEdge === 'north' || coastEdge === 'south';
    const growsEastWest = edge === 'east' || edge === 'west';

    return coastRunsEastWest === growsEastWest;
}

const INLAND_WORDS = [ 'Meadow', 'Pine', 'Maple', 'Oak', 'Stone', 'Fern', 'Elm', 'Briar' ];
const INLAND_SUFFIXES = [ 'Hollow', 'Grove', 'Ridge', 'Vale', 'Fields', 'Wood' ];
const COASTAL_WORDS = [ 'Sandy', 'Tide', 'Shell', 'Gull', 'Coral', 'Salt' ];
const COASTAL_SUFFIXES = [ 'Cove', 'Bay', 'Shore', 'Point', 'Harbour' ];

function generateName (coastal: boolean): string
{
    const words = coastal ? COASTAL_WORDS : INLAND_WORDS;
    const suffixes = coastal ? COASTAL_SUFFIXES : INLAND_SUFFIXES;

    const word = words[Math.floor(Math.random() * words.length)];
    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];

    return `${word} ${suffix}`;
}

//  A brand-new town, generated the moment a road/tunnel reaches an edge
//  that doesn't lead anywhere yet. `edge` is the direction it was reached
//  from (relative to the parent); `crossAt` is the row (for an east/west
//  edge) or column (for a north/south edge) the road crossed at, carried
//  over unchanged since exitMap() only ever snaps the other axis to the
//  boundary. Blank land plus an entry stub — no objects/cars/roadStubs —
//  the existing MIN_SITES auto-fill in buildMap() takes care of the rest.
export function generateAdjacentMap (parentMap: MapData, edge: Edge, crossAt: number): { id: string; data: MapData }
{
    const id = `${parentMap.id}-${edge}`;
    const entryEdge = OPPOSITE_EDGE[edge];

    const tiles: string[][] = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill('.'));

    const coastEdge = getCoastEdge(parentMap);
    const coastal = !!coastEdge && isParallelToCoast(coastEdge, edge);

    if (coastal && coastEdge)
    {
        //  Copy the parent's own coast rows/columns verbatim onto the same
        //  edge of the child, so the shoreline continues unbroken
        if (coastEdge === 'south' || coastEdge === 'north')
        {
            const rows = parentMap.tiles.length;
            const isCoastRow = (r: number) => parentMap.tiles[r].split('').every(t => t === 'S' || t === 'W');

            if (coastEdge === 'south')
            {
                for (let r = rows - 1; r >= 0 && isCoastRow(r); r--)
                {
                    tiles[r] = parentMap.tiles[r].split('');
                }
            }
            else
            {
                for (let r = 0; r < rows && isCoastRow(r); r++)
                {
                    tiles[r] = parentMap.tiles[r].split('');
                }
            }
        }
        else
        {
            const cols = parentMap.tiles[0].length;
            const isCoastCol = (c: number) => parentMap.tiles.every(row => (row[c] === 'S' || row[c] === 'W'));

            if (coastEdge === 'east')
            {
                for (let c = cols - 1; c >= 0 && isCoastCol(c); c--)
                {
                    for (let r = 0; r < tiles.length; r++) tiles[r][c] = parentMap.tiles[r][c];
                }
            }
            else
            {
                for (let c = 0; c < cols && isCoastCol(c); c++)
                {
                    for (let r = 0; r < tiles.length; r++) tiles[r][c] = parentMap.tiles[r][c];
                }
            }
        }
    }
    else
    {
        //  Scatter a handful of trees on otherwise-empty grass
        const treeCount = 4 + Math.floor(Math.random() * 3);
        let placed = 0;
        let guard = 0;

        while (placed < treeCount && guard++ < 100)
        {
            const c = Math.floor(Math.random() * GRID_SIZE);
            const r = Math.floor(Math.random() * GRID_SIZE);

            if (tiles[r][c] === '.')
            {
                tiles[r][c] = 'T';
                placed++;
            }
        }
    }

    //  Carve the entry stub last, so it's never overwritten by a stray tree
    //  or a copied coast tile — three tiles inward from the boundary at the
    //  fixed cross-coordinate carried over from the crossing. One tile
    //  longer when a special building (below) is about to be seeded beside
    //  it, so it has room to sit right off the stub rather than the edge.
    const pendingSpecial = loadPendingSpecialBuilding();

    const [ idx, idy ] = EDGE_DELTA[OPPOSITE_EDGE[entryEdge]];
    let ec = entryEdge === 'west' ? 0 : entryEdge === 'east' ? GRID_SIZE - 1 : crossAt;
    let er = entryEdge === 'north' ? 0 : entryEdge === 'south' ? GRID_SIZE - 1 : crossAt;

    let startCol = ec;
    let startRow = er;

    const stubLength = pendingSpecial ? 4 : 3;

    for (let i = 0; i < stubLength; i++)
    {
        tiles[er][ec] = 'R';
        startCol = ec;
        startRow = er;
        ec += idx;
        er += idy;
    }

    //  The first town generated after this feature shipped gets a Chinese
    //  takeaway seeded right beside its entry stub, so new special
    //  buildings spread into freshly-opened areas instead of piling up in
    //  the small original towns — a one-shot flag, consumed here, not
    //  something every generated town gets.
    const objects: MapObject[] = [];

    if (pendingSpecial)
    {
        //  The stub runs along rows (fixed column) when entering from the
        //  north/south; along columns (fixed row) when entering east/west
        const stubIsVertical = idy !== 0;

        let shopCol: number;
        let shopRow: number;
        let facing: Edge;

        if (stubIsVertical)
        {
            //  Sit the shop directly beside the stub's own column, biased
            //  toward the map's centre so a 2-wide building always fits
            const sign = startCol <= GRID_SIZE / 2 ? 1 : -1;
            shopCol = sign > 0 ? startCol + 1 : startCol - 2;
            shopRow = startRow;
            facing = sign > 0 ? 'west' : 'east';
        }
        else
        {
            const sign = startRow <= GRID_SIZE / 2 ? 1 : -1;
            shopCol = Math.min(startCol, GRID_SIZE - 2);
            shopRow = sign > 0 ? startRow + 1 : startRow - 1;
            facing = sign > 0 ? 'north' : 'south';
        }

        objects.push({
            id: `${id}-chinese-takeaway`,
            type: 'house',
            col: shopCol,
            row: shopRow,
            w: 2,
            h: 1,
            colour: 'red',
            facing,
            sign: 'CHINESE',
            sells: [],
            shopType: 'chinese'
        });

        savePendingSpecialBuilding(false);
    }

    const data: MapData = {
        id,
        name: generateName(coastal),
        tiles: tiles.map(row => row.join('')),
        exits: { [entryEdge]: parentMap.id },
        start: { col: startCol, row: startRow },
        objects: objects.length > 0 ? objects : undefined
    };

    return { id, data };
}

export function buildMap (scene: Scene, map: MapData, activeMaps = loadActiveMaps(scene)): BuiltMap
{
    const rows = map.tiles.length;
    const cols = map.tiles[0].length;
    const width = cols * TILE;
    const height = rows * TILE;

    //  Tiles the player has paved since — populated below, before tileAt is
    //  ever actually called, but declared here so the closure can see it
    const extraRoads = new Set<string>();

    //  Which of those are tunnels — a subset of extraRoads (every tunnel
    //  tile is also road for routing/connectivity purposes)
    const tunnelTiles = new Set<string>();

    //  Which tunnel tiles are actually hidden underground — populated
    //  alongside the tile-drawing loop below, where that's worked out
    const hiddenTunnelTiles = new Set<string>();

    const tileAt = (c: number, r: number): string | null =>
        (c < 0 || r < 0 || c >= cols || r >= rows) ? null : (extraRoads.has(`${c},${r}`) ? 'R' : map.tiles[r][c]);

    //  Off the map counts as road, so roads at exits keep their markings
    const isRoad = (c: number, r: number): boolean => {
        const t = tileAt(c, r);
        return t === null ? true : t === 'R';
    };

    //  Ordinary surface road — road, but not a tunnel tile. A tunnel tile
    //  only shows as an entrance/exit where it touches one of these; deeper
    //  in, it's hidden (see the main tile-drawing loop below). Off the map
    //  never counts, even though isRoad() treats it as road for the edge-wall
    //  gap logic — there's no real surface road at the boundary to surface
    //  into, so a tunnel reaching the edge should still read as hidden.
    const isPlainRoad = (c: number, r: number): boolean =>
        c >= 0 && r >= 0 && c < cols && r < rows && isRoad(c, r) && !tunnelTiles.has(`${c},${r}`);

    //  Grass everywhere first
    scene.add.rectangle(width / 2, height / 2, width, height, 0x7cb342);

    const obstacles = scene.physics.add.staticGroup();

    const solid = (obj: Phaser.GameObjects.GameObject) => {
        scene.physics.add.existing(obj, true);
        obstacles.add(obj);
    };

    const houses: PlacedHouse[] = [];
    const sites: PlacedSite[] = [];
    const usedIds = new Set<string>();

    //  ---- Data pass: decide what stands where before drawing anything ----

    interface HouseSpec { id: string; col: number; row: number; w: number; h: number; colour?: string; facing?: Edge; sign?: string; sells?: string[]; shopType?: 'grocery' | 'treat' | 'cafe' | 'petrol' | 'chippy' | 'chinese' | 'hospital' | 'bakery' | 'doughnut'; player?: boolean }

    //  What a demolished house/landmark used to be — carried on its site so
    //  building there again restores the same shop or landmark rather than
    //  a generic house. A plain demolished house restores as itself too,
    //  which comes out identical to today's plain-house build either way.
    type RestoreSpec =
        { type: 'house'; facing?: Edge; sign?: string; sells?: string[]; shopType?: HouseSpec['shopType'] } |
        { type: 'landmark'; kind: LandmarkSpec['kind'] };

    interface SiteSpec { id: string; col: number; row: number; w: number; h: number; restore?: RestoreSpec }
    interface LandmarkSpec { id: string; col: number; row: number; w: number; h: number; kind: 'clock-tower' | 'windmill' | 'pier' | 'lighthouse' }

    const builtHouses = loadBuiltHouses();
    const demolished = new Set(loadDemolished());
    const visited = new Set(loadVisitedHouses());

    const houseSpecs: HouseSpec[] = [];
    const siteSpecs: SiteSpec[] = [];
    const landmarkSpecs: LandmarkSpec[] = [];

    for (const spec of scanGridHouses(map))
    {
        houseSpecs.push({ ...spec, w: 1, h: 1 });
    }

    let yardObj: MapObject | null = null;

    map.objects?.forEach((obj, index) => {

        if (obj.type === 'house')
        {
            houseSpecs.push({ id: obj.id ?? `${map.id}-object-${index}`, col: obj.col, row: obj.row, w: obj.w ?? 1, h: obj.h ?? 1, colour: obj.colour, facing: obj.facing, sign: obj.sign, sells: obj.sells, shopType: obj.shopType, player: obj.player });
        }
        else if (obj.type === 'site')
        {
            siteSpecs.push({ id: obj.id ?? `${map.id}-site-${index}`, col: obj.col, row: obj.row, w: obj.w ?? 1, h: obj.h ?? 1 });
        }
        else if (obj.type === 'yard')
        {
            yardObj = obj;
        }
        else if (obj.type === 'landmark' && obj.kind)
        {
            landmarkSpecs.push({ id: obj.id ?? `${map.id}-landmark-${index}`, col: obj.col, row: obj.row, w: obj.w ?? 1, h: obj.h ?? 1, kind: obj.kind });
        }

    });

    //  Tiles now covered by something authored in the JSON (houses, shops,
    //  sites, the yard). Anything the auto-site system saved here in an
    //  earlier session — including houses the player built on it — is stale
    //  now that we've placed our own thing on the spot, so purge it.
    const objectTiles = new Set<string>();

    map.objects?.forEach(obj => {

        const ow = obj.w ?? (obj.type === 'yard' ? 3 : 1);
        const oh = obj.h ?? (obj.type === 'yard' ? 2 : 1);

        for (let c = obj.col; c < obj.col + ow; c++)
        {
            for (let r = obj.row; r < obj.row + oh; r++)
            {
                objectTiles.add(`${c},${r}`);
            }
        }

    });

    const allExtras = loadExtraSites();
    const mapExtras = allExtras[map.id] ?? [];
    const keptExtras = mapExtras.filter(e => !objectTiles.has(`${e.col},${e.row}`));

    if (keptExtras.length !== mapExtras.length)
    {
        //  Remove any built house that sat on a now-purged plot, then persist
        const built = loadBuiltHouses();
        let builtChanged = false;

        for (const e of mapExtras)
        {
            if (objectTiles.has(`${e.col},${e.row}`) && built[e.id])
            {
                delete built[e.id];
                builtChanged = true;
            }
        }

        if (builtChanged)
        {
            saveBuiltHouses(built);
        }

        allExtras[map.id] = keptExtras;
        saveExtraSites(allExtras);
    }

    //  Sites this map gained in earlier sessions (skip any tile no longer grass)
    for (const extra of keptExtras)
    {
        if (tileAt(extra.col, extra.row) === '.')
        {
            siteSpecs.push({ id: extra.id, col: extra.col, row: extra.row, w: 1, h: 1 });
        }
    }

    //  Tiles the player has paved onto this map's road network — same
    //  purge-then-reapply pattern as extra sites, populating `extraRoads`
    //  so tileAt/isRoad (and everything drawn from them) see it as real road
    const allExtraRoads = loadExtraRoads();
    const mapExtraRoads = allExtraRoads[map.id] ?? [];
    const keptExtraRoads = mapExtraRoads.filter(t => !objectTiles.has(`${t.col},${t.row}`));

    if (keptExtraRoads.length !== mapExtraRoads.length)
    {
        allExtraRoads[map.id] = keptExtraRoads;
        saveExtraRoads(allExtraRoads);
    }

    //  Tiles where two roads cross — resolved once (bridge or tunnel) and
    //  then just a drawing detail forever after, same overlay entry either
    //  way whether the tile itself is a player-paved one or an original
    //  part of the map
    const crossingByTile = new Map<string, 'ns-over' | 'ew-over'>();

    for (const tile of keptExtraRoads)
    {
        if (tile.crossing && (tunnelsEnabled || tile.crossing !== 'ew-over'))
        {
            crossingByTile.set(`${tile.col},${tile.row}`, tile.crossing);
        }

        //  A tunnel is dug regardless of what terrain was there, so (unlike
        //  ordinary road) it doesn't need the static tile to still be plain
        //  grass to count
        if (tile.tunnel && tunnelsEnabled)
        {
            tunnelTiles.add(`${tile.col},${tile.row}`);
            extraRoads.add(`${tile.col},${tile.row}`);
        }
        else if (savedRoadIsPaved(map.tiles[tile.row]?.[tile.col], tile.tunnel))
        {
            extraRoads.add(`${tile.col},${tile.row}`);
        }
    }

    //  Demolished houses (and landmarks — see below) stand as building sites
    //  now, remembering what they were so building there again restores the
    //  same shop/landmark rather than a generic house (a rebuilt plain site
    //  is still drawn as a plain house, by the site loop below, because
    //  there's nothing to restore beyond that)
    for (let i = houseSpecs.length - 1; i >= 0; i--)
    {
        const spec = houseSpecs[i];

        if (demolished.has(spec.id))
        {
            houseSpecs.splice(i, 1);
            siteSpecs.push({
                id: spec.id, col: spec.col, row: spec.row, w: spec.w, h: spec.h,
                restore: { type: 'house', facing: spec.facing, sign: spec.sign, sells: spec.sells, shopType: spec.shopType }
            });
        }
    }

    //  Same conversion for landmarks — the DEMOLISH tool can knock one down
    //  same as any house/shop, and it becomes an ordinary buildable plot
    //  rather than vanishing for good
    for (let i = landmarkSpecs.length - 1; i >= 0; i--)
    {
        const spec = landmarkSpecs[i];

        if (demolished.has(spec.id))
        {
            landmarkSpecs.splice(i, 1);
            siteSpecs.push({
                id: spec.id, col: spec.col, row: spec.row, w: spec.w, h: spec.h,
                restore: { type: 'landmark', kind: spec.kind }
            });
        }
    }

    //  ---- Keep enough plots available to build on ----
    //  Prefer empty grass (never sand or water); as a last resort, demolish
    //  a house the player hasn't visited and didn't build himself.

    const occupied = new Set<string>();

    const markFootprint = (col: number, row: number, w: number, h: number) => {
        for (let c = col; c < col + w; c++)
        {
            for (let r = row; r < row + h; r++)
            {
                occupied.add(`${c},${r}`);
            }
        }
    };

    for (const spec of houseSpecs) markFootprint(spec.col, spec.row, spec.w, spec.h);
    for (const spec of siteSpecs) markFootprint(spec.col, spec.row, spec.w, spec.h);
    for (const spec of landmarkSpecs) markFootprint(spec.col, spec.row, spec.w, spec.h);

    //  Keep the auto-site system away from the yard's footprint
    if (yardObj)
    {
        const y = yardObj as MapObject;
        markFootprint(y.col, y.row, y.w ?? 3, y.h ?? 2);
    }

    //  Player-paved road tiles are off-limits to the auto-site system, or a
    //  top-up could drop a house straight onto a road he just built
    for (const key of extraRoads)
    {
        occupied.add(key);
    }

    //  Edge tiles that still unlock a town (once paved). Reserve the whole
    //  grass corridor from each edge tile inward to the nearest road from the
    //  auto-site system, so nothing can block the route out — but keep those
    //  tiles player-buildable (see unlockPathTiles / blockedTiles below).
    const unlockedTowns = new Set(loadUnlockedTowns());
    const unlockPathTiles = new Set<string>();

    const unlockMarkers: PlacedUnlockMarker[] = (map.roadStubs ?? [])
        .filter(stub => !unlockedTowns.has(stub.unlocksMap) && tileAt(stub.col, stub.row) !== 'R')
        .map(stub => {
            //  Walk from the edge tile inward (away from the boundary) over
            //  grass until we meet a road, reserving each tile on the way
            const [ idx, idy ] = EDGE_DELTA[OPPOSITE_EDGE[stub.edge]];
            let c = stub.col;
            let r = stub.row;

            while (r >= 0 && r < rows && c >= 0 && c < cols && tileAt(c, r) === '.')
            {
                unlockPathTiles.add(`${c},${r}`);
                markFootprint(c, r, 1, 1);
                c += idx;
                r += idy;
            }

            return { col: stub.col, row: stub.row, edge: stub.edge, unlocksMap: stub.unlocksMap };
        });

    const planted = loadLandscaping(map.id);
    const pickEmptyGrass = (): { col: number; row: number } | null => {

        const nearRoad: { col: number; row: number }[] = [];
        const anywhere: { col: number; row: number }[] = [];

        for (let r = 0; r < rows; r++)
        {
            for (let c = 0; c < cols; c++)
            {
                if (map.tiles[r][c] !== '.' || occupied.has(`${c},${r}`) || planted[`${c},${r}`])
                {
                    continue;
                }

                const byRoad = tileAt(c - 1, r) === 'R' || tileAt(c + 1, r) === 'R' || tileAt(c, r - 1) === 'R' || tileAt(c, r + 1) === 'R';

                (byRoad ? nearRoad : anywhere).push({ col: c, row: r });
            }
        }

        const pool = nearRoad.length > 0 ? nearRoad : anywhere;

        return pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
    };

    let available = siteSpecs.filter(s => !builtHouses[s.id]).length;
    let guard = 0;

    while (available < MIN_SITES && guard++ < 10)
    {
        const cell = pickEmptyGrass();

        if (cell)
        {
            const site: SiteSpec = { id: `${map.id}-extra-${cell.col}x${cell.row}`, col: cell.col, row: cell.row, w: 1, h: 1 };

            siteSpecs.push(site);
            saveExtraSite(map.id, { id: site.id, col: site.col, row: site.row });
            markFootprint(site.col, site.row, 1, 1);
        }
        else
        {
            const index = houseSpecs.findIndex(h => !h.sign && !h.player && !visited.has(h.id) && !builtHouses[h.id]);

            if (index === -1)
            {
                console.warn(`Map ${map.id}: no space for new building sites and nothing left to demolish`);
                break;
            }

            const victim = houseSpecs.splice(index, 1)[0];

            siteSpecs.push({
                id: victim.id, col: victim.col, row: victim.row, w: victim.w, h: victim.h,
                restore: { type: 'house', facing: victim.facing, sign: victim.sign, sells: victim.sells, shopType: victim.shopType }
            });
            demolished.add(victim.id);
            saveDemolished([ ...demolished ]);
        }

        available++;
    }

    //  Shared by plain H tiles, legend characters and map objects.
    //  Every house gets a unique, stable id.
    const placeHouse = (id: string, col: number, row: number, w: number, h: number, colourName?: string, facing?: Edge, sign?: string, sells?: string[], shopType?: 'grocery' | 'treat' | 'cafe' | 'petrol' | 'chippy' | 'chinese' | 'hospital' | 'bakery' | 'doughnut', player?: boolean, style?: HouseStyle) => {

        if (usedIds.has(id))
        {
            console.warn(`Map ${map.id}: duplicate house id "${id}"`);
        }

        usedIds.add(id);

        const hx = (col + w / 2) * TILE;
        const hy = (row + h / 2) * TILE;
        const hw = w * TILE - 32;
        const hh = h * TILE - 32;

        const fallback = HOUSE_COLOURS[(col * 7 + row * 13) % HOUSE_COLOURS.length];

        //  The player's own home takes his chosen car colour
        const colour = player ? ((scene.registry.get('carColour') as number) ?? fallback) : parseColour(colourName, fallback);
        const darker = Phaser.Display.Color.IntegerToColor(colour).darken(35).color;

        const cottage = !sign && !shopType && scene.textures.exists('seaside-cottage');
        const bordersRoad = (edge:StreetEdge) => {
            if(edge==='north'||edge==='south') {
                const y=edge==='north'?row-1:row+h;
                return Array.from({length:w},(_,i)=>isPlainRoad(col+i,y)).every(Boolean);
            }
            const x=edge==='west'?col-1:col+w;
            return Array.from({length:h},(_,i)=>isPlainRoad(x,row+i)).every(Boolean);
        };
        const access=cottage
            ? (facing && bordersRoad(facing) ? facing : (['south','west','east','north'] as const).find(bordersRoad))
            : undefined;
        const body = cottage ? cottageFootprint(access,hx,hy,hw,hh) : {x:hx,y:hy,w:hw,h:hh};
        const rect = scene.add.rectangle(body.x, body.y, body.w, body.h, colour);
        rect.setStrokeStyle(8, darker);
        rect.setName(id);
        rect.setData('houseId', id);

        if(cottage) {
            rect.setVisible(false);
            cottagePlot(scene,id,hx,hy,hw,hh,body,solid,access,colour,style);
            if(player) {
                const name=loadPlayerName().trim();
                const label=scene.add.text(body.x,body.y+body.h/2+8,name ? name+"'s home" : 'Home',{
                    fontFamily:'Arial, sans-serif',fontStyle:'bold',fontSize:17,color:'#fff4cf',
                    stroke:'#4d3937',strokeThickness:4
                }).setOrigin(.5).setScale(1,1/.75).setDepth(10+(body.y+body.h/2)/1000+.001);
                if(label.width>hw-20)label.setScale((hw-20)/label.width,(hw-20)/label.width/.75);
            }
        } else {
            let fascia: {x:number;y:number}|null=null;
            const streetShop = !!sign && shopType !== 'treat' && shopType !== 'petrol' && shopType !== 'hospital';
            const comicIceCream = map.id === 'beach-town' && id === 'ice-cream-shop' && shopType === 'treat' && facing === 'south';
            if (comicIceCream)
            {
                drawComicShopfront(scene, hx, hy, hw, hh);
            }
            else if (shopType === 'petrol')
            {
                drawComicPetrol(scene, hx, hy, hw, hh, facing, sign);
            }
            else if (shopType === 'hospital')
            {
                drawComicHospital(scene, hx, hy, hw, hh, id);
                rect.setVisible(false);
            }
            else if(streetShop) {
                const kind=shopType==='cafe'||shopType==='chippy'||shopType==='chinese'||shopType==='bakery'||shopType==='doughnut'
                    ? shopType : sells?.length || shopType==='grocery' ? 'grocery' : 'shop';
                const frontage=drawComicStreetShop(scene,hx,hy,hw,hh,kind,facing);
                frontage.art.setDepth(10+(hy+hh/2)/1000).setData('houseId',id);
                rect.setVisible(false);
                fascia=frontage;
            }

            if (sign && shopType !== 'petrol' && shopType !== 'hospital')
            {
                const label=scene.add.text(fascia?.x ?? (hx - (comicIceCream ? 4 : 0)), fascia?.y ?? (hy + (comicIceCream ? 18 : 0)), sign, {
                    fontFamily: 'Arial Black', fontSize: fascia ? 16 : comicIceCream ? 18 : 20, color: comicIceCream ? '#252032' : '#ffffff',
                    stroke: '#000000', strokeThickness: comicIceCream ? 0 : 4, align: 'center'
                }).setOrigin(0.5).setData('houseId',id);
                if(fascia)label.setDepth(10+(hy+hh/2)/1000+.0001).setScale(Math.min(1,(hw-46)/label.width),1);
            }
            else if (!player && shopType !== 'petrol' && shopType !== 'hospital')
            {
                drawComicHouseRoof(scene, hx, hy, hw, hh, colour);
            }

            //  Front door on the facing side
            if (facing && !comicIceCream && !streetShop && shopType !== 'petrol' && shopType !== 'hospital')
            {
                const veryDark = Phaser.Display.Color.IntegerToColor(colour).darken(60).color;

                if (facing === 'north') scene.add.rectangle(hx, hy - hh / 2 + 13, 44, 18, veryDark);
                if (facing === 'south') scene.add.rectangle(hx, hy + hh / 2 - 13, 44, 18, veryDark);
                if (facing === 'west') scene.add.rectangle(hx - hw / 2 + 13, hy, 18, 44, veryDark);
                if (facing === 'east') scene.add.rectangle(hx + hw / 2 - 13, hy, 18, 44, veryDark);
            }

            //  Name across the roof of his own home, shrunk to fit the house
            if (player)
            {
                const name = loadPlayerName().trim();

                const plate = scene.add.text(hx, hy, name.length > 0 ? `${name}'s` : 'Home', {
                    fontFamily: 'Arial Black', fontSize: 26, color: '#ffffff', stroke: '#000000', strokeThickness: 5
                }).setOrigin(0.5);

                if (plate.width > hw - 12)
                {
                    plate.setScale((hw - 12) / plate.width);
                }
            }

        }
        solid(rect);

        houses.push({ id, x: hx, y: hy, width: hw, height: hh, colour, sign, sells, shopType, player, style });
    };

    for (let r = 0; r < rows; r++)
    {
        for (let c = 0; c < cols; c++)
        {
            const t = extraRoads.has(`${c},${r}`) ? 'R' : map.tiles[r][c];
            const cx = c * TILE + TILE / 2;
            const cy = r * TILE + TILE / 2;
            if(t!=='R' && t!=='S' && t!=='W') drawStreetTerrain(scene,cx,cy,TILE,'grass',c,r);

            //  A tunnel tile only reveals itself where it meets ordinary
            //  surface road (its entrance/exit) — everywhere else along its
            //  length it's hidden, drawn as whatever terrain was really
            //  there, with no collision, so the car can pass underneath
            const isTunnelHere = tunnelTiles.has(`${c},${r}`);
            const tunnelHidden = isTunnelHere
                && !isPlainRoad(c - 1, r) && !isPlainRoad(c + 1, r) && !isPlainRoad(c, r - 1) && !isPlainRoad(c, r + 1);

            if (tunnelHidden)
            {
                hiddenTunnelTiles.add(`${c},${r}`);
            }

            if (t === 'R' && tunnelHidden)
            {
                const original = map.tiles[r][c];

                if (original === 'T')
                {
                    // The tunnel surface is decorative; the road underneath stays passable.
                    if (!comicTree(scene, cx, cy, (c + r * 2) % 3))
                    {
                        scene.add.circle(cx, cy, 34, 0x2e7d32);
                        scene.add.circle(cx, cy, 20, 0x43a047);
                    }
                }
                else if (original === 'S')
                {
                    scene.add.rectangle(cx, cy, TILE, TILE, 0xffe082);
                }
                else if (original === 'W')
                {
                    scene.add.rectangle(cx, cy, TILE, TILE, 0x29b6f6);
                    scene.add.rectangle(cx - 40 + ((c * 13 + r * 7) % 80), cy - 30 + ((c * 31 + r * 17) % 60), 44, 6, 0x81d4fa);
                }

                //  A faint marker so the route is still findable, without
                //  breaking the "hidden underground" look
                scene.add.circle(cx, cy, 18, 0x333333, 0.4);
            }
            else if (t === 'R')
            {
                drawStreetTerrain(scene,cx,cy,TILE,'road',c,r);

                //  Kerbs along edges that meet grass
                if (tileAt(c, r - 1) !== null && !isRoad(c, r - 1) && tileAt(c, r - 1) !== 'W')
                {
                    scene.add.rectangle(cx, r * TILE + 6, TILE, 12, COMIC_KERB);
                }

                if (tileAt(c, r + 1) !== null && !isRoad(c, r + 1) && tileAt(c, r + 1) !== 'W')
                {
                    scene.add.rectangle(cx, (r + 1) * TILE - 6, TILE, 12, COMIC_KERB);
                }

                if (tileAt(c - 1, r) !== null && !isRoad(c - 1, r) && tileAt(c - 1, r) !== 'W')
                {
                    scene.add.rectangle(c * TILE + 6, cy, 12, TILE, COMIC_KERB);
                }

                if (tileAt(c + 1, r) !== null && !isRoad(c + 1, r) && tileAt(c + 1, r) !== 'W')
                {
                    scene.add.rectangle((c + 1) * TILE - 6, cy, 12, TILE, COMIC_KERB);
                }

                //  Centre-line dashes on straight stretches only
                const n = isRoad(c, r - 1);
                const s = isRoad(c, r + 1);
                const e = isRoad(c + 1, r);
                const w = isRoad(c - 1, r);

                if (n && s && !e && !w)
                {
                    scene.add.rectangle(cx, cy, 8, 60, COMIC_CENTRE_LINE);
                }
                else if (e && w && !n && !s)
                {
                    scene.add.rectangle(cx, cy, 60, 8, COMIC_CENTRE_LINE);
                }

                //  Two roads crossing — visual only, never a solid() call,
                //  so both directions stay fully drivable exactly as if
                //  they'd never actually met
                const crossing = crossingByTile.get(`${c},${r}`);

                if (crossing === 'ns-over')
                {
                    //  East-west traffic disappears under the deck
                    scene.add.rectangle(c * TILE + 6, cy, 46, 60, 0x263238);
                    scene.add.rectangle((c + 1) * TILE - 6, cy, 46, 60, 0x263238);

                    //  The north-south deck, raised over the top
                    scene.add.rectangle(cx + 8, cy + 8, 74, TILE, 0x000000, 0.18);
                    scene.add.rectangle(cx, cy, 74, TILE, 0xa1887f).setStrokeStyle(4, 0x6d4c41);
                }
                else if (crossing === 'ew-over')
                {
                    //  North-south traffic disappears under the deck
                    scene.add.rectangle(cx, r * TILE + 6, 60, 46, 0x263238);
                    scene.add.rectangle(cx, (r + 1) * TILE - 6, 60, 46, 0x263238);

                    //  The east-west deck, raised over the top
                    scene.add.rectangle(cx + 8, cy + 8, TILE, 74, 0x000000, 0.18);
                    scene.add.rectangle(cx, cy, TILE, 74, 0xa1887f).setStrokeStyle(4, 0x6d4c41);
                }

                //  A tunnel entrance/exit — the dark opening the road
                //  disappears into, right where it meets the surface
                if (isTunnelHere)
                {
                    scene.add.ellipse(cx, cy, TILE * 0.62, TILE * 0.42, 0x1a1a1a).setStrokeStyle(4, 0x000000);
                }
            }
            else if (t === 'T')
            {
                const tree = scene.add.circle(cx, cy, 34, 0x2e7d32);
                if (comicTree(scene, cx, cy, (c + r * 2) % 3))
                {
                    tree.setVisible(false);
                }
                else
                {
                    scene.add.circle(cx, cy, 20, 0x43a047);
                }

                scene.physics.add.existing(tree, true);
                (tree.body as Phaser.Physics.Arcade.StaticBody).setCircle(34);
                obstacles.add(tree);
            }
            else if (t === 'S')
            {
                drawStreetTerrain(scene,cx,cy,TILE,'sand',c,r);
            }
            else if (t === 'W')
            {
                const bank=tileAt(c-1,r)==='S'?0:tileAt(c,r-1)==='S'?1:
                    tileAt(c+1,r)==='S'?2:tileAt(c,r+1)==='S'?3:undefined;
                drawStreetTerrain(scene,cx,cy,TILE,'water',c,r,bank);
                const water = scene.add.rectangle(cx, cy, TILE, TILE).setData('waterSurface', true);
                solid(water);
            }
        }
    }

    //  An empty plot: dirt, corner stakes and a construction sign
    const placeSite = (id: string, col: number, row: number, w: number, h: number, restoresSpecialBuilding: boolean) => {

        const sx = (col + w / 2) * TILE;
        const sy = (row + h / 2) * TILE;
        const sw = w * TILE - 40;
        const sh = h * TILE - 40;

        drawStreetBuildSite(scene,sx,sy,sw,sh);

        sites.push({ id, x: sx, y: sy, width: sw, height: sh, restoresSpecialBuilding });
    };

    //  One distinctive, solid, non-interactive structure per town. Each
    //  kind's main body becomes the physics obstacle (same one-shape-solid
    //  pattern as trees); everything else layered on top is purely visual.
    const placeLandmark = (id: string, col: number, row: number, w: number, h: number, kind: LandmarkSpec['kind']) => {

        const cx = (col + w / 2) * TILE;
        const cy = (row + h / 2) * TILE;

        // Maintain the original per-landmark collision and ID. The new
        // render layers don't change navigation, build tiles or animations.
        const size = pierDeckSize(w * TILE, h * TILE);
        const hit=kind==='clock-tower'?[cy+20,70,130]:
            kind==='windmill'?[cy+40,56,120]:
            kind==='pier'?[cy,size.width,size.height]:
            [cy+50-3*26,50-3*4,26];

        solid(scene.add.rectangle(cx,hit[0],hit[1],hit[2]).setName(id).setVisible(false));
        drawComicLandmark(scene,id,kind,cx,cy,size.width,size.height);
    };

    //  Draw everything the data pass decided on
    for (const spec of houseSpecs)
    {
        placeHouse(spec.id, spec.col, spec.row, spec.w, spec.h, spec.colour, spec.facing, spec.sign, spec.sells, spec.shopType, spec.player);
    }

    //  Declared here (rather than alongside the landmarkSpecs loop below)
    //  so a rebuilt former-landmark site can push into it too
    const landmarks: PlacedLandmark[] = [];

    for (const spec of siteSpecs)
    {
        const built = builtHouses[spec.id];

        if (built && spec.restore?.type === 'landmark')
        {
            //  The player built here and this plot used to be a landmark —
            //  restore it as that landmark rather than a generic house, so
            //  knocking one down is never a one-way trip
            const kind = spec.restore.kind;

            placeLandmark(spec.id, spec.col, spec.row, spec.w, spec.h, kind);

            landmarks.push({
                id: spec.id,
                x: (spec.col + spec.w / 2) * TILE,
                y: (spec.row + spec.h / 2) * TILE,
                width: spec.w * TILE,
                height: spec.h * TILE,
                kind
            });
        }
        else if (built)
        {
            //  The player built here: a real house stands on the plot now
            //  — restoring the original sign/sells/shopType if this plot
            //  used to be a shop, so a demolished shop comes back as itself
            const restore = spec.restore?.type === 'house' ? spec.restore : undefined;

            placeHouse(spec.id, spec.col, spec.row, spec.w, spec.h, built.colour, restore?.facing ?? 'south', restore?.sign, restore?.sells, restore?.shopType, false, built.style);
        }
        else
        {
            placeSite(spec.id, spec.col, spec.row, spec.w, spec.h,
                spec.restore?.type === 'landmark' || (spec.restore?.type === 'house' && !!(spec.restore.sign || spec.restore.shopType)));
        }
    }

    //  ---- Unlock hints: a signpost on each still-locked edge tile so the
    //  player can see where a new town is waiting to be reached by road ----

    for (const marker of unlockMarkers)
    {
        const x = (marker.col + 0.5) * TILE;
        const y = (marker.row + 0.5) * TILE;
        const targetData = scene.cache.json.get(mapCacheKey(marker.unlocksMap)) as MapData | undefined;
        const label = targetData?.name ?? marker.unlocksMap;

        //  A faint green highlight marking the tile as buildable
        scene.add.rectangle(x, y, TILE - 16, TILE - 16, 0x9ccc65, 0.45).setStrokeStyle(4, 0x558b2f).setDepth(4);

        //  A little signpost above it naming the town
        scene.add.rectangle(x, y, 10, TILE * 0.42, 0x795548).setStrokeStyle(2, 0x4e342e).setDepth(5);
        scene.add.rectangle(x, y - TILE * 0.28, 168, 44, 0xfff3e0).setStrokeStyle(4, 0x5d4037).setDepth(5);
        scene.add.text(x, y - TILE * 0.28, `→ ${label}`, {
            fontFamily: 'Arial Black', fontSize: 18, color: '#3e2723'
        }).setOrigin(0.5).setDepth(5);
    }

    for (const spec of landmarkSpecs)
    {
        placeLandmark(spec.id, spec.col, spec.row, spec.w, spec.h, spec.kind);

        landmarks.push({
            id: spec.id,
            x: (spec.col + spec.w / 2) * TILE,
            y: (spec.row + spec.h / 2) * TILE,
            width: spec.w * TILE,
            height: spec.h * TILE,
            kind: spec.kind
        });
    }

    //  Cars scattered along the roads. They drive themselves once the scene
    //  is running (see Driving.ts) — here we just draw them and hand back a
    //  dynamic (movable) body each, sized as a circle like the player's own
    //  car since they need to freely turn through all four headings.
    const facingRotation: Record<Edge, number> = {
        north: 0,
        south: Math.PI,
        east: Math.PI / 2,
        west: -Math.PI / 2
    };

    const npcCars: PlacedNpcCar[] = [];

    map.cars?.forEach(car => {

        const cx = (car.col + 0.5) * TILE;
        const cy = (car.row + 0.5) * TILE;
        const facing = car.facing ?? 'north';
        const colour = parseColour(car.colour, 0xbdbdbd);

        const npc = scene.add.container(cx, cy, streetCarShapes(scene, car.model ?? 'hatch', colour));
        const heading = facingRotation[facing];
        faceStreetVehicle(npc,heading);

        scene.physics.add.existing(npc);
        (npc.body as Phaser.Physics.Arcade.Body).setCircle(34);

        npcCars.push({ container: npc, col: car.col, row: car.row, heading });

    });

    const yard = yardObj ? drawYard(scene, yardObj, tileAt) : null;

    //  A road built out to the edge earns a real exit here — merged in
    //  fresh each time rather than ever rewriting the static map JSON
    const effectiveExits: Partial<Record<Edge, string>> = { ...map.exits, ...loadExtraExits()[map.id] };

    const edgePassages = findEdgePassages(map, activeMaps, effectiveExits, extraRoads);
    buildEdgeWalls(scene, obstacles, cols, rows, edgePassages);
    drawSignposts(scene, map, cols, rows, extraRoads, effectiveExits);

    const start = map.start
        ? { x: (map.start.col + 0.5) * TILE, y: (map.start.row + 0.5) * TILE }
        : { x: width / 2, y: height / 2 };

    //  Everything build mode must not let the player pave over — the auto-site
    //  system's `occupied` set, minus the unlock tiles (which he's meant to
    //  build on) and minus player roads (already road, rejected separately)
    const blockedTiles = new Set(occupied);

    for (const key of unlockPathTiles)
    {
        blockedTiles.delete(key);
    }

    for (const key of extraRoads)
    {
        blockedTiles.delete(key);
    }

    return { obstacles, edgePassages, width, height, start, houses, sites, npcCars, yard, landmarks, unlockMarkers, blockedTiles, extraRoads, tunnelTiles, hiddenTunnelTiles };
}

//  The builders' yard: a fenced gravel plot the fleet parks in. The player
//  drives in/out via the road tile alongside it (the spawn point).
function drawYard (scene: Scene, obj: MapObject, tileAt: (c: number, r: number) => string | null): PlacedYard
{
    const w = obj.w ?? 3;
    const h = obj.h ?? 2;
    const x = (obj.col + w / 2) * TILE;
    const y = (obj.row + h / 2) * TILE;
    const pw = w * TILE - 16;
    const ph = h * TILE - 16;

    // Open gravel parking with short fence rails. Keep vehicle slots and
    // the road approach exactly where they were.
    const left=x-pw/2,right=x+pw/2,top=y-ph/2,bottom=y+ph/2;
    const art=scene.add.graphics().setName('comic-builders-yard-parking');
    art.fillStyle(0x77634e,.3).fillRoundedRect(left+7,top+6,pw,ph,12);
    art.fillStyle(0xb3a084).fillRoundedRect(left,top,pw,ph,11);
    for(let i=0;i<530;i++){
        const px=left+8+((i*157)%Math.max(1,pw-16)),py=top+8+((i*131)%Math.max(1,ph-16));
        art.fillStyle(i%2?0xe0cba2:0x786750,.28).fillEllipse(px,py,2+i%6,1+i%3);
    }
    for(const py of [top+8,bottom-8]) {
        const fence=[ [left+13,left+pw*.34], [left+pw*.63,right-13] ];
        for(const [l,r] of fence){
            art.lineStyle(7,0x6d5545).lineBetween(l,py,r,py);
            art.lineStyle(3,0xe3cba1).lineBetween(l,py-4,r,py-4);
            for(let px=l;px<=r;px+=44) {
                art.fillStyle(0x765744).fillRoundedRect(px-4,py-12,9,19,2);
                art.fillStyle(0xd9bc92).fillEllipse(px,py-12,9,5);
            }
        }
    }
    drawComicYardWorkshop(scene,x,y,pw,ph);

    //  Find a road tile touching the yard to drive out onto, and face away
    //  from the yard so he pulls onto the road rather than back into it
    const edges: { tiles: [number, number][]; heading: number }[] = [
        { tiles: range(obj.col, w).map(c => [ c, obj.row - 1 ] as [number, number]), heading: 0 },
        { tiles: range(obj.col, w).map(c => [ c, obj.row + h ] as [number, number]), heading: Math.PI },
        { tiles: range(obj.row, h).map(r => [ obj.col - 1, r ] as [number, number]), heading: -Math.PI / 2 },
        { tiles: range(obj.row, h).map(r => [ obj.col + w, r ] as [number, number]), heading: Math.PI / 2 }
    ];

    let spawnX = x;
    let spawnY = y;
    let spawnHeading = 0;

    for (const edge of edges)
    {
        const road = edge.tiles.find(([ c, r ]) => tileAt(c, r) === 'R');

        if (road)
        {
            spawnX = (road[0] + 0.5) * TILE;
            spawnY = (road[1] + 0.5) * TILE;
            spawnHeading = edge.heading;
            break;
        }
    }

    //  Parking slots in a 4x2 grid inside the yard (first 7 used by the fleet)
    const slots: { x: number; y: number }[] = [];
    const slotCols = 4;
    const slotRows = 2;

    for (let sr = 0; sr < slotRows; sr++)
    {
        for (let sc = 0; sc < slotCols; sc++)
        {
            slots.push({
                x: x - pw / 2 + pw * (sc + 0.5) / slotCols,
                y: y - ph / 2 + ph * (sr + 0.5) / slotRows
            });
        }
    }

    return { id: obj.id ?? 'yard', x, y, width: pw, height: ph, spawnX, spawnY, spawnHeading, slots };
}

function range (start: number, count: number): number[]
{
    return Array.from({ length: count }, (_, i) => start + i);
}

type EdgePassages = Partial<Record<Edge, { target: MapData; open: boolean[] }>>;

function findEdgePassages (map: MapData, maps: Record<string, MapData>, exits: Partial<Record<Edge, string>>, localRoads: Set<string>): EdgePassages
{
    const built = loadBuiltHouses();
    const demolished = new Set(loadDemolished());
    const roads = loadExtraRoads();
    const sites = loadExtraSites();
    const parked = Object.values(loadFleet().parked);
    const passages: EdgePassages = {};

    const footprint = (m: MapData, col: number, row: number): MapObject | undefined =>
        m.objects?.find(o => col >= o.col && col < o.col + (o.w ?? (o.type === 'yard' ? 3 : 1))
            && row >= o.row && row < o.row + (o.h ?? (o.type === 'yard' ? 2 : 1)));

    const passable = (m: MapData, edge: Edge, index: number): boolean => {
        const col = edge === 'west' ? 0 : edge === 'east' ? m.tiles[0].length - 1 : index;
        const row = edge === 'north' ? 0 : edge === 'south' ? m.tiles.length - 1 : index;
        const tile = m.tiles[row]?.[col];
        if (!tile || m.cars?.some(car => car.col === col && car.row === row)) return false;

        const object = footprint(m, col, row);
        // The yard can contain the player's parked vehicles right at the edge.
        if (object?.type === 'yard') return false;

        if (object)
        {
            const id = object.id ?? `${m.id}-${object.type === 'house' ? 'object' : object.type}-${m.objects!.indexOf(object)}`;
            if (built[id] || (object.type !== 'site' && !demolished.has(id))) return false;
        }

        const paved = m.id === map.id ? localRoads.has(`${col},${row}`)
            : !object && roads[m.id]?.some(t => t.col === col && t.row === row && savedRoadIsPaved(tile, t.tunnel));
        if (paved) return true;
        if (!object && sites[m.id]?.some(t => t.col === col && t.row === row && built[t.id])) return false;
        if (tile === 'H' || m.legend?.[tile]?.type === 'house')
        {
            const id = `${m.id}-house-${col}x${row}`;
            return demolished.has(id) && !built[id];
        }
        return tile === '.' || tile === 'S' || tile === 'R';
    };

    const parkedAtArrival = (m: MapData, edge: Edge, i: number): boolean => {
        const horizontal = edge === 'east' || edge === 'west';
        const depth = horizontal ? m.tiles[0].length * TILE : m.tiles.length * TILE;
        const arrival = edge === 'east' || edge === 'south' ? EDGE_ENTRY_INSET : depth - EDGE_ENTRY_INSET;
        return parked.some(spot => {
            if (spot.mapId !== m.id) return false;
            const across = horizontal ? spot.y : spot.x;
            const along = horizontal ? spot.x : spot.y;
            // The longest parked vehicle has a 70 px half-length.
            const clearance = 70 + CAR_RADIUS;
            return Math.abs(along - arrival) <= clearance
                && across + clearance >= i * TILE && across - clearance <= (i + 1) * TILE;
        });
    };

    for (const edge of Object.keys(exits) as Edge[])
    {
        const target = maps[exits[edge]!];
        if (!target) continue;
        const count = edge === 'east' || edge === 'west' ? map.tiles.length : map.tiles[0].length;
        const open = Array.from({ length: count }, (_, i) =>
            passable(map, edge, i) && passable(target, OPPOSITE_EDGE[edge], i) && !parkedAtArrival(target, edge, i));
        passages[edge] = { target, open };
    }

    return passages;
}

export function edgeDestination (passages: EdgePassages, edge: Edge, lateral: number): MapData | undefined
{
    const passage = passages[edge];
    if (!passage) return undefined;

    // Keep the full car footprint within the same corridor that the edge walls open.
    const first = Math.floor((lateral - CAR_RADIUS) / TILE);
    const last = Math.floor((lateral + CAR_RADIUS) / TILE);
    for (let i = first; i <= last; i++)
    {
        if (!passage.open[i]) return undefined;
    }
    return passage.target;
}

function buildEdgeWalls (scene: Scene, obstacles: Phaser.Physics.Arcade.StaticGroup, cols: number, rows: number, passages: EdgePassages)
{
    const width = cols * TILE;
    const height = rows * TILE;

    const addWall = (x: number, y: number, w: number, h: number) => {
        const wall = scene.add.rectangle(x, y, w, h);
        scene.physics.add.existing(wall, true);
        obstacles.add(wall);
    };

    const buildEdge = (count: number, isOpen: (i: number) => boolean, place: (center: number, length: number) => void) => {

        let runStart = -1;

        for (let i = 0; i <= count; i++)
        {
            const open = i < count ? isOpen(i) : true;

            if (!open && runStart === -1)
            {
                runStart = i;
            }
            else if (open && runStart !== -1)
            {
                const length = (i - runStart) * TILE;
                place(runStart * TILE + length / 2, length);
                runStart = -1;
            }
        }
    };

    buildEdge(cols, c => !!passages.north?.open[c], (center, length) => addWall(center, 0, length, 60));
    buildEdge(cols, c => !!passages.south?.open[c], (center, length) => addWall(center, height, length, 60));
    buildEdge(rows, r => !!passages.west?.open[r], (center, length) => addWall(0, center, 60, length));
    buildEdge(rows, r => !!passages.east?.open[r], (center, length) => addWall(width, center, 60, length));
}

//  A small sign naming the town on the other side of each exit, derived
//  entirely from map.exits and the road gap in the edge wall — no JSON
//  authoring needed. Purely decorative, never added to obstacles, so it
//  can never block the exit it's labelling.
function drawSignposts (scene: Scene, map: MapData, cols: number, rows: number, extraRoads: Set<string>, exits: Partial<Record<Edge, string>>)
{
    const isRoadTile = (c: number, r: number) => extraRoads.has(`${c},${r}`) || map.tiles[r][c] === 'R';

    const placeSignpost = (x: number, y: number, targetId: string) => {

        const targetData = scene.cache.json.get(mapCacheKey(targetId)) as MapData | undefined;
        const label = targetData?.name ?? targetId;

        scene.add.rectangle(x, y, 10, 56, 0x795548).setStrokeStyle(2, 0x4e342e);

        const board = scene.add.rectangle(x, y - 46, 150, 42, 0xfff3e0);
        board.setStrokeStyle(4, 0x5d4037);

        scene.add.text(x, y - 46, `→ ${label}`, {
            fontFamily: 'Arial Black', fontSize: 18, color: '#3e2723'
        }).setOrigin(0.5);
    };

    //  The single tile index along an edge where a road actually crosses it
    const findGapIndex = (length: number, isRoad: (i: number) => boolean): number | null => {

        for (let i = 0; i < length; i++)
        {
            if (isRoad(i))
            {
                return i;
            }
        }

        return null;
    };

    if (exits.north)
    {
        const gap = findGapIndex(cols, c => isRoadTile(c, 0));

        if (gap !== null)
        {
            placeSignpost((gap + 1.6) * TILE, TILE * 0.55, exits.north);
        }
    }

    if (exits.south)
    {
        const gap = findGapIndex(cols, c => isRoadTile(c, rows - 1));

        if (gap !== null)
        {
            placeSignpost((gap + 1.6) * TILE, (rows - 1) * TILE + TILE * 0.45, exits.south);
        }
    }

    if (exits.west)
    {
        const gap = findGapIndex(rows, r => isRoadTile(0, r));

        if (gap !== null)
        {
            placeSignpost(TILE * 0.55, (gap + 1.6) * TILE, exits.west);
        }
    }

    if (exits.east)
    {
        const gap = findGapIndex(rows, r => isRoadTile(cols - 1, r));

        if (gap !== null)
        {
            placeSignpost((cols - 1) * TILE + TILE * 0.45, (gap + 1.6) * TILE, exits.east);
        }
    }
}
