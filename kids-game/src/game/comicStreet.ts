import { season } from './seasonalTheme';
import { winterRoof, canvasLights, snowman } from './seasonalArt';
import { houseArtHeightFactor, isPaintedHouseStyle, paintedHouseTexture, type HouseStyle } from './houseStyles';
import type { GameObjects,Scene } from 'phaser';
import { COMIC_ASPHALT } from './comicRoadPalette';
export const STREET_DEPTH = 0.75;

type Rect = { x:number;y:number;w:number;h:number };
type Solid = (obj:GameObjects.GameObject)=>void;
const rand=(seed:number)=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;

export type StreetEdge = 'north'|'east'|'south'|'west';
export function cottageFootprint(edge:StreetEdge|undefined, x:number,y:number,w:number,h:number):Rect {
    return { x:x+(edge==='west'?w*.14:edge==='east'?-w*.14:0),
        y:y+(edge==='north'?h*.14:-h*.21), w:Math.min(188,w*.59), h:Math.min(134,h*.49) };
}

export function cottageTrimColour(colour:number):number {
    const trim=(channel:number)=>Math.round(19+channel*.64);
    return (trim((colour>>16)&255)<<16) | (trim((colour>>8)&255)<<8) | trim(colour&255);
}

export function cottagePaintTexture(scene:Scene, colour:number) {
    const key='seaside-cottage-'+season.id+'-'+(colour&0xffffff).toString(16).padStart(6,'0');
    if(scene.textures.exists(key)) return key;

    const source=scene.textures.get('seaside-cottage').getSourceImage() as HTMLImageElement;
    const width=source.width,height=source.height;
    const texture=scene.textures.createCanvas(key,width,height);
    if(!texture) return 'seaside-cottage';

    const c=texture.getContext();
    c.drawImage(source,0,0);
    const art=c.getImageData(0,0,width,height);
    const target=[(colour>>16)&255,(colour>>8)&255,colour&255];
    // Paint only the roof and window shutters. Keep the sandstone, linework,
    // chimney, glass, door, and the source texture's alpha untouched.
    for(let y=Math.floor(height*.17);y<height*.565;y++){
        for(let x=0;x<width;x++){
            // The centre chimney overlaps the roof in the source sprite.
            // Keep its masonry outside the tile mask even in warm highlights.
            if(y<height*.244 && x>width*.42 && x<width*.575)continue;
            const i=(y*width+x)*4;
            const [r,g,b]=[art.data[i],art.data[i+1],art.data[i+2]];
            if(art.data[i+3]===0 || r<80 || r-g<28 || g-b<12)continue;
            const tone=(.35*r+.55*g+.10*b)/152;
            for(let k=0;k<3;k++)art.data[i+k]=Math.min(255,target[k]*tone);
        }
    }
    const trim=cottageTrimColour(colour);
    const shutter=[(trim>>16)&255,(trim>>8)&255,trim&255];
    const shutterSpans=[[.155,.219],[.325,.383],[.625,.677],[.782,.839]];
    for(let y=Math.floor(height*.665);y<height*.852;y++){
        for(const [a,b] of shutterSpans)for(let x=Math.floor(width*a);x<width*b;x++){
            const i=(y*width+x)*4;
            const r=art.data[i],g=art.data[i+1],b=art.data[i+2];
            if(art.data[i+3]===0 || g<53 || g-r<17 || b-r<10 || g<b*.9)continue;
            const tone=(r+g+b)/294;
            for(let k=0;k<3;k++)art.data[i+k]=Math.min(255,shutter[k]*tone);
        }
    }
    c.putImageData(art,0,0);
    winterRoof(c,[width*.27,height*.205,width*.44,height*.205,width*.43,height*.24,width*.59,height*.24,width*.59,height*.205,width*.73,height*.205,width*.93,height*.56,width*.07,height*.56]);
    canvasLights(c,width*.085,width*.915,height*.583,width*.055);
    texture.refresh();
    return key;
}

export function cottagePlot(scene:Scene,id:string,x:number,y:number,w:number,h:number,b:Rect,solid:Solid,edge:StreetEdge|undefined,colour:number,style?:HouseStyle) {
    const l=x-w/2,r=x+w/2,t=y-h/2,f=y+h/2;
    const west=edge==='west',east=edge==='east',north=edge==='north';
    const side=west||east;
    const hasDrive=w>=250 && h>=250 && edge!==undefined;
    const ink=0x594e43,stone=0xcbad7c,pale=0xe7cfa4;
    const seed=Array.from(id).reduce((v,c)=>Math.imul(v,31)+c.charCodeAt(0)|0,14637);
    const R=rand(seed);
    const layout=(seed>>>0)%3;
    const ground=scene.add.graphics().setName(id+'-plot').setData('houseId',id);
    ground.fillStyle(0x4b6345,.22).fillEllipse(b.x+13,b.y+18,b.w*1.1,b.h*.96);
    const driveWidth=102, cy=y+58, sideX=r-78;
    const drive = !hasDrive ? null
        : west ? {x:l-20,y:cy-driveWidth/2,w:b.x+40-l+20,h:driveWidth}
        : east ? {x:b.x-40,y:cy-driveWidth/2,w:r-b.x+60,h:driveWidth}
        : north ? {x:sideX-driveWidth/2,y:t-20,w:driveWidth,h:b.y-t+38}
        : {x:sideX-driveWidth/2,y:b.y+22,w:driveWidth,h:f-b.y+10};
    if (drive) {
        ground.fillStyle(0x93877a).fillRoundedRect(drive.x,drive.y,drive.w,drive.h,5);
        ground.fillStyle(0xb8a68e).fillRoundedRect(drive.x+3,drive.y+3,drive.w-6,drive.h-6,4);
    }
    if(drive) for(let i=0;i<42;i++){
        const xx=drive.x+8+R()*Math.max(0,drive.w-16), yy=drive.y+8+R()*Math.max(0,drive.h-16);
        ground.fillStyle(0x685d54,.23).fillEllipse(xx,yy,2+R()*7,1+R()*2);
    }
    const door=b.y+b.h/2, gateX=side?b.x-20:b.x-13;
    const stepping:{x:number;y:number}[]=[];
    for(let yy=door+9;yy<f-6;yy+=layout===1?14:17) {
        const progress=(yy-door)/Math.max(1,f-door), wobble=Math.sin(progress*Math.PI)*[0,-16,20][layout];
        const xx=b.x+(gateX-b.x)*progress+wobble;
        if(xx-16<l+4 || xx+16>r-4 || (drive && yy+8>drive.y && yy-7<drive.y+drive.h
            && xx+16>drive.x && xx-16<drive.x+drive.w)) continue;
        stepping.push({x:xx,y:yy});
        ground.fillStyle(0x6c634d,.45).fillRoundedRect(xx-13,yy+1,28,11,4);
        if(layout===2) {
            ground.fillStyle(pale).fillEllipse(xx,yy,28,13);
        } else {
            ground.fillStyle(pale).fillRoundedRect(xx-15,yy-2,29,10,layout===1?2:4);
        }
    }
    const free=(xx:number,yy:number,hx:number,hy:number)=> xx-hx>l+4 && xx+hx<r-4 && yy-hy>t+4 && yy+hy<f-4
        && !(Math.abs(xx-b.x)<b.w/2+hx && Math.abs(yy-b.y)<b.h/2+hy)
        && !(drive && xx+hx>drive.x && xx-hx<drive.x+drive.w && yy+hy>drive.y && yy-hy<drive.y+drive.h)
        && !stepping.some(p=>Math.abs(p.x-xx)<hx+16 && Math.abs(p.y-yy)<hy+8);
    const anchors=[[l+w*.18,t+h*.22],[r-w*.18,t+h*.22],[l+w*.20,f-h*.24],[r-w*.20,f-h*.24]];
    const used:number[][]=[];
    if(layout===2) {
        const hx=Math.min(29,w*.12), hy=Math.min(18,h*.095);
        const candidates=[...anchors];
        for(const yy of [.18,.30,.46,.60,.76,.87]) {
            for(const xx of [.17,.29,.41,.59,.71,.83]) candidates.push([l+w*xx,t+h*yy]);
        }
        const pond=candidates.find(([px,py])=>free(px,py,hx+4,hy+5));
        if(pond) {
            const [px,py]=pond;
            ground.setData('gardenPond',true);
            const shape=(scale:number,c:number,dy:number)=>{
                ground.fillStyle(c).beginPath();
                for(let z=0;z<12;z++){
                    const a=z*Math.PI/6, radius=1+.12*Math.sin(3*a)+.08*Math.cos(5*a);
                    const tx=px+hx*radius*scale*Math.cos(a), ty=py+dy+hy*radius*scale*Math.sin(a);
                    if(z===0) ground.moveTo(tx,ty); else ground.lineTo(tx,ty);
                }
                ground.closePath().fillPath();
            };
            shape(1.12,0x56704c,3);shape(1.02,0xb7aa83,0);shape(.88,0x3e8190,0);shape(.72,0x67a6a4,-2);
            ground.lineStyle(1.5,0xc9e1c7,.85).lineBetween(px-hx*.36,py-hy*.18,px+hx*.19,py-hy*.22);
            ground.lineStyle(1,0xc9e1c7,.67).lineBetween(px+hx*.14,py+hy*.30,px+hx*.49,py+hy*.23);
            used.push([px,py,hx+6,hy+7]);
        }
    }
    if(layout!==1) {
        const tree=anchors.slice().reverse().find(([tx,ty])=>free(tx,ty-7,19,25)
            && !used.some(([ux,uy,hw,hh])=>Math.abs(tx-ux)<hw+19 && Math.abs(ty-uy)<hh+25));
        if(tree) {
            const [tx,ty]=tree;
            ground.fillStyle(0x415846,.30).fillEllipse(tx+9,ty+10,33,13);
            ground.lineStyle(4,0x694c3c).lineBetween(tx,ty+10,tx,ty-11);
            ground.fillStyle(0x3d5a48).fillEllipse(tx,ty-11,32,31);
            ground.fillStyle(0x69865a).fillEllipse(tx-3,ty-14,26,25);
            ground.fillStyle(0x9baa6a,.82).fillEllipse(tx-7,ty-19,12,9);
            used.push([tx,ty-7,19,25]);
        }
    }
    const sw=Math.min(65,w*.16), br=Math.min(100,w*.23);
    const beds=layout===0
        ? [[b.x-b.w*.46,door+11,br],[r-w*.12,t+h*.18,sw]]
        : layout===1
        ? [[b.x-b.w*.46,door+11,br],[b.x+b.w*.25,door+13,br],
            [r-w*.12,t+h*.18,sw],[l+w*.12,t+h*.18,sw]]
        : [[l+w*.22,t+h*.23,sw],[l+w*.22,t+h*.38,sw],
            [r-w*.22,t+h*.23,sw],[r-w*.22,t+h*.38,sw]];
    for(const [index,[bx,by,bw]] of beds.entries()) {
        if(!free(bx,by-5,bw/2+6,22)
            || used.some(([ux,uy,hw,hh])=>Math.abs(bx-ux)<hw+bw/2+6 && Math.abs(by-5-uy)<hh+22)) continue;
        const kind=layout===2?3:((seed>>>index*5)%4+index)%4, size=Math.min(1,bw/76);
        const palette=[
            [0x395946,0x587446,0x8c9b58,0xd48d8e],
            [0x464d42,0x69734b,0xa6a264,0xcbb5dc],
            [0x3c5b52,0x577c68,0x9aae7a,0xe7bd79],
            [0x4e5738,0x798348,0xa8a955,0xe3c698]
        ][kind];
        ground.fillStyle(0x4c493f,.24).fillEllipse(bx+3,by+8,bw+12,28);
        ground.fillStyle(0x6b5b46,.70).fillEllipse(bx,by+3,bw*.91,22);
        ground.fillStyle(0x6b5b46,.56).fillEllipse(bx+bw*.24,by+2,bw*.44,18);
        const count=[3,5,4,6][kind];
        for(let i=0;i<count;i++){
            const xx=bx+(i/(count-1)-.5)*bw*.66+(R()-.5)*6;
            const foot=by+3+(R()-.5)*9, height=(kind===1?24+R()*9:kind===3?8+R()*9:12+R()*11)*size;
            const canopy=(kind===0?22:kind===1?12:kind===2?16:9)*size;
            ground.fillStyle(0x483d35,.22).fillEllipse(xx+4,foot+2,canopy+6,8);
            ground.fillStyle(palette[0]).fillEllipse(xx,foot-height*.48,canopy,height);
            ground.fillStyle(palette[1]).fillEllipse(xx-1.7,foot-height*.61,canopy*.8,height*.88);
            ground.fillStyle(palette[2],.9).fillEllipse(xx-2.5,foot-height*.78,canopy*.45,height*.22);
            if(kind!==0 && (i%2===0 || kind===3)){
                const flowerY=foot-height*.83;
                ground.fillStyle(palette[3]).fillCircle(xx-2,flowerY,2.7);
                ground.fillStyle(0xf4dfaa).fillCircle(xx-2,flowerY,1);
            }
        }
    }
    function wall(x1:number,y1:number,x2:number,y2:number) {
        const ww=Math.abs(x2-x1)+8,hh=Math.abs(y2-y1)+8;
        const drawn=scene.add.graphics().setName(id+'-stonewall').setData('houseId',id).setDepth(10+Math.max(y1,y2)/1000);
        const minX=Math.min(x1,x2),minY=Math.min(y1,y2);
        drawn.lineStyle(11,ink).lineBetween(x1,y1,x2,y2);
        drawn.lineStyle(10,stone).lineBetween(x1,y1-5,x2,y2-5);
        drawn.lineStyle(4,pale).lineBetween(x1,y1-9,x2,y2-9);
        const length=Math.hypot(x2-x1,y2-y1);
        for(let m=10;m<length;m+=17){
            const a=m/length,px=x1+(x2-x1)*a,py=y1+(y2-y1)*a;
            drawn.lineStyle(1,ink,.55).lineBetween(px-1,py-9,px+1,py+1);
        }
        solid(scene.add.rectangle(minX+Math.abs(x2-x1)/2,minY+Math.abs(y2-y1)/2,ww,hh).setVisible(false).setData('houseId',id));
    }
    // Garden walls are reserved for roomy plots with a connected drive. Small
    // cottages get an open garden rather than a vehicle-sized choke point.
    if(hasDrive) {
        if(west) { wall(l,t+12,l,cy-driveWidth/2); wall(l,cy+driveWidth/2,l,f); }
        if(east) { wall(r,t+12,r,cy-driveWidth/2); wall(r,cy+driveWidth/2,r,f); }
        if(!east) wall(r,t+10,r,f);
        if(!north && !side) {
            wall(l+10,f,sideX-driveWidth/2,f); wall(sideX+driveWidth/2,f,r,f);
        } else {
            wall(l,f,gateX-22,f); wall(gateX+22,f,r,f);
        }
    }
    const snowmanSpot=anchors.find(([px,py])=>free(px,py-8,20,25)
        && !used.some(([ux,uy,hw,hh])=>Math.abs(px-ux)<hw+20 && Math.abs(py-8-uy)<hh+25));
    if (snowmanSpot) {
        const [sx,sy]=snowmanSpot;
        snowman(scene,sx,sy,.9)?.setData('houseId',id).setDepth(10+sy/1000);
    }
    const artW=b.w*1.12, artH=b.w*.97/STREET_DEPTH;
    if (isPaintedHouseStyle(style)) {
        scene.add.image(b.x, door, paintedHouseTexture(scene, style, colour)).setOrigin(.5, .94)
            .setDisplaySize(artW, artH * houseArtHeightFactor(style)).setDepth(10 + door / 1000)
            .setName(id + '-' + style + '-sprite').setData('houseId', id);
        return b;
    }
    // A narrow return plane adds depth without rotating the map or changing
    // the cottage footprint. The painted face covers the return's near seam.
    const returnView=scene.add.graphics().setName(id+'-cottage-return').setDepth(10+door/1000-.0001).setData('houseId',id);
    const edgeX=b.x+artW*.397, outer=edgeX+artW*.065;
    const floor=door-artH*.006, eaves=door-artH*.357, lift=artH*.063;
    const shadedRoof=(((colour>>16)&255)*.62<<16) | (((colour>>8)&255)*.62<<8) | ((colour&255)*.62);
    for(const [points,paint] of [
        [[edgeX,eaves,outer,eaves-lift,outer,floor-lift,edgeX,floor],0xb28e5f],
        [[edgeX-artW*.025,eaves-artH*.02,outer+artW*.02,eaves-lift,outer-artW*.17,eaves-artH*.34,edgeX-artW*.15,eaves-artH*.37],shadedRoof]
    ] as const) {
        returnView.fillStyle(paint).lineStyle(Math.max(1,artW*.012),0x483338).beginPath().moveTo(points[0],points[1]);
        for(let i=2;i<points.length;i+=2)returnView.lineTo(points[i],points[i+1]);
        returnView.closePath().fillPath().strokePath();
    }
    for(const fraction of [.28,.54,.79]) {
        const y=eaves+(floor-eaves)*fraction;
        returnView.lineStyle(Math.max(1,artW*.006),0x745738,.7).lineBetween(edgeX,y,outer,y-lift);
    }
    scene.add.image(b.x,door,cottagePaintTexture(scene,colour)).setOrigin(.5,.94)
        .setDisplaySize(artW,artH).setDepth(10+door/1000)
        .setName(id+'-cottage-sprite').setData('houseId',id);
    return b;
}

type Ground = 'road'|'grass'|'sand'|'water';

export function drawStreetTerrain(scene:Scene,x:number,y:number,size:number,ground:Ground,col:number,row:number,bank?:number) {
    const variant=(col*7+row*3)%6;
    const key='terrain-'+season.id+'-'+ground+'-'+variant+(bank===undefined?'':('shore-'+bank));
    if(!scene.textures.exists(key)){
        const surface=scene.textures.createCanvas(key,size,size);
        if(!surface)return;
        const ctx=surface.getContext();
        const R=rand((variant+37)*61221);
        const colours = {road:['#'+COMIC_ASPHALT.toString(16),'#aca093','#443f45'],grass:season.grass ?? ['#8aa66a','#b6bf7b','#65864f'],
            sand:['#e8c78d','#f9e1ac','#c29b64'],water:['#469eaa','#91d3cb','#347783']}[ground];
        ctx.fillStyle=colours[0];ctx.fillRect(0,0,size,size);
        const marks={road:95,grass:75,sand:80,water:42}[ground];
        if (ground==='grass' && season.snow) {
            for(let i=0;i<13;i++) {
                const xx=R()*size, yy=R()*size;
                ctx.fillStyle=i%2?'#cfe2e7':'#edf6f7';
                ctx.beginPath();ctx.ellipse(xx,yy,12+R()*17,5+R()*10,0,0,Math.PI*2);ctx.fill();
            }
        }
        for(let i=0;i<marks;i++){
            const xx=5+R()*(size-10),yy=4+R()*(size-8),len=2+R()*(ground==='water'?26:7);
            ctx.globalAlpha=ground==='water'?.33:.29;
            ctx.fillStyle=colours[1+i%2];ctx.beginPath();
            ctx.ellipse(xx,yy,len/2,.45+R()*1.2,0,0,Math.PI*2);ctx.fill();
            if(ground==='grass' && !season.snow && i%5===0){
                ctx.globalAlpha=.44; ctx.strokeStyle=colours[2];ctx.lineWidth=1;
                ctx.beginPath();ctx.moveTo(xx-3,yy-4);ctx.lineTo(xx,yy);ctx.lineTo(xx+2,yy-5);ctx.stroke();
            }
        }
        if(bank!==undefined && ground==='water'){
            ctx.save();ctx.translate(size/2,size/2);ctx.rotate(bank*Math.PI/2);ctx.translate(-size/2,-size/2);
            ctx.globalAlpha=.9;
            for(let v=0;v<size;v+=2){
                const a=v*2*Math.PI/size;
                const depth=18+Math.sin(a*3)*4+Math.sin(a)*8;
                ctx.fillStyle='#82c1ba';ctx.fillRect(0,v,depth+2,2);
                ctx.fillStyle='#f8ebc9';ctx.fillRect(depth,v,3+R()*3,2);
            }
            ctx.restore();
        }
        surface.refresh();
    }
    scene.add.image(x,y,key).setName('terrain-'+ground);
}

export function drawStreetBuildSite(scene:Scene,x:number,y:number,w:number,h:number) {
    const R=rand(Math.round(x*13+y*3));
    const g=scene.add.graphics().setName('comic-site-earth');
    g.fillStyle(0x8f715b,.88).fillRoundedRect(x-w/2+6,y-h/2+8,w-12,h-14,24);
    g.fillStyle(0xb39674).fillRoundedRect(x-w/2+10,y-h/2+9,w-22,h-22,20);
    for(let i=0;i<126;i++) {
        const px=x-w/2+18+R()*(w-36),py=y-h/2+16+R()*(h-32);
        g.fillStyle(i%2?0x795544:0xd1b493,.4).fillEllipse(px,py,3+R()*11,1+R()*2);
    }
    for(const offset of [-28,-22,27,34]) {
        g.lineStyle(2,0x6b5141,.42).lineBetween(x+offset,y-55,x+offset,y+52);
    }
    g.fillStyle(0x8d775f).fillRect(x-39,y-43,78,62);
    g.lineStyle(7,0xc5b699).strokeRect(x-37,y-44,74,58);
    const formScale=Math.min(1,w/160,h/160), fx=x-6*formScale, fy=y-12*formScale;
    const poly=(pts:number[],paint:number,outline=0x665143)=>{
        g.fillStyle(paint).lineStyle(1.5,outline).beginPath().moveTo(pts[0],pts[1]);
        for(let i=2;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]);
        g.closePath().fillPath().strokePath();
    };
    const point=(pts:number[])=>pts.map((v,i)=>(i%2===0?fx:fy)+v*formScale);
    g.fillStyle(0x523f38,.27).fillEllipse(fx+10,fy+26,97*formScale,45*formScale);
    poly(point([-42,2,21,18,44,2,44,13,21,30,-42,13]),0x7c6759);
    poly(point([-42,2,-20,-15,44,2,21,18]),0xd8c39b);
    poly(point([-31,2,-17,-9,32,3,20,12]),0x79634f);
    for(const offset of [-27,-9,9]){
        const xx=fx+offset*formScale, yy=fy+14*formScale+(offset+27)*formScale*.25;
        g.lineStyle(1.3,0xa88e75).lineBetween(xx,yy,xx,yy+5*formScale);
    }
    for(let i=0;i<3;i++){
        const xx=x+26+i*7,yy=y+33-i*4;
        g.fillStyle(0x5c4538,.34).fillEllipse(xx+16,yy+9,38,11);
        poly([xx,yy,xx+27,yy,xx+27,yy+8,xx,yy+8],0x93623f);
        poly([xx+27,yy,xx+34,yy-5,xx+34,yy+3,xx+27,yy+8],0x775138);
        poly([xx,yy,xx+7,yy-5,xx+34,yy-5,xx+27,yy],0xcba065);
        g.lineStyle(1,0xead09b,.7).lineBetween(xx+7,yy-2,xx+24,yy-2);
    }
    g.lineStyle(2,0xf0d3a2).lineBetween(x-53,y+46,x+40,y+46);
    for(const sx of [-53,40]){
        g.lineStyle(4,0x634939).lineBetween(x+sx,y+48,x+sx,y+26);
        g.fillStyle(0xdeb777).fillCircle(x+sx,y+26,3);
    }
}
