import { Math as PhaserMath } from 'phaser';
import type { Scene } from 'phaser';

type ShopKind = 'grocery' | 'cafe' | 'chippy' | 'chinese' | 'shop';
const colours: Record<ShopKind, [number, number, number]> = {
    grocery: [0x579489, 0x386c67, 0xcc6052],
    cafe: [0x987160, 0x704e44, 0x518c80],
    chippy: [0x56809c, 0x3e566e, 0x548b9c],
    chinese: [0xaf6559, 0x7e453e, 0xbb5042],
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
    const ridge = wall - (wall - n) * 0.55;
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
    polygon([[l, n], [r - end, n], [r - end * 2, ridge], [l + end, ridge]], dark);
    polygon([[l, wall], [l + end, ridge], [r - end * 2, ridge], [r, wall - 5]], roof, 4);
    polygon([[r - end, n], [r, wall - 5], [r - end * 2, ridge]], dark);
    g.lineStyle(2, cream, 0.46).lineBetween(l + end, ridge, r - end * 2, ridge);
    if (kind === 'chinese')
    {
        for (let i = 1; i < 5; i++)
        {
            const t = i / 5, yy = ridge + (wall - ridge) * t;
            g.lineStyle(2, dark).lineBetween(l + end * (1 - t), yy, r - end * 2 * (1 - t) - 4, yy - t * 5);
        }
        polygon([[l - 2, wall - 5], [r, wall - 9], [r, wall - 4], [l, wall + 2]], awning, 2);
    }
    else
    {
        const gap = kind === 'cafe' ? 21 : kind === 'chippy' ? 38 : 29;
        for (let a = l + end + 8; a <= r - end * 2 - 5; a += gap)
        {
            g.lineStyle(2, cream, 0.32).lineBetween(a, ridge + 4, a - 5, wall - 5);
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

    return { x, y:y+fascia+8, art:g };
}
