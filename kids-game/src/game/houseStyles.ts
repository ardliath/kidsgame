import { season } from './seasonalTheme';
import { winterRoof, canvasLights } from './seasonalArt';
import type { Scene } from 'phaser';

export type HouseStyle = 'cottage' | 'bungalow' | 'townhouse' | 'villa' | 'farmhouse';

export const HOUSE_STYLE_NAMES: Record<HouseStyle, string> = {
    cottage: 'Cottage',
    bungalow: 'Bungalow',
    townhouse: 'Townhouse',
    villa: 'Seaside Villa',
    farmhouse: 'Farmhouse'
};

/** Cached, shared art for the plan card, finished build and street. */
export function bungalowPaintTexture(scene: Scene, colour: number): string
{
    const hex = (colour & 0xffffff).toString(16).padStart(6, '0');
    const key = 'seaside-bungalow-' + season.id + '-' + hex;
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 500, 290);
    if (!texture) return 'seaside-cottage';
    const ctx = texture.getContext();
    const ink = '#503b36';
    const shade = (factor: number, lift = 0) => '#' + [16, 8, 0].map(shift =>
        Math.min(255, Math.round(((colour >> shift) & 255) * factor + lift)).toString(16).padStart(2, '0')
    ).join('');

    const polygon = (points: number[], fill: string, stroke = ink, width = 3) => {
        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
    };
    const box = (x: number, y: number, w: number, h: number, fill: string, stroke = ink, width = 3) =>
        polygon([x,y,x+w,y,x+w,y+h,x,y+h], fill, stroke, width);
    const line = (a: number, b: number, c: number, d: number, paint: string, width: number) => {
        ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d);
        ctx.strokeStyle = paint; ctx.lineWidth = width; ctx.stroke();
    };
    ctx.lineJoin = 'round';

    // A low, hipped roof and a narrow side return; feet sit on the same
    // street anchor as the cottage. Paint touches tiles and shutters only.
    polygon([405,153,463,125,463,234,405,263], '#b89570');
    box(39,152,370,111,'#e7c796');
    for (let r = 0; r < 5; r++) {
        const y = 156 + r*21;
        for (let c = 0; c < 11; c++) {
            const x = 40+c*37-(r%2)*18;
            const left = Math.max(x,41), right = Math.min(x+34,407);
            if (right > left) box(left,y,right-left,18,['#efd4a5','#e1bc89','#e8c89b','#e3bf90'][(r*7+c*3)%4], '#f5dab0', 1);
        }
        line(410,y,461,y-27,'#d2b28b',1.5);
    }

    polygon([303,55,329,46,329,93,303,102],'#a97b5a');
    box(283,54,23,51,'#dbb68b');
    polygon([280,52,303,40,331,44,306,57],'#eed5ab');
    line(284,66,305,66,'#b68d63',2);

    const main = [28,151,91,82,385,82,421,151];
    polygon(main,shade(.72,28));
    ctx.save();
    ctx.clip();
    for (let row = 0; row < 7; row++) {
        const y = 86 + row*11;
        line(25,y,425,y,shade(.50,18),1.4);
        for (let x = 37 + (row%2)*11; x < 422; x+=22) {
            line(x,y,x-2,y+10,shade(.60,15),1);
            line(x+5,y+2,x+16,y+2,shade(.78,39),1.3);
        }
    }
    ctx.restore();
    polygon([385,82,474,121,421,151],shade(.48,22));
    for(let i=1;i<=4;i++) line(385+i*7,82+i*14,385+i*17,82+i*8,shade(.66,25),1.4);
    line(91,82,385,82,shade(.76,43),4);
    polygon([28,151,421,151,474,121,473,132,421,163,28,163],'#574942');

    for (const x of [65,285]) {
        box(x,181,19,53,shade(.68,24));
        box(x+87,181,19,53,shade(.68,24));
        for (const panel of [x,x+87]) {
            for (let y=187; y<232; y+=7) line(panel+3,y,panel+16,y,shade(.51,22),1.5);
        }
        box(x+19,179,68,56,'#f8e5bd');
        box(x+24,183,58,44,'#779c9f');
        line(x+27,204,x+53,185,'#b3cec2',3);
        line(x+53,184,x+53,227,'#f4dfb2',3);
        box(x+15,232,76,8,'#cfac84');
    }
    box(201,179,46,83,'#496f65');
    box(209,187,30,24,'#9fbfba','#365951',2);
    line(224,187,224,210,'#e4d9ac',2);
    box(208,222,30,32,'#527c70','#365951',2);
    ctx.beginPath(); ctx.arc(238,219,2.8,0,Math.PI*2); ctx.fillStyle = '#f1ca73'; ctx.fill();
    polygon([194,258,252,258,267,271,178,271],'#e5c591');
    line(179,273,267,273,'#866442',3);
    winterRoof(ctx,main);
    canvasLights(ctx,35,413,157);
    texture.refresh();
    return key;
}

export const HOUSE_PLAN_CARDS: ReadonlyArray<{ style: HouseStyle; caption: string }> = [
    { style: 'cottage', caption: 'A steep roof and shutters' },
    { style: 'bungalow', caption: 'Low and wide' },
    { style: 'townhouse', caption: 'A tall, narrow town home' },
    { style: 'villa', caption: 'A front gable and veranda' },
    { style: 'farmhouse', caption: 'A long roof and side wing' }
];

export function houseArtHeightFactor (style: HouseStyle): number
{
    switch (style) {
        case 'bungalow': return 0.68;
        case 'townhouse': return 1.06;
        case 'villa': return 0.89;
        case 'farmhouse': return 0.79;
        default: return 1;
    }
}

export function isPaintedHouseStyle (style: unknown): style is Exclude<HouseStyle, 'cottage'>
{
    return style === 'bungalow' || style === 'townhouse' || style === 'villa' || style === 'farmhouse';
}

export function paintedHouseTexture (scene: Scene, style: Exclude<HouseStyle, 'cottage'>, colour: number): string
{
    if (style === 'bungalow') return bungalowPaintTexture(scene, colour);
    const hex = (colour & 0xffffff).toString(16).padStart(6, '0');
    const key = `seaside-${style}-${season.id}-${hex}`;
    if (scene.textures.exists(key)) return key;
    const t = scene.textures.createCanvas(key, 500, 390);
    if (!t) return 'seaside-cottage';
    const ctx = t.getContext();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const ink = '#503b36';
    const swatch = (factor: number, lift = 0) => '#' + [16, 8, 0].map(shift =>
        Math.min(255, Math.round(((colour >> shift) & 255) * factor + lift)).toString(16).padStart(2, '0')
    ).join('');
    const poly = (points: number[], fill: string, stroke = ink, width = 3) => {
        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1]);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (width) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = width;
            ctx.stroke();
        }
    };
    const rect = (x: number, y: number, w: number, h: number, fill: string, stroke = ink, width = 3) =>
        poly([x,y,x+w,y,x+w,y+h,x,y+h], fill, stroke, width);
    const line = (x: number, y: number, u: number, v: number, paint = ink, width = 2) => {
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.lineWidth = width; ctx.strokeStyle = paint; ctx.stroke();
    };
    const stone = (x: number, y: number, w: number, h: number, rough = false) => {
        rect(x,y,w,h,rough ? '#dac19a' : '#eacb9e');
        const block = rough ? 24 : 36;
        for (let row=0; y+row*19+17<y+h;row++) {
            for (let off=3-(row%2)*12, col=0; off<w-3; off+=block,col++) {
                const a=Math.max(3,off), b=Math.min(w-3,off+block-2);
                if (b<=a) continue;
                rect(x+a,y+row*19+3,b-a,15,
                    [ '#efd2a4','#e4c198','#edcca0','#dfbc91' ][(row*9+col*5)%4], '#efd6ad', 0.7);
            }
        }
    };
    const roof = (points: number[], minY: number, maxY: number, side = false) => {
        poly(points,swatch(side ? 0.46 : 0.70,side ? 24 : 29));
        ctx.save(); ctx.clip();
        for (let y=minY+8;y<maxY;y+=12) {
            line(20,y,478,y,swatch(0.49,19),1.5);
            for(let x=24+(Math.floor(y/12)%2)*11;x<479;x+=24) {
                line(x,y,x-2,y+11,swatch(0.50,26),1);
                line(x+5,y+3,x+19,y+3,swatch(0.75,49),1.2);
            }
        }
        ctx.restore();
        winterRoof(ctx,points);
    };
    const window = (x: number, y: number, w: number, h: number, shutters = true) => {
        if (shutters) {
            for (const a of [x-12,x+w]) {
                rect(a,y+2,12,h-4,swatch(0.64,26));
                for (let sy=y+7;sy<y+h-4;sy+=5) line(a+2,sy,a+10,sy,swatch(0.42,25),1.3);
            }
        }
        rect(x,y,w,h,'#f8e4b9');
        rect(x+4,y+4,w-8,h-8,'#719799','#536e6e',1.5);
        line(x+7,y+h*.6,x+w*.55,y+6,'#b7cfbf',2);
        line(x+w/2,y+4,x+w/2,y+h-4,'#f3dfb5',2);
        line(x+3,y+h*.52,x+w-3,y+h*.52,'#f3dfb5',2);
        rect(x-4,y+h,w+8,5,'#b99670',ink,1.5);
    };
    const door = (x: number, y: number, w: number, h: number) => {
        rect(x,y,w,h,'#547a6e');
        rect(x+5,y+7,w-10,h*.35,'#9fc0b5','#3a584e',1.4);
        line(x+w/2,y+7,x+w/2,y+7+h*.35,'#f3e0b6',1.7);
        rect(x+w-8,y+h*.65,4,4,'#e4bd68',ink,1);
        poly([x-4,y+h,x+w+4,y+h,x+w+11,y+h+9,x-11,y+h+9],'#dec299');
    };
    const chimney = (x: number, y: number) => {
        rect(x,y,24,57,'#bc8d67');
        poly([x+24,y,x+38,y-9,x+38,y+46,x+24,y+57],'#976947');
        poly([x-3,y-1,x+12,y-12,x+42,y-8,x+25,y+3],'#e1bc8a');
        line(x+2,y+10,x+21,y+10,'#956b50',1.6);
    };
    const shadow = (x: number, y: number, w: number) => {
        ctx.fillStyle='#644c463b';
        ctx.beginPath(); ctx.ellipse(x,y,w/2,11,0,0,Math.PI*2); ctx.fill();
    };

    if (style === 'townhouse') {
        // Tall, narrow three-storey terrace with a stepped cornice.
        shadow(260,366,310);
        poly([343,115,418,76,418,307,343,354],'#bb9873');
        stone(100,116,245,240);
        for(const y of [156,216,273]) {
            line(104,y,343,y,'#d6aa7e',4);
            line(346,y,415,y-39,'#a78260',3);
        }
        chimney(310,38);
        roof([85,119,155,41,343,41,357,119],41,119);
        roof([343,41,430,77,357,119],41,117,true);
        poly([84,119,358,119,431,77,430,88,358,131,84,131],'#574940');
        window(117,146,47,49); window(199,146,47,49); window(281,146,47,49);
        window(117,210,47,48); window(199,210,47,48); window(281,210,47,48);
        window(117,281,47,50); window(281,281,47,50); door(197,280,50,74);
        window(365,159,29,39,false);
        line(108,358,340,358,'#b49470',3);
        canvasLights(ctx,90,352,124);
    } else if (style === 'villa') {
        // An offset sea-facing gable, generous glazing and a covered veranda.
        shadow(257,365,425);
        poly([385,171,465,130,465,307,385,353],'#b99979');
        stone(43,176,344,178);
        roof([34,175,106,105,403,105,402,175],105,176);
        roof([403,105,475,129,402,175],105,175,true);
        poly([32,175,402,175,475,129,475,138,403,186,32,186],'#564941');
        chimney(360,60);
        stone(61,179,160,174);
        poly([55,177,139,69,223,177],'#edcca0');
        roof([45,180,132,63,145,67,59,181],63,181);
        roof([132,63,166,51,248,157,221,180],51,180,true);
        roof([132,63,226,178,215,183,129,76],63,183);
        window(115,128,43,42,false);
        window(98,213,79,81);
        for (const x of [231,366]) rect(x,223,9,127,'#f6dfb5',ink,2);
        window(298,244,51,63); door(242,260,41,94);
        roof([220,228,239,189,389,189,411,228],189,228);
        poly([218,228,411,228,408,236,221,236],'#655448',ink,2);
        line(223,353,389,353,'#a6815b',5);
        canvasLights(ctx,222,405,232);
    } else {
        // Low working farmhouse with a broad pitched roof and lower stone wing.
        shadow(253,366,444);
        poly([397,206,461,166,461,308,397,351],'#b09271');
        stone(42,199,356,154,true);
        chimney(97,108);
        chimney(317,99);
        roof([29,198,105,128,371,128,407,198],128,198);
        roof([371,128,470,165,407,198],128,198,true);
        poly([29,198,407,198,470,165,469,175,407,211,29,211],'#58483f');
        window(77,233,51,56);
        window(271,233,51,56);
        door(175,255,44,95);
        stone(319,267,125,87,true);
        poly([444,263,464,248,464,335,444,354],'#b39878');
        roof([309,266,329,229,448,229,455,266],229,267);
        roof([448,229,470,245,455,266],229,266,true);
        poly([308,266,455,266,470,245,470,252,455,276,309,276],'#5a4940');
        rect(348,288,54,65,'#566f64');
        for (let x=355;x<402;x+=10) line(x,290,x,351,'#3e5a51',1.5);
        line(350,300,399,340,'#a1ae8d',3);
        canvasLights(ctx,33,402,205);
        canvasLights(ctx,315,450,271);
    }
    t.refresh();
    return key;
}
