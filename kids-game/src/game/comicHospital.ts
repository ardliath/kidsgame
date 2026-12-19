import type { Scene } from 'phaser';

const STROKE = 0x2b4052;

/** Street artwork; mapBuilder still owns the hospital lot and collisions. */
export function drawComicHospital (scene: Scene, x: number, y: number, w: number, h: number, id: string)
{
    const sx = (w - 5) / 360, sy = (h - 5) / 162;
    const depth = 10 + (y + h / 2) / 1000;
    const g = scene.add.graphics().setPosition(x, y).setScale(sx, sy)
        .setName('comic-hospital').setData('houseId', id).setDepth(depth);

    const rect = (colour: number, left: number, top: number, width: number, height: number, radius = 3) => {
        g.fillStyle(colour).fillRoundedRect(left, top, width, height, radius);
        g.lineStyle(2, STROKE).strokeRoundedRect(left, top, width, height, radius);
    };
    rect(0x9bc5b1, -180, -81, 360, 162, 5);
    rect(0xe2eddf, -169, -68, 338, 128, 6);
    rect(0xd6e5eb, -155, -62, 310, 110, 5);
    rect(0xf7fff2, -148, -65, 286, 107, 4);
    rect(0x459b8a, -145, -65, 281, 19, 3);
    for (const column of [-124, -78, 61, 107]) {
        for (const row of [-35, -9, 17]) {
            rect(0x8bc8cf, column, row, 24, 15, 1);
            g.lineStyle(2, 0xeefcf2).lineBetween(column + 12, row + 2, column + 12, row + 12);
        }
    }
    rect(0x317981, -40, -9, 80, 53, 2);
    rect(0xa9d9d5, -32, -1, 29, 43, 2);
    rect(0xa9d9d5, 3, -1, 29, 43, 2);
    rect(0xf3cf74, -51, 36, 102, 20, 5);
    // Teal and white wayfinding heart, distinct from an emergency road sign.
    g.fillStyle(0x287565).fillCircle(0, -31, 15);
    g.fillStyle(0xf7fff2).fillCircle(-4, -33, 4).fillCircle(4, -33, 4);
    g.fillTriangle(-8, -32, 8, -32, 0, -23);
    g.lineStyle(2, 0xfafff9).lineBetween(-40, 67, 40, 67);

    scene.add.text(x - 4 * sx, y - 54 * sy, 'HOSPITAL', {
        fontFamily: 'Arial Black, Arial, sans-serif', fontSize: 17, color: '#ffffff',
        stroke: '#31545a', strokeThickness: 3
    }).setOrigin(.5).setDepth(depth + .0001).setData('houseId', id).setName('hospital-sign');
}
