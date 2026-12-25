import type { GameObjects, Scene } from 'phaser';
import { season } from './seasonalTheme';

const bulbs = [0xd94e51, 0xffcf56, 0x55a788, 0x70b9f1];

export function stringLights(g: GameObjects.Graphics, x1: number, x2: number, y: number) {
    if (season.decorations !== 'winter') return;
    g.lineStyle(2, 0x35594d).lineBetween(x1, y, x2, y);
    const count = Math.max(2, Math.round((x2 - x1) / 15));
    for (let i = 0; i <= count; i++) {
        const x = x1 + (x2 - x1) * i / count;
        g.fillStyle(0xffe7ac, .22).fillCircle(x, y + 4, 6);
        g.fillStyle(bulbs[i % bulbs.length]).fillCircle(x, y + 4, 3.5);
        g.lineStyle(1, 0x423d42, .9).strokeCircle(x, y + 4, 3.5);
        g.fillStyle(0xffffff, .9).fillCircle(x - 1, y + 3, 1.3);
    }
}

export function winterRoof(ctx: CanvasRenderingContext2D, points: number[]) {
    if (!season.snow) return;
    ctx.save();
    const top = Math.min(...points.filter((_, i) => i % 2 === 1));
    const bottom = Math.max(...points.filter((_, i) => i % 2 === 1));
    const left = Math.min(...points.filter((_, i) => i % 2 === 0));
    const right = Math.max(...points.filter((_, i) => i % 2 === 0));
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.clip();
    const edge = top + (bottom - top) * .53;
    ctx.fillStyle = '#a8c8d5';
    ctx.fillRect(left, top, right - left, edge - top + 8);
    ctx.fillStyle = '#f4fbfc';
    ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(right, top); ctx.lineTo(right, edge);
    for (let x = right; x >= left; x -= 10) ctx.lineTo(x, edge + 3 * Math.sin(x * .17) + 4 * Math.sin(x * .047));
    ctx.lineTo(left, top); ctx.closePath(); ctx.fill();
    ctx.restore();
}

export function canvasLights(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, spacing = 23) {
    if (season.decorations !== 'winter') return;
    ctx.save();
    ctx.strokeStyle = '#365748'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    const count = Math.max(2, Math.round((x2 - x1) / spacing));
    for (let i = 0; i <= count; i++) {
        const x = x1 + (x2 - x1) * i / count;
        ctx.beginPath(); ctx.arc(x, y + 5, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = '#' + bulbs[i % bulbs.length].toString(16).padStart(6, '0');
        ctx.fill(); ctx.strokeStyle = '#503d39'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(x - 1.1, y + 3.9, 1.4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffed'; ctx.fill();
    }
    ctx.restore();
}

export function christmasTree(ctx: CanvasRenderingContext2D, variant: number) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const path = (points: number[], fill: string, stroke = '#25453f', width = 2) => {
        ctx.beginPath(); ctx.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
        if (width) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
    };
    ctx.fillStyle = '#59778640'; ctx.beginPath(); ctx.ellipse(37, 62, 25, 7, 0, 0, Math.PI * 2); ctx.fill();
    path([31,48,41,48,41,63,31,63], '#a87a58');
    for (const [tip, width, base] of [[27, 58, 56], [15, 43, 43], [6, 29, 30]]) {
        path([36,tip,36-width/2,base-3,36-width*.3,base,36,base-2,36+width*.3,base,36+width/2,base-3], '#3f7857');
        path([36,tip+1,36-width*.29,(tip+base)/2+2,36-width*.12,(tip+base)/2,36,(tip+base)/2+4,36+width*.18,(tip+base)/2+1,36+width*.29,(tip+base)/2+4], '#e6f4f6', '', 0);
    }
    for (const [i, [x,y]] of [[33,22],[42,28],[25,36],[46,42],[18,49],[34,49],[53,50]].entries()) {
        ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI*2);
        ctx.fillStyle = '#' + bulbs[(i+variant)%bulbs.length].toString(16).padStart(6,'0');
        ctx.fill(); ctx.strokeStyle='#26483f';ctx.lineWidth=.7;ctx.stroke();
    }
    const star: number[] = [];
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI/2+i*Math.PI/5, r = i%2 ? 2.6 : 6;
        star.push(36+Math.cos(a)*r,8+Math.sin(a)*r);
    }
    path(star, '#ffd66f', '#9a7037', 1);
    ctx.restore();
}

export function drawSnowfall(g: GameObjects.Graphics, width: number, height: number, milliseconds: number) {
    g.clear();
    for (let i=0; i<48; i++) {
        const t=milliseconds/1000, x=(((i*139.37 + Math.sin(t*.65+i)*13)%width)+width)%width;
        const y=((i*97.77 + t*(10+i%5*4))%height+height)%height;
        g.fillStyle(0xffffff, .50+(i%3)*.14).fillCircle(x, y, 1.2+i%4*.42);
    }
}

export function snowman(scene: Scene, x: number, y: number, scale=1) {
    if (!season.snow) return;
    const g=scene.add.graphics({x,y}).setName('seasonal-snowman').setScale(scale);
    g.fillStyle(0x77929d,.30).fillEllipse(2,14,36,9);
    g.fillStyle(0xf7fcfe).fillCircle(0,3,13).fillCircle(0,-13,9);
    g.lineStyle(1.3,0x72909b).strokeCircle(0,3,13).strokeCircle(0,-13,9);
    g.fillStyle(0xc74643).fillRoundedRect(-9,-7,18,5,2).fillRoundedRect(3,-4,5,9,1);
    g.fillStyle(0x293f4a).fillCircle(-3,-14,1.4).fillCircle(3,-14,1.4).fillCircle(0,2,1.4).fillCircle(0,8,1.4);
    g.fillStyle(0xe68b4e).fillTriangle(0,-12,0,-9,7,-11);
    g.fillStyle(0x33565a).fillRect(-10,-20,20,3).fillRoundedRect(-6,-27,12,8,2);
    return g;
}
