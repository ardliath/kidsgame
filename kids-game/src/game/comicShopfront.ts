import type { Scene } from 'phaser';

const INK = 0x252032;
const CREAM = 0xffedce;
const CORAL = 0xe48076;
const MINT = 0xa8d6c3;

/** Only street art. The map retains the original footprint, sign and door hit logic. */
export function drawComicShopfront (scene: Scene, x: number, y: number, width: number, height: number)
{
    const art = scene.add.graphics().setName('comic-ice-cream-shopfront');
    const w = width / 2;
    const h = height / 2;
    const top = y - h + 7;
    const bottom = y + h - 6;
    const left = x - w + 7;
    const right = x + w - 7;
    art.fillStyle(CREAM).fillRoundedRect(left, top, right - left, bottom - top, 10);
    art.lineStyle(5, INK).strokeRoundedRect(left, top, right - left, bottom - top, 10);

    // Little roof panel and inset trim, repeated in the shop's counter palette.
    art.fillStyle(MINT).fillRoundedRect(left + 8, top + 9, right - left - 16, 46, 7);
    art.lineStyle(3, INK).strokeRoundedRect(left + 8, top + 9, right - left - 16, 46, 7);
    art.lineStyle(2, CREAM, 0.75);
    for (let xx = left + 25; xx <= right - 24; xx += 27) art.lineBetween(xx, top + 13, xx - 3, top + 47);

    // Cream and coral awning; the existing ICE CREAM sign sits above it.
    const awningX = x - 120;
    const awningY = y + 17;
    art.fillStyle(INK).fillRoundedRect(awningX - 3, awningY - 3, 246, 37, 5);
    for (let i = 0; i < 12; i++)
    {
        const xx = awningX + 20 * i;
        art.fillStyle(i % 2 ? CREAM : CORAL).fillRect(xx, awningY, 20, 23).fillCircle(xx + 10, awningY + 22, 10);
    }
    art.lineStyle(2, INK, 0.65).lineBetween(awningX, awningY + 22, awningX + 240, awningY + 22);

    // Windows frame the existing door, which the map draws above this layer.
    for (const xx of [x - 78, x + 78])
    {
        art.fillStyle(0x80b1b4).fillRoundedRect(xx - 32, y + 51, 64, 22, 5);
        art.lineStyle(3, INK).strokeRoundedRect(xx - 32, y + 51, 64, 22, 5);
        art.lineStyle(2, CREAM, 0.85);
        art.lineBetween(xx - 22, y + 66, xx - 9, y + 56);
        art.lineBetween(xx - 15, y + 67, xx - 2, y + 58);
    }

    // Roof decals read as ice cream without cluttering the centre text.
    for (const [ xx, scoop ] of [[x - 142, CORAL], [x + 142, MINT]])
    {
        art.fillStyle(0xdab17d).fillTriangle(xx - 10, y - 5, xx + 10, y - 5, xx, y + 17);
        art.lineStyle(3, INK).strokeTriangle(xx - 10, y - 5, xx + 10, y - 5, xx, y + 17);
        art.fillStyle(scoop).fillCircle(xx, y - 10, 11);
        art.strokeCircle(xx, y - 10, 11);
        art.fillStyle(CREAM).fillCircle(xx - 4, y - 14, 2);
    }

    return art;
}
