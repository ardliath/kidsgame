import type { Scene } from 'phaser';

const INK = 0x252032;
const CREAM = 0xffedce;
const TEAL = 0x3b827d;
const PALE_TEAL = 0x9ed2c8;
const ORANGE = 0xe9854c;

/** Street art only. The map still owns the lot, collisions and refuelling. */
export function drawComicPetrol (scene: Scene, x: number, y: number, width: number, height: number, facing?: string, sign?: string)
{
    const sx = (width - 6) / 340;
    const sy = (height - 6) / 150;
    const approach = facing === 'east' ? 1 : -1;
    const art = scene.add.graphics().setName('comic-petrol-station').setPosition(x, y).setScale(sx, sy);
    const slab = (c: number, l: number, t: number, w: number, h: number, radius = 3, stroke = 2) => {
        art.fillStyle(c).fillRoundedRect(l, t, w, h, radius);
        if (stroke) art.lineStyle(stroke, INK).strokeRoundedRect(l, t, w, h, radius);
    };
    const plane = (colour: number, points: [number, number][], stroke = 2) => {
        art.beginPath().moveTo(...points[0]);
        for (const p of points.slice(1)) art.lineTo(...p);
        art.closePath().fillStyle(colour).fillPath();
        if (stroke) art.lineStyle(stroke, INK).strokePath();
    };

    // Paving fades into the lot, with a kerb rather than a frame around the art.
    slab(0xb3ada0, -170, -75, 340, 150, 3, 0);
    slab(0xcfc3a8, -160, -65, 320, 124, 5, 0);
    art.fillStyle(0x40364b, 0.20).fillRoundedRect(-153, -35, 315, 96, 15);
    art.lineStyle(2, CREAM, 0.8).lineBetween(-160, 65, 160, 65);
    art.lineStyle(2, 0xb4a588);
    for (const yy of [-12, 8, 28, 48]) art.lineBetween(approach * 146, yy, approach * 166, yy - 7);

    // Store building: two pitched roof slopes, eaves and a short visible front wall.
    const store = -approach * 73;
    plane(0xd0a77f, [[store - 81,-9],[store + 63,-9],[store + 79,-24],[store + 79,24],[store + 63,45],[store - 81,45]]);
    slab(CREAM, store - 80, -8, 143, 53, 2, 2);
    slab(0xc99b72, store - 79, 33, 141, 11, 1, 0);
    slab(0x7aa9ac, store - 69, 12, 36, 19);
    slab(0x7aa9ac, store + 17, 12, 35, 19);
    slab(0x866b63, store - 24, 11, 24, 33);
    slab(0x98bfc0, store - 21, 14, 18, 14, 1, 1);
    art.lineStyle(1.5, CREAM);
    art.lineBetween(store - 64,26,store - 51,16).lineBetween(store + 22,26,store + 35,16);
    plane(0x315451, [[store - 89,-12],[store + 70,-12],[store + 86,-21],[store + 86,-16],[store + 71,-5],[store - 89,-5]]);
    plane(PALE_TEAL, [[store - 89,-13],[store - 78,-48],[store + 72,-48],[store + 70,-13]]);
    plane(TEAL, [[store - 78,-48],[store - 65,-66],[store + 86,-66],[store + 72,-48]]);
    plane(0x275553, [[store + 70,-13],[store + 72,-48],[store + 86,-66],[store + 86,-21]]);
    art.lineStyle(2, CREAM, 0.65).lineBetween(store - 74,-46,store + 68,-46);
    art.lineStyle(1, INK, 0.28).lineBetween(store - 85,-21,store + 70,-21);

    // Separate forecourt canopy on posts. Pumps are tucked underneath it.
    const canopy = approach * 77;
    art.fillStyle(INK, 0.22).fillRoundedRect(canopy - 61, 11, 133, 51, 7);
    for (const px of [canopy - 43, canopy + 40])
    {
        slab(0x6c6057, px - 7, 41, 14, 8);
        slab(CREAM, px - 4, 6, 8, 39);
    }
    for (const px of [canopy - 22, canopy + 18])
    {
        slab(CREAM, px - 7, 20, 14, 23, 2, 1.5);
        slab(TEAL, px - 4, 23, 8, 7, 1, 0);
        slab(ORANGE, px - 5, 35, 10, 4, 0, 0);
        art.lineStyle(1.5, INK);
        art.beginPath().moveTo(px + 7, 38).lineTo(px + 11, 36).lineTo(px + 11, 26).strokePath();
    }
    plane(TEAL, [[canopy - 62,3],[canopy + 54,3],[canopy + 66,-30],[canopy - 49,-30]]);
    plane(ORANGE, [[canopy - 62,3],[canopy + 54,3],[canopy + 54,16],[canopy - 62,16]]);
    plane(0xb76243, [[canopy + 54,3],[canopy + 66,-30],[canopy + 66,-19],[canopy + 54,16]]);
    art.lineStyle(2, CREAM, 0.8).lineBetween(canopy - 56,7,canopy + 49,7);

    if (sign) scene.add.text(x + (store - 8) * sx, y + 3 * sy, sign, {
        fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 13, color: '#252032'
    }).setOrigin(0.5).setName('comic-petrol-sign');

    return art;
}
