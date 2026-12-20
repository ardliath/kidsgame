import type { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, stretchActivityBackdrop } from './layout';

const key = 'seaside-comic-grocery';
const ink = '#252032';
const paper = '#fff3d8';
const teal = '#377e83';
const pale = '#a5d1cd';
const coral = '#cc6052';

export function supermarketComic (scene: Scene): boolean
{
    if (!scene.textures.exists(key))
    {
        const sprite = scene.textures.createCanvas(key, GAME_WIDTH, GAME_HEIGHT);
        if (!sprite) return false;
        const c = sprite.getContext();

        const block = (x: number, y: number, w: number, h: number, fill: string, weight = 0) => {
            c.fillStyle = fill;
            c.fillRect(x, y, w, h);
            if (!weight) return;
            c.lineWidth = weight;
            c.strokeStyle = ink;
            c.strokeRect(x, y, w, h);
        };
        const path = (points: number[][], fill: string) => {
            c.beginPath();
            points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
            c.closePath();
            c.fillStyle = fill;
            c.fill();
            c.strokeStyle = ink;
            c.lineWidth = 4;
            c.lineJoin = 'round';
            c.stroke();
        };
        const round = (x: number, y: number, r: number, fill: string) => {
            c.beginPath();
            c.arc(x, y, r, 0, Math.PI * 2);
            c.fillStyle = fill;
            c.fill();
        };

        block(0, 0, GAME_WIDTH, GAME_HEIGHT, ink);
        block(24, 88, 1232, 748, paper, 8);
        block(30, 94, 1220, 105, '#f1dfb9');
        block(30, 267, 1220, 482, '#f8e8c6');
        for (let y = 279; y < 741; y += 12)
        {
            for (let x = 44 + (y % 24) / 2; x < 1244; x += 12) round(x, y, 1.4, '#e5d2aa');
        }
        for (let y = 312; y < 749; y += 52) block(30, y, 1220, 2, '#e9d5ab');
        block(26, 747, 1228, 70, paper, 5);
        for (let i = 0; i < 26; i++)
        {
            block(28 + i * 47, 749, 47, 33, i % 2 ? pale : paper);
            block(28 + i * 47, 782, 47, 33, i % 2 ? paper : pale);
        }
        block(24, 814, 1232, 22, teal, 5);

        // Shop awning and its little folded scallops.
        block(28, 194, 1224, 68, pale, 5);
        for (let i = 0; i < 18; i++)
        {
            const x = 30 + i * 68;
            path([[x, 196], [x + 68, 196], [x + 68, 253], [x + 61, 265], [x + 9, 265], [x, 253]], i % 2 ? '#fbebcb' : coral);
        }
        block(29, 192, 1222, 9, teal, 4);
        block(407, 112, 466, 64, teal, 5);
        block(416, 121, 448, 46, paper, 2);
        c.fillStyle = ink;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 31px system-ui, sans-serif';
        c.fillText('THE GROCER', 640, 145);
        [445, 835].forEach(x => {
            c.fillStyle = coral;
            c.fillText('★', x, 145);
        });

        // Stock displays are behind the real tap-to-buy food icons.
        for (const y of [430, 590])
        {
            block(214, y - 87, 697, 137, '#b6d5ca', 5);
            for (let i = 0; i < 4; i++)
            {
                block(223 + i * 170, y - 78, 160, 114, '#d2e2cf', 2);
                block(227 + i * 170, y + 1, 152, 4, '#b4cbbc');
            }
            block(205, y + 43, 716, 15, coral, 5);
            block(215, y + 58, 12, 26, teal, 4);
            block(899, y + 58, 12, 26, teal, 4);
        }
        sprite.refresh();
    }

    stretchActivityBackdrop(scene, scene.add.image(0, 0, key).setOrigin(0, 0));
    return true;
}
