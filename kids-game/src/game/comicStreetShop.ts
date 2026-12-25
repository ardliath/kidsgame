import { season } from './seasonalTheme';
import { stringLights } from './seasonalArt';
import { Math as PhaserMath } from 'phaser';
import type { Scene } from 'phaser';

type ShopKind = 'grocery' | 'cafe' | 'chippy' | 'chinese' | 'bakery' | 'doughnut' | 'shop';
const colours: Record<ShopKind, [number, number, number]> = {
    grocery: [0x579489, 0x386c67, 0xcc6052],
    cafe: [0x987160, 0x704e44, 0x518c80],
    chippy: [0x56809c, 0x3e566e, 0x548b9c],
    chinese: [0xaf6559, 0x7e453e, 0xbb5042],
    bakery: [0xe1aa64, 0x6b414e, 0xb95355],
    doughnut: [0xc57ba1, 0x66394e, 0xb85079],
    shop: [0x7e7e9b, 0x585471, 0x617e73]
};
const ink = 0x252032;
const cream = 0xffedce;

export function drawComicStreetShop (scene: Scene, x: number, y: number, w: number, h: number, kind: ShopKind, facing = 'south')
{
    const g = scene.add.graphics({ x, y }).setName('comic-street-shop-' + kind);
    const [roof, dark, awning] = colours[kind];
    // The façade and side return share the cottage camera. The saved
    // facing sets the approach apron, never a rotation of vertical art.
    const width=w,height=h;
    const l = -width / 2 + 6, r = -l, n = -height / 2 + 6, f = -n;
    const wall = f - Math.min(55, height * 0.38);
    const ridge = n + (wall - n) * 0.46;
    const end = Math.min(16, width * 0.08);
    const polygon = (coords: [number, number][], fill: number, stroke = 3) => {
        const points = coords.map(([a, b]) => new PhaserMath.Vector2(a, b));
        g.fillStyle(fill).fillPoints(points, true);
        if (stroke) g.lineStyle(stroke, ink).strokePoints(points, true);
    };
    const rect = (xx: number, yy: number, ww: number, hh: number, fill: number, stroke = 0) => {
        g.fillStyle(fill).fillRect(xx, yy, ww, hh);
        if (stroke) g.lineStyle(stroke, ink).strokeRect(xx, yy, ww, hh);
    };

    const apron = facing==='west' ? [l-11,-23,32,46] : facing==='east' ? [r-21,-23,32,46]
        : facing==='north' ? [-28,n-11,56,31] : [-28,f-20,56,31];
    g.fillStyle(0xc2ae87).fillRoundedRect(apron[0],apron[1],apron[2],apron[3],4);
    g.fillStyle(ink, 0.22).fillRoundedRect(l + 5, n + 6, r - l + 1, f - n + 1, 4);
    polygon([[l, wall], [r - end, wall], [r - end, f], [l, f]], cream);
    polygon([[r - end, wall], [r, wall - 8], [r, f - 7], [r - end, f]], 0xa18a79);
    // One gable spans the footprint. Both slopes share the same long ridge,
    // and the right end reads as a narrow gable return rather than another roof.
    const rearLeft = l + end;
    const rearRight = r - 3;
    const ridgeLeft = l + end * 0.5;
    const ridgeRight = r;
    const frontRight = r - end;
    polygon([[rearLeft, n], [rearRight, n], [ridgeRight, ridge], [ridgeLeft, ridge]], dark, 2.5);
    polygon([[ridgeLeft, ridge], [ridgeRight, ridge], [frontRight, wall], [l, wall]], roof, 2.5);
    polygon([[rearRight, n], [ridgeRight, ridge], [frontRight, wall]], 0x8e786b, 2.5);
    g.lineStyle(1.7, cream, 0.62).lineBetween(ridgeLeft + 3, ridge - 1, ridgeRight - 4, ridge - 1);
    g.lineStyle(3.5, ink).lineBetween(l, wall, frontRight, wall);

    // A few even seams trace the near slope and stop short of ridge and eaves.
    if (kind === 'chinese')
    {
        const mid = (ridge + wall) / 2;
        g.lineStyle(1.5, dark, 0.8).lineBetween((ridgeLeft + l) / 2 + 6, mid, (ridgeRight + frontRight) / 2 - 6, mid);
    }
    else
    {
        const seams = kind === 'chippy' ? 2 : 3;
        for (let i = 1; i <= seams; i++)
        {
            const t = i / (seams + 1);
            const top = ridgeLeft + (ridgeRight - ridgeLeft) * t;
            const lower = l + (frontRight - l) * t;
            g.lineStyle(1.3, dark, 0.42).lineBetween(top, ridge + 5, lower, wall - 5);
        }
    }

    if (season.snow) {
        const mid=(ridge+wall)/2;
        polygon([[ridgeLeft,ridge+1],[ridgeRight-2,ridge+1],[(ridgeRight+frontRight)/2,mid],[(ridgeLeft+l)/2,mid]],0xe5f2f6,0);
        g.lineStyle(2,0xb0c9d2).lineBetween((ridgeLeft+l)/2,mid,(ridgeRight+frontRight)/2,mid);
    }

    if (kind === 'doughnut')
    {
        // A large roof plaque reads before the little lettering does.
        const y = ridge + (wall - ridge) * 0.53;
        g.fillStyle(0x66394e, 0.6).fillEllipse(1, y + 3, 61, 39);
        g.fillStyle(0xd49b5b).fillEllipse(0, y, 59, 38);
        g.lineStyle(2.5, ink).strokeEllipse(0, y, 59, 38);
        g.fillStyle(0xff93b5).fillEllipse(0, y - 2, 51, 30);
        g.fillStyle(roof).fillEllipse(0, y - 1, 19, 12);
        g.lineStyle(2.3, ink).strokeEllipse(0, y - 1, 19, 12);
        for (const [dx, dy, colour] of [
            [-20, -5, 0xffedce], [-13, -11, 0x8566a5], [11, -11, 0xffedce],
            [19, -5, 0x468780], [-14, 6, 0x468780], [14, 6, 0xffedce], [2, 9, 0x8566a5]
        ])
        {
            g.lineStyle(2.4, colour).lineBetween(dx - 2, y + dy + 1, dx + 2, y + dy - 1);
        }
    }

    const fascia = wall + 3;
    rect(l + 6, fascia, r - l - end - 10, 16, dark);
    const glassTop = fascia + 24, glassHeight = Math.max(6, f - glassTop - 5);
    const pane = Math.min(65, width * 0.22), spread = Math.min(78, width * 0.26);
    for (const xx of [-spread, spread - 5])
    {
        rect(xx - pane / 2, glassTop, pane, glassHeight, 0x497e84, 2);
        g.lineStyle(2, 0xc8ebe0).lineBetween(xx - pane / 3, glassTop + glassHeight - 2, xx - pane / 6, glassTop + 1);
        g.lineStyle(2, ink).lineBetween(xx, glassTop, xx, glassTop + glassHeight);
    }
    rect(-12, fascia + 20, 24, f - fascia - 20, dark, 2.5);
    rect(-8, glassTop, 16, Math.max(5, glassHeight - 4), 0x8ec2b7);
    g.fillStyle(0xe5bd6a).fillCircle(8, f - 5, 1.9);

    const aw = Math.min(width - 38, 211), left = -aw / 2 - 2;
    rect(left + 2, fascia + 24, aw, 4, 0xa08b74);
    if (kind === 'chinese')
    {
        polygon([[left, fascia + 17], [left + aw, fascia + 17], [left + aw - 4, fascia + 25], [left + 4, fascia + 25]], awning, 2);
    }
    else
    {
        const count = kind === 'cafe' ? 6 : 10;
        for (let i = 0; i < count; i++) rect(left + i * aw / count, fascia + 17, aw / count, 7, i % 2 ? cream : awning);
        g.lineStyle(2, ink).strokeRect(left, fascia + 17, aw, 7);
    }

    stringLights(g,l+5,frontRight-5,wall-2);
    return { x, y:y+fascia+8, art:g };
}
