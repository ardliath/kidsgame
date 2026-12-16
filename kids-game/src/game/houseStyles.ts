import type { Scene } from 'phaser';

export type HouseStyle = 'cottage' | 'bungalow';

export const HOUSE_STYLE_NAMES: Record<HouseStyle, string> = {
    cottage: 'Cottage',
    bungalow: 'Bungalow'
};

/** Cached, shared art for the plan card, finished build and street. */
export function bungalowPaintTexture(scene: Scene, colour: number): string
{
    const hex = (colour & 0xffffff).toString(16).padStart(6, '0');
    const key = 'seaside-bungalow-' + hex;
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
    texture.refresh();
    return key;
}
