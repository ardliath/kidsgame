import { PIER_RAIL_INSET } from './pierWalking';
import type { GameObjects, Scene } from 'phaser';

type G = GameObjects.Graphics;
type Point = [number,number];
export type ComicLandmark = 'clock-tower'|'windmill'|'pier'|'lighthouse';

const INK=0x4d3937, WALL=0xe3c898, SHADE=0xb58e65, TIMBER=0xbf8b58, DARK=0x805a44;

function face(g:G,points:Point[],fill:number,width=2) {
    g.lineStyle(width,INK).fillStyle(fill).beginPath().moveTo(...points[0]);
    points.slice(1).forEach(p=>g.lineTo(...p));
    g.closePath().fillPath(); if(width)g.strokePath();
}

function course(g:G,x:number,y:number,w:number,h:number) {
    g.lineStyle(1,0x937055,.54);
    for(let dy=9;dy<h;dy+=11){
        g.lineBetween(x+1,y+dy,x+w-1,y+dy);
        for(let dx=(dy%2)*5+9;dx<w-4;dx+=17) g.lineBetween(x+dx,y+dy-7,x+dx,y+dy);
    }
}

function roof(g:G,x:number,y:number,w:number,h:number,paint:number) {
    const sliver=w*.18;
    face(g,[[x-w/2,y],[x+w/2,y],[x+w/2+sliver,y-sliver],[x+sliver,y-h]],0x804742);
    face(g,[[x-w/2,y],[x,y-h],[x+w/2,y]],paint);
    g.lineStyle(1,0x9b5951,.8);
    for(let i=1;i<5;i++) {
        const t=i/5;
        g.lineBetween(x-w/2*t,y-h+h*t,x+w/2*t,y-h+h*t);
    }
}

function archDoor(g:G,x:number,y:number,w:number,h:number) {
    g.fillStyle(0x376667).fillRoundedRect(x-w/2,y-h,w,h,{tl:w/2,tr:w/2,bl:0,br:0});
    g.lineStyle(2,INK).strokeRoundedRect(x-w/2,y-h,w,h,{tl:w/2,tr:w/2,bl:0,br:0});
    g.fillStyle(0xf4d487).fillCircle(x+w/4,y-h/2,2);
}

export function drawComicLandmark(scene:Scene,id:string,kind:ComicLandmark,x:number,y:number,w:number,h:number) {
    const art=scene.add.graphics().setName('comic-landmark-'+kind).setData('landmarkId',id);
    if(kind==='pier'){
        const left=x-w/2,right=x+w/2,top=y-h/2,bottom=y+h/2;
        art.setDepth(2);
        art.fillStyle(0x29494c,.27).fillRect(left+12,top+12,w,h);
        face(art,[[left,top],[right,top],[right,bottom],[left,bottom]],TIMBER);
        face(art,[[right,top],[right+8,top+5],[right+8,bottom+10],[right,bottom]],DARK);
        face(art,[[left,bottom],[right,bottom],[right+8,bottom+10],[left+6,bottom+10]],DARK);
        for(let yy=top+13;yy<bottom;yy+=15){
            art.lineStyle(1.5,DARK,.72).lineBetween(left+2,yy,right-2,yy);
            art.lineStyle(1,0xe6b581,.6).lineBetween(left+8,yy+3,right-5,yy+3);
        }
        for(const px of [left+PIER_RAIL_INSET,right-PIER_RAIL_INSET]){
            art.lineStyle(3,0xe7ba89).lineBetween(px,top,px,bottom);
            for(let py=top+18;py<bottom;py+=47){
                art.fillStyle(DARK).fillRoundedRect(px-5,py-11,11,25,3);
                art.lineStyle(1.5,INK).strokeRoundedRect(px-5,py-11,11,25,3);
                art.fillStyle(0xe5bb8c).fillEllipse(px,py-10,11,7);
            }
        }
        const endY = bottom - PIER_RAIL_INSET;
        art.lineStyle(7,INK).lineBetween(left+PIER_RAIL_INSET,endY,right-PIER_RAIL_INSET,endY);
        art.lineStyle(4,0xe7ba89).lineBetween(left+PIER_RAIL_INSET,endY,right-PIER_RAIL_INSET,endY);
        for(let px=left+PIER_RAIL_INSET;px<=right-PIER_RAIL_INSET;px+=47){
            art.fillStyle(DARK).fillCircle(px,endY,5);
            art.fillStyle(0xe5bb8c).fillEllipse(px,endY-2,8,4);
        }
        return;
    }

    const foot=kind==='clock-tower'?y+87:kind==='windmill'?y+92:y+66;
    art.setDepth(10+foot/1000).fillStyle(0x384940,.23).fillEllipse(x+14,foot-1,112,33);

    if(kind==='clock-tower') {
        const left=x-32, right=x+32, top=foot-157;
        face(art,[[right,top],[right+17,top-9],[right+17,foot-8],[right,foot]],SHADE);
        face(art,[[left,top],[right,top],[right,foot],[left,foot]],WALL);
        course(art,left,top,64,157);
        roof(art,x,top+3,76,48,0xb66b57);
        art.fillStyle(0xf9e5b5).fillCircle(x,top+45,22);
        art.lineStyle(3,INK).strokeCircle(x,top+45,22).lineBetween(x,top+45,x,top+32).lineBetween(x,top+45,x+11,top+45);
        for(let i=0;i<12;i++){
            const a=i*Math.PI/6;
            art.fillStyle(INK).fillCircle(x+17*Math.sin(a),top+45+17*Math.cos(a),1.25);
        }
        archDoor(art,x,foot,24,38);
        return;
    }

    if(kind==='windmill') {
        const top=foot-158;
        face(art,[[x+24,top],[x+42,top-10],[x+53,foot-8],[x+36,foot]],SHADE);
        face(art,[[x-24,top],[x+24,top],[x+36,foot],[x-36,foot]],WALL);
        course(art,x-23,top,46,154);
        roof(art,x,top+6,68,41,0xab7156);
        archDoor(art,x,foot,24,38);
        const sails=scene.add.graphics().setName('comic-windmill-sails').setData('landmarkId',id).setDepth(10+foot/1000+.0001)
            .setPosition(x,y-60);
        for(let i=0;i<4;i++){
            const c=Math.cos(Math.PI/2*i),s=Math.sin(Math.PI/2*i);
            const p=(x:number,y:number):Point=>[x*c-y*s,x*s+y*c];
            face(sails,[p(-4,2),p(4,2),p(7,60),p(-5,60)],DARK);
            face(sails,[p(4,20),p(16,23),p(17,58),p(7,60)],0xe6cd9c);
            for(let j=27;j<=56;j+=8){
                const a=p(5,j),b=p(16,j);
                sails.lineStyle(1,INK,.66).lineBetween(...a,...b);
            }
        }
        sails.fillStyle(0x835b4a).fillCircle(0,0,10);sails.lineStyle(2,INK).strokeCircle(0,0,10);
        scene.tweens.add({targets:sails,angle:360,duration:8000,repeat:-1,ease:'Linear'});
        return;
    }

    const top=foot-152;
    for(let i=0;i<4;i++){
        const y1=top+i*38,y2=y1+38,r1=20+i*3,r2=r1+3;
        const pale=i%2===0;
        face(art,[[x-r1,y1],[x+r1,y1],[x+r2,y2],[x-r2,y2]],pale?0xece0be:0xc76c5d);
        face(art,[[x+r1-8,y1],[x+r1,y1],[x+r2,y2],[x+r2-9,y2]],pale?0xbab393:0xa34c48,0);
    }
    art.fillStyle(0x365c66).fillRoundedRect(x-22,top-34,44,34,5);
    art.lineStyle(2,INK).strokeRoundedRect(x-22,top-34,44,34,5);
    art.fillStyle(0xb9ded5).fillRect(x-16,top-28,33,20);
    for(const dx of [-16,0,16]) art.lineStyle(3,INK).lineBetween(x+dx,top-28,x+dx,top-8);
    roof(art,x,top-34,49,23,0x607e7b);
    archDoor(art,x,foot,19,29);
    const beacon=scene.add.ellipse(x,top-18,19,14,0xffdc8a).setDepth(10+foot/1000+.0001).setData('landmarkId',id);
    scene.tweens.add({targets:beacon,alpha:.32,duration:900,yoyo:true,repeat:-1});
}
