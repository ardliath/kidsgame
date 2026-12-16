import type { Scene } from 'phaser';
const ink=0x40313b, cream=0xffebce, teal=0x719994;

export function indoorPaper(scene:Scene,w:number,h:number){
    const g=scene.add.graphics().setName('comic-indoor-paper');
    g.fillStyle(0x2d4147).fillRect(0,0,w,h);
    for(let x=8;x<w;x+=32) for(let y=12;y<h;y+=25) g.fillStyle(0xb6ab87,.10).fillCircle(x+(y%3)*4,y,1.5);
    return g;
}

export function roomFinish(scene:Scene,x0:number,x1:number,top:number,floor:number,tint:number,tiled:boolean){
    const g=scene.add.graphics().setName('comic-room-finish'), w=x1-x0;
    g.fillStyle(cream).fillRect(x0,top,w,floor-top);
    g.fillStyle(tint,.68).fillRect(x0,top,w,floor-top);
    for(let x=x0+9;x<x1-3;x+=25){
        g.lineStyle(1,0x796259,.15).lineBetween(x,top+8,x,floor-74);
        for(let y=top+21;y<floor-78;y+=34) g.fillStyle(0x8d725b,.22).fillCircle(x+6,y+(x%4),1.1);
    }
    g.fillStyle(tiled?0x71958c:0xb38c71).fillRect(x0,floor-61,w,49);
    g.lineStyle(2,cream,.42);
    for(let x=x0+7;x<x1-3;x+=23) g.lineBetween(x,floor-55,x,floor-17);
    g.fillStyle(ink).fillRect(x0,floor-14,w,4);
    if(tiled){
        for(let x=x0,i=0;x<x1;x+=32,i++) g.fillStyle(i%2?0xcaa383:cream).fillRect(x,floor-10,Math.min(32,x1-x),10);
    }else{
        g.fillStyle(0xcf9f6c).fillRect(x0,floor-10,w,10);
        for(let x=x0+15;x<x1;x+=50) g.lineStyle(1,ink,.52).lineBetween(x,floor-9,x,floor);
    }
    return g;
}

export function portraitWindow(scene:Scene,x:number,y:number){
    const g=scene.add.graphics().setName('comic-coastal-window');
    g.fillStyle(0x604f46,.22).fillRoundedRect(x-60,y-49,134,114,11);
    g.fillStyle(ink).fillRoundedRect(x-68,y-57,136,114,11);
    g.fillStyle(cream).fillRoundedRect(x-63,y-52,126,104,8);
    g.fillStyle(0xa5ced0).fillRoundedRect(x-55,y-44,110,88,6);
    g.fillStyle(0xf3d9a9).fillCircle(x+27,y-20,12);
    g.fillStyle(0x6fa7ad).fillRect(x-55,y+12,110,22);
    g.fillStyle(0x8f9f75).fillRect(x-55,y+34,110,10);
    g.lineStyle(2,cream,.7).lineBetween(x-49,y+21,x-27,y+21).lineBetween(x+9,y+26,x+37,y+26);
    g.lineStyle(5,cream).lineBetween(x,y-45,x,y+44).lineBetween(x-55,y,x+55,y);
    g.fillStyle(ink).fillRoundedRect(x-75,y+43,150,12,4);
    g.fillStyle(0xd3aa79).fillRoundedRect(x-74,y+42,148,6,3);
    return g;
}

export function applianceShell(scene:Scene,x:number,y:number,w:number,h:number,paint:number,name:string){
    const g=scene.add.graphics().setName(name), l=x-w/2,t=y-h/2;
    g.fillStyle(0x493942,.23).fillRoundedRect(l+8,t+10,w,h,14);
    g.fillStyle(ink).fillRoundedRect(l,t,w,h,12);
    g.fillStyle(paint).fillRoundedRect(l+4,t+4,w-8,h-8,9);
    g.fillStyle(cream,.66).fillRoundedRect(l+10,t+10,w-20,5,2);
    g.fillStyle(ink,.14).fillRoundedRect(l+8,t+h-14,w-16,6,3);
    return g;
}

export function cookingBackdrop(scene:Scene,w:number,h:number,counter:number){
    const g=scene.add.graphics().setName('comic-cooking-counter');
    g.fillStyle(cream).fillRect(0,0,w,h);
    g.fillStyle(0xe6cba8,.30).fillRect(0,150,w,counter-150);
    for(let y=173,i=0;y<counter-4;y+=51,i++){
        for(let x=-35*(i%2);x<w;x+=71){
            g.lineStyle(1.5,0x96765d,.25).strokeRoundedRect(x+2,y+2,68,48,6);
            g.fillStyle(0x997659,.15).fillCircle(x+16,y+10,1.5);
        }
    }
    g.fillStyle(ink).fillRect(0,counter-11,w,131);
    g.fillStyle(0xb38867).fillRect(0,counter+26,w,90);
    g.fillStyle(0xd5a582).fillRect(0,counter+28,w,13);
    g.fillStyle(0xeac798).fillRect(0,counter-8,w,32);
    g.lineStyle(2,0xf6e0be).lineBetween(0,counter-5,w,counter-5);
    for(let x=-60,i=0;x<w;x+=73,i++){
        g.lineStyle(2,ink,.62).lineBetween(x,counter+30,x,counter+113);
        if(i%4===0)g.fillStyle(ink).fillRoundedRect(x+14,counter+52,35,7,3);
    }
    g.fillStyle(0xc4c2a0).fillRect(0,counter+120,w,h-counter-120);
    for(let x=0,i=0;x<w;x+=84,i++)g.fillStyle(i%2?0x9eac93:0xd6c5a4).fillRect(x,counter+121,84,h-counter-121);
    g.fillStyle(teal,.65).fillRect(0,h-29,w,29);
    return g;
}

/** Front-facing resident drawn to the existing foot anchor. */
export function drawIndoorResident(scene:Scene,shirt:number,skin:number,hair:number) {
    const g=scene.add.graphics().setName('comic-house-resident');
    const ink=0x3b303c;
    g.fillStyle(0x3b303c,.24).fillEllipse(2,-1,60,15);
    for(const x of [-13,13]){
        g.fillStyle(0x4b6579).fillRoundedRect(x-8,-54,16,48,7);
        g.lineStyle(3,ink).strokeRoundedRect(x-8,-54,16,48,7);
        g.fillStyle(0xe8d4a9).fillRoundedRect(x-10,-10,20,12,5);
        g.lineStyle(2,ink).strokeRoundedRect(x-10,-10,20,12,5);
    }
    for(const x of [-24,24]){
        g.fillStyle(shirt).fillRoundedRect(x-7,-106,14,46,7);
        g.lineStyle(3,ink).strokeRoundedRect(x-7,-106,14,46,7);
        g.fillStyle(skin).fillCircle(x,-65,7);
        g.lineStyle(2,ink).strokeCircle(x,-65,7);
    }
    g.fillStyle(shirt).fillRoundedRect(-22,-111,44,59,{tl:13,tr:13,bl:6,br:6});
    g.lineStyle(3,ink).strokeRoundedRect(-22,-111,44,59,{tl:13,tr:13,bl:6,br:6});
    g.fillStyle(0xffebc8,.28).fillRoundedRect(-17,-99,6,30,3);
    g.fillStyle(skin).fillCircle(0,-133,22);
    g.lineStyle(3,ink).strokeCircle(0,-133,22);
    g.fillStyle(hair).fillRoundedRect(-22,-158,45,18,{tl:14,tr:12,bl:5,br:5});
    g.lineStyle(2,ink).strokeRoundedRect(-22,-158,45,18,{tl:14,tr:12,bl:5,br:5});
    for(const x of [-8,8])g.fillStyle(ink).fillCircle(x,-133,2.5);
    g.lineStyle(1.7,ink).beginPath().moveTo(-5,-123).lineTo(1,-121).lineTo(6,-124).strokePath();
    return [g];
}
