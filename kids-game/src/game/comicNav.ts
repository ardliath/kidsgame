import { Math as PhaserMath } from 'phaser';
import type { Scene } from 'phaser';

type Icon = 'settings' | 'map' | 'yard' | 'delivery' | 'road';

export function comicNav (scene: Scene, icon: Icon)
{
    const g = scene.add.graphics();
    g.setName('seaside-comic-nav-' + icon);
    const ink = 0x252032;
    const cream = 0xffedc7;
    const teal = 0x4da5a0;
    const coral = 0xd95e50;
    const gold = 0xf3c95e;

    const circle = (x: number, y: number, r: number, fill: number, stroke = 3) => {
        g.fillStyle(fill).fillCircle(x, y, r);
        if (stroke) g.lineStyle(stroke, ink).strokeCircle(x, y, r);
    };
    const box = (x: number, y: number, w: number, h: number, fill: number, stroke = 3) => {
        g.fillStyle(fill).fillRoundedRect(x, y, w, h, 3);
        if (stroke) g.lineStyle(stroke, ink).strokeRoundedRect(x, y, w, h, 3);
    };
    const poly = (pairs: [number, number][], fill: number, stroke = 3) => {
        const points = pairs.map(([x, y]) => new PhaserMath.Vector2(x, y));
        g.fillStyle(fill).fillPoints(points, true);
        if (stroke) g.lineStyle(stroke, ink).strokePoints(points, true);
    };
    const seam = (x: number, y: number, xx: number, yy: number, c = ink) => {
        g.lineStyle(2, c).lineBetween(x, y, xx, yy);
    };

    circle(2, 3, 36, ink, 0);
    circle(0, 0, 35, cream, 3);
    circle(0, 0, 29, 0xf5dca8, 1.3);

    switch (icon)
    {
        case 'settings': {
            const gear: [number, number][] = [];
            for (let i = 0; i < 8; i++)
            {
                for (let j = 0; j < 4; j++)
                {
                    const angle = (i + [-0.5, -0.28, 0.28, 0.5][j]) * Math.PI / 4;
                    const r = j === 0 || j === 3 ? 17 : 22;
                    gear.push([Math.cos(angle) * r, Math.sin(angle) * r]);
                }
            }
            poly(gear, teal);
            circle(0, 0, 9, cream);
            break;
        }
        case 'map':
            poly([[-22, -14], [-8, -19], [8, -13], [22, -18], [22, 13], [8, 19], [-8, 13], [-22, 18]], cream);
            poly([[-22, -14], [-8, -19], [-8, 13], [-22, 18]], teal, 1.8);
            seam(8, -13, 8, 19);
            poly([[2, -1], [18, -1], [10, 12]], coral, 0);
            circle(10, -3, 8, coral, 0);
            circle(10, -4, 3, cream, 0);
            break;
        case 'yard':
            poly([[-20, 8], [-18, -5], [-10, -14], [0, -18], [10, -14], [18, -5], [20, 8]], gold);
            poly([[-6, 8], [-5, -18], [5, -18], [6, 8]], 0xe99a46, 2);
            box(-24, 7, 48, 9, gold);
            seam(-12, -5, -10, -9, cream);
            break;
        case 'delivery':
            poly([[-21, -12], [-9, -18], [20, -15], [21, -6], [-8, -4]], gold, 2);
            poly([[-21, -12], [-8, -4], [-8, 19], [-21, 11]], 0xc48853, 2);
            poly([[-8, -4], [21, -6], [21, 12], [-8, 19]], 0xe6a565, 2);
            poly([[0, -17], [8, -16], [2, -5], [2, 11], [-4, 12], [-4, -4]], cream, 1);
            seam(12, 7, 18, 6);
            break;
        case 'road':
            poly([[-19, 19], [-11, -21], [10, -21], [17, 19]], 0x3f4552);
            poly([[-2, -16], [2, -16], [2, -7], [-2, -7]], cream, 0);
            poly([[-3, 1], [2, 1], [3, 15], [-3, 15]], cream, 0);
            circle(16, -9, 12, teal, 2.5);
            seam(16, -15, 16, -3, cream);
            seam(10, -9, 22, -9, cream);
            break;
    }

    return g;
}
