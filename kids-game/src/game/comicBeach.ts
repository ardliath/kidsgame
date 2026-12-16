import type { Scene } from 'phaser';

// Use a shared repeating drawing so the shallow surf joins at tile edges.
export function comicSurf (scene: Scene, x: number, y: number, size: number, quarterTurns: number)
{
    const key = 'seaside-comic-beach-surf';
    if (!scene.textures.exists(key))
    {
        const texture = scene.textures.createCanvas(key, 200, 200);
        if (!texture) return;

        const g = texture.getContext();
        g.lineWidth = 5;
        const swell = (y: number, colour: string) => {
            g.strokeStyle = colour;
            g.beginPath();
            g.moveTo(0, y);
            g.bezierCurveTo(35, y - 12, 65, y - 12, 100, y);
            g.bezierCurveTo(135, y + 12, 165, y + 12, 200, y);
            g.stroke();
        };
        swell(18, '#fff0ce');
        swell(39, '#8ed4d5');
        texture.refresh();
    }

    scene.add.image(x, y, key).setDisplaySize(size, size).setRotation(quarterTurns * Math.PI / 2);
}

export function comicSand (scene: Scene, x: number, y: number, seed: number)
{
    // Sparse small clusters avoid competing with the drivable shoreline.
    if (seed % 3 === 1) return;
    const dots = scene.add.graphics({ x: x - 23 + seed % 19, y: y + 36 - seed % 23 });
    dots.setName('seaside-comic-beach-sand');
    dots.fillStyle(0xd29b59, 0.52);
    dots.fillCircle(-11, 1, 2.2);
    dots.fillCircle(3, -10, 1.7);
    dots.fillCircle(15, 7, 2.5);
    if (seed % 4 === 0)
    {
        dots.lineStyle(2, 0xd29b59, 0.58);
        dots.beginPath();
        dots.moveTo(-5, 16);
        dots.lineTo(2, 12);
        dots.lineTo(9, 16);
        dots.strokePath();
    }
}
