import type { GameObjects } from 'phaser';

type Point=[number,number];
type G=GameObjects.Graphics;
type TrayOrder={
    portions:number;
    chipsColour:number;
    fish:'cod'|'haddock'|'sausage'|null;
    sauce:number|null;
    salt:boolean;
};

const INK=0x47393d;
const FOAM=0xfff6db;
const chipPositions:[number,number,number,number][]=[
    [-114,-50,-.35,56],[-78,-55,.45,53],[-49,-52,.04,57],[-24,-40,-.65,61],
    [-90,-27,-.12,50],[-59,-22,.65,54],[-124,-20,.6,48],
    [-111,-73,.72,49],[-62,-76,-.55,45],[-35,-43,.76,52],[-10,-66,.13,56],
    [-84,-3,-.7,56],[-131,-41,-.86,46],[-53,-12,-.27,60],
    [-116,-87,-.47,43],[-81,-89,.26,48],[-42,-90,.47,47],[-16,-84,-.51,50],
    [-101,-7,.6,47],[-63,-36,.47,58],[-32,-13,.1,49]
];

function path(g:G,points:Point[],paint:number,outline=0,alpha=1) {
    g.fillStyle(paint,alpha).lineStyle(outline,INK).beginPath().moveTo(...points[0]);
    for(const p of points.slice(1))g.lineTo(...p);
    g.closePath().fillPath();
    if(outline)g.strokePath();
}

function foamTray(g:G,x:number,y:number) {
    // Thick foam body, rolled lip and recessed inset, all at one angle.
    g.fillStyle(0x3c534c,.24).fillRoundedRect(x-177,y-99,374,234,48);
    g.fillStyle(0xb9b4a4).fillRoundedRect(x-191,y-112,382,238,44);
    g.lineStyle(4,INK).strokeRoundedRect(x-191,y-112,382,238,44);
    g.fillStyle(FOAM).fillRoundedRect(x-196,y-126,392,225,45);
    g.lineStyle(3.5,INK).strokeRoundedRect(x-196,y-126,392,225,45);
    g.fillStyle(0xcac3ad).fillRoundedRect(x-173,y-107,346,184,33);
    g.fillStyle(0xe8dfc5).fillRoundedRect(x-164,y-96,328,168,29);
    g.fillStyle(0xf7eccf).fillRoundedRect(x-155,y-88,310,154,25);
    g.lineStyle(2,0xa99c83,.54).strokeRoundedRect(x-173,y-107,346,184,33);
    g.lineStyle(2,0xffffff,.85).strokeRoundedRect(x-187,y-118,374,208,36);
    // Small ribs and speckles make the off-white rim read as foam, not china.
    g.lineStyle(2,0x8e8877,.44);
    for(let d=-120;d<=120;d+=20)g.lineBetween(x+d,y+104,x+d-4,y+114);
    for(let i=0;i<36;i++){
        const xx=x-142+(i*47)%284;
        g.fillStyle(i%2===0?0xcbbfa6:0xffffff,.54).fillCircle(xx,y+(i%3===0?83:-113)+(i*7)%6,1.4);
    }
}

function chip(g:G,x:number,y:number,angle:number,length:number,base:number) {
    const c=Math.cos(angle),s=Math.sin(angle),w=7.5,v=length*.5;
    const p=(u:number,v:number):Point=>[x+u*c-v*s,y+u*s+v*c];
    path(g,[p(-w,-v+4),p(w-2,-v),p(w+1,v-4),p(w-3,v),p(-w+2,v-2)],
        base,1.8);
    path(g,[p(w-2,-v),p(w+1,v-4),p(w-3,v),p(w-6,-v+2)],0xc18b3e);
    const a=p(-w+4,-v+7), b=p(-w+6,v-8);
    g.lineStyle(2,0xffe5a1,.87).lineBetween(...a,...b);
}

function battered(g:G,x:number,y:number,kind:NonNullable<TrayOrder['fish']>) {
    if(kind==='sausage'){
        g.fillStyle(0x6e4939,.24).fillEllipse(x+8,y+13,211,50);
        g.fillStyle(0x8b4c35).fillRoundedRect(x-105,y-18,210,45,23);
        g.lineStyle(3,INK).strokeRoundedRect(x-105,y-18,210,45,23);
        g.fillStyle(0xac6541).fillRoundedRect(x-97,y-13,195,30,19);
        g.lineStyle(2,0xd89158);
        for(let d=-74;d<=70;d+=26)g.lineBetween(x+d,y-9,x+d+10,y+8);
        return;
    }
    const outline:Point[]=kind==='haddock'
        ? [[-128,-5],[-115,-19],[-94,-26],[-70,-29],[-50,-35],[-22,-30],[2,-36],[28,-27],[51,-28],[78,-18],[105,-16],[125,-4],[111,12],[84,19],[57,25],[25,27],[-2,23],[-25,29],[-60,23],[-85,17],[-114,14]]
        : [[-129,-8],[-114,-21],[-93,-22],[-68,-33],[-38,-29],[-16,-34],[10,-26],[34,-28],[61,-17],[89,-16],[123,-4],[118,10],[96,16],[82,25],[49,21],[28,28],[1,24],[-29,29],[-61,24],[-83,16],[-112,15]];
    const place=(dx:number,dy:number):Point[]=>outline.map(([a,b])=>[x+a+dx,y+b+dy]);
    g.fillStyle(0x624439,.23).fillEllipse(x+7,y+15,248,56);
    path(g,place(0,5),0xaa642d,2.5);
    path(g,place(0,0),kind==='haddock'?0xdfa94d:0xedb95c,2.2);
    for(let i=0;i<43;i++){
        const xx=x-105+(i*47)%210, yy=y-14+(i*19)%32;
        g.fillStyle(i%3===0?0xa36b38:0xf8d788,.75).fillEllipse(xx,yy,i%4+2,1.8+i%3);
    }
}

function ramekin(g:G,x:number,y:number,colour:number) {
    g.fillStyle(0x654e48,.24).fillEllipse(x+5,y+11,87,48);
    g.fillStyle(0xc7b69e).fillEllipse(x,y+8,82,52);
    g.lineStyle(2.5,INK).strokeEllipse(x,y+8,82,52);
    g.fillStyle(FOAM).fillEllipse(x,y,84,51);
    g.lineStyle(2,INK).strokeEllipse(x,y,84,51);
    g.fillStyle(colour).fillEllipse(x,y+2,65,34);
    g.lineStyle(1.6,0xffedd0,.6).lineBetween(x-23,y-1,x-7,y-7);
}

/** The display is compositional. Each selected item can be seen on its own. */
export function drawChippyTray(g:G,x:number,y:number,order:TrayOrder) {
    g.clear();
    foamTray(g,x,y);
    for(const [dx,dy,a,l] of chipPositions.slice(0,Math.min(3,order.portions)*7)) {
        chip(g,x+dx,y+dy+15,a,l,order.chipsColour);
    }
    if(order.fish)battered(g,x,y+40,order.fish);
    if(order.sauce!==null)ramekin(g,x+105,y-42,order.sauce);
    if(order.salt && (order.portions>0||order.fish)){
        for(let i=0;i<13;i++){
            const xx=order.portions?x-119+(i*27)%95:x-80+(i*31)%162;
            const yy=order.portions?y-41+(i*17)%30:y+32+(i*11)%19;
            g.fillStyle(0xfff8ea,.9).fillCircle(xx,yy,1.65);
        }
    }
}
