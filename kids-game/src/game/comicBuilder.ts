import type { GameObjects, Scene } from 'phaser';
import { drawStreetTerrain } from './comicStreet';

const INK=0x503d39;
const MASONRY=[0xe5c48d,0xf0d5a3,0xcfae7a,0xe9ca9c,0xd7b98b];
export function stoneColour(row:number,index:number) {
    return MASONRY[(row*3+index*2)%MASONRY.length];
}

export function drawDigGrass(scene:Scene,w:number,h:number) {
    // The same grass pixels as the street, but viewed straight down to dig.
    const size=200;
    const grass:GameObjects.GameObject[]=[];
    for(let row=0;row*size<h;row++){
        for(let col=0;col*size<w;col++){
            const previous=scene.children.length;
            drawStreetTerrain(scene,(col+.5)*size,(row+.5)*size,size,'grass',col,row);
            const item=scene.children.list[previous];
            if(item)grass.push(item);
        }
    }
    return scene.add.container(0,0,grass).setDepth(-20).setName('comic-builder-dig-grass');
}

export function drawBuilderBackdrop(scene:Scene,w:number,h:number,groundY:number) {
    const g=scene.add.graphics().setName('comic-builder-coastal-yard').setDepth(-20);
    g.fillStyle(0xe1e7ce).fillRect(0,0,w,h);
    g.fillStyle(0xb7dacf).fillRect(0,110,w,260);
    g.fillStyle(0x8dbcb7,.75).fillRect(0,344,w,166);
    // A low coastal sun: soft print-colour halo, warm rim and cloud across its base.
    for (let r = 82; r >= 52; r -= 3) {
        g.fillStyle(0xffe6a1, .032).fillCircle(140, 182, r);
    }
    g.fillStyle(0xe3b46b).fillCircle(140, 182, 48);
    g.fillStyle(0xffe8a7).fillCircle(140, 179, 45);
    g.fillStyle(0xfff2c4).fillEllipse(130, 163, 60, 44);
    g.fillStyle(0xf1ce85, .62).fillEllipse(140, 200, 73, 26);
    g.fillStyle(0xf6edce, .94).fillEllipse(154, 213, 133, 13);
    g.fillStyle(0xfcf4db, .86).fillEllipse(137, 209, 65, 11);
    for(const [x,y] of [[258,232],[940,162],[1090,228]]){
        g.fillStyle(0xf6edce,.84).fillEllipse(x,y,133,25);
        g.fillEllipse(x+19,y-9,68,30);
    }
    g.fillStyle(0x89a98a).fillEllipse(87,groundY-130,760,385);
    g.fillStyle(0x9ab28a).fillEllipse(w-15,groundY-115,801,377);
    g.fillStyle(0x8aa66a).fillRect(0,groundY-150,w,h-groundY+150);
    g.fillStyle(0x728c60,.54).fillEllipse(w/2,groundY+2,710,129);
    g.fillStyle(0xb2b882,.65).fillEllipse(w/2,groundY+18,774,89);
    for(let i=0;i<400;i++){
        const x=(i*127)%w,y=groundY-119+(i*77)%(h-groundY+119);
        g.fillStyle(i%2?0x677b51:0xd5ce8d,.24).fillEllipse(x,y,4+i%5,1+i%3);
    }
    for(const x of [66,w-280]){
        g.fillStyle(0x685542,.44).fillEllipse(x+93,groundY+8,211,22);
        g.fillStyle(0xb58557).fillRoundedRect(x,groundY-53,193,58,7);
        g.lineStyle(3,INK).strokeRoundedRect(x,groundY-53,193,58,7);
        for(const yy of [groundY-41,groundY-26,groundY-12]){
            g.lineStyle(2,INK,.7).lineBetween(x+4,yy,x+188,yy);
            g.lineStyle(2,0xe3bb83,.8).lineBetween(x+5,yy+4,x+187,yy+4);
        }
    }
    return g;
}

interface TrenchCell {
    x: number;
    y: number;
    row: number;
    col: number;
}

export function drawTrench(g: GameObjects.Graphics, dug: TrenchCell[], size: number) {
    g.clear();
    const cells = new Set(dug.map(({ row, col }) => `${row}:${col}`));
    const has = (row: number, col: number) => cells.has(`${row}:${col}`);
    const runs = dug.map(({ x, y, row, col }) => {
        const north = !has(row - 1, col), east = !has(row, col + 1);
        const south = !has(row + 1, col), west = !has(row, col - 1);
        const left = x - size / 2 + (west ? 7 : 0);
        const right = x + size / 2 - (east ? 7 : 0);
        const top = y - size / 2 + (north ? 7 : 0);
        const bottom = y + size / 2 - (south ? 7 : 0);
        const floor = {
            left: left + (west ? 5 : 0), right: right - (east ? 8 : 0),
            top: top + (north ? 8 : 0), bottom: bottom - (south ? 5 : 0)
        };
        return { x, y, left, right, top, bottom, floor, north, west };
    });
    // Only exposed sides get a lip. Paint each depth in one pass so no
    // segment puts a wall across the open end of its neighbour.
    for (const r of runs) {
        g.fillStyle(0x765846).fillRect(r.left, r.top, r.right - r.left, r.bottom - r.top);
    }
    for (const { floor: f } of runs) {
        g.fillStyle(0x534038).fillRect(f.left, f.top, f.right - f.left, f.bottom - f.top);
    }
    for (const { x, y, left, right, top, bottom, floor: f, north, west } of runs) {
        if (north) g.fillStyle(0xc19b69).fillRect(left, top, right - left, 3);
        if (west) g.fillStyle(0xa38058).fillRect(left, top + (north ? 3 : 0), 2, bottom - top - (north ? 3 : 0));
        for (let i = 0; i < 23; i++) {
            const px = x - 20 + (i * 13 + x) % 38, py = y - 19 + (i * 19 + y) % 35;
            if (px > f.left + 4 && px < f.right - 4 && py > f.top + 3 && py < f.bottom - 3) {
                g.fillStyle(i % 3 ? 0x997759 : 0x39302d, .65).fillEllipse(px, py, 2 + i % 6, 1 + i % 4);
            }
        }
    }
}
