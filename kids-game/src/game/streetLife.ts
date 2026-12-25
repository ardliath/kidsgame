import { season } from './seasonalTheme';
import * as Phaser from 'phaser';
import { createIndoorWalker } from './indoorWalker';
import { STREET_DEPTH } from './comicStreet';

type Walk = readonly [from:number, to:number, y:number, speed:number, shirt:number];
type DogWalk = readonly [from:number, to:number, y:number, speed:number];
type TownLife = { people: readonly Walk[]; dog?: DogWalk };

const life: Record<string,TownLife> = {
    'home-town': { people: [
        [858,1280,594,42,0xa65b52],[1060,1560,806,35,0x567b68],
        [650,944,1792,33,0x82658d],[1830,2130,1393,45,0xb78750]
    ], dog: [870,1195,572,49] },
    'hill-town': { people: [
        [814,1508,394,42,0xa77958],[826,1170,611,36,0x69889a],[934,1418,1793,34,0x82658d]
    ] },
    'beach-town': { people: [
        [1230,1550,793,36,0x9d645d],[1290,1627,1609,38,0x547d70],[858,1120,1406,42,0xb78750]
    ], dog: [1310,1525,1631,45] },
    'cove-town': { people: [
        [1030,1450,793,38,0x697897],[1015,1470,1609,38,0xa16b59],[254,537,791,32,0xb78750]
    ] },
    'orchard-town': { people: [
        [680,1480,393,36,0x65845a],[918,1460,1594,41,0xa65b52],[678,1106,1805,32,0x69889a]
    ] },
};

// Body depth tracks the feet while its world shadow stays on the street.
export type StreetActor = { tick:(delta:number)=>void };
const ink=0x403641;

function patrol (from:number,to:number,speed:number,offset:number) {
    const walk=(to-from)/speed;
    let timer=walk*offset;
    return (dt:number)=>{
        timer=(timer+dt)%(2*walk+.76);
        if(timer<walk) return {x:from+timer*speed,dir:1,moving:true};
        if(timer<walk+.38) return {x:to,dir:1,moving:false};
        if(timer<2*walk+.38) return {x:to-(timer-walk-.38)*speed,dir:-1,moving:true};
        return {x:from,dir:-1,moving:false};
    };
}

function streetPerson (scene:Phaser.Scene, route:Walk, i:number):StreetActor {
    const [from,to,y,speed,shirt]=route;
    const motion=patrol(from,to,speed,[.31,1.62,.54,1.23][i]);
    const scale=[.39,.43,.37,.41][i];
    const strideLength=[53,58,48,55][i];
    const shadow=scene.add.ellipse(from,y+4,82*scale,38*scale,0x3b4752,.33).setDepth(3);
    const walker=createIndoorWalker(scene,from,y,shirt);
    const body=walker.body.setName('street-walker').setScale(scale,scale/STREET_DEPTH).setDepth(10+y/1000);
    let lastX=motion(0).x;
    let stride=i*11;
    const tick=(dt:number)=>{
        const m=motion(dt);
        body.x=m.x;
        shadow.x=m.x+5;
        stride=(stride+Math.abs(m.x-lastX))%strideLength;
        lastX=m.x;
        if(walker.sprite) {
            walker.sprite.setFlipX(m.dir<0);
            const frame=m.moving?String(1+Math.floor(stride*8/strideLength)):'0';
            if(walker.sprite.frame.name!==frame) walker.sprite.setFrame(frame);
        }else if(walker.fallbackLegs){
            const swing=m.moving?Math.sin(stride*Math.PI*2/strideLength)*14:0;
            walker.fallbackLegs[0].x=-8+swing;
            walker.fallbackLegs[1].x=8-swing;
        }
    };
    tick(0);
    return {tick};
}

function streetDog (scene:Phaser.Scene, route:DogWalk):StreetActor {
    const [from,to,y,speed]=route;
    const motion=patrol(from,to,speed,.48);
    const shadow=scene.add.ellipse(from,y+4,38,14,0x3b4752,.29).setDepth(3);
    const legs=scene.add.graphics();
    const dog=scene.add.graphics();
    dog.lineStyle(3,ink).lineBetween(-13,-13,-24,-21);
    dog.fillStyle(ink).fillEllipse(-3,-12,32,19).fillEllipse(12,-20,19,18).fillEllipse(19,-17,12,9);
    dog.fillStyle(0xb78460).fillEllipse(-3,-12,28,15).fillEllipse(12,-20,15,14);
    dog.fillStyle(0xe5c397).fillEllipse(19,-17,8,6).fillEllipse(-5,-15,13,9);
    dog.fillStyle(0x765048).fillEllipse(8,-22,7,13);
    dog.fillStyle(0xb5524e).fillRoundedRect(6,-15,6,9,2);
    dog.fillStyle(ink).fillCircle(15,-21,1.5).fillCircle(22,-18,2);
    const body=scene.add.container(from,y,[legs,dog]).setName('street-dog').setDepth(10+y/1000);
    let stride=0,lastX=motion(0).x;
    const tick=(dt:number)=>{
        const m=motion(dt);
        body.setPosition(m.x,y).setScale(m.dir,1/STREET_DEPTH);
        shadow.x=m.x+4;
        stride=(stride+Math.abs(m.x-lastX))%25;
        lastX=m.x;
        const swing=m.moving?Math.sin(stride*Math.PI*2/25)*5:0;
        legs.clear();
        [-12,-6,4,10].forEach((x,j)=>{
            legs.lineStyle(j%2?4:3,j%2?ink:0x725653).lineBetween(x,-10,x+(j%2?1:-1)*swing,-1);
        });
    };
    tick(0);
    return {tick};
}

function streetSanta (scene:Phaser.Scene, route:Walk):StreetActor {
    const [from,to,y,speed]=route;
    const motion=patrol(from,to,speed*.78,.37);
    const scale=.51;
    const shadow=scene.add.ellipse(from,y+4,44,19,0x3b4752,.27).setDepth(3);
    const legs=scene.add.graphics();
    const coat=scene.add.graphics();
    const dark=0x3f3037,red=0xc94542,white=0xfff5e1;
    coat.fillStyle(0x9e7550).fillEllipse(-25,-70,41,57);
    coat.lineStyle(3,dark).strokeEllipse(-25,-70,41,57);
    coat.fillStyle(0xc49d66).fillEllipse(-30,-80,19,24);
    coat.fillStyle(red).fillEllipse(0,-52,55,66);
    coat.lineStyle(3,dark).strokeEllipse(0,-52,55,66);
    coat.fillStyle(white).fillRoundedRect(-24,-28,48,10,4).fillRoundedRect(-3,-81,8,50,3);
    coat.fillStyle(dark).fillRoundedRect(-26,-48,52,10,3);
    coat.fillStyle(0xffd26b).fillRoundedRect(-4,-49,13,12,2);
    coat.fillStyle(dark).fillRect(0,-46,5,6);
    coat.lineStyle(14,dark).lineBetween(16,-72,27,-48);
    coat.lineStyle(10,red).lineBetween(16,-72,27,-48);
    coat.fillStyle(white).fillCircle(27,-48,7);
    coat.fillStyle(0xf2c59a).fillCircle(28,-44,5);
    coat.fillStyle(0xffd1a4).fillCircle(4,-94,19);
    coat.lineStyle(2.5,dark).strokeCircle(4,-94,19);
    coat.fillStyle(white).fillEllipse(7,-83,34,26).fillCircle(-6,-91,8).fillCircle(18,-91,8);
    coat.fillStyle(0xffd1a4).fillCircle(19,-94,5);
    coat.fillStyle(dark).fillCircle(10,-100,2).fillCircle(20,-90,1);
    const hat=[[-16,-106],[-11,-127],[13,-132],[25,-112],[19,-106]].map(([x,y])=>new Phaser.Math.Vector2(x,y));
    coat.fillStyle(red).fillPoints(hat,true);
    coat.lineStyle(2.5,dark).strokePoints(hat,true);
    coat.fillStyle(white).fillRoundedRect(-16,-113,40,10,4).fillCircle(-11,-127,7);
    const body=scene.add.container(from,y,[legs,coat]).setName('street-santa').setDepth(10+y/1000);
    let stride=0,lastX=motion(0).x;
    const tick=(dt:number)=>{
        const m=motion(dt);
        body.setPosition(m.x,y).setScale(m.dir*scale,scale/STREET_DEPTH);
        shadow.x=m.x+3;
        stride=(stride+Math.abs(m.x-lastX))%38;
        lastX=m.x;
        const swing=m.moving ? Math.sin(stride*Math.PI*2/38)*10 : 0;
        legs.clear();
        for (const [x,dx] of [[-10,swing],[10,-swing]]) {
            legs.lineStyle(13,dark).lineBetween(x,-28,x+dx,-5);
            legs.lineStyle(9,red).lineBetween(x,-28,x+dx,-13);
            legs.fillStyle(dark).fillRoundedRect(x+dx-7,-9,16,9,3);
        }
    };
    tick(0);
    return {tick};
}

export function streetLife (scene:Phaser.Scene,mapId:string):StreetActor[] {
    const plan=life[mapId];
    if(!plan) return [];
    const actors=plan.people.map((route,i)=>season.decorations==='winter' && i===(mapId==='home-town'?2:0)
        ? streetSanta(scene,route) : streetPerson(scene,route,i));
    if(plan.dog) actors.push(streetDog(scene,plan.dog));
    return actors;
}
