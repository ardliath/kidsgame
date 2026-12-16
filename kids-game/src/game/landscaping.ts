import type { GameObjects, Scene } from 'phaser';

export const LANDSCAPE_TOOLS = ['tree', 'bush', 'flowers', 'fence', 'tarmac', 'gravel', 'bench', 'picnic', 'pond'] as const;
export type LandscapeKind = typeof LANDSCAPE_TOOLS[number];
export type Landscaping = Record<string, LandscapeKind>;
export type LandscapeArt = GameObjects.Graphics | GameObjects.Container;
export const LANDSCAPE_NEIGHBOURS = [[-1,0],[1,0],[0,-1],[0,1]] as const;
export function joinsNeighbours(kind: LandscapeKind | undefined): boolean {
    return kind === 'gravel' || kind === 'fence' || kind === 'tarmac';
}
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
    scene: Scene, col: number, row: number, tile: number, kind: LandscapeKind, layout: Landscaping, animate = false
): LandscapeArt {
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
    if (kind==='gravel') {
        g.setDepth(.61);
        const half=tile/2, width=39;
        const arms=LANDSCAPE_NEIGHBOURS.filter(([dc,dr]) => layout[(col+dc)+','+(row+dr)]==='gravel');
        const bed=(r:number, colour:number)=>{
            g.fillStyle(colour).fillRoundedRect(-r,-r,r*2,r*2,12);
            for (const [dc,dr] of arms) {
                const left=dc===-1?-half:-r, top=dr===-1?-half:-r;
                g.fillRect(left,top,(dc===1?half:r)-left,(dr===1?half:r)-top);
            }
        };
        bed(width,0x887452);
        bed(width-3,0xba9d6e);
        bed(width-7,0xd8bf8d);
        for (let i=0;i<155;i++) {
            const px=-half+4+(i*71+col*17)%(tile-8);
            const py=-half+4+(i*39+row*19)%(tile-8);
            if (!(Math.abs(px)<30 && Math.abs(py)<30)
                && !arms.some(([dc,dr])=>dc!==0? px*dc>=30 && Math.abs(py)<30 : py*dr>=30 && Math.abs(px)<30)) continue;
            g.fillStyle([0x9e825a,0xf7e7bd,0xb39262][i%3],.7).fillEllipse(px,py,3+i%5,2+i%3);
        }
        return g;
    }
    g.setDepth(10+y/1000);
    if (kind==='bench' || kind==='picnic') {
        const board=(px:number,py:number,w:number,h:number,colour:number)=>{
            g.fillStyle(colour).fillRoundedRect(px,py,w,h,3);
            g.lineStyle(2,ink,.9).strokeRoundedRect(px,py,w,h,3);
            g.lineStyle(1,0xf7d59e,.7).lineBetween(px+5,py+3,px+w-5,py+3);
        };
        g.fillStyle(0x383c2c,.23).fillEllipse(11,12,113,40);
        if (kind==='bench') {
            for (const px of [-37,36]) {
                g.lineStyle(6,0x344b3f).lineBetween(px,13,px+3,-32).lineBetween(px+14,9,px+3,-6);
            }
            board(-47,-34,95,10,0xa76645);
            board(-47,-22,95,10,0xbb7951);
            board(-46,-8,96,15,0xc58c56);
            g.lineStyle(2,0x6f442f).lineBetween(-43,0,46,0);
        } else {
            for (const px of [-31,32]) {
                g.lineStyle(7,ink).lineBetween(px-9,21,px+9,-16).lineBetween(px+9,21,px-9,-16);
                g.lineStyle(4,0x926345).lineBetween(px-9,20,px+9,-15).lineBetween(px+9,20,px-9,-15);
            }
            board(-56,-15,110,10,0xb97d50);
            board(-50,-30,100,27,0xcf9b66);
            g.lineStyle(1.7,0x8e5e43).lineBetween(-47,-21,47,-21).lineBetween(-47,-12,47,-12);
            board(-56,3,110,12,0xbe8451);
        }
        return g;
    }
    if (kind==='pond') {
        // Keep the water and the ducks in the same container, so preview,
        // sidebar, depth ordering and destruction all share one art object.
        const pond=scene.add.container(x,y,[g.setPosition(0,0)])
            .setDepth(.65).setName('landscape-'+col+','+row+'-pond');
        g.fillStyle(0x4f664a,.4).fillEllipse(7,7,159,105);
        g.fillStyle(0x6a7951).fillEllipse(0,0,151,103);
        g.lineStyle(2,0x465b42).strokeEllipse(0,0,151,103);
        g.fillStyle(0x98ac78).fillEllipse(-1,-1,145,96);
        g.fillStyle(0x4b8887).fillEllipse(0,1,136,88);
        g.fillStyle(0x76b3aa).fillEllipse(-10,-10,113,60);
        for (let i=0;i<15;i++) {
            const px=-45+i*19%87, py=-22+i*11%50;
            g.lineStyle(1.6,i%2?0xd1dec2:0x367f81,.65).lineBetween(px,py,px+7+i%6,py+.5);
        }
        for (const [px,py,w] of [[-61,27,15],[56,-29,13],[66,13,12],[-18,44,10]]) {
            g.fillStyle(0xa6a78d).fillEllipse(px,py,w,7);
            g.lineStyle(1,0x5f684f).strokeEllipse(px,py,w,7);
        }
        for (const [px,py] of [[-65,6],[56,24],[-36,-36]]) {
            g.lineStyle(2,0x496e46).lineBetween(px,py+1,px-5,py-16)
                .lineBetween(px,py+1,px+2,py-21).lineBetween(px,py+1,px+8,py-11);
            g.fillStyle(0x815c43).fillEllipse(px+2,py-21,4,8);
        }
        const ducks=[0,1].map((i)=>{
            const duck=scene.add.graphics().setName('park-duck-'+i);
            duck.lineStyle(1,0xd4ede2,.7).strokeEllipse(-3,4,24,8);
            duck.fillStyle(i===0?0xe8d6a6:0xe8bd68).fillEllipse(0,0,16,8);
            duck.lineStyle(1.2,ink).strokeEllipse(0,0,16,8);
            duck.fillStyle(i===0?0x476a54:0xebcc81).fillCircle(5,-5,4.5);
            duck.fillStyle(0xe9a450).fillEllipse(10,-4,6,2.6);
            duck.fillStyle(0x2f372e).fillCircle(6,-6,1);
            pond.add(duck);
            return duck;
        });
        const swim={progress:0};
        const position=()=>{
            const phase=swim.progress*Math.PI*2+pick*.43;
            for (const [i,duck] of ducks.entries()) {
                const a=phase+i*.62;
                duck.setPosition(Math.sin(a)*39,Math.cos(a)*22).setScale(Math.cos(a)>=0?1:-1,i===0?1:.8);
            }
        };
        position();
        if (animate) {
            const tween=scene.tweens.add({targets:swim,progress:1,duration:12000,repeat:-1,onUpdate:position});
            pond.once('destroy',()=>tween.remove());
        }
        return pond;
    }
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
