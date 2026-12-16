import { Display, type Scene } from 'phaser';

const INK = 0x252032;
const CREAM = 0xffedce;

/** Pitched roof art inside the original house rectangle. */
export function drawComicHouseRoof (scene: Scene, x: number, y: number, width: number, height: number, colour: number)
{
    const sideways = height > width;
    const ridge = (Math.max(width, height) - 20) / 2;
    const pitch = (Math.min(width, height) - 20) / 2;
    const dark = Display.Color.IntegerToColor(colour).darken(26).color;
    const light = Display.Color.IntegerToColor(colour).lighten(12).color;
    const art = scene.add.graphics().setName('comic-house-roof').setPosition(x, y);
    if (sideways) art.setRotation(Math.PI / 2);

    art.fillStyle(light).fillRoundedRect(-ridge, -pitch, ridge * 2, pitch * 2, 9);
    art.fillStyle(dark).fillRoundedRect(-ridge, -3, ridge * 2, pitch + 3, {tl: 0, tr: 0, br: 9, bl: 9});
    art.lineStyle(4, INK).strokeRoundedRect(-ridge, -pitch, ridge * 2, pitch * 2, 9);

    // Sparse offset tiling. It follows the roof pitch without turning into visual noise.
    for (const [ y0, colour0, alpha ] of [[-pitch * 0.50, CREAM, 0.4], [pitch * 0.48, INK, 0.27]])
    {
        art.lineStyle(2, colour0, alpha);
        art.lineBetween(-ridge + 9, y0, ridge - 9, y0);
        for (let x0 = -ridge + (y0 < 0 ? 28 : 40); x0 < ridge - 12; x0 += 35)
        {
            art.lineBetween(x0, y0, x0 + 3, y0 + 7);
        }
    }
    art.lineStyle(4, INK).lineBetween(-ridge, 0, ridge, 0);
    art.lineStyle(2, CREAM, 0.63).lineBetween(-ridge + 7, -3, ridge - 7, -3);

    // Chimney sits one third across the pitch, clear of the entry on every edge.
    const chimneyX = ridge * 0.48;
    const chimneyY = -pitch * 0.47;
    art.fillStyle(INK, 0.32).fillRoundedRect(chimneyX + 3, chimneyY - 3, 24, 23, 4);
    art.fillStyle(0xcd8f76).fillRoundedRect(chimneyX - 2, chimneyY - 9, 23, 20, 4);
    art.lineStyle(3, INK).strokeRoundedRect(chimneyX - 2, chimneyY - 9, 23, 20, 4);
    art.lineStyle(2, CREAM, 0.7).lineBetween(chimneyX + 3, chimneyY - 4, chimneyX + 15, chimneyY - 4);

    return art;
}
