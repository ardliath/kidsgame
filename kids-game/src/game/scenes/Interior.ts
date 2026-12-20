import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { drawIndoorResident, applianceShell, indoorPaper, portraitWindow, roomFinish } from '../seasideIndoorArt';
import { createIndoorWalker, stepIndoorWalker } from '../indoorWalker';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import { HOUSE_STYLE_NAMES, type HouseStyle } from '../houseStyles';
import { RecipeDef } from '../recipes';
import { InteriorPerson, InteriorSpec, loadInteriors, loadPlayerName, saveInterior, saveVisitedHouse } from '../storage';

//  The house cross-section: one floor shown at a time
const WALL_TOP = 262;
const FLOOR_Y = 790;

const SKINS = [ 0xffcc80, 0xd7a97c, 0x8d5524, 0xffe0b2 ];
const HAIRS = [ 0x4e342e, 0xfbc02d, 0xd84315, 0x212121, 0x9e9e9e ];
const SHIRTS = [ 0xe53935, 0xfb8c00, 0x43a047, 0x1e88e5, 0x8e24aa, 0x26a69a ];
//  {name} is swapped for the player's name when the bubble is shown, so a
//  name change reaches every house — even ones generated long ago
const GREETINGS = [ 'Hello, {name}!', 'Hi, {name}!', 'Welcome, {name}!', 'Nice to see you, {name}!', 'Come on in, {name}!', 'Lovely day, {name}!' ];
const WALL_TINTS = [ 0xfff3e0, 0xe3f2fd, 0xf3e5f5, 0xe8f5e9, 0xfffde7, 0xfce4ec ];

interface Room
{
    x0: number;
    x1: number;
    type: string;
}

export class Interior extends Scene
{
    houseId = '';
    houseColour = 0xe53935;
    spec: InteriorSpec;
    floorIndex = 0;
    houseStyle: HouseStyle = 'cottage';
    get floorCount () { return this.houseStyle === 'bungalow' ? 1 : this.houseStyle === 'townhouse' ? 3 : 2; }

    floorLayer: Phaser.GameObjects.Container;
    player: Phaser.GameObjects.Container;
    walker: ReturnType<typeof createIndoorWalker>;

    peopleOnFloor: { data: InteriorPerson; bubble: Phaser.GameObjects.Container; shown: boolean }[] = [];

    cursors: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
    leftPointerId = -1;
    rightPointerId = -1;

    constructor ()
    {
        super('Interior');
    }

    init (data: { houseId: string; colour: number; style?: HouseStyle })
    {
        this.houseId = data.houseId;
        this.houseColour = data.colour;
        this.houseStyle = data.style && Object.prototype.hasOwnProperty.call(HOUSE_STYLE_NAMES, data.style) ? data.style : 'cottage';
    }

    create ()
    {
        layoutActivity(this, 0x2d4147);
        this.floorIndex = 0;
        this.leftPointerId = -1;
        this.rightPointerId = -1;
        this.peopleOnFloor = [];

        //  Being inside counts as a visit, which protects the house from demolition
        saveVisitedHouse(this.houseId);

        //  Lazily generate the inside of this house, then keep it forever
        this.spec = loadInteriors()[this.houseId] ?? this.generateSpec();

        stretchActivityBackdrop(this, indoorPaper(this, GAME_WIDTH, GAME_HEIGHT));

        this.createPlayer();
        this.showFloor(0);

        this.createWalkButtons();
        this.cursors = this.input.keyboard?.createCursorKeys();

        this.input.on('pointerup', this.onPointerUp, this);
        this.input.on('gameout', () => { this.leftPointerId = -1; this.rightPointerId = -1; });
        this.input.keyboard?.on('keydown-ESC', () => this.leave());
    }

    generateSpec (): InteriorSpec
    {
        const pick = <T> (arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

        const spec: InteriorSpec = {
            version: 1,
            ground: Math.random() < 0.5 ? [ 'living', 'kitchen' ] : [ 'kitchen', 'living' ],
            upstairs: Math.random() < 0.5 ? [ 'bedroom', 'bathroom' ] : [ 'bathroom', 'bedroom' ],
            tints: {
                hall: pick(WALL_TINTS),
                living: pick(WALL_TINTS),
                kitchen: pick(WALL_TINTS),
                bedroom: pick(WALL_TINTS),
                bathroom: pick(WALL_TINTS),
                stairs: pick(WALL_TINTS),
                landing: pick(WALL_TINTS)
            },
            variants: {
                living: Math.floor(Math.random() * 3),
                bedroom: Math.floor(Math.random() * 2),
                bathroom: Math.floor(Math.random() * 2)
            },
            people: [
                { floor: 0, x: 330 + Math.floor(Math.random() * 580), skin: pick(SKINS), hair: pick(HAIRS), shirt: pick(SHIRTS), greeting: pick(GREETINGS) },
                { floor: 1, x: 200 + Math.floor(Math.random() * 700), skin: pick(SKINS), hair: pick(HAIRS), shirt: pick(SHIRTS), greeting: pick(GREETINGS) }
            ]
        };

        saveInterior(this.houseId, spec);

        return spec;
    }

    roomsForFloor (floor: number): Room[]
    {
        const [first, second] = this.spec.ground;
        const [upperFirst, upperSecond] = this.spec.upstairs;
        const plan = (types: string[], dividers: number[]): Room[] => {
            const walls = [24, ...dividers, 1256];
            return types.map((type, i) => ({ type, x0: walls[i], x1: walls[i + 1] }));
        };
        if (this.houseStyle === 'bungalow')
            return plan(['hall', 'living', 'kitchen', 'bedroom', 'bathroom'], [206, 496, 766, 1036]);
        if (this.houseStyle === 'townhouse')
        {
            if (floor === 0) return plan(['hall', 'kitchen', 'stairs'], [265, 1030]);
            if (floor === 1) return plan(['living', 'bathroom', 'landing'], [645, 1030]);
            return plan(['bedroom', 'landing'], [1030]);
        }
        if (this.houseStyle === 'villa')
        {
            if (floor === 0) return plan(['hall', 'living', 'kitchen', 'stairs'], [228, 715, 1030]);
            return plan(['bathroom', 'bedroom', 'landing'], [350, 1030]);
        }
        if (this.houseStyle === 'farmhouse')
        {
            if (floor === 0) return plan(['hall', 'kitchen', 'living', 'stairs'], [220, 705, 1030]);
            return plan(['bedroom', 'bathroom', 'landing'], [635, 1030]);
        }
        return floor === 0
            ? plan(['hall', first, second, 'stairs'], [250, 640, 1030])
            : plan([upperFirst, upperSecond, 'landing'], [510, 1030]);
    }

    residentsOnFloor (floor: number): InteriorPerson[]
    {
        if (this.houseStyle !== 'bungalow') return this.spec.people.filter(p => p.floor === floor);
        return this.spec.people.map(p => p.floor === 0 ? p : { ...p, floor: 0, x: 835 + p.x % 155 });
    }

    showFloor (floor: number)
    {
        if (floor < 0 || floor >= this.floorCount) return;
        this.floorIndex = floor;
        this.floorLayer?.destroy(true);
        this.floorLayer = this.add.container(0, 0);
        this.floorLayer.setDepth(0);
        this.peopleOnFloor = [];

        const layer = this.floorLayer;
        const houseDark = Phaser.Display.Color.IntegerToColor(this.houseColour).darken(35).color;

        //  Outer shell
        layer.add(this.add.rectangle(GAME_WIDTH / 2, WALL_TOP - 11, GAME_WIDTH - 8, 22, houseDark));
        layer.add(this.add.rectangle(GAME_WIDTH / 2, FLOOR_Y + 30, GAME_WIDTH - 8, 60, houseDark));
        layer.add(this.add.rectangle(12, (WALL_TOP + FLOOR_Y + 60) / 2, 24, FLOOR_Y + 60 - WALL_TOP, houseDark));
        layer.add(this.add.rectangle(GAME_WIDTH - 12, (WALL_TOP + FLOOR_Y + 60) / 2, 24, FLOOR_Y + 60 - WALL_TOP, houseDark));

        const rooms = this.roomsForFloor(floor);

        for (const room of rooms)
        {
            this.drawRoom(room);
        }

        //  Dividers with open doorways at walking level
        for (let i = 1; i < rooms.length; i++)
        {
            const x = rooms[i].x0;
            layer.add(this.add.rectangle(x, (WALL_TOP + FLOOR_Y - 170) / 2, 20, FLOOR_Y - 170 - WALL_TOP, 0xbcaaa4));
            layer.add(this.add.rectangle(x, FLOOR_Y - 170, 32, 12, 0x8d6e63));
        }

        //  Wooden floor line
        layer.add(this.add.rectangle(GAME_WIDTH / 2, FLOOR_Y + 6, GAME_WIDTH - 48, 14, 0x8d6e63));

        if (floor === 0) this.drawFrontDoor();
        const canGoUp = floor + 1 < this.floorCount;
        if (canGoUp || floor > 0) this.drawStairs(canGoUp, floor > 0);

        for (const person of this.residentsOnFloor(floor))
        {
            this.drawPerson(person);
        }

        //  Player appears by the door downstairs, by the stairs upstairs
        this.player.x = floor === 0 ? Math.min(Math.max(this.player.x, 80), 1200) : 1080;
        this.player.setDepth(10);

        this.cameras.main.flash(120, 255, 255, 255);
    }

    drawRoom (room: Room)
    {
        const layer = this.floorLayer;
        const cx = (room.x0 + room.x1) / 2;

        layer.add(roomFinish(this, room.x0, room.x1, WALL_TOP, FLOOR_Y,
            this.spec.tints[room.type] ?? 0xfff3e0, room.type === 'kitchen' || room.type === 'bathroom'));

        if (room.type !== 'hall' && room.type !== 'stairs' && room.type !== 'landing')
        {
            layer.add(portraitWindow(this, cx, 420));
        }

        switch (room.type)
        {
            case 'kitchen': this.drawKitchen(room); break;
            case 'living': this.fitFurniture(room, 390, r => this.drawLiving(r)); break;
            case 'bedroom': this.fitFurniture(room, 450, r => this.drawBedroom(r)); break;
            case 'bathroom': this.fitFurniture(room, 390, r => this.drawBathroom(r)); break;
            case 'hall': this.drawHall(room); break;
            case 'landing':
                this.drawPicture((room.x0 + room.x1) / 2 - 60, 400);
                this.drawPlant(room.x0 + 60);
                break;
        }
    }

    //  ---- Furniture, all standing on FLOOR_Y ----

    // Draw compact rooms at normal furniture sizes, then fit only the artwork.
    // Kitchen and its interactive cooker are never scaled.
    fitFurniture (room: Room, minWidth: number, draw: (r: Room) => void)
    {
        const width = room.x1 - room.x0;
        if (width >= minWidth) { draw(room); return; }
        const cx = (room.x0 + room.x1) / 2;
        const layer = this.floorLayer;
        const first = layer.length;
        draw({ ...room, x0: cx - minWidth / 2, x1: cx + minWidth / 2 });
        const art = layer.list.slice(first);
        const scale = width / minWidth;
        const group = this.add.container(cx, FLOOR_Y);
        for (const item of art)
        {
            const piece = item as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
            piece.setPosition(piece.x - cx, piece.y - FLOOR_Y);
            group.add(piece);
        }
        group.setScale(scale, Math.max(0.8, scale));
        layer.add(group);
    }

    drawKitchen (room: Room)
    {
        const layer = this.floorLayer;
        const compact = room.x1 - room.x0 < 300;
        const left = room.x0 + (compact ? 5 : 20);

        //  Fridge
        layer.add(applianceShell(this, left + 50, FLOOR_Y - 95, 90, 190, 0xb7c9ae, 'comic-home-fridge'));
        layer.add(this.add.rectangle(left + 50, FLOOR_Y - 130, 90, 4, 0x90a4ae));
        layer.add(this.add.rectangle(left + 82, FLOOR_Y - 105, 6, 40, 0x78909c));

        //  Cooker: oven door, knobs and a hob on top
        const cookerX = left + 145;
        layer.add(applianceShell(this, cookerX, FLOOR_Y - 65, 90, 130, 0xc68d73, 'comic-home-cooker'));
        layer.add(this.add.rectangle(cookerX, FLOOR_Y - 50, 62, 56, 0x455a64).setStrokeStyle(4, 0x263238));
        layer.add(this.add.rectangle(cookerX, FLOOR_Y - 132, 90, 8, 0x455a64));

        for (let k = 0; k < 3; k++)
        {
            layer.add(this.add.circle(cookerX - 22 + k * 22, FLOOR_Y - 110, 5, 0x546e7a));
        }

        //  Counter with a sink
        const counterX = cookerX + 45 + ((room.x1 - 20) - (cookerX + 45)) / 2;
        const counterW = (room.x1 - 20) - (cookerX + 45);

        if (counterW > 48)
        {
            layer.add(this.add.rectangle(counterX, FLOOR_Y - 55, counterW, 110, 0xa1887f).setStrokeStyle(4, 0x795548));
            layer.add(this.add.rectangle(counterX, FLOOR_Y - 112, counterW + 10, 12, 0xd7ccc8));
            layer.add(this.add.rectangle(counterX, FLOOR_Y - 112, Math.min(60, counterW - 9), 8, 0x90a4ae));
            layer.add(this.add.rectangle(counterX - 18, FLOOR_Y - 132, 6, 32, 0x90a4ae));
            layer.add(this.add.rectangle(counterX - 8, FLOOR_Y - 146, 26, 6, 0x90a4ae));
        }

        //  Tap the cooker to cook something
        const label = this.add.text(cookerX, FLOOR_Y - 215, 'COOK', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffffff', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);
        layer.add(label);

        this.tweens.add({ targets: label, y: label.y - 8, duration: 600, yoyo: true, repeat: -1 });

        const zone = this.add.zone(cookerX, FLOOR_Y - 90, 120, 190).setInteractive();
        layer.add(zone);
        zone.on('pointerdown', () => this.openCooking());
    }

    openCooking ()
    {
        this.scene.launch('Cooking', { houseId: this.houseId });
        this.scene.pause();
    }

    //  Called when the player finishes cooking: anyone in the kitchen thanks him
    onCooked (recipe: RecipeDef)
    {
        const kitchen = this.roomsForFloor(this.floorIndex).find(r => r.type === 'kitchen');

        if (!kitchen)
        {
            return;
        }

        const name = loadPlayerName().trim();
        const food = recipe.name.toLowerCase();
        const text = name.length > 0 ? `Thank you ${name} for the ${food}!` : `Thank you for the ${food}!`;

        for (const person of this.residentsOnFloor(this.floorIndex))
        {
            if (person.floor === this.floorIndex && person.x >= kitchen.x0 && person.x <= kitchen.x1)
            {
                this.showThankYou(person.x, text);
            }
        }
    }

    showThankYou (x: number, text: string)
    {
        const label = this.add.text(0, 0, text, {
            fontFamily: 'Arial Black', fontSize: 22, color: '#5d4037'
        }).setOrigin(0.5);

        const bg = this.add.rectangle(0, 0, label.width + 40, 50, 0xfff9c4).setStrokeStyle(4, 0x5d4037);
        const tail = this.add.triangle(-10, 32, 0, 0, 24, 0, 12, 16, 0xfff9c4);

        const bubbleX = Phaser.Math.Clamp(x, 200, GAME_WIDTH - 200);
        const bubble = this.add.container(bubbleX, FLOOR_Y - 220, [ bg, tail, label ]);
        bubble.setAlpha(0).setDepth(30);
        this.floorLayer.add(bubble);

        this.tweens.add({ targets: bubble, alpha: 1, y: FLOOR_Y - 240, duration: 220 });
        this.time.delayedCall(3400, () => {
            this.tweens.add({ targets: bubble, alpha: 0, duration: 400, onComplete: () => bubble.destroy() });
        });
    }

    drawLiving (room: Room)
    {
        const variant = this.spec.variants.living ?? 0;
        const cx = (room.x0 + room.x1) / 2;

        this.drawSofa(cx - 60);

        if (variant === 0)
        {
            this.drawTv(room.x1 - 90);
            this.drawPlant(room.x0 + 50);
        }
        else if (variant === 1)
        {
            this.drawBookshelf(room.x1 - 80);
            this.drawLamp(room.x0 + 50);
        }
        else
        {
            this.drawTv(room.x1 - 90);
            this.drawBookshelf(room.x0 + 70);
        }
    }

    drawBedroom (room: Room)
    {
        const variant = this.spec.variants.bedroom ?? 0;
        const cx = (room.x0 + room.x1) / 2;

        //  Bed
        const layer = this.floorLayer;
        layer.add(this.add.ellipse(cx - 60, FLOOR_Y - 2, 236, 18, 0x322525, 0.22));
        for (const dx of [-161, 45])
            layer.add(this.add.rectangle(cx + dx, FLOOR_Y - 14, 14, 28, 0x573b32));
        layer.add(applianceShell(this, cx - 170, FLOOR_Y - 69, 25, 127, 0x935f45, 'comic-home-headboard'));
        layer.add(applianceShell(this, cx - 60, FLOOR_Y - 31, 230, 35, 0xb18564, 'comic-home-bed'));
        layer.add(applianceShell(this, cx - 60, FLOOR_Y - 56, 218, 31, 0xfff6df, 'comic-home-mattress'));
        layer.add(applianceShell(this, cx - 136, FLOOR_Y - 74, 58, 24, 0xffeed0, 'comic-home-pillow'));
        layer.add(applianceShell(this, cx - 30, FLOOR_Y - 55, 145, 32, this.houseColour, 'comic-home-quilt'));
        for (const dx of [-68, -32, 4]) layer.add(this.add.rectangle(cx + dx, FLOOR_Y - 56, 2, 20, 0xffffff, 0.36));

        if (variant === 0)
        {
            this.drawWardrobe(room.x1 - 80);
        }
        else
        {
            this.drawLamp(room.x1 - 60);
            this.drawRug(cx + 110);
        }
    }

    drawBathroom (room: Room)
    {
        const layer = this.floorLayer;
        const cx = (room.x0 + room.x1) / 2;

        //  Bath with taps and a duck
        layer.add(applianceShell(this, cx - 40, FLOOR_Y - 40, 200, 70, 0xe8dfce, 'comic-home-bath'));
        layer.add(this.add.rectangle(cx - 40, FLOOR_Y - 78, 210, 10, 0xcfd8dc));
        layer.add(this.add.rectangle(cx + 52, FLOOR_Y - 92, 8, 24, 0x90a4ae));
        layer.add(this.add.circle(cx - 60, FLOOR_Y - 86, 9, 0xffeb3b));

        //  Basin and mirror
        layer.add(this.add.rectangle(room.x1 - 70, FLOOR_Y - 45, 26, 90, 0xeceff1));
        layer.add(this.add.rectangle(room.x1 - 70, FLOOR_Y - 96, 70, 18, 0xffffff).setStrokeStyle(3, 0xb0bec5));
        layer.add(this.add.rectangle(room.x1 - 70, 430, 56, 76, 0xb3e5fc).setStrokeStyle(5, 0xeceff1));

        if ((this.spec.variants.bathroom ?? 0) === 1)
        {
            this.drawPlant(room.x0 + 45);
        }
    }

    drawHall (room: Room)
    {
        const layer = this.floorLayer;

        this.drawPicture((room.x0 + room.x1) / 2 + 55, 400);

        //  Coat hooks
        layer.add(this.add.rectangle((room.x0 + room.x1) / 2 + 55, 520, 70, 8, 0x8d6e63));
        layer.add(this.add.rectangle((room.x0 + room.x1) / 2 + 40, 540, 6, 32, 0x5d4037));
        layer.add(this.add.rectangle((room.x0 + room.x1) / 2 + 70, 540, 6, 32, 0x5d4037));
    }

    drawSofa (x: number)
    {
        const layer = this.floorLayer;
        const dark = Phaser.Display.Color.IntegerToColor(this.houseColour).darken(25).color;

        const light = Phaser.Display.Color.IntegerToColor(this.houseColour).brighten(20).color;
        layer.add(this.add.ellipse(x, FLOOR_Y - 3, 224, 22, 0x322525, 0.23));
        for (const dx of [-82, 82])
            layer.add(this.add.rectangle(x + dx, FLOOR_Y - 10, 17, 20, 0x573b32));
        layer.add(applianceShell(this, x, FLOOR_Y - 71, 204, 91, this.houseColour, 'comic-home-sofa-back'));
        layer.add(applianceShell(this, x, FLOOR_Y - 34, 214, 41, dark, 'comic-home-sofa-base'));
        for (const dx of [-42, 42])
        {
            layer.add(applianceShell(this, x + dx, FLOOR_Y - 44, 82, 27, light, 'comic-home-seat'));
            layer.add(this.add.ellipse(x + dx * 2, FLOOR_Y - 83, 32, 33, 0xf6ce80).setStrokeStyle(3, 0x765647));
        }
        for (const dx of [-101, 101])
            layer.add(applianceShell(this, x + dx, FLOOR_Y - 52, 29, 67, this.houseColour, 'comic-home-sofa-arm'));
    }

    drawTv (x: number)
    {
        const layer = this.floorLayer;
        layer.add(this.add.rectangle(x, FLOOR_Y - 25, 90, 50, 0x8d6e63).setStrokeStyle(4, 0x5d4037));
        layer.add(this.add.rectangle(x, FLOOR_Y - 95, 110, 76, 0x263238).setStrokeStyle(5, 0x102027));
        layer.add(this.add.rectangle(x, FLOOR_Y - 95, 86, 54, 0x4dd0e1));
    }

    drawBookshelf (x: number)
    {
        const layer = this.floorLayer;
        layer.add(this.add.rectangle(x, FLOOR_Y - 90, 110, 180, 0xa1887f).setStrokeStyle(5, 0x795548));

        for (let s = 0; s < 3; s++)
        {
            const shelfY = FLOOR_Y - 40 - s * 55;
            layer.add(this.add.rectangle(x, shelfY, 100, 8, 0x795548));

            for (let b = 0; b < 4; b++)
            {
                layer.add(this.add.rectangle(x - 36 + b * 24, shelfY - 22, 16, 32, SHIRTS[(s * 4 + b) % SHIRTS.length]));
            }
        }
    }

    drawLamp (x: number)
    {
        const layer = this.floorLayer;
        layer.add(this.add.rectangle(x, FLOOR_Y - 8, 50, 12, 0x5d4037));
        layer.add(this.add.rectangle(x, FLOOR_Y - 70, 8, 120, 0x5d4037));
        layer.add(this.add.triangle(x, FLOOR_Y - 160, 0, 60, 80, 60, 40, 0, 0xffe082));
    }

    drawPlant (x: number)
    {
        const layer = this.floorLayer;
        layer.add(this.add.rectangle(x, FLOOR_Y - 20, 50, 40, 0xbf6b57));
        layer.add(this.add.circle(x, FLOOR_Y - 62, 28, 0x43a047));
        layer.add(this.add.circle(x - 20, FLOOR_Y - 48, 20, 0x2e7d32));
        layer.add(this.add.circle(x + 20, FLOOR_Y - 48, 20, 0x2e7d32));
    }

    drawWardrobe (x: number)
    {
        const layer = this.floorLayer;
        layer.add(this.add.rectangle(x, FLOOR_Y - 95, 120, 190, 0xa1887f).setStrokeStyle(5, 0x795548));
        layer.add(this.add.rectangle(x, FLOOR_Y - 95, 6, 180, 0x795548));
        layer.add(this.add.circle(x - 14, FLOOR_Y - 95, 5, 0x5d4037));
        layer.add(this.add.circle(x + 14, FLOOR_Y - 95, 5, 0x5d4037));
    }

    drawRug (x: number)
    {
        this.floorLayer.add(this.add.ellipse(x, FLOOR_Y - 4, 160, 26, this.houseColour, 0.7));
    }

    drawPicture (x: number, y: number)
    {
        const layer = this.floorLayer;
        layer.add(this.add.rectangle(x, y, 70, 58, 0xfff9c4).setStrokeStyle(6, 0x8d6e63));
        layer.add(this.add.circle(x - 10, y + 6, 10, 0x43a047));
        layer.add(this.add.circle(x + 12, y - 6, 8, 0xffb300));
    }

    drawFrontDoor ()
    {
        const layer = this.floorLayer;
        const x = 130;

        layer.add(this.add.rectangle(x, FLOOR_Y - 95, 108, 190, 0x795548).setStrokeStyle(6, 0x4e342e));
        layer.add(this.add.rectangle(x, FLOOR_Y - 140, 70, 60, 0x5d4037));
        layer.add(this.add.circle(x + 36, FLOOR_Y - 90, 8, 0xffeb3b));

        const label = this.add.text(x, FLOOR_Y - 215, 'OUT', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffffff', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);
        layer.add(label);

        this.tweens.add({ targets: label, y: label.y - 8, duration: 600, yoyo: true, repeat: -1 });

        const zone = this.add.zone(x, FLOOR_Y - 95, 150, 230).setInteractive();
        layer.add(zone);
        zone.on('pointerdown', () => this.leave());
    }

    drawStairs (canGoUp: boolean, canGoDown: boolean)
    {
        const layer = this.floorLayer;

        for (let i = 0; i < 6; i++)
        {
            const stepHeight = (i + 1) * 24;
            layer.add(this.add.rectangle(1052 + i * 34, FLOOR_Y - stepHeight / 2, 34, stepHeight, 0x8d6e63).setStrokeStyle(3, 0x5d4037));
        }

        const directions = canGoUp && canGoDown
            ? [{ x: 1088, direction: -1 }, { x: 1192, direction: 1 }]
            : [{ x: 1140, direction: canGoUp ? 1 : -1 }];
        for (const { x, direction } of directions)
        {
            const arrow = this.add.text(x, FLOOR_Y - 210, direction > 0 ? 'UP' : 'DOWN', {
                fontFamily: 'Arial Black', fontSize: 22, color: '#ffffff', stroke: '#000000', strokeThickness: 5
            }).setOrigin(0.5);
            layer.add(arrow);
            this.tweens.add({ targets: arrow, y: arrow.y - 8, duration: 600, yoyo: true, repeat: -1 });
            const zone = this.add.zone(x, FLOOR_Y - 114, directions.length > 1 ? 100 : 220, 250).setInteractive();
            layer.add(zone);
            zone.on('pointerdown', () => this.showFloor(this.floorIndex + direction));
        }
    }

    drawPerson (person: InteriorPerson)
    {
        const layer = this.floorLayer;

        const parts = drawIndoorResident(this, person.shirt, person.skin, person.hair);

        const body = this.add.container(person.x, FLOOR_Y, parts);
        layer.add(body);

        this.tweens.add({ targets: body, y: FLOOR_Y - 5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

        //  Speech bubble, shown when the player walks up. Older houses have
        //  greetings without {name} in them; those pass through untouched.
        const name = loadPlayerName().trim();
        const greeting = name.length > 0
            ? person.greeting.replace('{name}', name)
            : person.greeting.replace(', {name}', '');

        const text = this.add.text(0, 0, greeting, {
            fontFamily: 'Arial Black', fontSize: 22, color: '#263238'
        }).setOrigin(0.5);

        const bg = this.add.rectangle(0, 0, text.width + 36, 46, 0xffffff).setStrokeStyle(4, 0x263238);
        const tail = this.add.triangle(-10, 30, 0, 0, 24, 0, 12, 16, 0xffffff);

        const bubble = this.add.container(person.x, FLOOR_Y - 210, [ bg, tail, text ]);
        bubble.setAlpha(0);
        layer.add(bubble);

        this.peopleOnFloor.push({ data: person, bubble, shown: false });
    }

    createPlayer ()
    {
        const shirt = (this.registry.get('carColour') as number) ?? this.houseColour;
        this.walker = createIndoorWalker(this, 150, FLOOR_Y, shirt);
        this.player = this.walker.body;
    }

    createWalkButtons ()
    {
        const makeArrow = (x: number, dir: number) => {

            const bg = this.add.circle(x, 890, 56, 0x102027, 0.55).setStrokeStyle(4, 0xffffff, 0.6);
            bg.setDepth(20);

            const tri = dir < 0
                ? this.add.triangle(x, 890, 40, 0, 40, 48, 0, 24, 0xffffff)
                : this.add.triangle(x, 890, 0, 0, 0, 48, 40, 24, 0xffffff);
            tri.setDepth(20);

            const zone = this.add.zone(x, 890, 130, 130).setInteractive();

            zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {

                if (dir < 0) { this.leftPointerId = pointer.id; }
                else { this.rightPointerId = pointer.id; }

            });
        };

        makeArrow(110, -1);
        makeArrow(260, 1);
    }

    onPointerUp (pointer: Phaser.Input.Pointer)
    {
        if (pointer.id === this.leftPointerId) this.leftPointerId = -1;
        if (pointer.id === this.rightPointerId) this.rightPointerId = -1;
    }

    leave ()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }

    update (_time: number, delta: number)
    {
        let dir = 0;

        if (this.leftPointerId !== -1 || this.cursors?.left.isDown) dir -= 1;
        if (this.rightPointerId !== -1 || this.cursors?.right.isDown) dir += 1;

        stepIndoorWalker(this.walker, dir, delta);

        //  Residents greet the player when he walks up to them
        for (const person of this.peopleOnFloor)
        {
            const near = person.data.floor === this.floorIndex && Math.abs(this.player.x - person.data.x) < 160;

            if (near !== person.shown)
            {
                person.shown = near;
                this.tweens.add({ targets: person.bubble, alpha: near ? 1 : 0, duration: 180 });
            }
        }
    }
}
