import { season } from './seasonalTheme';
import { christmasTree } from './seasonalArt';
import type { Scene } from 'phaser';

// The full silhouette, including its ink, stays inside the original 34-unit
// collision circle. Variants are deterministic so corners don't change on re-entry.
export function comicTree (scene: Scene, x: number, y: number, variant: number): boolean
{
    if (typeof Path2D === 'undefined') return false;

    const key = 'seaside-comic-tree-' + season.id + '-' + variant;
    if (!scene.textures.exists(key))
    {
        const tex = scene.textures.createCanvas(key, 144, 144);
        if (!tex) return false;

        const ctx = tex.getContext();
        ctx.scale(2, 2);
        if (season.decorations === 'winter') {
            christmasTree(ctx, variant);
            tex.refresh();
        } else {
            ctx.strokeStyle = '#252032';
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            const shade = ['#367455', '#477b59', '#467268'][variant] ?? '#367455';
            const leaves = ['#6ea469', '#8eaa65', '#6f9d78'][variant] ?? '#6ea469';
            const path = (d: string, fill: string, line = 0) => {
                const p = new Path2D(d);
                if (fill)
                {
                    ctx.fillStyle = fill;
                    ctx.fill(p);
                }
                if (line)
                {
                    ctx.lineWidth = line;
                    ctx.stroke(p);
                }
            };

            path('M24 61Q36 58 47 61Q48 66 35 67Q25 66 24 61Z', '#25203242');
            path('M31 45h10l2 17q-7 4-13 0z', '#c18c59', 2.5);
            path('M35 53v8', '', 1.3);
            path('M18 48Q7 46 7 36Q7 28 16 24Q16 14 27 12Q34 3 45 10Q54 13 55 21Q65 25 65 37Q65 47 54 51Q48 59 37 55Q26 59 18 48Z', shade, 3);
            path('M12 35Q12 28 22 27Q17 20 28 17Q34 10 42 13Q52 14 51 23Q61 27 60 35Q57 43 48 42Q43 50 33 46Q24 50 21 42Q14 42 12 35Z', leaves);
            ctx.strokeStyle = '#fff2ca';
            path('M18 34q1-5 7-5m7-9q3-3 7-3', '', 2);
            ctx.strokeStyle = '#252032';
            path('M22 41q5 4 10 0m10 4q4 0 8-4', '', 1.4);
            tex.refresh();
        }
    }

    scene.add.image(x, y, key).setScale(0.5);
    return true;
}
