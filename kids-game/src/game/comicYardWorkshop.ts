import type { Scene } from 'phaser';

const INK = 0x252032;
const CREAM = 0xffedce;
const TEAL = 0x3c7972;

/** The compact workshop fits in unused bay eight. It is art, not an obstacle. */
export function drawComicYardWorkshop (scene: Scene, x: number, y: number, w: number, h: number)
{
    const art = scene.add.graphics().setName('comic-builders-yard-workshop')
        .setPosition(x + w * 0.375, y + h * 0.25)
        .setScale(Math.min(1, w / 584, h / 384));
    const plane = (colour: number, points: [number, number][], stroke = 2.5) => {
        art.beginPath().moveTo(...points[0]);
        for (const point of points.slice(1)) art.lineTo(...point);
        art.closePath().fillStyle(colour).fillPath();
        if (stroke) art.lineStyle(stroke, INK).strokePath();
    };
    // A short concrete apron leads from the centre lane to the roller door.
    plane(0xd2c2a4, [[-44, 24], [40, 24], [65, 60], [-45, 60]], 0);
    art.lineStyle(2, CREAM, 0.75).lineBetween(-42, 27, -43, 57);
    art.lineBetween(42, 29, 62, 57);
    art.fillStyle(INK, 0.22).fillRoundedRect(-54, -18, 119, 72, 9);

    // Walls and a raised loading floor, under two distinct roof slopes.
    plane(0xb49878, [[44, -15], [60, -31], [60, 16], [44, 36]]);
    plane(CREAM, [[-56, -17], [44, -17], [44, 36], [-56, 36]]);
    plane(0x516c64, [[-60, -18], [50, -18], [62, -29], [62, -22], [49, -10], [-60, -10]]);
    plane(0x96c2ae, [[-60, -19], [-47, -52], [48, -52], [50, -19]]);
    plane(TEAL, [[-47, -52], [-35, -67], [62, -67], [48, -52]]);
    plane(0x315b57, [[50, -19], [48, -52], [62, -67], [62, -30]]);
    art.lineStyle(1.5, CREAM, 0.75).lineBetween(-43, -50, 45, -50);
    for (let yy = -41; yy < -24; yy += 8)
    {
        art.lineStyle(1.5, INK, 0.22).lineBetween(-50, yy, 46, yy);
    }
    art.fillStyle(INK).fillRoundedRect(-32, 1, 53, 36, 4);
    art.fillStyle(0xa3aba0).fillRect(-29, 4, 47, 30);
    art.lineStyle(1.5, 0x56685f);
    for (let yy = 9; yy < 32; yy += 5) art.lineBetween(-29, yy, 18, yy);
    art.fillStyle(0x7caeae).fillRoundedRect(27, 4, 12, 14, 2);
    art.lineStyle(2, INK).strokeRoundedRect(27, 4, 12, 14, 2);
    art.fillStyle(0xd88d57).fillRoundedRect(-48, 22, 10, 12, 2);
    art.lineStyle(2, INK).strokeRoundedRect(-48, 22, 10, 12, 2);
    scene.add.text(art.x - 7 * art.scaleX, art.y - 4 * art.scaleY, 'WORKSHOP', {
        fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 10, color: '#252032'
    }).setScale(art.scaleX).setOrigin(0.5);

    return art;
}
