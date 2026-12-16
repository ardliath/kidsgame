import { Math as PhaserMath } from 'phaser';
import type { Scene } from 'phaser';

const INK = 0x252032;
const CREAM = 0xffedce;
const CORAL = 0xe48076;

/** Street art only: the map still owns the building body and interaction. */
export function drawComicShopfront (scene: Scene, x: number, y: number, width: number, height: number)
{
    const art = scene.add.graphics({ x, y }).setName('comic-ice-cream-shopfront');
    const w = width / 2;
    const h = height / 2;
    const left = -w + 5;
    const right = w - 5;
    const north = -h + 5;
    const front = h - 4;
    const poly = (xy: [number, number][], colour: number, stroke = 0) => {
        const points = xy.map(([ a, b ]) => new PhaserMath.Vector2(a, b));
        art.fillStyle(colour).fillPoints(points, true);
        if (stroke) art.lineStyle(stroke, INK).strokePoints(points, true);
    };

    // Contact shadow, standing-seam roof and a narrow lit wall under the eaves.
    art.fillStyle(0x252032, 0.25).fillRoundedRect(left + 8, north + 7, width - 8, height - 3, 4);
    poly([[left, 8], [right - 13, 8], [right - 13, front], [left, front]], 0xf4dbb5, 4);
    poly([[right - 13, 8], [right, -2], [right, front - 10], [right - 13, front]], 0xb8997e, 4);
    poly([[left, 27], [right - 13, 27], [right - 13, 34], [left, 34]], 0xbc9d81);

    // Roof ridge and opposing broad planes. Highlights follow the seam direction.
    poly([[left, north + 5], [right - 16, north + 5], [right - 29, -44], [left + 27, -44]], 0x85bcb0, 3);
    poly([[left, 8], [left + 27, -44], [right - 29, -44], [right, 8]], 0x56938b, 4);
    poly([[right - 16, north + 5], [right, 8], [right - 29, -44]], 0x4c827a, 3);
    art.lineStyle(2, 0xc1e2ce, 0.7);
    for (let seam = left + 42; seam < right - 47; seam += 32)
    {
        art.lineBetween(seam, -41, seam - 8, 5);
        art.lineBetween(seam, -47, seam + 6, north + 8);
    }
    art.lineStyle(5, INK).lineBetween(left, 8, right, 8);
    art.lineStyle(2, 0xc1e2ce).lineBetween(left + 28, -44, right - 29, -44);

    // Glazing and door appear beneath the projecting awning, not on the roof.
    for (const xx of [-88, 78])
    {
        art.fillStyle(0x4a747a).fillRect(xx - 41, 49, 82, 23);
        art.lineStyle(3, INK).strokeRect(xx - 41, 49, 82, 23);
        art.lineStyle(2, 0xc9ece8).lineBetween(xx - 33, 67, xx - 19, 51).lineBetween(xx, 50, xx, 71);
    }
    art.fillStyle(0x426f72).fillRect(-20, 47, 40, front - 47);
    art.lineStyle(3, INK).strokeRect(-20, 47, 40, front - 47);
    art.fillStyle(0xa3d1c9).fillRect(-14, 51, 28, 14);
    art.fillStyle(0xe4bb65).fillCircle(11, 73, 2.5);
    art.fillStyle(0x252032, 0.3).fillRect(-132, 48, 252, 7);
    for (let i = 0; i < 12; i++)
    {
        const tx = -130 + 21 * i;
        poly([[tx, 36], [tx + 21, 36], [tx + 21, 49], [tx, 49]], i % 2 ? CREAM : CORAL);
    }
    art.lineStyle(2, INK).strokeRect(-130, 36, 252, 13);
}
