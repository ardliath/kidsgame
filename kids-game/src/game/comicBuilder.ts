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
    g.fillStyle(0xf3dda2).fillCircle(140,180,51);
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
}

export function drawDugTrenchTile(scene:Scene,x:number,y:number,tile:number,corner:boolean) {
    const g=scene.add.graphics().setName('comic-builder-trench-tile');
    const a=x-tile/2+7,b=y-tile/2+7,s=tile-14;
    g.fillStyle(0x765a48).fillRoundedRect(a,b,s,s,corner?8:4);
    g.fillStyle(0x59473e).fillRoundedRect(a+4,b+5,s-8,s-11,4);
    g.lineStyle(3,0xc19b69).lineBetween(a+3,b+3,a+s-3,b+3);
    g.lineStyle(2,0x453b36).lineBetween(a+s-2,b+7,a+s-2,b+s-6);
    for(let i=0;i<23;i++){
        g.fillStyle(i%3?0x997759:0x3f3936,.65).fillEllipse(a+8+i*13%(s-16),b+9+i*19%(s-18),2+i%6,1+i%4);
    }
    return g;
}
