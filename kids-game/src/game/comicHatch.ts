import type { Scene } from 'phaser';

export function comicHatch (scene: Scene, colour: number)
{
    const paint = (colour & 0xffffff).toString(16).padStart(6, '0');
    const key = 'comic-hatch-' + paint;

    if (!scene.textures.exists(key))
    {
        const texture = scene.textures.createCanvas(key, 120, 176);
        if (!texture) return null;

        const ctx = texture.getContext();
        ctx.scale(2, 2);
        const ink = '#252032';
        const shape = (d: string, fill: string, line = 0) => {
            const path = new Path2D(d);
            ctx.fillStyle = fill;
            ctx.fill(path);
            if (!line) return;
            ctx.lineJoin = 'round';
            ctx.strokeStyle = ink;
            ctx.lineWidth = line;
            ctx.stroke(path);
        };

        for (const [ x, y ] of [[ 5, 9 ], [ 44, 9 ], [ 5, 56 ], [ 44, 56 ]])
        {
            shape(`M${x+3} ${y}h5q3 0 3 4v17q0 4 -3 4h-5q-3 0 -3 -4v-17q0 -4 3 -4z`, ink);
            shape(`M${x+2} ${y+4}h2v16h-2z`, '#544b59');
        }

        shape('M17 6Q30 2 43 6Q52 9 53 20L53 66Q53 78 45 81Q30 85 15 81Q7 78 7 66V20Q8 9 17 6Z', '#' + paint, 3);
        shape('M46 12Q51 17 51 24V65Q51 76 44 79L47 69V24Z', '#25203238');
        shape('M14 19Q18 13 38 13L34 16Q19 16 14 21Z', '#fff5d5ad');
        shape('M16 31Q30 26 44 31L42 40H18Z', '#a9dce7', 2);
        shape('M19 33l12 -2 -6 6h-7z', '#effcff');
        shape('M18 60H42L44 68Q30 72 16 68Z', '#94bbcc', 2);
        shape('M19 62h10l-4 5 -7 -1z', '#d9eff3');
        shape('M12 13l9 -4 -1 5 -8 4zM48 13l-9 -4 1 5 8 4z', '#fff0ae', 1.2);
        shape('M12 72l8 2v4l-7 -2zM48 72l-8 2v4l7 -2z', '#f1636c', 1.2);
        shape('M24 76h12l-1 3h-10z', '#f9e7c4', 1);
        texture.refresh();
    }

    return scene.add.image(0, 0, key).setScale(0.5).setName('comic-player-hatch');
}
