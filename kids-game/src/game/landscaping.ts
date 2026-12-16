import type { GameObjects, Scene } from 'phaser';

export const LANDSCAPE_TOOLS = ['tree', 'bush', 'flowers', 'fence', 'tarmac'] as const;
export type LandscapeKind = typeof LANDSCAPE_TOOLS[number];
export type Landscaping = Record<string, LandscapeKind>;
const SAVE_KEY = 'kids-game-landscaping';

function loadAll(): Record<string, Landscaping> {
    try {
        const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}');
        return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch { return {}; }
}

export function loadLandscaping(mapId: string): Landscaping {
    const all = loadAll();
    const saved = Object.prototype.hasOwnProperty.call(all, mapId) ? all[mapId] : {};
    const layout: Landscaping = {};
    for (const [key, kind] of Object.entries(saved ?? {})) {
        if (/^\d+,\d+$/.test(key) && LANDSCAPE_TOOLS.includes(kind)) layout[key] = kind;
    }
    return layout;
}

export function saveLandscaping(mapId: string, layout: Landscaping): void {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ ...loadAll(), [mapId]: layout })); }
    catch { /* Leave the decoration visible for this session. */ }
}

export function drawLandscape(
    scene: Scene, col: number, row: number, tile: number, kind: LandscapeKind, layout: Landscaping
): GameObjects.Graphics {
    const x=(col+.5)*tile, y=(row+.5)*tile;
    const g=scene.add.graphics().setPosition(x,y).setName('landscape-'+col+','+row+'-'+kind);
    const ink = 0x433b32;
    const pick=(col*37+row*71)%3;
    if (kind==='tarmac') {
        g.setDepth(.6);
        const half = tile / 2;
        const n=layout[col+','+(row-1)]==='tarmac', s=layout[col+','+(row+1)]==='tarmac';
        const w=layout[(col-1)+','+row]==='tarmac', e=layout[(col+1)+','+row]==='tarmac';
        const left=-half+(w?0:5), right=half-(e?0:5), top=-half+(n?0:5), bottom=half-(s?0:5);
        g.fillStyle(0x827d72).fillRect(left,top,right-left,bottom-top);
        g.fillStyle(0x605e60).fillRect(left+(w?0:4),top+(n?0:4),right-left-(w?0:4)-(e?0:4),bottom-top-(n?0:4)-(s?0:4));
        for (let i=0;i<105;i++) {
            const xx=-half+10+(i*71+col*17)%(tile-20), yy=-half+10+(i*39+row*19)%(tile-20);
            g.fillStyle(i%2?0xa69e91:0x413f43,.38).fillEllipse(xx,yy,3+i%3,2+i%2);
        }
        return g;
    }
    g.setDepth(10+y/1000);
    if (kind==='tree') {
        const shades=[[0x496b40,0x718e4c,0x9baa65],[0x476c54,0x6c936a,0xabc27a],[0x46695a,0x699060,0x9caa77]][pick];
        g.fillStyle(0x4c4936,.24).fillEllipse(11,8,76,29);
        g.fillStyle(0x8d654a).fillRoundedRect(-7,-48,14,54,4);
        g.lineStyle(3,ink).strokeRoundedRect(-7,-48,14,54,4);
        for (const [cx,cy,d] of [[-22,-53,50],[18,-57,52],[0,-81,60],[-5,-54,56]]) {
            g.fillStyle(shades[0]).fillCircle(cx,cy,d/2);
            g.lineStyle(2.4,ink,.85).strokeCircle(cx,cy,d/2);
            g.fillStyle(shades[1]).fillEllipse(cx-4,cy-7,d*.8,d*.67);
            g.fillStyle(shades[2],.75).fillEllipse(cx-10,cy-13,d*.43,d*.27);
        }
    } else if (kind==='bush') {
        g.fillStyle(0x4c4936,.20).fillEllipse(9,10,86,25);
        for (const [cx,cy,w,h] of [[-23,-7,42,35],[17,-12,53,40],[-3,-22,48,45],[-4,-6,48,37]]) {
            g.fillStyle(0x4d774c).fillEllipse(cx,cy,w,h);
            g.lineStyle(2,ink,.8).strokeEllipse(cx,cy,w,h);
            g.fillStyle(0x8ca563).fillEllipse(cx-4,cy-5,w*.75,h*.59);
        }
        for(let i=0;i<10;i++) g.fillStyle(pick===1?0xd58e83:0xc7bf75,.9).fillCircle(-24+i*5,-10-(i*7)%19,2);
    } else if (kind==='flowers') {
        g.fillStyle(0x486542,.26).fillEllipse(7,9,90,35);
        for (let i=0;i<12;i++) {
            const cx=-40+(i*29)%80, cy=5-(i*17)%29;
            g.lineStyle(2,0x476a43).lineBetween(cx,cy+14,cx+2,cy);
            g.fillStyle(0x5c874b).fillEllipse(cx-3,cy+8,9,4);
            const petal=[0xf2ae9a,0xffe4aa,0xd08aa5,0xeee4d2][(i+pick)%4];
            for (const [dx,dy] of [[0,-4],[4,0],[0,4],[-4,0]]) g.fillStyle(petal).fillCircle(cx+2+dx,cy+dy,3.5);
            g.fillStyle(0xc88742).fillCircle(cx+2,cy,2.5);
        }
    } else {
        const half=tile/2;
        const arms: number[][]=[];
        for (const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            if (layout[(col+dc)+','+(row+dr)]==='fence') arms.push([dc*half,dr*half]);
        }
        if (!arms.length) arms.push([-half*.64,0],[half*.64,0]);
        const post=(px:number,py:number)=>{
            g.fillStyle(0x655447,.28).fillEllipse(px+5,py+3,16,8);
            g.fillStyle(0xc7a67b).fillRoundedRect(px-4,py-28,8,29,2);
            g.lineStyle(2,ink).strokeRoundedRect(px-4,py-28,8,29,2);
        };
        for(const [dx,dy] of arms.sort((a,b)=>a[1]-b[1])) {
            if (dy<=0) post(dx,dy);
            for(const h of [18,8]) {
                g.lineStyle(7,ink).lineBetween(0,-h,dx,dy-h);
                g.lineStyle(4,0xe5c591).lineBetween(0,-h-1,dx,dy-h-1);
            }
            if (dy>0) post(dx,dy);
        }
        post(0,0);
    }
    return g;
}
