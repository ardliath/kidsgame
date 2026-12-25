import { season } from '../seasonalTheme';
import { drawSnowfall } from '../seasonalArt';
import { hitsPierRail, onPierDeck, pierDeckBounds } from '../pierWalking';
import { drawLandscape, loadLandscaping, saveLandscaping, LANDSCAPE_TOOLS, LANDSCAPE_NEIGHBOURS, joinsNeighbours, type LandscapeArt, type LandscapeKind, type Landscaping } from '../landscaping';
import { STREET_DEPTH } from '../comicStreet';
import { COMIC_ASPHALT } from '../comicRoadPalette';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { streetLife, type StreetActor } from '../streetLife';
import { createIndoorWalker } from '../indoorWalker';
import { streetCarShapes, faceStreetVehicle, CAR_MODELS, DEFAULT_COLOUR } from '../carShapes';
import { GAME_WIDTH, VIEW_HEIGHT, horizontalInset } from '../layout';
import { DeliveriesConfig, DeliveryJob, generateJob, introductoryDelivery } from '../deliveries';
import { DELIVERY_ARROW_HEIGHT, deliveryArrowTipY, deliveryMarkerBuilding } from '../deliveryMarker';
import { buildMap, CAR_RADIUS, DEFAULT_MAP, Edge, EDGE_ENTRY_INSET, edgeDestination, generateAdjacentMap, loadActiveMaps, MapData, mapCacheKey, PlacedHouse, PlacedLandmark, PlacedNpcCar, PlacedSite, PlacedUnlockMarker, PlacedYard, TILE } from '../mapBuilder';
import { findNextHop } from '../navigation';
import { guideRoads, type Maneuver } from '../satnav';
import { initSfx, playBrake, playCrunch, playSplash } from '../sfx';
import { loadCarStyle, loadCoins, loadCurrentMap, loadDelivery, loadDeliveryIntroSeen, loadDemolished, loadDirt, loadExtraRoads, loadFleet, loadFuel, loadNavTarget, NavTarget, pantryExists, saveCoins, saveCurrentMap, saveDelivery, saveDemolished, saveDirt, saveExtraExit, saveExtraRoad, saveExtraRoads, saveFleet, saveFuel, saveGeneratedMap, saveNavTarget, savePantry, saveUnlockedTown, SaveData } from '../storage';
import { Dashboard } from './Dashboard';
import { tunnelsEnabled } from '../features';

//  Speed at which steering reaches full grip, and the fastest the car can
//  turn once gripped. Turn radius at full lock bottoms out at
//  GRIP_SPEED / MAX_TURN_RATE, so these two together set how tight a
//  corner feels — keep that above ~half a tile or it starts to spin in place.
const GRIP_SPEED = 130;
const MAX_TURN_RATE = 1.1;

//  Delivery drivers get paid too!
const DELIVERY_REWARD = 8;

//  Seconds of continuous driving to empty a full tank; below this fraction
//  remaining, the engine gets sluggish rather than ever cutting out
const FUEL_DRAIN_SECONDS = 360;
const FUEL_LOW_THRESHOLD = 0.2;
const FUEL_LOW_FLOOR = 0.35;

//  Cost of a full tank; a part-fill costs proportionally less, with a
//  minimum of 1 coin so topping up is never free
const FUEL_FULL_PRICE = 10;

//  Seconds of continuous driving to go from spotless to fully dirty
const DIRT_ACCUM_SECONDS = 720;

//  Small low-alpha speckles overlaid on the top-down car, one per position
//  filled in as dirt climbs — a cheap "he could do with a wash" tell
const DIRT_SPECKLE_OFFSETS: { x: number; y: number }[] = [
    { x: -12, y: -18 }, { x: 10, y: -8 }, { x: -8, y: 6 },
    { x: 12, y: 18 }, { x: -14, y: 22 }, { x: 6, y: -22 }
];

//  NPC traffic: a gentle constant speed, and the four directions they can
//  choose between at each tile centre
const NPC_SPEED = 80;
const WALK_SPEED = 166;
const FOOT_RADIUS = 13;
const BOARDING_DISTANCE = 108;

const NPC_DIRS: { dx: number; dy: number; heading: number }[] = [
    { dx: 0, dy: -1, heading: 0 },
    { dx: 1, dy: 0, heading: Math.PI / 2 },
    { dx: 0, dy: 1, heading: Math.PI },
    { dx: -1, dy: 0, heading: -Math.PI / 2 }
];

interface NpcCarState
{
    container: Phaser.GameObjects.Container;
    heading: number;
    targetX: number;
    targetY: number;
    stuckTime: number;
}

interface EntryState
{
    x: number;
    y: number;
    heading: number;
    speed: number;
}

//  What the pop-up bubble beside the car offers: building on a plot,
//  visiting a house, going into a shop, swapping into a parked vehicle, or
//  picking up/delivering the active delivery job
type ActionTarget =
    { kind: 'build'; site: PlacedSite } |
    { kind: 'visit'; house: PlacedHouse } |
    { kind: 'shop'; house: PlacedHouse } |
    { kind: 'swap'; model: string; x: number; y: number; heading: number; height: number } |
    { kind: 'pickup'; x: number; y: number; height: number } |
    { kind: 'deliver'; x: number; y: number; height: number } |
    { kind: 'refuel'; house: PlacedHouse } |
    { kind: 'beach'; x: number; y: number; height: number };

interface DrivingData
{
    mapId?: string;
    entry?: EntryState;
    fromYard?: boolean;
}

// The tools sit beside the map; only the card list scrolls.
const LAND_PANEL = { x: 982, y: 241, w: 280, h: 383 };
const LAND_LIST = { x: 996, y: 292, w: 240, h: 267, row: 82 };
const LAND_ITEMS = [...LANDSCAPE_TOOLS, 'erase'] as const;
const LAND_COPY: Record<typeof LAND_ITEMS[number], [string,string]> = {
    tree:['Tree','A shady canopy'], bush:['Bush','A low shrub'], flowers:['Flowers','A splash of colour'],
    fence:['Fence','Joins nearby fences'], tarmac:['Tarmac','A paved surface'],
    gravel:['Gravel path','Joins nearby paths'], bench:['Park bench','A quiet spot to sit'],
    picnic:['Picnic table','Lunch in the park'], pond:['Duck pond','Watch the ducks swim'],
    erase:['Erase','Remove your scenery']
};
const LAND_MAX_SCROLL = LAND_ITEMS.length * LAND_LIST.row - LAND_LIST.h;

export class Driving extends Scene
{
    car: Phaser.GameObjects.Container;
    private walker: ReturnType<typeof createIndoorWalker> | null = null;
    private walkerShadow: Phaser.GameObjects.Ellipse | null = null;
    private carMarker: Phaser.GameObjects.Container | null = null;
    private solids!: Phaser.Physics.Arcade.StaticGroup;
    private parkedObstacles!: Phaser.Physics.Arcade.StaticGroup;
    private snowfall: Phaser.GameObjects.Graphics | null = null;
    private streetHud!: Phaser.Cameras.Scene2D.Camera;

    private screenSpace<T extends Phaser.GameObjects.GameObject>(obj: T): T
    {
        obj.cameraFilter &= ~this.streetHud.id;
        this.cameras.main.ignore(obj);
        if (obj instanceof Phaser.GameObjects.Container) obj.list.forEach(child => this.screenSpace(child));
        return obj;
    }


    speed = 0;
    heading = 0;

    //  Dirt speckles overlaid on the driven car, refreshed only when the
    //  filled-in count actually changes
    dirtSpeckles: Phaser.GameObjects.Arc[] = [];
    dirtSpeckleCount = 0;

    map: MapData;
    mapWidth = 0;
    mapHeight = 0;
    startPos: { x: number; y: number };
    houses: PlacedHouse[] = [];
    sites: PlacedSite[] = [];
    landmarks: PlacedLandmark[] = [];
    extraRoads: Set<string> = new Set();
    tunnelTiles: Set<string> = new Set();
    hiddenTunnelTiles: Set<string> = new Set();
    unlockMarkers: PlacedUnlockMarker[] = [];
    blockedTiles: Set<string> = new Set();
    npcCars: NpcCarState[] = [];
    npcGroup: Phaser.Physics.Arcade.Group;

    //  Road-build mode: tap empty squares next to a road to pave them
    roadMode = false;
    buildTool: 'road' | 'tunnel' | 'demolish' | 'landscaping' = 'road';
    landscapeTool: LandscapeKind | 'erase' = 'tree';
    landscaping: Landscaping = {};
    landscapeArt = new Map<string, LandscapeArt>();
    landscapeButtons: Phaser.GameObjects.Graphics[] = [];
    private landscapePanel: Phaser.GameObjects.Container | null = null;
    private landscapeList: Phaser.GameObjects.Container | null = null;
    private landscapeListCamera: Phaser.Cameras.Scene2D.Camera | null = null;
    private landscapeListIgnore: ((obj: Phaser.GameObjects.GameObject) => void) | null = null;
    private landscapeThumb: Phaser.GameObjects.Rectangle | null = null;
    private landscapeScroll = 0;
    private landscapeDrag: { pointerId: number; y: number; initial: number; moved: boolean } | null = null;
    landscapeTab: Phaser.GameObjects.Container | null = null;
    landscapeCursor: Phaser.GameObjects.Rectangle | null = null;
    buildDone: Phaser.GameObjects.Container | null = null;
    private landscapeGhosts = new Map<string, LandscapeArt | null>();
    private landscapeGhostKey: string | null = null;
    private pendingLandscape: { col: number; row: number } | null = null;
    private landscapeApply: Phaser.GameObjects.Container | null = null;
    private landscapeApplyLabel: Phaser.GameObjects.Text | null = null;
    roadModeLayer: Phaser.GameObjects.Container | null = null;
    buildBanner: Phaser.GameObjects.Text | null = null;
    roadToolRoad: Phaser.GameObjects.Container | null = null;
    roadToolTunnel: Phaser.GameObjects.Container | null = null;
    roadToolDemolish: Phaser.GameObjects.Container | null = null;
    crossingOverlays: Map<string, Phaser.GameObjects.GameObject[]> = new Map();

    //  Fleet vehicles left parked out in this town, offered as SWAP targets
    private parkedFleetArt: { model: string; container: Phaser.GameObjects.Container }[] = [];
    parkedFleet: { model: string; x: number; y: number; heading: number }[] = [];

    //  Sound triggers: whether he's been going fast (for the brake screech),
    //  whether he was hit last frame (for the crunch), and cooldowns so
    //  neither retriggers every frame
    wasFast = false;
    wasHit = false;
    brakeCooldown = 0;
    crunchCooldown = 0;

    private deliveryArrow!: Phaser.GameObjects.Graphics;
    actionBubble: Phaser.GameObjects.Container;
    bubbleBg: Phaser.GameObjects.Rectangle;
    bubbleLabel: Phaser.GameObjects.Text;
    private bubblePlacard: Phaser.GameObjects.Graphics;
    private bubblePaint = '';
    bubbleTarget: ActionTarget | null = null;
    transitioning = false;
    private streetActors: StreetActor[] = [];
    sceneData: DrivingData = {};

    //  The GPS: where the compass is currently pointing, and every town's
    //  data (already preloaded) so cross-town direction-finding works
    //  without needing to load anything
    navTarget: NavTarget | null = null;
    allMaps: Record<string, MapData> = {};
    edgePassages: ReturnType<typeof buildMap>['edgePassages'] = {};
    private lastInterior = { x: 0, y: 0 };
    satnavCue: { turn: Maneuver; distance: number; name: string; icon: string; phase: string } | null = null;
    private nextGuidance = 0;

    //  The active delivery job, if any
    deliveryJob: DeliveryJob | null = null;

    //  Last fuel level actually written to storage, so draining doesn't
    //  hit localStorage every frame
    fuelLastSaved = 1;
    dirtLastSaved = 0;

    constructor ()
    {
        super('Driving');
    }

    init (data: DrivingData)
    {
        this.sceneData = data ?? {};
    }

    create ()
    {
        this.speed = this.sceneData.entry?.speed ?? 0;
        this.heading = this.sceneData.entry?.heading ?? 0;
        this.transitioning = false;
        this.walker = null;
        this.walkerShadow = null;
        this.carMarker = null;

        this.navTarget = loadNavTarget();
        this.deliveryJob = loadDelivery();
        this.allMaps = loadActiveMaps(this);

        this.ensureDeliveryOffered();
        // The old compass could clear an active stop before the parcel was
        // handled. Reattach that missing target without replacing a manual pin.
        if (!this.navTarget && this.deliveryJob && this.deliveryJob.state !== 'offered')
        {
            this.setDeliveryJob(this.deliveryJob);
        }

        //  First boot only — map changes keep whatever the player was doing
        if (this.registry.get('gear') === undefined)
        {
            this.registry.set('steering', 0);
            this.registry.set('throttle', 0);
            this.registry.set('gear', 1);
        }

        //  Colour is a remembered choice; the model is always whichever
        //  vehicle the fleet says is current (the yard changes this)
        if (this.registry.get('carColour') === undefined)
        {
            this.registry.set('carColour', loadCarStyle()?.colour ?? DEFAULT_COLOUR);
        }

        this.registry.set('carModel', loadFleet().current);

        if (this.registry.get('coins') === undefined)
        {
            this.registry.set('coins', loadCoins());
        }

        //  Each vehicle has its own tank, and the outgoing one is always
        //  flushed to storage on shutdown below, so it's safe to always
        //  reload here rather than only on first boot
        this.registry.set('fuel', loadFuel(this.registry.get('carModel') as string));
        this.fuelLastSaved = this.registry.get('fuel') as number;

        this.registry.set('dirt', loadDirt(this.registry.get('carModel') as string));
        this.dirtLastSaved = this.registry.get('dirt') as number;

        //  Seed his pantry with a small starting stock the very first time,
        //  so his first cook works without a mandatory shop trip. After that
        //  it depletes as he cooks and he tops it up by shopping.
        if (!pantryExists())
        {
            const config = this.cache.json.get('recipes') as { ingredients: Record<string, { price?: number }> };
            const pantry: Record<string, number> = {};

            for (const [ id, def ] of Object.entries(config.ingredients))
            {
                if (def.price != null)
                {
                    pantry[id] = 2;
                }
            }

            savePantry(pantry);
        }

        //  Extra pointers so the wheel, pedal and gear stick work at the same time
        this.input.addPointer(3);

        //  Fresh boots resume in the town he was last driving in
        let mapId = this.sceneData.mapId ?? loadCurrentMap() ?? DEFAULT_MAP;

        if (!this.cache.json.get(mapCacheKey(mapId)))
        {
            mapId = DEFAULT_MAP;
        }

        this.registry.set('mapId', mapId);
        saveCurrentMap(mapId);
        this.map = (mapId === 'beach-town' ? this.allMaps[mapId] : undefined)
            ?? this.cache.json.get(mapCacheKey(mapId)) as MapData;

        this.streetHud = this.cameras.add(0,0,this.scale.width,VIEW_HEIGHT).setName('Flat HUD');
        const worldOnly = (obj: Phaser.GameObjects.GameObject) => this.streetHud.ignore(obj);
        this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, worldOnly);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, worldOnly));

        const built = buildMap(this, this.map, this.allMaps);
        this.solids = built.obstacles;
        this.edgePassages = built.edgePassages;
        this.mapWidth = built.width;
        this.mapHeight = built.height;
        this.startPos = built.start;
        this.houses = built.houses;
        this.sites = built.sites;
        this.landmarks = built.landmarks;
        this.extraRoads = built.extraRoads;
        this.tunnelTiles = built.tunnelTiles;
        this.hiddenTunnelTiles = built.hiddenTunnelTiles;
        this.unlockMarkers = built.unlockMarkers;
        this.blockedTiles = built.blockedTiles;
        this.landscaping = loadLandscaping(mapId);
        this.landscapeArt.clear();
        this.landscapeCursor = null;
        this.landscapeGhosts.clear();
        this.landscapeGhostKey = null;
        this.pendingLandscape = null;
        this.landscapeApply = null;
        this.landscapeApplyLabel = null;
        this.landscapePanel = null;
        this.landscapeList = null;
        this.landscapeListCamera = null;
        this.landscapeListIgnore = null;
        this.landscapeThumb = null;
        this.landscapeScroll = 0;
        this.landscapeDrag = null;
        for (const key of Object.keys(this.landscaping))
        {
            const [col, row] = key.split(',').map(Number);
            if (this.canLandscape(col, row)) this.refreshLandscapeCell(col, row);
        }
        this.roadMode = false;
        this.buildTool = 'road';
        this.roadModeLayer = null;
        this.buildBanner = null;
        this.roadToolRoad = null;
        this.roadToolTunnel = null;
        this.roadToolDemolish = null;
        this.crossingOverlays.clear();
        this.bubbleTarget = null;

        this.physics.world.setBounds(0, 0, built.width, built.height);

        //  Arriving from the yard spawns him on the road beside it, driving
        //  whatever vehicle he just picked
        let spawn = this.sceneData.entry ?? this.startPos;

        if (this.sceneData.fromYard && built.yard)
        {
            spawn = { x: built.yard.spawnX, y: built.yard.spawnY };
            this.heading = built.yard.spawnHeading;
        }

        this.car = this.buildCar(spawn.x, spawn.y);
        this.lastInterior = { x: spawn.x, y: spawn.y };
        faceStreetVehicle(this.car,this.heading);
        this.car.setDepth(10+this.car.y/1000);

        this.dirtSpeckles = [];
        this.dirtSpeckleCount = 0;
        this.updateDirtSpeckles();

        this.physics.add.collider(this.car, built.obstacles);

        this.setupNpcCars(built.npcCars, built.obstacles);
        this.streetActors = streetLife(this, mapId);
        this.setupParkedFleet(built.yard);

        //  Repaint the owned fleet when the options screen changes its colour
        this.registry.events.on('changedata-carColour', this.repaintFleet, this);
        this.registry.events.on('changedata-carModel', this.restyleCar, this);
        this.registry.events.on('changedata-dirt', this.updateDirtSpeckles, this);

        //  Sound: start the audio and reset the per-life trigger state
        initSfx();
        this.wasFast = false;
        this.wasHit = false;
        this.brakeCooldown = 0;
        this.crunchCooldown = 0;

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.registry.events.off('changedata-carColour', this.repaintFleet, this);
            this.registry.events.off('changedata-carModel', this.restyleCar, this);
            this.registry.events.off('changedata-dirt', this.updateDirtSpeckles, this);

            //  Flush the outgoing vehicle's tank and dirt so the next create()
            //  (a new town, or a different vehicle entirely) reads an
            //  up-to-date value
            saveFuel(this.registry.get('carModel') as string, (this.registry.get('fuel') as number) ?? 1);
            saveDirt(this.registry.get('carModel') as string, (this.registry.get('dirt') as number) ?? 0);
        });

        const cam = this.cameras.main;
        cam.setViewport(0, 0, this.scale.width, VIEW_HEIGHT).setZoom(1,STREET_DEPTH);
        cam.setBounds(0, 0, built.width, built.height);
        cam.startFollow(this.car, true, 0.08, 0.08);
        cam.fadeIn(200, 16, 32, 39);

        this.scale.on('resize', this.resizeViewport, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.scale.off('resize', this.resizeViewport, this);
        });

        this.snowfall = season.snow ? this.screenSpace(this.add.graphics().setName('seasonal-snowfall').setDepth(150)) : null;
        if (this.snowfall) drawSnowfall(this.snowfall, this.scale.width, VIEW_HEIGHT, 0);

        //  Town name, fades out after a moment
        const label = this.add.text(20, 64, season.id==='christmas' ? 'Merry Christmas! · '+this.map.name : this.map.name, {
            fontFamily: 'Arial Black', fontSize: 30, color: '#ffffff',
            stroke: '#000000', strokeThickness: 6
        }).setScrollFactor(0);

        this.screenSpace(label);
        this.tweens.add({ targets: label, alpha: 0, delay: 1500, duration: 500 });

        this.createCoinHud();
        this.satnavCue = null;
        this.nextGuidance = 0;

        this.createActionBubble();
        this.createDeliveryArrow();

        this.input.keyboard?.on('keydown-ENTER', () => {

            if (this.bubbleTarget)
            {
                this.openAction(this.bubbleTarget);
            }

        });

        //  Taps on the map area build roads while in road-build mode
        this.input.on('pointerdown', this.onRoadTap, this);
        this.input.on('pointermove', this.onLandscapeHover, this);
        this.input.on('pointermove', this.dragLandscapeList, this);
        this.input.on('pointerup', this.releaseLandscapeList, this);
        this.input.on('pointerupoutside', this.releaseLandscapeList, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.input.off('pointerdown', this.onRoadTap, this);
            this.input.off('pointermove', this.onLandscapeHover, this);
            this.input.off('pointermove', this.dragLandscapeList, this);
            this.input.off('pointerup', this.releaseLandscapeList, this);
            this.input.off('pointerupoutside', this.releaseLandscapeList, this);
            this.disposeLandscapeViewport();
        });

        if (!this.scene.isActive('Dashboard'))
        {
            this.scene.launch('Dashboard');
        }

        const loadingScreen = document.getElementById('loading-screen');
        if (loadingScreen) this.game.events.once(Phaser.Core.Events.POST_RENDER, () => loadingScreen.remove());
    }

    private resizeViewport ()
    {
        const width = this.scale.width;
        this.cameras.main.setViewport(0, 0, width, VIEW_HEIGHT);
        this.streetHud.setViewport(0, 0, width, VIEW_HEIGHT);
        const inset = horizontalInset(this);
        this.roadModeLayer?.setX(inset);
        this.landscapeListCamera?.setPosition(LAND_LIST.x + inset, LAND_LIST.y);
    }

    createCoinHud ()
    {
        const bg = this.add.rectangle(0, 0, 130, 48, 0x102027, 0.65);
        bg.setStrokeStyle(3, 0xffd54f);

        const coin = this.add.circle(-38, 0, 15, 0xffd54f).setStrokeStyle(3, 0xf9a825);

        const count = this.add.text(10, 0, String(this.registry.get('coins') ?? 0), {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffd54f'
        }).setOrigin(0.5);

        const hud = this.add.container(90, 40, [ bg, coin, count ]);
        hud.setScrollFactor(0);
        hud.setDepth(200);
        this.screenSpace(hud);

        const onCoins = (_parent: unknown, value: number) => count.setText(String(value));
        this.registry.events.on('changedata-coins', onCoins);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.registry.events.off('changedata-coins', onCoins);
        });
    }

    private createDeliveryArrow ()
    {
        const points = [
            [-13, -DELIVERY_ARROW_HEIGHT], [13, -DELIVERY_ARROW_HEIGHT],
            [13, -36], [33, -36], [0, 0], [-33, -36], [-13, -36]
        ].map(([x, y]) => new Phaser.Math.Vector2(x, y));
        const arrow = this.add.graphics().setName('delivery-destination-arrow').setDepth(99)
            .setScale(1, 1 / STREET_DEPTH).setVisible(false);
        arrow.lineStyle(11, 0x24192a).strokePoints(points, true, true);
        arrow.lineStyle(5, 0xfff4cd).strokePoints(points, true, true);
        arrow.fillStyle(0xffba28).fillPoints(points, true);
        this.deliveryArrow = arrow;
    }

    private updateDeliveryArrow ()
    {
        const building = deliveryMarkerBuilding(this.deliveryJob, this.map.id, this.houses, this.landmarks);
        this.deliveryArrow.setVisible(!!building);
        if (!building) return;

        const camera = this.cameras.main;
        const roof = building.y - building.height / 2;
        const pointer = camera.matrixCombined.transformPoint(building.x, roof);
        const isDeliveryAction = this.bubbleTarget?.kind === 'pickup' || this.bubbleTarget?.kind === 'deliver';
        const placard = this.actionBubble.visible && isDeliveryAction
            ? camera.matrixCombined.transformPoint(this.actionBubble.x, this.actionBubble.y)
            : undefined;
        const safeY = deliveryArrowTipY(pointer.x, pointer.y, this.scale.width, VIEW_HEIGHT, placard);
        this.deliveryArrow.setPosition(building.x, roof + (safeY - pointer.y) / STREET_DEPTH);
    }

    updateSatnav ()
    {
        const target = this.navTarget;
        if (!target || this.walker || this.roadMode)
        {
            this.satnavCue = null;
            return;
        }
        const here = target.mapId === this.map.id;
        const job = this.deliveryJob;
        const pickup = job?.state === 'accepted' && target.id === job.pickupId && target.mapId === job.pickupMapId;
        const dropoff = job?.state === 'carrying' && target.id === job.dropoffId && target.mapId === job.dropoffMapId;
        // A delivery remains on the satnav until the pickup/drop-off action
        // itself, not simply passing the building.
        if (here && !pickup && !dropoff && Math.hypot(this.car.x - target.x, this.car.y - target.y) < 120)
        {
            this.arriveAtNavTarget();
            return;
        }
        if (this.time.now < this.nextGuidance && this.satnavCue) return;
        this.nextGuidance = this.time.now + 140;
        const hop = here ? null : findNextHop(this.map.id, target.mapId, this.allMaps);
        const exit = hop ? this.edgePassages[hop] : null;
        const building = here && (pickup || dropoff)
            ? this.houses.find(h => h.id === target.id) ?? this.landmarks.find(l => l.id === target.id)
            : undefined;
        const nearDelivery = here && (pickup || dropoff) && Math.hypot(
            Math.max(0, Math.abs(this.car.x - target.x) - (building?.width ?? 160) / 2),
            Math.max(0, Math.abs(this.car.y - target.y) - (building?.height ?? 160) / 2)) < 120;
        const cue = nearDelivery ? { turn: 'here' as const, distance: 0 } : !here && !exit ? { turn: 'unavailable' as const, distance: 0 }
            : guideRoads(this.map.tiles[0].length, this.map.tiles.length, (x, y) => this.isRoadTile(x, y),
                { x: this.car.x / TILE, y: this.car.y / TILE }, this.heading,
                { x: target.x / TILE, y: target.y / TILE }, hop && exit ? { direction: hop, open: exit.open } : undefined);
        const landmark = /bakery/i.test(target.id) ? '🥐' : /hospital/i.test(target.id) ? '✚' :
            /clock|tower|windmill|lighthouse|pier/i.test(target.id) ? '◆' : /house|home/i.test(target.id) ? '⌂' : '⚑';
        this.satnavCue = { ...cue, distance: Math.round(cue.distance * TILE / 10) * 10,
            name: exit?.target.name ?? target.name, icon: exit ? '⇥' : landmark,
            phase: pickup ? 'PICKUP' : dropoff ? 'DROP-OFF' : 'SATNAV' };
    }

    arriveAtNavTarget ()
    {
        const name = this.navTarget?.name ?? 'your destination';
        this.clearNavTarget();
        this.showToast(`You made it to ${name}!`);
    }

    setNavTarget (target: NavTarget)
    {
        this.navTarget = target;
        this.satnavCue = null;
        saveNavTarget(target);
    }

    clearNavTarget ()
    {
        this.navTarget = null;
        saveNavTarget(null);
        this.satnavCue = null;
    }

    showToast (text: string)
    {
        const toast = this.add.text(this.scale.width / 2, 110, text, {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffeb3b',
            stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5).setScrollFactor(0).setDepth(200);

        this.screenSpace(toast);
        this.tweens.add({ targets: toast, alpha: 0, delay: 1400, duration: 500, onComplete: () => toast.destroy() });
    }

    //  ---- Road-build mode ----
    //  A tap-anywhere build mode, toggled from the dashboard. The car parks,
    //  the map goes tappable, and tapping an empty square next to a road paves
    //  it for +1 gold. Tiles are drawn instantly as plain grey; a single full
    //  rebuild on exit repaints everything with proper kerbs, lines, crossings
    //  and re-routes the NPC traffic onto the new roads.

    toggleRoadMode ()
    {
        if (this.transitioning || this.walker)
        {
            return;
        }

        if (this.roadMode)
        {
            this.exitRoadMode();
        }
        else
        {
            this.enterRoadMode();
        }
    }

    enterRoadMode ()
    {
        this.roadMode = true;
        this.buildTool = 'road';
        this.landscapeTool = 'tree';

        const dashboard = this.scene.get('Dashboard') as Dashboard;
        dashboard.releaseControls();

        this.speed = 0;
        (this.car.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);

        this.actionBubble.setVisible(false);

        //  A banner, a ROAD/TUNNEL tool switch, and a big DONE button, all
        //  pinned to the screen — sat below the dashboard's own top icon
        //  row so neither one covers it
        const banner = this.add.rectangle(GAME_WIDTH / 2, 150, 670, 56, 0x102027, 0.85).setStrokeStyle(4, 0x9ccc65);

        this.buildBanner = this.add.text(GAME_WIDTH / 2, 150, '', {
            fontFamily: 'Arial Black', fontSize: 26, color: '#c5e1a5'
        }).setOrigin(0.5);

        const doneBg = this.add.graphics();
        doneBg.fillStyle(0x43a047, 1);
        doneBg.fillRoundedRect(GAME_WIDTH / 2 - 85, 285, 170, 60, 16);
        doneBg.lineStyle(5, 0x1b5e20, 1);
        doneBg.strokeRoundedRect(GAME_WIDTH / 2 - 85, 285, 170, 60, 16);

        const doneText = this.add.text(GAME_WIDTH / 2, 315, 'DONE', {
            fontFamily: 'Arial Black', fontSize: 30, color: '#ffffff'
        }).setOrigin(0.5);

        //  A container's own setScrollFactor(0) only fixes how it *renders* —
        //  Phaser's input hit-test reads each interactive object's own scroll
        //  factor, not its parent's, so every zone needs this set directly or
        //  its tappable area silently drifts away from the visible button
        //  the moment the camera (which follows the car) scrolls anywhere
        const doneZone = this.add.zone(GAME_WIDTH / 2, 315, 180, 72).setInteractive();
        doneZone.setScrollFactor(0);
        doneZone.on('pointerdown', () => this.exitRoadMode());

        this.buildDone = this.add.container(0, 0, [doneBg, doneText, doneZone]);
        this.roadModeLayer = this.add.container(horizontalInset(this), 0, [ banner, this.buildBanner, this.buildDone ]);
        this.roadModeLayer.setScrollFactor(0).setDepth(210);
        this.screenSpace(this.roadModeLayer);

        this.roadToolRoad = this.makeToolButton(GAME_WIDTH / 2 - 160, 210, 'ROAD', () => this.setBuildTool('road'));
        this.roadToolDemolish = this.makeToolButton(GAME_WIDTH / 2 + 160, 210, 'DEMOLISH', () => this.setBuildTool('demolish'));
        this.roadModeLayer.add([ this.roadToolRoad, this.roadToolDemolish ]);

        if (tunnelsEnabled)
        {
            this.roadToolTunnel = this.makeToolButton(GAME_WIDTH / 2, 210, 'TUNNEL', () => this.setBuildTool('tunnel'));
            this.roadModeLayer.add(this.roadToolTunnel);
        }

        this.landscapeTab = this.makeToolButton(GAME_WIDTH / 2 + 320, 210, 'LANDSCAPE', () => this.setBuildTool('landscaping'));
        this.roadModeLayer.add(this.landscapeTab);
        this.createLandscapePanel(this.roadModeLayer);
        this.landscapeCursor = this.add.rectangle(0, 0, TILE-10, TILE-10, 0xffefd0, .16)
            .setStrokeStyle(4, 0xffefd0, .95).setDepth(12).setVisible(false);
        this.screenSpace(this.roadModeLayer);
        this.refreshBuildUi();
    }

    private createLandscapePanel (layer: Phaser.GameObjects.Container)
    {
        const { x,y,w,h } = LAND_PANEL;
        const panel = this.add.container(0,0).setName('landscape-sidebar');
        this.landscapePanel = panel;
        layer.add(panel);
        panel.add(this.add.graphics().fillStyle(0x1d3638,.97).fillRoundedRect(x,y,w,h,16)
            .lineStyle(3,0xeadab5).strokeRoundedRect(x,y,w,h,16));
        panel.add(this.add.text(x+14,y+9,'Landscaping',{
            fontFamily:'Arial Black',fontSize:24,color:'#fff0d0'
        }));
        panel.add(this.add.text(x+w-15,y+19,'Scroll or swipe',{
            fontFamily:'Arial, sans-serif',fontSize:15,color:'#cbd6c6'
        }).setOrigin(1,0));
        const list = this.add.container(0,0).setName('landscape-scroll-list').setDepth(211);
        this.landscapeList = list;
        this.landscapeButtons = LAND_ITEMS.map((tool, i) => {
            const row = this.add.container(0,i*LAND_LIST.row);
            const bg = this.add.graphics();
            row.add(bg);
            const sample = tool === 'erase'
                ? this.add.graphics().lineStyle(5,0xffe4c4).lineBetween(25,24,48,47).lineBetween(25,47,48,24)
                : drawLandscape(this,0,0,TILE,tool,{}).setPosition(38,48).setScale(.34);
            if (tool === 'tarmac') sample.setPosition(38,36).setScale(.23);
            if (tool === 'bush' || tool === 'flowers' || tool === 'fence'
                || tool === 'gravel' || tool === 'bench' || tool === 'picnic' || tool === 'pond') sample.setPosition(38,35);
            row.add(sample);
            row.add(this.add.text(70,14,LAND_COPY[tool][0],{
                fontFamily:'Arial Black',fontSize:20,color:'#ffedcf'
            }));
            row.add(this.add.text(70,41,LAND_COPY[tool][1],{
                fontFamily:'Arial, sans-serif',fontSize:15,color:'#d4dfd0'
            }));
            list.add(row);
            return bg;
        });
        // A dedicated clipped viewport works in both Canvas and WebGL.
        // Keep only this list in it; the panel and controls stay on the HUD.
        this.cameras.main.ignore(list);
        this.streetHud.ignore(list);
        const camera = this.cameras.add(LAND_LIST.x + horizontalInset(this),LAND_LIST.y,LAND_LIST.w,LAND_LIST.h).setName('Landscape clip');
        this.landscapeListCamera = camera;
        this.landscapeListIgnore = obj => { if (obj !== list) camera.ignore(obj); };
        this.children.list.forEach(this.landscapeListIgnore);
        this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE,this.landscapeListIgnore);

        const railX = x+w-12;
        panel.add(this.add.rectangle(railX,LAND_LIST.y,5,LAND_LIST.h,0x101d1f,.65).setOrigin(.5,0));
        this.landscapeThumb = this.add.rectangle(railX,LAND_LIST.y,5,LAND_LIST.h * LAND_LIST.h / (LAND_ITEMS.length*LAND_LIST.row),0xd6c59b)
            .setOrigin(.5,0).setName('landscape-scroll-thumb');
        panel.add(this.landscapeThumb);
        const zone = this.add.zone(LAND_LIST.x+LAND_LIST.w/2,LAND_LIST.y+LAND_LIST.h/2,LAND_LIST.w,LAND_LIST.h)
            .setScrollFactor(0).setInteractive();
        zone.on('pointerdown',(pointer:Phaser.Input.Pointer,_x:number,_y:number,event:Phaser.Types.Input.EventData)=>{
            if (this.buildTool !== 'landscaping') return;
            event.stopPropagation();
            this.landscapeDrag = { pointerId:pointer.id,y:pointer.y,initial:this.landscapeScroll,moved:false };
        });
        zone.on('wheel',(_pointer:Phaser.Input.Pointer,_dx:number,dy:number,_dz:number,event:Phaser.Types.Input.EventData)=>{
            if (this.buildTool !== 'landscaping') return;
            event.stopPropagation();
            this.scrollLandscapeList(this.landscapeScroll+dy);
        });
        panel.add(zone);
        this.landscapeApply = this.makeToolButton(x+72,590,'PLACE',()=>this.commitLandscapePreview()).setScale(.81);
        this.landscapeApplyLabel = this.landscapeApply.getByName('build-button-label') as Phaser.GameObjects.Text;
        const close = this.makeToolButton(x+207,590,'DONE',()=>this.exitRoadMode()).setScale(.81);
        panel.add([this.landscapeApply,close]);
        this.scrollLandscapeList(0);
    }

    private scrollLandscapeList (value: number)
    {
        this.landscapeScroll = Phaser.Math.Clamp(value,0,LAND_MAX_SCROLL);
        this.landscapeList?.setY(-this.landscapeScroll);
        this.landscapeThumb?.setY(LAND_LIST.y + (LAND_LIST.h - this.landscapeThumb.height) * this.landscapeScroll / LAND_MAX_SCROLL);
    }

    private dragLandscapeList (pointer: Phaser.Input.Pointer)
    {
        const drag = this.landscapeDrag;
        if (!drag || drag.pointerId !== pointer.id || this.buildTool !== 'landscaping') return;
        const shift = drag.y-pointer.y;
        drag.moved ||= Math.abs(shift)>7;
        if (drag.moved) this.scrollLandscapeList(drag.initial+shift);
    }

    private releaseLandscapeList (pointer: Phaser.Input.Pointer)
    {
        const drag = this.landscapeDrag;
        if (!drag || drag.pointerId !== pointer.id) return;
        this.landscapeDrag = null;
        if (drag.moved || Math.abs(pointer.y-drag.y)>7 || this.buildTool !== 'landscaping') return;
        const x = pointer.x - horizontalInset(this);
        if (x<LAND_LIST.x || x>LAND_LIST.x+LAND_LIST.w || pointer.y<LAND_LIST.y || pointer.y>=LAND_LIST.y+LAND_LIST.h) return;
        const relative = pointer.y-LAND_LIST.y+this.landscapeScroll;
        if (relative%LAND_LIST.row>=LAND_LIST.row-8) return;
        const tool = LAND_ITEMS[Math.floor(relative/LAND_LIST.row)];
        if (!tool) return;
        this.pendingLandscape = null;
        this.clearLandscapePreview();
        this.landscapeTool = tool;
        this.refreshBuildUi();
    }

    private disposeLandscapeViewport ()
    {
        if (this.landscapeListIgnore) this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE,this.landscapeListIgnore);
        this.landscapeListIgnore = null;
        if (this.landscapeListCamera) this.cameras.remove(this.landscapeListCamera);
        this.landscapeListCamera = null;
        this.landscapeList?.destroy();
        this.landscapeList = null;
        this.landscapeDrag = null;
    }

    //  A small pinned tool button — same scrollFactor gotcha as the DONE
    //  button, so the zone gets it set directly rather than relying on the
    //  parent container
    makeToolButton (x: number, y: number, label: string, onTap: () => void, height = 56): Phaser.GameObjects.Container
    {
        const bg = this.add.graphics();
        bg.fillRoundedRect(-75, -height/2, 150, height, 14);
        bg.lineStyle(4, 0x1b5e20, 1);
        bg.strokeRoundedRect(-75, -height/2, 150, height, 14);

        const text = this.add.text(0, 0, label, {
            fontFamily: 'Arial Black', fontSize: 19, color: '#ffffff'
        }).setOrigin(0.5).setName('build-button-label');

        const container = this.add.container(x, y, [ bg, text ]);
        container.setData('bg', bg);
        container.setData('height', height);

        const zone = this.add.zone(0, 0, 150, height).setInteractive();
        zone.setScrollFactor(0);
        zone.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
            event.stopPropagation();
            onTap();
        });
        container.add(zone);

        return container;
    }

    setBuildTool (tool: 'road' | 'tunnel' | 'demolish' | 'landscaping')
    {
        this.buildTool = tool === 'tunnel' && !tunnelsEnabled ? 'road' : tool;
        this.pendingLandscape = null;
        this.landscapeDrag = null;
        this.clearLandscapePreview();
        this.refreshBuildUi();
    }

    //  Repaints the banner text and the selected/unselected look of the
    //  tool buttons to match the current buildTool
    refreshBuildUi ()
    {
        const label = this.buildTool === 'tunnel' ? 'Tap a square to dig a tunnel!'
            : this.buildTool === 'demolish' ? 'Tap a house or road to remove it!'
            : this.buildTool === 'landscaping' ? (this.pendingLandscape
                ? 'Tap again or use the button to confirm'
                : this.landscapeTool === 'erase'
                    ? 'Choose a decoration to remove'
                    : 'Pick an item, then choose a spot')
            : 'Tap a square to build a road!';

        this.buildBanner?.setText(label);

        const paint = (container: Phaser.GameObjects.Container | null, selected: boolean) => {

            const bg = container?.getData('bg') as Phaser.GameObjects.Graphics | undefined;

            if (!bg) return;

            const h = Number(container?.getData('height')) || 56;
            bg.clear();
            bg.fillStyle(selected ? 0x315e45 : 0x394e4e, 1);
            bg.fillRoundedRect(-75, -h/2, 150, h, 14);
            bg.lineStyle(4, selected ? 0xf0d59a : 0x212c30, 1);
            bg.strokeRoundedRect(-75, -h/2, 150, h, 14);

        };

        paint(this.roadToolRoad, this.buildTool === 'road');
        paint(this.roadToolTunnel, this.buildTool === 'tunnel');
        paint(this.roadToolDemolish, this.buildTool === 'demolish');
        const gardening = this.buildTool === 'landscaping';
        paint(this.landscapeTab, gardening);
        this.landscapePanel?.setVisible(gardening);
        this.landscapeList?.setVisible(gardening);
        this.landscapeButtons.forEach((bg, i) => {
            const selected = LAND_ITEMS[i] === this.landscapeTool;
            bg.clear().fillStyle(selected?0x43674d:0x314a4b)
                .fillRoundedRect(2,2,LAND_LIST.w-5,LAND_LIST.row-10,11)
                .lineStyle(selected?3:2,selected?0xf0d59a:0x162b2f)
                .strokeRoundedRect(2,2,LAND_LIST.w-5,LAND_LIST.row-10,11);
        });
        const pending = gardening && this.pendingLandscape !== null;
        this.landscapeApply?.setVisible(pending);
        if (pending) {
            this.landscapeApplyLabel?.setText(this.landscapeTool === 'erase' ? 'REMOVE' : 'PLACE');
            paint(this.landscapeApply, true);
        }
        this.buildDone?.setVisible(!gardening);
    }

    exitRoadMode ()
    {
        this.roadMode = false;
        this.pendingLandscape = null;
        this.clearLandscapePreview();
        this.landscapeCursor?.destroy();
        this.landscapeCursor = null;
        this.disposeLandscapeViewport();
        this.roadModeLayer?.destroy();
        this.roadModeLayer = null;

        //  One clean rebuild so kerbs, lines, crossings and NPC routing all
        //  catch up with everything just paved
        this.scene.restart({
            mapId: this.registry.get('mapId') as string,
            entry: { x: this.car.x, y: this.car.y, heading: this.heading, speed: 0 }
        });
    }

    //  Whether a tap landed on the pinned banner/tool-row/DONE strip rather
    //  than the map underneath it. These are all setScrollFactor(0), so
    //  their screen footprint is exactly their own (x,y,width,height) in
    //  pointer space regardless of camera scroll — checked directly here
    //  instead of a blanket "top of the screen" cutoff, which used to also
    //  reject taps on ordinary map tiles that happened to render in that
    //  same band (e.g. whenever the camera settled near a map edge)
    isOnBuildUi (pointer: Phaser.Input.Pointer): boolean
    {
        const cx = GAME_WIDTH / 2;

        const inRect = (x: number, y: number, w: number, h: number) =>
            pointer.x - horizontalInset(this) >= x - w / 2 && pointer.x - horizontalInset(this) <= x + w / 2 && pointer.y >= y - h / 2 && pointer.y <= y + h / 2;

        const gardening = this.buildTool === 'landscaping';
        return inRect(cx, 150, 670, 56)
            || [this.roadToolRoad, this.roadToolDemolish, this.landscapeTab,
                ...(tunnelsEnabled ? [this.roadToolTunnel] : [])]
                .some(button => button && inRect(button.x, button.y, 150, Number(button.getData('height')) || 56))
            || (gardening
                ? inRect(LAND_PANEL.x+LAND_PANEL.w/2, LAND_PANEL.y+LAND_PANEL.h/2, LAND_PANEL.w, LAND_PANEL.h)
                : inRect(cx,315,180,72));
    }

    //  The dashboard sits below the camera viewport, so taps there never
    //  reach this scene at all
    onRoadTap (pointer: Phaser.Input.Pointer)
    {
        if (!this.roadMode || this.transitioning || pointer.y >= VIEW_HEIGHT || this.isOnBuildUi(pointer))
        {
            return;
        }

        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const col = Math.floor(world.x / TILE);
        const row = Math.floor(world.y / TILE);

        if (this.buildTool === 'landscaping')
        {
            this.onLandscapeTap(col, row, pointer.wasTouch);
            return;
        }

        if (this.buildTool === 'demolish')
        {
            const house = this.findHouseAt(world.x, world.y);
            const landmark = house ? undefined : this.findLandmarkAt(world.x, world.y);

            if (house)
            {
                this.demolishHouse(house);
            }
            else if (landmark)
            {
                this.demolishLandmark(landmark);
            }
            else if (this.extraRoads.has(`${col},${row}`))
            {
                this.removeRoad(col, row);
            }

            return;
        }

        if (this.buildTool === 'tunnel')
        {
            if (this.canPlaceTunnel(col, row))
            {
                this.placeTunnel(col, row);
            }

            return;
        }

        //  Tapping an existing crossroads cycles its look between a plain
        //  junction, a bridge and a tunnel
        if (this.isRoadTile(col, row) && this.isFourWayCrossing(col, row))
        {
            this.cycleCrossing(col, row);

            return;
        }

        if (this.canPlaceRoad(col, row))
        {
            this.placeRoad(col, row);
        }
    }

    canLandscape (col: number, row: number): boolean
    {
        const key = `${col},${row}`;
        return this.map.tiles[row]?.[col] === '.' && !this.extraRoads.has(key) && !this.blockedTiles.has(key);
    }

    refreshLandscapeCell (col: number, row: number)
    {
        const key = `${col},${row}`;
        this.landscapeArt.get(key)?.destroy();
        this.landscapeArt.delete(key);
        const kind = this.landscaping[key];
        if (kind && this.canLandscape(col, row)) {
            this.landscapeArt.set(key, drawLandscape(this, col, row, TILE, kind, this.landscaping, true));
        }
    }

    clearLandscapePreview ()
    {
        for (const [key, ghost] of this.landscapeGhosts) {
            ghost?.destroy();
            this.landscapeArt.get(key)?.setVisible(true);
        }
        this.landscapeGhosts.clear();
        this.landscapeGhostKey = null;
        this.landscapeCursor?.setVisible(false);
    }

    previewLandscape (col: number, row: number)
    {
        const key = `${col},${row}`;
        if (this.landscapeGhostKey === key) return;
        this.clearLandscapePreview();
        const erasing = this.landscapeTool === 'erase';
        if (!this.canLandscape(col,row) || (erasing && !this.landscapeArt.has(key))) return;
        this.landscapeGhostKey = key;
        this.landscapeCursor?.setPosition((col+.5)*TILE,(row+.5)*TILE)
            .setFillStyle(erasing ? 0xffb0a4 : 0xffefd0, .15)
            .setStrokeStyle(4, erasing ? 0xffb0a4 : 0xffefd0, .95).setVisible(true);
        const oldKind = this.landscaping[key];
        const newKind = this.landscapeTool === 'erase' ? undefined : this.landscapeTool;
        const proposal = { ...this.landscaping };
        if (newKind) proposal[key] = newKind;
        else delete proposal[key];
        const previewCell = (c:number,r:number,kind:LandscapeKind|undefined,selected:boolean)=>{
            const cell = `${c},${r}`;
            this.landscapeArt.get(cell)?.setVisible(false);
            const ghost=kind ? drawLandscape(this,c,r,TILE,kind,proposal,selected && kind==='pond')
                .setName(selected?'landscape-ghost':'landscape-ghost-'+cell).setAlpha(selected?.76:1) : null;
            this.landscapeGhosts.set(cell,ghost);
        };
        previewCell(col,row,newKind,true);
        if (oldKind !== newKind && (joinsNeighbours(oldKind) || joinsNeighbours(newKind))) {
            for (const [dx,dy] of LANDSCAPE_NEIGHBOURS) {
                const c=col+dx, r=row+dy, neighbour=`${c},${r}`;
                const kind=proposal[neighbour];
                if (this.landscapeArt.has(neighbour) && joinsNeighbours(kind) && (kind===oldKind || kind===newKind))
                    previewCell(c,r,kind,false);
            }
        }
    }

    onLandscapeHover (pointer: Phaser.Input.Pointer)
    {
        if (!this.roadMode || this.buildTool !== 'landscaping' || this.pendingLandscape || pointer.wasTouch) return;
        if (pointer.y >= VIEW_HEIGHT || this.isOnBuildUi(pointer)) {
            this.clearLandscapePreview();
            return;
        }
        const world = this.cameras.main.getWorldPoint(pointer.x,pointer.y);
        this.previewLandscape(Math.floor(world.x/TILE),Math.floor(world.y/TILE));
    }

    onLandscapeTap (col: number, row: number, touch: boolean)
    {
        if (!this.canLandscape(col,row) || (this.landscapeTool === 'erase' && !this.landscapeArt.has(`${col},${row}`))) {
            this.pendingLandscape = null;
            this.clearLandscapePreview();
            this.refreshBuildUi();
            this.showToast(this.landscapeTool === 'erase' ? 'Tap one of your decorations' : 'Try a clear patch of grass');
            return;
        }
        const secondTap = this.pendingLandscape?.col === col && this.pendingLandscape.row === row;
        this.pendingLandscape = { col, row };
        if (!touch || secondTap) {
            this.commitLandscapePreview();
        } else {
            this.previewLandscape(col,row);
            this.refreshBuildUi();
        }
    }

    commitLandscapePreview ()
    {
        if (!this.roadMode || this.buildTool !== 'landscaping' || !this.pendingLandscape) return;
        const { col, row } = this.pendingLandscape;
        this.pendingLandscape = null;
        this.clearLandscapePreview();
        this.refreshBuildUi();
        if (!this.canLandscape(col,row)) return;
        if (this.landscapeTool === 'erase') {
            this.removeLandscaping(col,row);
        } else {
            this.landscaping[`${col},${row}`] = this.landscapeTool;
            this.saveAndRefreshLandscaping(col,row);
        }
    }

    removeLandscaping (col: number, row: number)
    {
        const key = `${col},${row}`;
        if (!this.landscaping[key]) return;
        delete this.landscaping[key];
        this.saveAndRefreshLandscaping(col, row);
    }

    saveAndRefreshLandscaping (col: number, row: number)
    {
        saveLandscaping(this.map.id, this.landscaping);
        for (const [dx, dy] of [[0,0], ...LANDSCAPE_NEIGHBOURS]) {
            this.refreshLandscapeCell(col+dx, row+dy);
        }
    }

    //  Which house (if any) sits under this world point — his own home is
    //  never a valid target, so the demolish tool can't touch it
    findHouseAt (x: number, y: number): PlacedHouse | undefined
    {
        return this.houses.find(h => !h.player
            && x >= h.x - h.width / 2 && x <= h.x + h.width / 2
            && y >= h.y - h.height / 2 && y <= h.y + h.height / 2);
    }

    demolishHouse (house: PlacedHouse)
    {
        const demolished = new Set(loadDemolished());
        demolished.add(house.id);
        saveDemolished([ ...demolished ]);

        this.houses = this.houses.filter(h => h.id !== house.id);

        playSplash();
        this.showToast('Knocked down!');

        //  Instant feedback: fade the house's own rectangle out now (proper
        //  building-site dirt/stakes come on the rebuild). Other bits of it
        //  — a sign, a roof ridge, a door — are left in place until then.
        const rect = this.children.list.find(o => o.name === house.id) as Phaser.GameObjects.Rectangle | undefined;

        const layers=this.children.list.filter(o=>o!==rect && o.getData('houseId')===house.id);
        if(layers.length) this.tweens.add({targets:layers,alpha:0,duration:220});
        if (rect)
        {
            this.tweens.add({ targets: rect, alpha: 0, scaleX: 0, scaleY: 0, duration: 220 });
        }
    }

    //  Which landmark (if any) sits under this world point — same bounding
    //  box test as findHouseAt, just over the separate landmarks list
    findLandmarkAt (x: number, y: number): PlacedLandmark | undefined
    {
        return this.landmarks.find(l =>
            x >= l.x - l.width / 2 && x <= l.x + l.width / 2
            && y >= l.y - l.height / 2 && y <= l.y + l.height / 2);
    }

    demolishLandmark (landmark: PlacedLandmark)
    {
        const demolished = new Set(loadDemolished());
        demolished.add(landmark.id);
        saveDemolished([ ...demolished ]);

        this.landmarks = this.landmarks.filter(l => l.id !== landmark.id);

        playSplash();
        this.showToast('Knocked down!');

        //  Instant feedback: fade the landmark's named solid shape out now
        //  (proper building-site dirt/stakes come on the rebuild)
        const shape = this.children.list.find(o => o.name === landmark.id) as Phaser.GameObjects.Rectangle | undefined;
        const layers = this.children.list.filter(o => o.getData('landmarkId') === landmark.id);
        if (layers.length) this.tweens.add({ targets: layers, alpha: 0, duration: 220 });

        if (shape)
        {
            this.tweens.add({ targets: shape, alpha: 0, scaleX: 0, scaleY: 0, duration: 220 });
        }
    }

    //  Only ever a tile the player actually paved themselves — the town's
    //  own original roads aren't in extraRoads at all, so they're never a
    //  valid target here
    removeRoad (col: number, row: number)
    {
        const mapId = this.registry.get('mapId') as string;

        this.extraRoads.delete(`${col},${row}`);
        this.tunnelTiles.delete(`${col},${row}`);

        const all = loadExtraRoads();
        all[mapId] = (all[mapId] ?? []).filter(t => !(t.col === col && t.row === row));
        saveExtraRoads(all);

        playSplash();
        this.showToast('Back to grass!');

        //  Instant feedback: paint over whatever was drawn there (kerbs,
        //  dashes, a tunnel mouth, the hidden-tunnel marker) with plain
        //  grass; the rebuild redraws the tile's real neighbours properly
        const x = (col + 0.5) * TILE;
        const y = (row + 0.5) * TILE;
        const tile = this.add.rectangle(x, y, TILE, TILE, season.grass ? parseInt(season.grass[0].slice(1),16) : 0x7cb342).setDepth(2).setAlpha(0);
        this.tweens.add({ targets: tile, alpha: 1, duration: 180 });
    }

    canPlaceRoad (col: number, row: number): boolean
    {
        const rows = this.map.tiles.length;
        const cols = this.map.tiles[0].length;

        if (row < 0 || row >= rows || col < 0 || col >= cols)
        {
            return false;
        }

        //  Only bare grass, never a tree/water/sand/house tile or one already
        //  taken by a building, site, the yard, or a road
        if (this.map.tiles[row][col] !== '.' || this.extraRoads.has(`${col},${row}`) || this.blockedTiles.has(`${col},${row}`))
        {
            return false;
        }

        //  Must touch a road, so the network only ever grows outward
        return this.isRoadTile(col - 1, row) || this.isRoadTile(col + 1, row)
            || this.isRoadTile(col, row - 1) || this.isRoadTile(col, row + 1);
    }

    placeRoad (col: number, row: number)
    {
        const mapId = this.registry.get('mapId') as string;

        this.removeLandscaping(col, row);
        this.extraRoads.add(`${col},${row}`);
        saveExtraRoad(mapId, { col, row });

        const coins = ((this.registry.get('coins') as number) ?? 0) + 1;
        this.registry.set('coins', coins);
        saveCoins(coins);

        playSplash();

        //  Instant asphalt preview (proper kerbs/lines come on the rebuild)
        const x = (col + 0.5) * TILE;
        const y = (row + 0.5) * TILE;
        const tile = this.add.rectangle(x, y, TILE, TILE, COMIC_ASPHALT).setDepth(1).setScale(0);
        this.tweens.add({ targets: tile, scaleX: 1, scaleY: 1, duration: 140, ease: 'Back.Out' });

        const marker = this.unlockMarkers.find(m => m.col === col && m.row === row);

        if (marker)
        {
            saveExtraExit(mapId, marker.edge, marker.unlocksMap);
            saveUnlockedTown(marker.unlocksMap);

            const targetData = this.cache.json.get(mapCacheKey(marker.unlocksMap)) as MapData | undefined;
            this.showToast(`You reached ${targetData?.name ?? 'a new town'}!`);

            //  Leave build mode after a beat so the rebuild brings the town in
            this.time.delayedCall(1100, () => {
                if (this.roadMode)
                {
                    this.exitRoadMode();
                }
            });
        }
        else
        {
            this.maybeGrowWorld(col, row);
        }
    }

    //  A tunnel ignores whatever terrain is there (that's the whole point —
    //  it can go under trees, water, sand) but still can't cut through an
    //  authored building/site/yard/landmark, and still only ever grows out
    //  from a tile that's already road *or* tunnel — which is what lets an
    //  entrance start from ordinary road, and a dig resume from wherever it
    //  was left off last time, with no separate "in progress" state to track
    canPlaceTunnel (col: number, row: number): boolean
    {
        const rows = this.map.tiles.length;
        const cols = this.map.tiles[0].length;

        if (!tunnelsEnabled || row < 0 || row >= rows || col < 0 || col >= cols)
        {
            return false;
        }

        if (this.extraRoads.has(`${col},${row}`) || this.blockedTiles.has(`${col},${row}`))
        {
            return false;
        }

        return this.isRoadTile(col - 1, row) || this.isRoadTile(col + 1, row)
            || this.isRoadTile(col, row - 1) || this.isRoadTile(col, row + 1);
    }

    placeTunnel (col: number, row: number)
    {
        if (!tunnelsEnabled) return;

        const mapId = this.registry.get('mapId') as string;

        this.removeLandscaping(col, row);
        this.extraRoads.add(`${col},${row}`);
        this.tunnelTiles.add(`${col},${row}`);
        saveExtraRoad(mapId, { col, row, tunnel: true });

        const coins = ((this.registry.get('coins') as number) ?? 0) + 1;
        this.registry.set('coins', coins);
        saveCoins(coins);

        playSplash();

        //  Instant "freshly dug" feedback (the real hidden-underground look,
        //  or the entrance/exit mouth, comes on the rebuild)
        const x = (col + 0.5) * TILE;
        const y = (row + 0.5) * TILE;
        const tile = this.add.rectangle(x, y, TILE, TILE, 0x6d4c41).setDepth(1).setScale(0);
        this.tweens.add({ targets: tile, scaleX: 1, scaleY: 1, duration: 140, ease: 'Back.Out' });

        const marker = this.unlockMarkers.find(m => m.col === col && m.row === row);

        if (marker)
        {
            saveExtraExit(mapId, marker.edge, marker.unlocksMap);
            saveUnlockedTown(marker.unlocksMap);

            const targetData = this.cache.json.get(mapCacheKey(marker.unlocksMap)) as MapData | undefined;
            this.showToast(`You reached ${targetData?.name ?? 'a new town'}!`);

            //  Leave build mode after a beat so the rebuild brings the town in
            this.time.delayedCall(1100, () => {
                if (this.roadMode)
                {
                    this.exitRoadMode();
                }
            });
        }
        else
        {
            this.maybeGrowWorld(col, row);
        }
    }

    //  Which map boundary a tile sits on, if any — row 0/last row/col 0/last
    //  col. Used to trigger procedural growth when a road/tunnel reaches an
    //  edge that doesn't lead anywhere yet.
    boundaryEdgeOf (col: number, row: number): Edge | null
    {
        const rows = this.map.tiles.length;
        const cols = this.map.tiles[0].length;

        if (row === 0) return 'north';
        if (row === rows - 1) return 'south';
        if (col === 0) return 'west';
        if (col === cols - 1) return 'east';

        return null;
    }

    //  Called only from the `else` of the unlock-marker check in placeRoad/
    //  placeTunnel, never on its own — otherwise it would race the moment a
    //  hand-authored unlock stub's edge tile is paved (its town is the
    //  "real" destination for that direction, not a generated one). If the
    //  freshly-paved tile is on the map boundary and that edge doesn't
    //  already lead anywhere, generate a brand new town there.
    maybeGrowWorld (col: number, row: number)
    {
        const edge = this.boundaryEdgeOf(col, row);

        if (!edge)
        {
            return;
        }

        const mapId = this.registry.get('mapId') as string;

        if (this.allMaps[mapId]?.exits?.[edge])
        {
            return; //  Already leads somewhere
        }

        const crossAt = (edge === 'east' || edge === 'west') ? row : col;
        const { id, data } = generateAdjacentMap(this.map, edge, crossAt);

        saveGeneratedMap(id, data);
        this.cache.json.add(mapCacheKey(id), data);
        saveExtraExit(mapId, edge, id);

        this.allMaps[mapId] = { ...this.allMaps[mapId], exits: { ...this.allMaps[mapId]?.exits, [edge]: id } };
        this.allMaps[id] = data;

        this.showToast(`You reached ${data.name}!`);

        this.time.delayedCall(1100, () => {
            if (this.roadMode)
            {
                this.exitRoadMode();
            }
        });
    }

    isFourWayCrossing (col: number, row: number): boolean
    {
        return this.isRoadTile(col - 1, row) && this.isRoadTile(col + 1, row)
            && this.isRoadTile(col, row - 1) && this.isRoadTile(col, row + 1);
    }

    cycleCrossing (col: number, row: number)
    {
        const mapId = this.registry.get('mapId') as string;
        const all = loadExtraRoads();
        const list = all[mapId] ?? [];

        let entry = list.find(t => t.col === col && t.row === row);

        if (!entry)
        {
            entry = { col, row };
            list.push(entry);
        }

        const order: (('ns-over' | 'ew-over') | undefined)[] = tunnelsEnabled
            ? [ undefined, 'ns-over', 'ew-over' ]
            : [ undefined, 'ns-over' ];
        entry.crossing = order[(order.indexOf(entry.crossing ?? undefined) + 1) % order.length];

        all[mapId] = list;
        saveExtraRoads(all);

        this.drawCrossingOverlay(col, row, entry.crossing);
        this.showToast(entry.crossing === 'ns-over' ? 'Bridge!' : entry.crossing === 'ew-over' ? 'Tunnel!' : 'Crossroads');
    }

    //  Live bridge/tunnel decoration on a crossing tile while in build mode,
    //  redrawn from scratch each cycle (the exit rebuild draws it for real)
    drawCrossingOverlay (col: number, row: number, style: 'ns-over' | 'ew-over' | undefined)
    {
        const key = `${col},${row}`;

        this.crossingOverlays.get(key)?.forEach(o => o.destroy());
        this.crossingOverlays.delete(key);

        if (!style)
        {
            return;
        }

        const cx = (col + 0.5) * TILE;
        const cy = (row + 0.5) * TILE;
        const parts: Phaser.GameObjects.GameObject[] = [];

        if (style === 'ns-over')
        {
            parts.push(this.add.rectangle(col * TILE + 6, cy, 46, 60, 0x263238).setDepth(2));
            parts.push(this.add.rectangle((col + 1) * TILE - 6, cy, 46, 60, 0x263238).setDepth(2));
            parts.push(this.add.rectangle(cx + 8, cy + 8, 74, TILE, 0x000000, 0.18).setDepth(2));
            parts.push(this.add.rectangle(cx, cy, 74, TILE, 0xa1887f).setStrokeStyle(4, 0x6d4c41).setDepth(2));
        }
        else
        {
            parts.push(this.add.rectangle(cx, row * TILE + 6, 60, 46, 0x263238).setDepth(2));
            parts.push(this.add.rectangle(cx, (row + 1) * TILE - 6, 60, 46, 0x263238).setDepth(2));
            parts.push(this.add.rectangle(cx + 8, cy + 8, TILE, 74, 0x000000, 0.18).setDepth(2));
            parts.push(this.add.rectangle(cx, cy, TILE, 74, 0xa1887f).setStrokeStyle(4, 0x6d4c41).setDepth(2));
        }

        this.crossingOverlays.set(key, parts);
    }

    //  Sets (or clears) the active delivery job, persists it, and points the
    //  compass at whatever's next: the pickup shop once accepted, the
    //  drop-off once carrying, or nothing once it's done
    setDeliveryJob (job: DeliveryJob | null)
    {
        this.deliveryJob = job;
        saveDelivery(job);

        if (job && job.state === 'accepted')
        {
            this.setNavTarget({ id: job.pickupId, name: job.pickupName, mapId: job.pickupMapId, x: job.pickupX, y: job.pickupY });
        }
        else if (job && job.state === 'carrying')
        {
            this.setNavTarget({ id: job.dropoffId, name: job.dropoffName, mapId: job.dropoffMapId, x: job.dropoffX, y: job.dropoffY });
        }
        else if (!job)
        {
            //  Never leave him with nothing offered — the dashboard icon
            //  only has something to wiggle about if a job actually exists
            this.ensureDeliveryOffered();
        }
    }

    ensureDeliveryOffered ()
    {
        if (this.deliveryJob)
        {
            return;
        }

        const config = this.cache.json.get('deliveries') as DeliveriesConfig | undefined;
        const intro = loadDeliveryIntroSeen() ? null : introductoryDelivery(this.allMaps);
        const job = intro ?? (config ? generateJob(this.allMaps, config.parcels) : null);

        if (job)
        {
            this.deliveryJob = job;
            saveDelivery(job);
        }
    }

    parcelName (parcelId: string): string
    {
        const config = this.cache.json.get('deliveries') as DeliveriesConfig | undefined;

        return config?.parcels.find(p => p.id === parcelId)?.name ?? 'parcel';
    }

    onPickup ()
    {
        const job = this.deliveryJob;

        if (!job)
        {
            return;
        }

        this.setDeliveryJob({ ...job, state: 'carrying' });
        this.showToast(`📦 ✓   Picked up the ${this.parcelName(job.parcelId)}!`);
    }

    onDeliver ()
    {
        const job = this.deliveryJob;

        if (!job || job.state !== 'carrying')
        {
            return;
        }

        const coins = ((this.registry.get('coins') as number) ?? 0) + DELIVERY_REWARD;
        this.registry.set('coins', coins);
        saveCoins(coins);

        this.setDeliveryJob(null);
        this.clearNavTarget();
        this.showToast(`✓ 📦   Delivered! +${DELIVERY_REWARD} coins`);
        (this.scene.get('Dashboard') as Dashboard).showDeliveryReward(DELIVERY_REWARD);

        for (let i = 0; i < 8; i++)
        {
            const angle = (i / 8) * Math.PI * 2;
            const star = this.add.circle(this.car.x, this.car.y, 9, [ 0xffeb3b, 0xff7043, 0x4dd0e1, 0xaed581 ][i % 4]);

            this.tweens.add({
                targets: star,
                x: this.car.x + Math.cos(angle) * 90,
                y: this.car.y + Math.sin(angle) * 90,
                alpha: 0,
                duration: 700,
                ease: 'Cubic.Out',
                onComplete: () => star.destroy()
            });
        }
    }

    onRefuel ()
    {
        const fuel = (this.registry.get('fuel') as number) ?? 1;

        if (fuel >= 1)
        {
            this.showToast('Already full!');

            return;
        }

        const cost = Math.max(1, Math.ceil(FUEL_FULL_PRICE * (1 - fuel)));
        const coins = (this.registry.get('coins') as number) ?? 0;

        if (coins < cost)
        {
            this.showToast('Not enough coins!');

            return;
        }

        const newCoins = coins - cost;
        this.registry.set('coins', newCoins);
        saveCoins(newCoins);

        const model = this.registry.get('carModel') as string;

        this.registry.set('fuel', 1);
        saveFuel(model, 1);
        this.fuelLastSaved = 1;

        this.showToast(`Filled up! -${cost} coins`);
    }

    createActionBubble ()
    {
        // Keep the original 170×56 local hit area; the tail and shadow are decorative.
        this.bubbleBg = this.add.rectangle(0, 0, 170, 56);
        this.bubblePlacard = this.add.graphics().setName('comic-action-placard');
        this.bubblePaint = '';
        this.paintActionPlacard(0xffeb3b, 0x795548);

        this.bubbleLabel = this.add.text(0, 0, 'BUILD', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 27, color: '#252032'
        }).setOrigin(0.5);

        this.actionBubble = this.add.container(0, 0, [ this.bubbleBg, this.bubblePlacard, this.bubbleLabel ]);
        this.actionBubble.setDepth(100).setScale(1,1/STREET_DEPTH);
        this.actionBubble.setVisible(false);

        this.bubbleBg.setInteractive().on('pointerdown', () => {

            if (this.bubbleTarget)
            {
                this.openAction(this.bubbleTarget);
            }

        });
    }

    private paintActionPlacard (fill: number, accent: number)
    {
        const paint = `${fill}:${accent}`;
        if (paint === this.bubblePaint) return;
        this.bubblePaint = paint;

        const art = this.bubblePlacard.clear();
        const ink = 0x252032;
        art.fillStyle(ink, 0.55).fillRoundedRect(-80, -24, 165, 55, 10);
        art.fillStyle(fill).fillTriangle(-10, 24, 15, 24, 2, 37);
        art.lineStyle(3, ink).strokeTriangle(-10, 24, 15, 24, 2, 37);
        art.fillStyle(fill).fillRoundedRect(-84, -28, 168, 56, 10);
        art.lineStyle(3, ink).strokeRoundedRect(-84, -28, 168, 56, 10);
        art.fillStyle(fill).fillRect(-9, 25, 23, 5);
        art.lineStyle(2, accent, 0.85).lineBetween(-73, 19, 73, 19);
        art.lineStyle(2, 0xfff4df, 0.82).lineBetween(-70, -20, 70, -20);
    }


    get isWalking ()
    {
        return this.walker !== null;
    }

    get canGetIn ()
    {
        return !!this.walker && Phaser.Math.Distance.Between(this.walker.body.x, this.walker.body.y, this.car.x, this.car.y) <= BOARDING_DISTANCE;
    }

    get angleToCar ()
    {
        if (!this.walker) return 0;
        const { x, y } = this.walker.body;
        return Math.atan2((this.car.y - y) * STREET_DEPTH, this.car.x - x);
    }

    get isSandyBeach ()
    {
        return this.map?.id === 'beach-town';
    }

    get canDigHere ()
    {
        if (!this.walker || !this.isSandyBeach) return false;
        const { x, y } = this.walker.body;
        return this.map.tiles[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] === 'S'
            && !this.landmarks.some(pier => pier.kind === 'pier' && onPierDeck(pierDeckBounds(pier), x, y));
    }

    private canStand (x: number, y: number, walking = false)
    {
        const r = FOOT_RADIUS;
        if (x - r < 0 || y - r < 0 || x + r > this.mapWidth || y + r > this.mapHeight) return false;
        if (Math.hypot(x - this.car.x, y - this.car.y) < CAR_RADIUS + r) return false;

        const piers = walking ? this.landmarks.filter(landmark => landmark.kind === 'pier') : [];
        let onDeck = false;
        for (const pier of piers)
        {
            const deck = pierDeckBounds(pier);
            if (hitsPierRail(deck, x, y, r)) return false;
            if (onPierDeck(deck, x, y, r)) onDeck = true;
        }

        for (const sideX of [x - r, x + r])
        {
            for (const sideY of [y - r, y + r])
            {
                if (!onDeck && this.map.tiles[Math.floor(sideY / TILE)]?.[Math.floor(sideX / TILE)] === 'W') return false;
            }
        }

        for (const group of [this.solids, this.parkedObstacles])
        {
            for (const object of group.getChildren())
            {
                const body = (object as Phaser.GameObjects.GameObject & { body?: Phaser.Physics.Arcade.StaticBody }).body;
                if (body?.enable && x + r > body.left && x - r < body.right && y + r > body.top && y - r < body.bottom)
                {
                    // Arcade still treats both bodies as solid to vehicles.
                    if (piers.some(pier => pier.id === object.name) || (onDeck && object.getData('waterSurface'))) continue;
                    return false;
                }
            }
        }
        return true;
    }

    toggleWalking ()
    {
        if (!this.car || this.transitioning || this.roadMode || !this.scene.isActive('Driving')) return;
        const dashboard = this.scene.get('Dashboard') as Dashboard;
        const carBody = this.car.body as Phaser.Physics.Arcade.Body;

        if (this.walker)
        {
            if (!this.canGetIn)
            {
                this.showToast('Walk back to your car first');
                return;
            }
            this.walker.body.destroy();
            this.walkerShadow?.destroy();
            this.carMarker?.destroy();
            this.walker = null;
            this.walkerShadow = null;
            this.carMarker = null;
            carBody.setImmovable(false);
            carBody.pushable = true;
            this.cameras.main.startFollow(this.car, true, 0.08, 0.08);
            dashboard.setWalking(false);
        }
        else
        {
            if (Math.abs(this.speed) > 24 || this.isHiddenTunnelAt(this.car.x, this.car.y))
            {
                this.showToast('Stop on the surface to get out');
                return;
            }
            let stepOut: { x: number; y: number } | undefined;
            for (const radius of [60, 78])
            {
                for (const offset of [0, Math.PI, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI * 3 / 4, -Math.PI * 3 / 4])
                {
                    const angle = this.heading + offset;
                    const x = this.car.x + Math.cos(angle) * radius;
                    const y = this.car.y + Math.sin(angle) * radius;
                    if (this.canStand(x, y))
                    {
                        stepOut = { x, y };
                        break;
                    }
                }
                if (stepOut) break;
            }
            if (!stepOut)
            {
                this.showToast('Park with a little more space to get out');
                return;
            }

            this.speed = 0;
            this.wasFast = false;
            carBody.setVelocity(0, 0).setImmovable(true);
            carBody.pushable = false;
            this.registry.set('speed', 0);
            this.walkerShadow = this.add.ellipse(stepOut.x, stepOut.y + 3, 40, 18, 0x3b4752, .3).setDepth(3);
            this.walker = createIndoorWalker(this, stepOut.x, stepOut.y, 0x287c76);
            this.walker.body.setName('player-on-foot').setScale(.46, .46 / STREET_DEPTH).setDepth(10 + stepOut.y / 1000);
            const label = this.add.text(0, 0, 'YOUR CAR', {
                fontFamily: 'Arial Black', fontSize: 19, color: '#252032', backgroundColor: '#ffedce',
                padding: { x: 12, y: 6 }
            }).setOrigin(.5);
            this.carMarker = this.add.container(this.car.x, this.car.y - 70, [label])
                .setName('parked-car-marker').setDepth(120).setScale(1, 1 / STREET_DEPTH);
            this.cameras.main.startFollow(this.walker.body, true, 0.12, 0.12);
            this.satnavCue = null;
            dashboard.setWalking(true);
        }
        this.bubbleTarget = null;
        this.actionBubble.setVisible(false);
    }

    private updateWalking (delta: number)
    {
        const walker = this.walker!;
        const { x, y } = (this.scene.get('Dashboard') as Dashboard).walkDirection();
        const length = Math.hypot(x, y) || 1;
        const step = WALK_SPEED * Math.min(delta / 1000, .045) / length;
        const body = walker.body;
        const beforeX = body.x;
        const beforeY = body.y;
        if (x && this.canStand(body.x + x * step, body.y, true)) body.x += x * step;
        if (y && this.canStand(body.x, body.y + y * step, true)) body.y += y * step;
        const distance = Math.hypot(body.x - beforeX, body.y - beforeY);
        walker.stride = distance ? (walker.stride + distance) % 54 : 0;
        this.walkerShadow?.setPosition(body.x, body.y + 3);
        body.setDepth(10 + body.y / 1000);
        if (walker.sprite)
        {
            if (x) walker.sprite.setFlipX(x < 0);
            const frame = distance ? String(1 + Math.floor(walker.stride * 8 / 54)) : '0';
            if (walker.sprite.frame.name !== frame) walker.sprite.setFrame(frame);
        }
        else if (walker.fallbackLegs)
        {
            const swing = Math.sin(walker.stride * Math.PI * 2 / 54) * 14;
            walker.fallbackLegs[0].x = -8 + swing;
            walker.fallbackLegs[1].x = 8 - swing;
        }
    }

    updateActionBubble (time: number)
    {
        const candidates: { distance: number; target: ActionTarget }[] = [];
        const walking = this.walker?.body;
        const player = walking ?? this.car;
        const sand = this.canDigHere;

        const consider = (x: number, y: number, w: number, h: number, target: ActionTarget) => {

            const dx = Math.max(Math.abs(player.x - x) - w / 2, 0);
            const dy = Math.max(Math.abs(player.y - y) - h / 2, 0);

            candidates.push({ distance: Math.hypot(dx, dy), target });
        };

        for (const site of walking ? [] : this.sites)
        {
            consider(site.x, site.y, site.width, site.height, { kind: 'build', site });
        }

        for (const house of this.houses)
        {
            if (!house.sign)
            {
                //  Ordinary houses can be visited
                consider(house.x, house.y, house.width, house.height, { kind: 'visit', house });
            }
            else if (house.shopType === 'petrol')
            {
                if (!walking) consider(house.x, house.y, house.width, house.height, { kind: 'refuel', house });
            }
            else if (house.shopType === 'hospital' || house.shopType === 'chinese' || house.shopType === 'doughnut' || (house.sells?.length ?? 0) > 0)
            {
                //  Takeaway, doughnuts and hospital have their own scenes, not a stock list
                consider(house.x, house.y, house.width, house.height, { kind: 'shop', house });
            }
        }

        for (const parked of walking ? [] : this.parkedFleet)
        {
            //  Drive up to a vehicle you left out to hop into it
            consider(parked.x, parked.y, 68, 68, { kind: 'swap', model: parked.model, x: parked.x, y: parked.y, heading: parked.heading, height: 68 });
        }

        //  A pickup/deliver spot is often the exact same building as a shop
        //  or house (e.g. picking up from a café you could otherwise browse)
        //  — checked separately, and given first claim on `best` below, so it
        //  always wins that tie rather than losing to whichever happened to
        //  be pushed into `candidates` first. Its hit-box must match the real
        //  building's own width/height, not a guessed fixed size — a bigger
        //  building (like the ice cream parlour) has a bigger SHOP/TREAT
        //  hit-box than an undersized fixed one, letting it register as
        //  "closer" and win over PICKUP/DELIVER anywhere near the edges.
        const job = walking ? null : this.deliveryJob;
        const currentMapId = this.registry.get('mapId') as string;
        let deliveryCandidate: { distance: number; target: ActionTarget } | null = null;

        if (job && job.state === 'accepted' && job.pickupMapId === currentMapId)
        {
            const pickupHouse = this.houses.find(h => h.id === job.pickupId);
            const w = pickupHouse?.width ?? 160;
            const h = pickupHouse?.height ?? 160;

            const dx = Math.max(Math.abs(this.car.x - job.pickupX) - w / 2, 0);
            const dy = Math.max(Math.abs(this.car.y - job.pickupY) - h / 2, 0);

            deliveryCandidate = { distance: Math.hypot(dx, dy), target: { kind: 'pickup', x: job.pickupX, y: job.pickupY, height: h } };
        }
        else if (job && job.state === 'carrying' && job.dropoffMapId === currentMapId)
        {
            const dropoffHouse = this.houses.find(h => h.id === job.dropoffId);
            const dropoffLandmark = this.landmarks.find(l => l.id === job.dropoffId);
            const w = dropoffHouse?.width ?? dropoffLandmark?.width ?? 160;
            const h = dropoffHouse?.height ?? dropoffLandmark?.height ?? 160;

            const dx = Math.max(Math.abs(this.car.x - job.dropoffX) - w / 2, 0);
            const dy = Math.max(Math.abs(this.car.y - job.dropoffY) - h / 2, 0);

            deliveryCandidate = { distance: Math.hypot(dx, dy), target: { kind: 'deliver', x: job.dropoffX, y: job.dropoffY, height: h } };
        }

        let best: ActionTarget | null = null;
        let bestDistance = walking ? 76 : 120;

        if (deliveryCandidate && deliveryCandidate.distance < bestDistance)
        {
            best = deliveryCandidate.target;
            bestDistance = deliveryCandidate.distance;
        }

        for (const candidate of candidates)
        {
            if (candidate.distance < bestDistance)
            {
                best = candidate.target;
                bestDistance = candidate.distance;
            }
        }

        //  Only offer it when the car has more or less stopped alongside
        const slow = walking || Math.abs(this.speed) < 60;

        // Keep digging on open sand, but let children reach the shop from
        // the beach as well as from the grass just north of its door.
        const atDoughnutShop = best?.kind === 'shop' && best.house.shopType === 'doughnut' && bestDistance < 46;
        this.bubbleTarget = slow && !this.transitioning
            ? (sand && !atDoughnutShop ? { kind: 'beach', x: player.x, y: player.y, height: 42 } : best)
            : null;

        if (this.bubbleTarget)
        {
            const t = this.bubbleTarget;
            const at = t.kind === 'build' ? t.site
                : (t.kind === 'swap' || t.kind === 'pickup' || t.kind === 'deliver' || t.kind === 'beach') ? t
                : t.house;

            if (t.kind === 'beach')
            {
                this.paintActionPlacard(0xffedce, 0xbd835a);
                this.bubbleLabel.setText('DIG SAND');
            }
            else if (t.kind === 'build')
            {
                this.paintActionPlacard(0xffeb3b, 0x795548);
                this.bubbleLabel.setText('BUILD');
            }
            else if (t.kind === 'visit')
            {
                this.paintActionPlacard(0xe1f5fe, 0x0277bd);
                this.bubbleLabel.setText('VISIT');
            }
            else if (t.kind === 'swap')
            {
                this.paintActionPlacard(0xffe0b2, 0xe65100);
                this.bubbleLabel.setText('DRIVE');
            }
            else if (t.kind === 'pickup')
            {
                this.paintActionPlacard(0xffccbc, 0xbf360c);
                this.bubbleLabel.setText('📦 PICKUP');
            }
            else if (t.kind === 'deliver')
            {
                this.paintActionPlacard(0xc5e1a5, 0x33691e);
                this.bubbleLabel.setText('✓ DELIVER');
            }
            else if (t.kind === 'refuel')
            {
                this.paintActionPlacard(0xfff9c4, 0xf9a825);
                this.bubbleLabel.setText('FUEL');
            }
            else if (t.house.shopType === 'hospital')
            {
                this.paintActionPlacard(0xf4fff9, 0x237763);
                this.bubbleLabel.setText('HOSPITAL');
            }
            else if (t.house.shopType === 'bakery')
            {
                this.paintActionPlacard(0xffe4bc, 0x983d46);
                this.bubbleLabel.setText('BAKERY');
            }
            else if (t.house.shopType === 'doughnut')
            {
                this.paintActionPlacard(0xffe2ef, 0x903e64);
                this.bubbleLabel.setText('DOUGHNUTS');
            }
            else if (t.house.shopType === 'treat')
            {
                this.paintActionPlacard(0xfce4ec, 0xd81b60);
                this.bubbleLabel.setText('TREAT');
            }
            else if (t.house.shopType === 'cafe')
            {
                this.paintActionPlacard(0xd7ccc8, 0x5d4037);
                this.bubbleLabel.setText('CAFÉ');
            }
            else if (t.house.shopType === 'chippy')
            {
                this.paintActionPlacard(0xffe0b2, 0xe65100);
                this.bubbleLabel.setText('CHIPPY');
            }
            else if (t.house.shopType === 'chinese')
            {
                this.paintActionPlacard(0xffcdd2, 0xb71c1c);
                this.bubbleLabel.setText('TAKEAWAY');
            }
            else
            {
                this.paintActionPlacard(0xc8e6c9, 0x2e7d32);
                this.bubbleLabel.setText('SHOP');
            }

            this.actionBubble.setVisible(true);
            // Tall plots can put their sign above the tilted viewport while the
            // player is next to them. Pin it inside the playable street area.
            const camera = this.cameras.main;
            const atScreen = camera.matrixCombined.transformPoint(at.x, at.y - at.height / 2 - 46 + Math.sin(time / 280) * 5);
            const safe = camera.getWorldPoint(
                Phaser.Math.Clamp(atScreen.x, 96, this.scale.width - 96),
                Phaser.Math.Clamp(atScreen.y, 124, VIEW_HEIGHT - 50)
            );
            this.actionBubble.setPosition(safe.x, safe.y);
        }
        else
        {
            this.actionBubble.setVisible(false);
        }
    }

    openAction (target: ActionTarget)
    {
        if (this.walker && target.kind !== 'beach' && target.kind !== 'visit' && target.kind !== 'shop') return;
        if (target.kind === 'beach' && !this.walker) return;
        const dashboard = this.scene.get('Dashboard') as Dashboard;
        dashboard.releaseControls();

        //  Swapping, picking up and delivering all happen in place — driving
        //  never pauses for them, so handle them before the pause/launch below
        if (target.kind === 'swap')
        {
            this.swapIntoVehicle(target);

            return;
        }

        if (target.kind === 'pickup')
        {
            this.onPickup();

            return;
        }

        if (target.kind === 'deliver')
        {
            this.onDeliver();

            return;
        }

        if (target.kind === 'refuel')
        {
            this.onRefuel();

            return;
        }

        if (target.kind === 'beach')
        {
            this.scene.launch('BeachDig');
        }
        else if (target.kind === 'build')
        {
            this.scene.launch('Builder', { siteId: target.site.id, restoresSpecialBuilding: target.site.restoresSpecialBuilding });
        }
        else if (target.kind === 'visit')
        {
            this.scene.launch('Interior', { houseId: target.house.id, colour: target.house.colour, style: target.house.style });
        }
        else if (target.house.shopType === 'hospital')
        {
            this.scene.launch('Hospital');
        }
        else if (target.house.shopType === 'doughnut')
        {
            this.scene.launch('DoughnutShop', { houseId: target.house.id });
        }
        else if (target.house.shopType === 'treat')
        {
            this.scene.launch('IceCream', { houseId: target.house.id, colour: target.house.colour, sells: target.house.sells ?? [] });
        }
        else if (target.house.shopType === 'cafe')
        {
            this.scene.launch('Cafe', { houseId: target.house.id, colour: target.house.colour, sells: target.house.sells ?? [] });
        }
        else if (target.house.shopType === 'chippy')
        {
            this.scene.launch('Chippy', { houseId: target.house.id, colour: target.house.colour, sells: target.house.sells ?? [] });
        }
        else if (target.house.shopType === 'chinese')
        {
            this.scene.launch('Chinese', { houseId: target.house.id, colour: target.house.colour, sells: target.house.sells ?? [] });
        }
        else
        {
            this.scene.launch('Shop', {
                houseId: target.house.id, colour: target.house.colour, sells: target.house.sells ?? [],
                bakery: target.house.shopType === 'bakery'
            });
        }

        this.scene.pause('Dashboard');
        this.scene.pause();
    }

    buildCar (x: number, y: number): Phaser.GameObjects.Container
    {
        //  Drawn pointing up, so rotation 0 = heading 0 = north
        const car = this.add.container(x, y);

        car.add(this.playerCarArt());

        car.setSize(CAR_RADIUS * 2, CAR_RADIUS * 2);
        this.physics.add.existing(car);

        (car.body as Phaser.Physics.Arcade.Body).setCircle(CAR_RADIUS);

        return car;
    }

    private playerCarArt ()
    {
        const model = this.registry.get('carModel') as string;
        const colour = this.registry.get('carColour') as number;
        return streetCarShapes(this, model, colour);
    }

    private repaintFleet ()
    {
        this.restyleCar();
        const colour = this.registry.get('carColour') as number;

        for (const { model, container } of this.parkedFleetArt)
        {
            container.removeAll(true);
            container.add(streetCarShapes(this, model, colour, container.rotation));
        }
    }

    restyleCar ()
    {
        this.car.removeAll(true);
        this.car.add(this.playerCarArt());
        faceStreetVehicle(this.car,this.heading);

        //  removeAll() just destroyed any speckles along with everything
        //  else, so force a full rebuild rather than trusting the count check
        this.dirtSpeckles = [];
        this.dirtSpeckleCount = 0;
        this.updateDirtSpeckles();
    }

    updateDirtSpeckles ()
    {
        const dirt = (this.registry.get('dirt') as number) ?? 0;
        const count = Math.round(dirt * DIRT_SPECKLE_OFFSETS.length);

        if (count === this.dirtSpeckleCount)
        {
            return;
        }

        this.dirtSpeckleCount = count;

        for (const speckle of this.dirtSpeckles)
        {
            speckle.destroy();
        }

        this.dirtSpeckles = [];

        for (let i = 0; i < count; i++)
        {
            const offset = DIRT_SPECKLE_OFFSETS[i];
            const speckle = this.add.circle(offset.x, offset.y, 4, 0x6d4c41, 0.4);

            this.car.add(speckle);
            this.dirtSpeckles.push(speckle);
        }
    }

    //  ---- The player's parked fleet: vehicles left out, and the ones at home ----

    setupParkedFleet (yard: PlacedYard | null)
    {
        this.parkedFleet = [];
        this.parkedFleetArt = [];

        const fleet = loadFleet();
        const mapId = this.registry.get('mapId') as string;
        const colour = this.registry.get('carColour') as number;
        const group = this.physics.add.staticGroup();

        const park = (model: string, x: number, y: number, heading: number, swappable: boolean) => {

            const container = this.add.container(x, y, streetCarShapes(this, model, colour, heading));
            container.setRotation(heading).setDepth(10+y/1000);
            this.parkedFleetArt.push({ model, container });

            const long = ({ lorry: 108, mixer: 108, digger: 140 } as Record<string, number>)[model] ?? 88;
            const horizontal = Math.abs(Math.sin(heading)) > 0.5;
            container.setSize(horizontal ? long : 56, horizontal ? 56 : long);

            this.physics.add.existing(container, true);
            group.add(container);

            if (swappable)
            {
                this.parkedFleet.push({ model, x, y, heading });
            }
        };

        //  Vehicles he left out in this town — these can be swapped into
        for (const [ model, spot ] of Object.entries(fleet.parked))
        {
            if (spot.mapId === mapId)
            {
                park(model, spot.x, spot.y, spot.heading, true);
            }
        }

        //  The rest of the fleet sits at home in the yard (home town only).
        //  These aren't swap targets — he picks them from the yard screen.
        if (yard)
        {
            const homeModels = CAR_MODELS.map(m => m.key).filter(k => k !== fleet.current && !fleet.parked[k]);

            homeModels.forEach((model, i) => {

                const slot = yard.slots[i];

                if (slot)
                {
                    park(model, slot.x, slot.y, 0, false);
                }

            });
        }

        this.parkedObstacles = group;
        this.physics.add.collider(this.car, group);
    }

    swapIntoVehicle (target: { model: string; x: number; y: number; heading: number })
    {
        const fleet = loadFleet();
        const mapId = this.registry.get('mapId') as string;

        //  His old vehicle stays where he stopped; he hops into the parked one
        fleet.parked[fleet.current] = { mapId, x: this.car.x, y: this.car.y, heading: this.heading };
        delete fleet.parked[target.model];
        fleet.current = target.model;
        saveFleet(fleet);

        this.scene.restart({ mapId, entry: { x: target.x, y: target.y, heading: target.heading, speed: 0 } });
    }

    //  ---- NPC traffic: cars that drive themselves along the road tiles ----

    setupNpcCars (placed: PlacedNpcCar[], obstacles: Phaser.Physics.Arcade.StaticGroup)
    {
        this.npcCars = [];
        this.npcGroup = this.physics.add.group();

        for (const npc of placed)
        {
            this.npcGroup.add(npc.container);

            const state: NpcCarState = {
                container: npc.container,
                heading: npc.heading,
                targetX: (npc.col + 0.5) * TILE,
                targetY: (npc.row + 0.5) * TILE,
                stuckTime: 0
            };

            //  Work out its first real destination tile from its starting spot
            this.pickNextNpcTarget(state);

            this.npcCars.push(state);
        }

        this.physics.add.collider(this.car, this.npcGroup);
        this.physics.add.collider(this.npcGroup, obstacles);
    }

    isRoadTile (col: number, row: number): boolean
    {
        if (row < 0 || row >= this.map.tiles.length || col < 0 || col >= this.map.tiles[0].length)
        {
            return false;
        }

        return this.map.tiles[row][col] === 'R' || this.extraRoads.has(`${col},${row}`);
    }

    //  Chooses where an NPC drives to next, from the tile it's just reached.
    //  Never reverses unless that's the only way forward (a dead end).
    pickNextNpcTarget (npc: NpcCarState)
    {
        const col = Math.round(npc.targetX / TILE - 0.5);
        const row = Math.round(npc.targetY / TILE - 0.5);

        const reverseHeading = Phaser.Math.Angle.Wrap(npc.heading + Math.PI);
        const valid = NPC_DIRS.filter(d => this.isRoadTile(col + d.dx, row + d.dy));
        const notReversing = valid.filter(d => Math.abs(Phaser.Math.Angle.Wrap(d.heading - reverseHeading)) > 0.1);

        const pool = notReversing.length > 0 ? notReversing : valid;
        const choice = pool.length > 0 ? Phaser.Utils.Array.GetRandom(pool) : null;

        if (choice)
        {
            npc.heading = choice.heading;
            npc.targetX = (col + choice.dx + 0.5) * TILE;
            npc.targetY = (row + choice.dy + 0.5) * TILE;
        }
        else
        {
            //  Nowhere valid to go (shouldn't happen on a well-formed map) —
            //  just keep going the way it was facing rather than freeze
            npc.targetX += Math.sin(npc.heading) * TILE;
            npc.targetY -= Math.cos(npc.heading) * TILE;
        }

        npc.stuckTime = 0;
    }

    //  Whether the given world position sits on a tunnel tile that's
    //  genuinely hidden underground (as opposed to a visible entrance/exit)
    isHiddenTunnelAt (x: number, y: number): boolean
    {
        const col = Math.floor(x / TILE);
        const row = Math.floor(y / TILE);

        return this.hiddenTunnelTiles.has(`${col},${row}`);
    }

    updateNpcCars (dt: number)
    {
        for (const npc of this.npcCars)
        {
            const body = npc.container.body as Phaser.Physics.Arcade.Body;

            body.setVelocity(Math.sin(npc.heading) * NPC_SPEED, -Math.cos(npc.heading) * NPC_SPEED);
            faceStreetVehicle(npc.container,npc.heading);
            npc.container.setVisible(!this.isHiddenTunnelAt(npc.container.x, npc.container.y)).setDepth(10+npc.container.y/1000);

            const distance = Phaser.Math.Distance.Between(npc.container.x, npc.container.y, npc.targetX, npc.targetY);

            //  A stuck timer covers the rare case another car or the player
            //  blocks it from ever quite reaching its target tile
            npc.stuckTime += dt;

            if (distance < 6 || npc.stuckTime > 5)
            {
                body.reset(npc.targetX, npc.targetY);
                this.pickNextNpcTarget(npc);
            }
        }
    }

    resetCar ()
    {
        if (this.registry.get('mapId') !== DEFAULT_MAP)
        {
            this.scene.restart({ mapId: DEFAULT_MAP });

            return;
        }

        (this.car.body as Phaser.Physics.Arcade.Body).reset(this.startPos.x, this.startPos.y);
        faceStreetVehicle(this.car,0);
        this.heading = 0;
        this.speed = 0;
    }

    getSaveData (): SaveData
    {
        return {
            mapId: this.registry.get('mapId') as string,
            x: this.car.x,
            y: this.car.y,
            heading: this.heading,
            gear: this.registry.get('gear') as number,
            carColour: this.registry.get('carColour') as number,
            carModel: this.registry.get('carModel') as string
        };
    }

    applySave (data: SaveData)
    {
        this.registry.set('carColour', data.carColour);
        this.registry.set('carModel', data.carModel);

        const mapId = data.mapId ?? DEFAULT_MAP;

        if (mapId !== this.registry.get('mapId'))
        {
            this.scene.restart({ mapId, entry: { x: data.x, y: data.y, heading: data.heading, speed: 0 } });

            return;
        }

        (this.car.body as Phaser.Physics.Arcade.Body).reset(data.x, data.y);
        faceStreetVehicle(this.car,data.heading);
        this.heading = data.heading;
        this.speed = 0;
    }

    exitMap (edge: Edge)
    {
        const lateral = edge === 'east' || edge === 'west' ? this.car.y : this.car.x;
        const targetMap = edgeDestination(this.edgePassages, edge, lateral);

        if (this.transitioning) return;
        if (!targetMap)
        {
            (this.car.body as Phaser.Physics.Arcade.Body).reset(this.lastInterior.x, this.lastInterior.y);
            this.speed = 0;
            return;
        }

        this.transitioning = true;

        const targetWidth = targetMap.tiles[0].length * TILE;
        const targetHeight = targetMap.tiles.length * TILE;

        //  Enter the next map from the opposite edge, keeping pace and direction
        const entry: EntryState = {
            x: this.car.x,
            y: this.car.y,
            heading: this.heading,
            speed: this.speed
        };

        if (edge === 'east') entry.x = EDGE_ENTRY_INSET;
        if (edge === 'west') entry.x = targetWidth - EDGE_ENTRY_INSET;
        if (edge === 'south') entry.y = EDGE_ENTRY_INSET;
        if (edge === 'north') entry.y = targetHeight - EDGE_ENTRY_INSET;

        this.cameras.main.fadeOut(180, 16, 32, 39);

        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.restart({ mapId: targetMap.id, entry });
        });
    }

    update (time: number, delta: number)
    {
        if (this.snowfall) drawSnowfall(this.snowfall,this.scale.width,VIEW_HEIGHT,time);
        if (this.transitioning)
        {
            return;
        }

        //  In build mode the car is parked and the map is a tap target
        if (this.roadMode)
        {
            this.deliveryArrow.setVisible(false);
            this.speed = 0;
            (this.car.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
            this.registry.set('speed', 0);

            return;
        }

        const dt = delta / 1000;
        this.updateNpcCars(dt);
        for (const actor of this.streetActors) actor.tick(Math.min(dt, .05));

        if (this.walker)
        {
            this.updateWalking(delta);
            this.updateActionBubble(time);
            this.updateDeliveryArrow();
            return;
        }

        this.updateActionBubble(time);
        this.updateDeliveryArrow();
        this.updateSatnav();

        const steering = (this.registry.get('steering') as number) ?? 0;
        const throttle = (this.registry.get('throttle') as number) ?? 0;
        const gear = (this.registry.get('gear') as number) ?? 1;
        const fuel = (this.registry.get('fuel') as number) ?? 1;

        //  Running low makes the engine sluggish rather than ever stalling
        //  him out completely
        const fuelFactor = fuel < FUEL_LOW_THRESHOLD
            ? FUEL_LOW_FLOOR + (1 - FUEL_LOW_FLOOR) * (fuel / FUEL_LOW_THRESHOLD)
            : 1;

        //  Gear 1 = forwards, gear 2 = fast, R = backwards
        const topSpeed = (gear === 2 ? 330 : gear === 1 ? 170 : -120) * fuelFactor;
        const target = throttle * topSpeed;
        const rate = throttle > 0 ? 240 * fuelFactor : 280;

        if (this.speed < target)
        {
            this.speed = Math.min(this.speed + rate * dt, target);
        }
        else
        {
            this.speed = Math.max(this.speed - rate * dt, target);
        }

        //  Can only turn while moving; steering flips when reversing, like a real car.
        //  Turn radius at full lock is GRIP_SPEED / MAX_TURN_RATE once gripped,
        //  so tune those two to make corners feel like a curve, not a spin.
        const grip = Phaser.Math.Clamp(Math.abs(this.speed) / GRIP_SPEED, 0, 1);
        this.heading += steering * MAX_TURN_RATE * grip * Math.sign(this.speed) * dt;

        const body = this.car.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(Math.sin(this.heading) * this.speed, -Math.cos(this.heading) * this.speed);

        faceStreetVehicle(this.car,this.heading);
        this.car.setDepth(10+this.car.y/1000);

        //  Hidden while genuinely underground, rather than visibly driving
        //  across whatever terrain the tunnel runs beneath
        this.car.setVisible(!this.isHiddenTunnelAt(this.car.x, this.car.y));

        //  The dashboard speedo reads this
        const speedAbs = Math.abs(this.speed);
        this.registry.set('speed', speedAbs);

        //  The tank only drains while actually driving, not sitting idle
        if (speedAbs > 20)
        {
            const drained = Math.max(0, fuel - dt / FUEL_DRAIN_SECONDS);
            this.registry.set('fuel', drained);

            if (Math.abs(drained - this.fuelLastSaved) >= 0.01)
            {
                saveFuel(this.registry.get('carModel') as string, drained);
                this.fuelLastSaved = drained;
            }

            //  He gets dirty from driving, same throttled-save shape as fuel
            const dirt = (this.registry.get('dirt') as number) ?? 0;
            const dirtied = Math.min(1, dirt + dt / DIRT_ACCUM_SECONDS);
            this.registry.set('dirt', dirtied);

            if (Math.abs(dirtied - this.dirtLastSaved) >= 0.01)
            {
                saveDirt(this.registry.get('carModel') as string, dirtied);
                this.dirtLastSaved = dirtied;
            }
        }

        //  ---- brakes and crunches ----
        this.brakeCooldown = Math.max(0, this.brakeCooldown - dt);
        this.crunchCooldown = Math.max(0, this.crunchCooldown - dt);

        //  A tyre screech when he pulls up after really going for it
        if (speedAbs > 200)
        {
            this.wasFast = true;
        }

        if (this.wasFast && speedAbs < 40 && this.brakeCooldown === 0)
        {
            playBrake();
            this.brakeCooldown = 0.8;
            this.wasFast = false;
        }

        //  A crunch the moment he thumps into something while moving
        const touch = body.touching;
        const block = body.blocked;
        const hit = touch.up || touch.down || touch.left || touch.right || block.up || block.down || block.left || block.right;

        if (hit && !this.wasHit && speedAbs > 70 && this.crunchCooldown === 0)
        {
            playCrunch();
            this.crunchCooldown = 0.4;
        }

        this.wasHit = hit;

        const interior = CAR_RADIUS * 2;
        if (this.car.x >= interior && this.car.x <= this.mapWidth - interior
            && this.car.y >= interior && this.car.y <= this.mapHeight - interior)
        {
            this.lastInterior.x = this.car.x;
            this.lastInterior.y = this.car.y;
        }

        //  Through a gap in the edge walls and off the map = drive to the next town
        const margin = 20;

        if (this.car.x > this.mapWidth + margin)
        {
            this.exitMap('east');
        }
        else if (this.car.x < -margin)
        {
            this.exitMap('west');
        }
        else if (this.car.y > this.mapHeight + margin)
        {
            this.exitMap('south');
        }
        else if (this.car.y < -margin)
        {
            this.exitMap('north');
        }
    }
}
