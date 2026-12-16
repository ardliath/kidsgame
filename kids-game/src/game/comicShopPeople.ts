import type { Scene } from 'phaser';

const INK = '#252032';
const CREAM = '#fff1d1';
const SKIN = '#dca377';
const TEAL = '#397b78';
const CORAL = '#d86b62';
const W = 88;
const H = 142;
const FEET = 134;

type Draw = (path: string, colour: string, stroke?: number) => void;

function pens (ctx: CanvasRenderingContext2D): Draw
{
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    return (d, colour, stroke = 0) => {
        const path = new Path2D(d);
        if (colour) { ctx.fillStyle = colour; ctx.fill(path); }
        if (stroke) { ctx.strokeStyle = INK; ctx.lineWidth = stroke; ctx.stroke(path); }
    };
}

function paintWalker (draw: Draw, shirt: string, frame: number)
{
    const phase = (frame - 1) * Math.PI / 4;
    const swing = frame === 0 ? 0 : Math.sin(phase);
    const bob = frame === 0 ? 0 : Math.abs(Math.cos(phase)) * 3;
    const leg = (side: number, shade: string) => {
        const x = 45 + side * 4 + swing * 17 * side;
        const y = -6 - (frame ? Math.max(0, side * Math.cos(phase)) * 12 : 0);
        const knee = 42 + side * 3 + swing * 9 * side;
        draw(`M${41+side*3} ${-48+bob}Q${knee-7} -26 ${x-6} ${y-3}L${x+5} ${y-3}Q${knee+6} -32 ${51+side*3} ${-50+bob}Z`, shade, 3);
        draw(`M${x-7} ${y-3}h10q5 0 8 5l4 2v2h-23z`, CREAM, 2.5);
    };
    const arm = (side: number, colour: string) => {
        const hand = 48 - 17 * swing * side + side * 6;
        const y = -49 + bob - 2 * Math.abs(swing);
        draw(`M45 ${-79+bob}q-4 -5 -9 4Q${hand-11} ${-60+bob} ${hand-6} ${y}q5 5 10 -1Q${hand+2} ${-60+bob} 49 ${-72+bob}Z`, colour, 3);
        draw(`M${hand-6} ${y-2}q4 3 9 0q3 8 -4 9q-7 0 -5 -9Z`, SKIN, 2);
    };
    leg(-1, '#4d7880');
    arm(-1, shirt);
    leg(1, '#364e6b');
    draw(`M33 ${-86+bob}q8 -6 16 -3q11 5 10 21l-2 17q-12 7 -28 1l3 -23z`, shirt, 3);
    draw(`M33 ${-82+bob}q3 -3 7 -3l-3 7 -3 20 -3 1z`, '#ffffff54');
    draw(`M46 ${-91+bob}v8h-9v-10z`, SKIN, 2);
    arm(1, shirt);
    draw(`M29 ${-113+bob}q5 -10 19 -9q13 1 13 14l6 5 -6 3q-1 11 -12 12q-18 0 -20 -15z`, SKIN, 3);
    draw(`M28 ${-106+bob}q-5 -11 3 -18q12 -9 24 -2q6 3 6 10q-9 3 -16 -2q-2 8 -7 10l1 8q-10 0 -11 -6z`, '#654455', 3);
    draw(`M52 ${-109+bob}a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z`, INK);
    draw(`M52 ${-96+bob}q3 1 6 -1`, '', 1.4);
}

function paintKeeper (draw: Draw)
{
    draw('M33 -52h24l4 47H46l-2 -24 -2 24H27z', '#364e6b', 3);
    draw('M27 -8h15v7H23q0 -5 4 -7zM47 -8h13q5 0 7 7H47z', CREAM, 3);
    draw('M29 -81q14 -8 29 0q9 10 12 28q-2 8 -13 5l-3 -15 6 27q-17 8 -35 1l3 -27 -4 14q-9 4 -12 -4q5 -22 17 -29z', TEAL, 3);
    draw('M34 -76v13M53 -76v13', '', 3);
    draw('M34 -68h20l7 29q-17 6 -34 0z', CREAM, 3);
    draw('M37 -53h13v10H37z', '#d4af84', 1.7);
    draw('M15 -55q5 -2 9 1l-1 7q-7 6 -12 1q-2 -4 4 -9zM62 -54q4 -2 8 1l2 5q-5 7 -12 1z', SKIN, 2);
    draw('M34 -86v9q9 6 17 0v-9z', SKIN, 2);
    draw('M27 -105q3 -14 17 -14q17 0 18 13l-1 13q-3 11 -17 11q-15 -1 -17 -13z', SKIN, 3);
    draw('M26 -102q-3 -9 0 -15q4 -14 21 -12q14 2 17 18l-8 5q-16 -4 -30 4z', CORAL, 3);
    draw('M31 -107q18 -9 29 -7q9 0 9 4q-9 6 -29 6z', CORAL, 2.5);
    draw('M34 -97a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM49 -97a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z', INK);
    draw('M40 -90q5 4 10 -1', '', 1.7);
}

function makeSheet (scene: Scene, key: string, count: number, paint: (draw: Draw, index: number) => void)
{
    if (typeof Path2D === 'undefined') return null;
    const existing = scene.textures.exists(key) ? scene.textures.get(key) : null;
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = W * 2 * count;
    canvas.height = H * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const draw = pens(ctx);
    for (let i = 0; i < count; i++)
    {
        ctx.setTransform(2, 0, 0, 2, i * W * 2, FEET * 2);
        paint(draw, i);
    }
    const texture = scene.textures.addCanvas(key, canvas);
    if (!texture) return null;
    for (let i = 0; i < count; i++) texture.add(String(i), 0, i * W * 2, 0, W * 2, H * 2);
    return texture;
}

/** Faces right. Frame 0 is idle; frames 1–8 form the walking loop. */
export function comicShopper (scene: Scene, colour: number)
{
    const paint = (colour & 0xffffff).toString(16).padStart(6, '0');
    const key = 'comic-shopper-' + paint;
    if (!makeSheet(scene, key, 9, (draw, frame) => paintWalker(draw, '#' + paint, frame))) return null;
    return scene.add.sprite(0, 0, key, '0').setOrigin(0.5, FEET / H).setScale(0.5).setName('comic-shopper');
}

export function comicShopkeeper (scene: Scene)
{
    const key = 'comic-shopkeeper';
    if (!makeSheet(scene, key, 1, paintKeeper)) return null;
    return scene.add.image(0, 0, key, '0').setOrigin(0.5, FEET / H).setScale(0.5).setName('comic-shopkeeper');
}
