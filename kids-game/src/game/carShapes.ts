import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { comicVehicle } from './comicVehicle';

export const CAR_COLOURS = [
    { name: 'Red', value: 0xe53935 },
    { name: 'Orange', value: 0xfb8c00 },
    { name: 'Yellow', value: 0xfdd835 },
    { name: 'Green', value: 0x43a047 },
    { name: 'Blue', value: 0x1e88e5 },
    { name: 'Purple', value: 0x8e24aa }
];

export const CAR_MODELS = [
    { key: 'hatch', name: 'Car' },
    { key: 'racer', name: 'Racer' },
    { key: 'truck', name: 'Truck' },
    { key: 'lorry', name: 'Lorry' },
    { key: 'forklift', name: 'Forklift' },
    { key: 'digger', name: 'Digger' },
    { key: 'mixer', name: 'Mixer' }
];

export const DEFAULT_COLOUR = 0xe53935;
export const DEFAULT_MODEL = 'hatch';

//  All models are drawn pointing up, roughly 90 units long, so they share
//  the same physics circle and can be swapped without touching the body.
export function buildCarShapes (scene: Scene, model: string, colour: number): Phaser.GameObjects.GameObject[]
{
    const image = comicVehicle(scene, model, colour);
    if (image) return [ image ];

    const dark = Phaser.Display.Color.IntegerToColor(colour).darken(35).color;

    switch (model)
    {
        case 'racer': return racerShapes(scene, colour, dark);
        case 'truck': return truckShapes(scene, colour, dark);
        case 'lorry': return lorryShapes(scene, colour, dark);
        case 'forklift': return forkliftShapes(scene, colour, dark);
        case 'digger': return diggerShapes(scene, colour, dark);
        case 'mixer': return mixerShapes(scene, colour, dark);
        default: return hatchShapes(scene, colour, dark);
    }
}

function wheels (scene: Scene, positions: [number, number][], w = 12, h = 26): Phaser.GameObjects.GameObject[]
{
    return positions.map(([ x, y ]) => scene.add.rectangle(x, y, w, h, 0x212121));
}

function hatchShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    return [
        ...wheels(scene, [ [ -22, -24 ], [ 22, -24 ], [ -22, 24 ], [ 22, 24 ] ]),
        scene.add.rectangle(0, 0, 46, 78, colour).setStrokeStyle(4, dark),
        scene.add.rectangle(0, -12, 34, 16, 0xb3e5fc),
        scene.add.rectangle(0, 22, 30, 10, 0xb3e5fc),
        scene.add.circle(-13, -36, 5, 0xfff176),
        scene.add.circle(13, -36, 5, 0xfff176)
    ];
}

function racerShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    return [
        ...wheels(scene, [ [ -20, -22 ], [ 20, -22 ], [ -20, 26 ], [ 20, 26 ] ], 12, 24),
        scene.add.rectangle(0, 7, 40, 70, colour).setStrokeStyle(4, dark),
        //  Triangle points must be non-negative or Phaser miscalculates the origin
        scene.add.triangle(0, -36, 0, 16, 40, 16, 20, 0, colour),
        scene.add.rectangle(0, 10, 10, 62, 0xffffff, 0.85),
        scene.add.rectangle(0, -4, 30, 14, 0xb3e5fc),
        scene.add.rectangle(0, 40, 52, 10, dark),
        scene.add.circle(-10, -34, 4, 0xfff176),
        scene.add.circle(10, -34, 4, 0xfff176)
    ];
}

function lorryShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    return [
        ...wheels(scene, [ [ -23, -36 ], [ 23, -36 ], [ -23, 6 ], [ 23, 6 ], [ -23, 40 ], [ 23, 40 ] ], 12, 22),

        //  Cab up front in the body colour
        scene.add.rectangle(0, -39, 46, 26, colour).setStrokeStyle(4, dark),
        scene.add.rectangle(0, -43, 38, 8, 0xb3e5fc),
        scene.add.circle(-14, -50, 4, 0xfff176),
        scene.add.circle(14, -50, 4, 0xfff176),

        //  Big box trailer with a stripe to match
        scene.add.rectangle(0, 15, 50, 74, 0xe0e0e0).setStrokeStyle(4, 0x757575),
        scene.add.rectangle(0, -6, 50, 14, colour),
        scene.add.rectangle(0, 49, 42, 6, 0x757575)
    ];
}

function truckShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    return [
        ...wheels(scene, [ [ -24, -24 ], [ 24, -24 ], [ -24, 28 ], [ 24, 28 ] ], 13, 26),
        scene.add.rectangle(0, -16, 46, 42, colour).setStrokeStyle(4, dark),
        scene.add.rectangle(0, -26, 36, 12, 0xb3e5fc),
        scene.add.rectangle(0, 27, 44, 44, dark),
        scene.add.rectangle(0, 27, 34, 34, 0x9e9e9e),
        scene.add.circle(-14, -38, 5, 0xfff176),
        scene.add.circle(14, -38, 5, 0xfff176)
    ];
}

function forkliftShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    return [
        ...wheels(scene, [ [ -20, -8 ], [ 20, -8 ], [ -20, 26 ], [ 20, 26 ] ], 12, 20),

        //  Chassis and cab, sat towards the rear
        scene.add.rectangle(0, 15, 42, 52, colour).setStrokeStyle(4, dark),
        scene.add.rectangle(0, 4, 26, 20, 0xb3e5fc),
        scene.add.rectangle(0, -6, 32, 8, dark),

        //  Mast the forks slide on
        scene.add.rectangle(-16, -27, 6, 38, 0x757575),
        scene.add.rectangle(16, -27, 6, 38, 0x757575),
        scene.add.rectangle(0, -40, 36, 8, 0x616161),

        //  The forks themselves, sticking out the front
        scene.add.rectangle(-10, -50, 8, 24, 0x9e9e9e),
        scene.add.rectangle(10, -50, 8, 24, 0x9e9e9e)
    ];
}

function diggerShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    return [
        //  Tracks either side, instead of wheels
        scene.add.rectangle(-24, 8, 16, 80, 0x212121).setStrokeStyle(2, 0x000000),
        scene.add.rectangle(24, 8, 16, 80, 0x212121).setStrokeStyle(2, 0x000000),
        scene.add.rectangle(-24, -12, 12, 6, 0x424242),
        scene.add.rectangle(-24, 28, 12, 6, 0x424242),
        scene.add.rectangle(24, -12, 12, 6, 0x424242),
        scene.add.rectangle(24, 28, 12, 6, 0x424242),

        //  Turret body, sat towards the rear so the arm has room to reach forward
        scene.add.rectangle(0, 14, 46, 56, colour).setStrokeStyle(4, dark),
        scene.add.rectangle(-10, 0, 20, 18, 0xb3e5fc),

        //  Boom, arm and bucket reaching out the front
        scene.add.rectangle(0, -32, 16, 46, dark),
        scene.add.rectangle(0, -64, 12, 34, 0x757575),
        scene.add.rectangle(0, -85, 24, 16, 0x9e9e9e).setStrokeStyle(3, 0x616161)
    ];
}

function mixerShapes (scene: Scene, colour: number, dark: number): Phaser.GameObjects.GameObject[]
{
    const stripe = (y: number) => scene.add.rectangle(0, y, 44, 8, dark).setRotation(0.5);

    return [
        ...wheels(scene, [ [ -23, -30 ], [ 23, -30 ], [ -23, 10 ], [ 23, 10 ], [ -23, 48 ], [ 23, 48 ] ], 12, 22),

        //  Cab up front, same shape as the lorry's
        scene.add.rectangle(0, -39, 46, 26, colour).setStrokeStyle(4, dark),
        scene.add.rectangle(0, -43, 38, 8, 0xb3e5fc),
        scene.add.circle(-14, -50, 4, 0xfff176),
        scene.add.circle(14, -50, 4, 0xfff176),

        //  The big rotating drum, seen from above, with its spiral fin as stripes
        scene.add.ellipse(0, 20, 46, 78, colour).setStrokeStyle(4, dark),
        stripe(-4), stripe(20), stripe(44),

        //  Chute at the back
        scene.add.rectangle(0, 60, 14, 14, dark)
    ];
}

// Street-only underbody. Reuse the model's silhouette and colour instead of
// replacing the fleet. Its drop is toward the viewer regardless of heading.
export function streetCarShapes(scene:Scene,model:string,colour:number,heading=0):Phaser.GameObjects.GameObject[] {
    const art=buildCarShapes(scene,model,colour);
    const top=art[0];
    if (!(top instanceof Phaser.GameObjects.Image) || top.name!=='comic-vehicle') return art;
    const key=top.texture.key+'-street-side';
    if(!scene.textures.exists(key)) {
        const source=top.texture.getSourceImage() as HTMLCanvasElement;
        const texture=scene.textures.createCanvas(key,source.width,source.height);
        if(!texture)return art;
        const c=texture.getContext();
        c.drawImage(source,0,0);
        const paint=[(colour>>16)&255,(colour>>8)&255,colour&255].map(channel=>Math.round(22+channel*.49));
        c.globalCompositeOperation='source-in';
        c.fillStyle='rgb('+paint.join(',')+')';
        c.fillRect(0,0,source.width,source.height);
        c.globalCompositeOperation='source-over';
        texture.refresh();
    }
    const side=scene.add.image(0,0,key).setOrigin(top.originX,top.originY)
        .setScale(top.scaleX,top.scaleY).setName('comic-vehicle-side-lip');
    positionStreetSide(side,heading);
    return [side,...art];
}

function positionStreetSide(side:Phaser.GameObjects.Image,heading:number) {
    const drop=side.displayHeight*.065;
    side.setPosition(Math.sin(heading)*drop,Math.cos(heading)*drop);
}

export function faceStreetVehicle(container:Phaser.GameObjects.Container,heading:number) {
    container.rotation=heading;
    const side=container.getByName('comic-vehicle-side-lip') as Phaser.GameObjects.Image|null;
    if(side)positionStreetSide(side,heading);
}
