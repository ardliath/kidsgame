import type { Scene } from 'phaser';
import { comicGroceryIcon } from './comicGroceries';
import { drawFoodIcon, foodColour } from './recipes';

export function drawComicCookingFood(scene:Scene,icon:string,colourName:string,ingredient?:string) {
    if(ingredient) {
        const stock=comicGroceryIcon(scene,ingredient);
        if(stock)return stock;
    }
    const known=['toast','bread','bowl','glass','carton','jug','croissant','pasta'];
    if(!known.includes(icon))return drawFoodIcon(scene,icon,colourName);

    const g=scene.add.graphics().setName('comic-kitchen-food-'+icon);
    const ink=0x47363b, ivory=0xf7e6bd, body=foodColour(colourName);
    const soft=(colour:number,x:number,y:number,w:number,h:number,r=4)=>{
        g.fillStyle(colour).fillRoundedRect(x,y,w,h,r);
        g.lineStyle(2.2,ink).strokeRoundedRect(x,y,w,h,r);
    };

    if(icon==='bread'||icon==='toast'){
        g.fillStyle(icon==='toast'?0xb97438:0xd5a26d).lineStyle(2.4,ink)
          .beginPath().moveTo(-19,23).lineTo(-20,-8).lineTo(-24,-15).lineTo(-23,-21).lineTo(-17,-27)
          .lineTo(-8,-30).lineTo(8,-30).lineTo(18,-27).lineTo(24,-21).lineTo(25,-15).lineTo(20,-8)
          .lineTo(19,23).closePath().fillPath().strokePath();
        g.fillStyle(icon==='toast'?0xe1b777:ivory).fillRoundedRect(-14,-20,28,37,8);
        for(const [x,y] of [[-7,-10],[6,-13],[-10,5],[0,11],[7,1]])g.fillStyle(0xa86540,.68).fillCircle(x,y,1.3);
    } else if(icon==='bowl'){
        g.fillStyle(0xd1ddd3).fillEllipse(0,9,59,27);
        g.lineStyle(2.3,ink).strokeEllipse(0,9,59,27);
        g.fillStyle(ivory).fillEllipse(0,0,58,18);
        g.lineStyle(2.2,ink).strokeEllipse(0,0,58,18);
        g.fillStyle(body).fillEllipse(0,0,46,13);
        for(let j=0;j<7;j++){
            const x=-17+j*5,y=(j%2)*5-2;
            g.lineStyle(1.1,0xfeebaf,.84).beginPath().moveTo(x,y).lineTo(x+2,y+3).lineTo(x+5,y+1).strokePath();
        }
    } else if(icon==='glass'||icon==='jug'){
        if(icon==='jug'){g.lineStyle(4,ink).strokeRoundedRect(-29,-8,17,27,7);}
        const w=icon==='glass'?17:22;
        g.fillStyle(0xcfe7de,.88).lineStyle(2.2,ink).beginPath().moveTo(-w,-23)
          .lineTo(w,-23).lineTo(w-4,21).lineTo(-w+4,21).closePath().fillPath().strokePath();
        g.fillStyle(body,.92).fillRoundedRect(-w+4,-7,w*2-8,25,3);
        g.fillStyle(0xffffff,.65).fillRoundedRect(-w+6,-16,3,23,2);
        g.lineStyle(1.5,0x5d8b87).strokeEllipse(0,-23,w*2,6);
    } else if(icon==='carton'){
        soft(body,-18,-14,36,39,3);
        g.fillStyle(0xe7d4a3).lineStyle(2,ink).beginPath().moveTo(-18,-14).lineTo(-11,-24).lineTo(10,-24)
          .lineTo(18,-14).closePath().fillPath().strokePath();
        soft(ivory,-12,-4,24,19,3);
        g.fillStyle(body).fillCircle(1,5,4);
        g.lineStyle(1.5,ink).lineBetween(-8,20,9,20);
    } else if(icon==='croissant'){
        g.fillStyle(0xe3a150).lineStyle(2.4,ink).beginPath().moveTo(-26,12).lineTo(-21,-5).lineTo(-13,-16).lineTo(0,-22)
          .lineTo(14,-18).lineTo(23,-7).lineTo(27,11).lineTo(13,4).lineTo(0,2)
          .lineTo(-12,4).lineTo(-26,12).closePath().fillPath().strokePath();
        for(const x of [-15,-7,5,13])g.lineStyle(1.6,0x995c3d).beginPath().moveTo(x,-17).lineTo(x+4,-8).lineTo(x+3,3).strokePath();
    } else {
        for(const x of [-10,0,10])soft(0xf4cf6b,x-2,-26,4,19,2);
        soft(body,-19,-12,38,36,4);soft(ivory,-14,-3,28,17,3);
        g.lineStyle(1.6,ink).lineBetween(-8,3,9,3).lineBetween(-5,9,5,9);
    }
    return [g];
}

export const CURRY_JAR_MOUTH_Y = -27;

//  Match the red sauce, cream label and brown cap on the shop's jar.
export function drawComicCurryJar (scene: Scene, open: boolean)
{
    const g = scene.add.graphics().setName(open ? 'comic-curry-jar-open' : 'comic-curry-jar-capped');
    const ink = 0x252032;
    g.fillStyle(0xcc6253).fillRoundedRect(-20, -19, 40, 49, 8);
    g.lineStyle(2.3, ink).strokeRoundedRect(-20, -19, 40, 49, 8);
    g.fillStyle(0xfea689, 0.85).fillRoundedRect(-15, -14, 3, 19, 1);
    g.fillStyle(0xfff3db).fillRoundedRect(-17, -3, 34, 23, 3);
    g.lineStyle(1.7, ink).strokeRoundedRect(-17, -3, 34, 23, 3);
    g.fillStyle(0xd87944).fillEllipse(0, 11, 22, 10);
    g.lineStyle(1.4, ink).strokeEllipse(0, 11, 22, 10);
    g.lineBetween(8, 7, 12, 1);

    if (open)
    {
        g.fillStyle(0xe9b59b).fillRoundedRect(-15, -27, 30, 11, 3);
        g.lineStyle(2, ink).strokeRoundedRect(-15, -27, 30, 11, 3);
        g.fillStyle(0x88401d).fillEllipse(0, CURRY_JAR_MOUTH_Y, 30, 10);
        g.lineStyle(2.1, ink).strokeEllipse(0, CURRY_JAR_MOUTH_Y, 30, 10);
        g.fillStyle(0xcc6253).fillEllipse(0, CURRY_JAR_MOUTH_Y + 1, 20, 4);
    }
    else
    {
        g.fillStyle(0x75583d).fillRoundedRect(-17, -32, 34, 16, 3);
        g.lineStyle(2.2, ink).strokeRoundedRect(-17, -32, 34, 16, 3);
        g.lineStyle(1.5, 0xc09567);
        for (const x of [-11, -4, 3, 10]) g.lineBetween(x, -28, x, -20);
    }
    return g;
}
