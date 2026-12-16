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

function cottagePaintTexture(scene:Scene, colour:number) {
    const key='seaside-cottage-'+(colour&0xffffff).toString(16).padStart(6,'0');
    if(scene.textures.exists(key)) return key;

    const source=scene.textures.get('seaside-cottage').getSourceImage() as HTMLImageElement;
    const width=source.width,height=source.height;
    const texture=scene.textures.createCanvas(key,width,height);
    if(!texture) return 'seaside-cottage';

    const c=texture.getContext();
    c.drawImage(source,0,0);
    const art=c.getImageData(0,0,width,height);
    const target=[(colour>>16)&255,(colour>>8)&255,colour&255];
    // Paint only the terracotta tiles. Keep the sandstone, linework,
    // chimney, window glass, door, and the source texture's alpha untouched.
    for(let y=Math.floor(height*.17);y<height*.565;y++){
        for(let x=0;x<width;x++){
            const i=(y*width+x)*4;
            const [r,g,b]=[art.data[i],art.data[i+1],art.data[i+2]];
            if(art.data[i+3]===0 || r<80 || r-g<28 || g-b<12)continue;
            const tone=(.35*r+.55*g+.10*b)/152;
            for(let k=0;k<3;k++)art.data[i+k]=Math.min(255,target[k]*tone);
        }
    }
    c.putImageData(art,0,0);
    texture.refresh();
    return key;
}

export function cottagePlot(scene:Scene,id:string,x:number,y:number,w:number,h:number,b:Rect,solid:Solid,edge:StreetEdge|undefined,colour:number) {
    const l=x-w/2,r=x+w/2,t=y-h/2,f=y+h/2;
    const west=edge==='west',east=edge==='east',north=edge==='north';
    const side=west||east;
    const hasDrive=w>=250 && h>=250 && edge!==undefined;
    const ink=0x594e43,stone=0xcbad7c,pale=0xe7cfa4,grass=0x82a760;
    const ground=scene.add.graphics().setName(id+'-plot').setData('houseId',id);
    ground.fillStyle(grass,.94).fillRoundedRect(l+6,t+5,w-12,h-8,14);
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
    const seed=Array.from(id).reduce((v,c)=>Math.imul(v,31)+c.charCodeAt(0)|0,14637);
    const R=rand(seed);
    for(let i=0;i<145;i++){
        const xx=l+12+R()*(w-24), yy=t+12+R()*(h-24);
        const onDrive=drive && xx>drive.x&&xx<drive.x+drive.w&&yy>drive.y&&yy<drive.y+drive.h;
        ground.fillStyle(onDrive?0x685d54:(i%2?0x506e46:0xc5bf74),onDrive?.23:.35)
            .fillEllipse(xx,yy,2+R()*8,1+R()*2.5);
    }
    // A separate stepping-stone path from the garden gate to the front door.
    const door=b.y+b.h/2, gateX=side?b.x-20:b.x-13;
    for(let yy=door+9;yy<f-3;yy+=16) {
        if(drive && yy>drive.y && yy<drive.y+drive.h && b.x>drive.x && b.x<drive.x+drive.w) continue;
        const xx=b.x+(gateX-b.x)*(yy-door)/Math.max(1,f-door);
        ground.fillStyle(0x6c634d,.5).fillRoundedRect(xx-15,yy,30,12,4);
        ground.fillStyle(pale).fillRoundedRect(xx-16,yy-2,30,10,4);
    }
    const beds=[[b.x-b.w*.46,door+11,Math.min(100,w*.23)],[b.x+b.w*.22,door+13,Math.min(84,w*.22)],
        [r-w*.11,t+h*.16,Math.min(65,w*.18)],[l+w*.11,t+h*.16,Math.min(62,w*.18)]];
    for(const [bx,by,bw] of beds) {
        ground.fillStyle(0x625545,.6).fillEllipse(bx,by,bw,28);
        for(let i=0;i<22;i++){
            const a=R()*Math.PI*2,d=Math.sqrt(R());
            const xx=bx+Math.cos(a)*bw*.46*d, yy=by+Math.sin(a)*11*d;
            ground.fillStyle(i%3?0x4b6c46:0x6e863f).fillCircle(xx,yy,4+R()*3);
            if(i%3===0) ground.fillStyle(i%2?0xc96d71:0xf1cd90).fillCircle(xx,yy-2,2.5+R()*2);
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
    const artW=b.w*1.12, artH=b.w*.97/STREET_DEPTH;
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
    const key='terrain-'+ground+'-'+variant+(bank===undefined?'':('shore-'+bank));
    if(!scene.textures.exists(key)){
        const surface=scene.textures.createCanvas(key,size,size);
        if(!surface)return;
        const ctx=surface.getContext();
        const R=rand((variant+37)*61221);
        const colours = {road:['#'+COMIC_ASPHALT.toString(16),'#aca093','#443f45'],grass:['#8aa66a','#b6bf7b','#65864f'],
            sand:['#e8c78d','#f9e1ac','#c29b64'],water:['#469eaa','#91d3cb','#347783']}[ground];
        ctx.fillStyle=colours[0];ctx.fillRect(0,0,size,size);
        const marks={road:95,grass:75,sand:80,water:42}[ground];
        for(let i=0;i<marks;i++){
            const xx=5+R()*(size-10),yy=4+R()*(size-8),len=2+R()*(ground==='water'?26:7);
            ctx.globalAlpha=ground==='water'?.33:.29;
            ctx.fillStyle=colours[1+i%2];ctx.beginPath();
            ctx.ellipse(xx,yy,len/2,.45+R()*1.2,0,0,Math.PI*2);ctx.fill();
            if(ground==='grass' && i%5===0){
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
    for(let i=0;i<3;i++){
        const xx=x+35+i*9,yy=y+30-i*3;
        g.fillStyle(0x835439).fillRect(xx,yy,28,10);
        g.fillStyle(0xca9d59).fillRect(xx,yy-3,28,7);
    }
    g.lineStyle(2,0xf0d3a2).lineBetween(x-53,y+46,x+40,y+46);
    for(const sx of [-53,40]){
        g.lineStyle(4,0x634939).lineBetween(x+sx,y+48,x+sx,y+26);
        g.fillStyle(0xdeb777).fillCircle(x+sx,y+26,3);
    }
}
