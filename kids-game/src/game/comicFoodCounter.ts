import type { Scene } from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './layout';

export function drawComicFoodCounter (scene: Scene, cafe: boolean)
{
    const ink = 0x252032;
    const paper = cafe ? 0xffefcb : 0xeaf1dc;
    const mist = cafe ? 0xf4dcb0 : 0xd2e6dc;
    const wood = cafe ? 0x936453 : 0x387883;
    const accent = cafe ? 0x5c9285 : 0x5e9ca8;
    const g = scene.add.graphics().setName(cafe ? 'seaside-comic-cafe-room' : 'seaside-comic-chippy-room');
    const tile = (x: number, y: number, w: number, h: number, colour: number, line = 0) => {
        g.fillStyle(colour).fillRect(x, y, w, h);
        if (line) g.lineStyle(line, ink).strokeRect(x, y, w, h);
    };
    tile(0, 0, GAME_WIDTH, GAME_HEIGHT, ink);
    tile(12, 12, GAME_WIDTH - 24, 748, paper, 4);
    tile(16, 101, GAME_WIDTH - 32, 19, cafe ? 0x916557 : 0x508390, 3);
    for (let x = 16; x < GAME_WIDTH - 16; x += 28)
    {
        tile(x, 120, 14, 12, cafe ? 0xb87667 : 0x6ea3a5);
    }
    for (let x = 37; x < GAME_WIDTH - 18; x += 42)
    {
        for (let y = 151; y < 745; y += 31)
        {
            g.fillStyle(mist).fillCircle(x + (y % 3) * 4, y, 1.4);
        }
    }

    // Left preparation bay, behind the cup or chip cone. Low-contrast glazing
    // keeps the live food in front as the most readable shape.
    const x = 100, y = 177, w = 440, h = 493;
    g.fillStyle(mist).fillRoundedRect(x, y, w, h, 14);
    g.lineStyle(3, cafe ? 0xc8a679 : 0x9fbdb3).strokeRoundedRect(x, y, w, h, 14);
    tile(x + 10, y + h - 44, w - 20, 16, cafe ? 0xc99d78 : 0xa9c7bc);
    if (cafe)
    {
        for (const k of [0, 1, 2])
        {
            const lx = 164 + k * 147;
            g.lineStyle(2, 0xbb9670).lineBetween(lx, 180, lx, 209);
            g.fillStyle(0xc68e68).fillEllipse(lx, 216, 45, 15);
            g.fillStyle(0xfff1b5).fillEllipse(lx, 221, 32, 8);
        }
    }
    else
    {
        // Glazed tile lines keep their spacing and recede behind the cone.
        for (let yy = 213; yy < 617; yy += 48)
        {
            g.lineStyle(1.5, 0xb0cbc0).lineBetween(112, yy, 529, yy);
            for (let xx = 130 + (yy % 4) * 13; xx < 525; xx += 73)
            {
                g.lineBetween(xx, yy, xx, yy + 48);
            }
        }
    }

    tile(12, 761, GAME_WIDTH - 24, 188, wood, 5);
    for (let xx = 35; xx < GAME_WIDTH - 30; xx += cafe ? 105 : 128)
    {
        g.lineStyle(3, ink, 0.4).lineBetween(xx, 779, xx, 947);
        g.lineStyle(2, 0xffefc5, 0.22).lineBetween(xx + 7, 788, xx + 7, 940);
    }
    tile(9, 749, GAME_WIDTH - 18, 20, accent, 4);
    tile(13, 749, GAME_WIDTH - 26, 4, 0xe6c591);
    return g;
}

export function drawCounterChoice(scene:Scene,x:number,y:number,group:string,id:string,colour:number) {
    const g=scene.add.graphics().setName('comic-counter-choice-'+id).setPosition(x,y);
    const ink=0x3f3138,cream=0xffebc4;
    g.fillStyle(0x98b6aa).fillCircle(0,2,39);
    g.lineStyle(3,ink).strokeCircle(0,2,39);
    g.fillStyle(0xdbe2c7,.68).fillCircle(-1,-1,33);
    const rounded=(x:number,y:number,w:number,h:number,r:number,c:number)=>{
        g.fillStyle(c).fillRoundedRect(x,y,w,h,r);
        g.lineStyle(2,ink).strokeRoundedRect(x,y,w,h,r);
    };
    const chips=()=>{
        for(const [xx,yy,a] of [[-15,-6,-.30],[-8,-3,.20],[0,-9,-.13],[8,-3,.28],[15,-1,.4]]){
            g.lineStyle(8,0xb37737).lineBetween(xx,yy-10,xx+Math.sin(a)*16,yy+12);
            g.lineStyle(5,0xefb854).lineBetween(xx-1,yy-10,xx+Math.sin(a)*16-1,yy+10);
        }
        rounded(-17,6,34,17,4,0xd26e62);
        g.lineStyle(1.4,cream).lineBetween(-12,11,12,11);
    };
    if(group==='chips'||id==='plain')chips();
    else if(group==='espresso'||(group==='milk'&&id==='black')) {
        g.fillStyle(cream).fillEllipse(0,15,54,15);
        g.lineStyle(2,ink).strokeEllipse(0,15,54,15);
        g.lineStyle(4,ink).strokeEllipse(18,0,15,16);
        rounded(-18,-12,34,27,8,cream);
        g.fillStyle(colour).fillEllipse(-1,-9,29,10);
        g.lineStyle(1.5,0xd4aa78).strokeEllipse(-1,-9,21,6);
        g.lineStyle(2,cream,.95).lineBetween(-8,-17,-6,-25).lineBetween(4,-17,6,-24);
    } else if(group==='milk'||group==='syrup') {
        const bottle=group==='syrup';
        rounded(bottle?-10:-13,-15,bottle?20:26,39,6,colour);
        rounded(-7,-23,14,9,3,ink);
        rounded(-10,0,20,14,3,cream);
        g.fillStyle(colour).fillCircle(0,7,3);
        g.lineStyle(1.5,0xfff7da,.85).lineBetween(bottle?-6:-9,-8,bottle?-6:-9,-2);
    } else if(group==='fish') {
        if(id==='sausage') {
            rounded(-21,-8,42,19,10,colour);
            g.lineStyle(1.7,cream,.74).lineBetween(-10,-4,-6,3).lineBetween(0,-4,4,3).lineBetween(9,-4,13,3);
        } else {
            g.fillStyle(colour).lineStyle(2.1,ink).beginPath().moveTo(-24,1).lineTo(-16,-9)
              .lineTo(3,-13).lineTo(20,-8).lineTo(24,2).lineTo(11,12).lineTo(-9,14).lineTo(-22,8).closePath().fillPath().strokePath();
            for(const [xx,yy] of [[-14,1],[-8,-5],[-2,6],[5,-6],[12,3],[2,1]])g.fillStyle(0xb47742).fillCircle(xx,yy,1.5);
        }
    } else if(group==='sauce') {
        g.fillStyle(cream).fillEllipse(0,6,54,24);
        g.lineStyle(2,ink).strokeEllipse(0,6,54,24);
        g.fillStyle(colour).fillEllipse(0,3,43,15);
        g.lineStyle(1.4,cream,.8).lineBetween(-10,0,6,-2);
    } else {
        rounded(-20,7,40,12,6,cream);
        for(const [yy,w] of [[7,32],[0,25],[-7,16],[-15,9]]){
            g.fillStyle(colour).fillEllipse(0,yy,w,14);
            g.lineStyle(1.7,ink).strokeEllipse(0,yy,w,14);
        }
        if(id==='sprinkles')for(const [xx,yy] of [[-10,4],[9,7],[-3,-9],[5,-3]]){
            g.lineStyle(2,0xf6d76c).lineBetween(xx,yy,xx+4,yy-2);
        }
    }
}
