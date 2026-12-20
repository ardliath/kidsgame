import type { GameObjects, Scene } from 'phaser';

const INK=0x39323d, TEAL=0x437975, SHADOW=0x2d4a4c, CREAM=0xffe9bd;
type Point=[number,number];

function plane(g:GameObjects.Graphics,colour:number,points:Point[],line=0) {
    g.fillStyle(colour).lineStyle(line,INK).beginPath().moveTo(...points[0]);
    for (const p of points.slice(1))g.lineTo(...p);
    g.closePath().fillPath(); if(line)g.strokePath();
}

export function drawComicWash(scene:Scene,width:number,height:number,floor:number) {
    const g=scene.add.graphics().setName('comic-wash-bay');
    const middle=width/2;
    g.fillStyle(0xdcc5a1).fillRect(0,0,width,height);
    g.fillStyle(0xf1e3c6).fillRect(0,130,width,floor-130);
    g.fillStyle(0x9fb7ab).fillRect(0,floor-160,width,160);
    // Glazed ceramic wainscoting, with the cream limestone above it.
    for(let y=floor-149;y<floor;y+=31){
        g.lineStyle(1,0x597c74,.45).lineBetween(0,y,width,y);
        for(let x=(y%2)*28;x<width;x+=56)g.lineBetween(x,y,x,y+31);
    }
    // A row of skylights: daylight and the same coastal sandstone palette.
    g.fillStyle(0xc4e1d7).fillRoundedRect(middle-270,179,540,112,12);
    g.lineStyle(7,TEAL).strokeRoundedRect(middle-270,179,540,112,12);
    for(let x=middle-159;x<middle+264;x+=108) g.lineStyle(5,TEAL).lineBetween(x,182,x,288);
    for(let x=middle-224;x<middle+250;x+=108){
        plane(g,0xdeeee3,[[x,267],[x+30,187],[x+45,187],[x+13,267]]);
    }
    g.fillStyle(0x789991,.45).fillRoundedRect(middle-274,287,548,10,4);

    // Two angled wall returns define an actual bay around the car.
    plane(g,0xb6a382,[[0,0],[132,0],[229,174],[229,floor],[0,floor+126]],3);
    plane(g,0xa89c7f,[[width,0],[width-132,0],[width-229,174],[width-229,floor],[width,floor+126]],3);
    for(const x of [84,width-112]){
        g.fillStyle(0xeed6a5).fillRoundedRect(x,174,29,floor-117,5);
        g.lineStyle(4,INK).strokeRoundedRect(x,174,29,floor-117,5);
        g.fillStyle(0xc4aa7f).fillRect(x+19,179,8,floor-132);
    }
    // Hoses and reels sit on the wall, clear of game affordances.
    for(const [x,mirror] of [[173,1],[width-173,-1]]){
        g.lineStyle(9,SHADOW).strokeCircle(x,floor-170,37);
        g.lineStyle(4,TEAL).strokeCircle(x,floor-170,25);
        g.fillStyle(CREAM).fillCircle(x,floor-170,11);
        g.lineStyle(5,SHADOW).lineBetween(x+32*mirror,floor-162,x+42*mirror,floor-97);
        g.lineStyle(8,TEAL).lineBetween(x+40*mirror,floor-105,x+51*mirror,floor-105);
    }

    // Sloped kerbs, scored concrete, drain and wheel guides cue a single plane.
    plane(g,0xbdb3a0,[[229,floor],[width-229,floor],[width,floor+126],[width,height],[0,height],[0,floor+126]],3);
    for(let i=1;i<=4;i++){
        const k=i/5;
        const y=floor+(height-floor)*k*k;
        g.lineStyle(2,0x887e6d,.54).lineBetween(0,y,width,y);
    }
    for(const d of [-1,1]){
        const inner=middle+168*d,outer=middle+270*d;
        plane(g,0xe2bd76,[[inner,floor],[inner+5,floor],[outer+11,height-51],[outer+1,height-51]]);
    }
    const grateX=middle-125,grateY=floor+89;
    g.fillStyle(SHADOW).fillRoundedRect(grateX,grateY,250,14,3);
    g.lineStyle(2,0x798f89);
    for(let x=grateX+8;x<grateX+248;x+=12)g.lineBetween(x,grateY+2,x,grateY+12);
    g.fillStyle(0x649593,.19).fillEllipse(middle,floor+13,410,42);
    g.fillStyle(SHADOW,.25).fillEllipse(middle,floor+4,284,25);
    // Flat lettered placard over the shopfront trim.
    g.fillStyle(INK,.24).fillRoundedRect(middle-178,48,360,77,15);
    g.fillStyle(TEAL).fillRoundedRect(middle-180,46,360,72,14);
    g.lineStyle(4,INK).strokeRoundedRect(middle-180,46,360,72,14);
    g.lineStyle(2,CREAM,.62).lineBetween(middle-158,108,middle+158,108);
    return g;
}

export function drawComicSponge(scene:Scene) {
    const g=scene.add.graphics().setName('comic-wash-sponge');
    g.fillStyle(INK,.28).fillRoundedRect(-30,-13,67,38,12);
    g.fillStyle(0xd79937).fillRoundedRect(-33,-18,66,38,11);
    g.fillStyle(0xffd976).fillRoundedRect(-33,-24,66,35,11);
    g.lineStyle(3,INK).strokeRoundedRect(-33,-24,66,38,11);
    for(const [x,y,r] of [[-20,-11,3],[-9,-17,2],[4,-11,4],[19,-15,2],[24,-4,3],[-8,-3,2],[-21,0,2]]){
        g.fillStyle(0xd09a42,.7).fillCircle(x,y,r);
        g.fillStyle(0xfceaa9,.85).fillCircle(x-1,y-1,Math.max(1,r*.42));
    }
    return g;
}
