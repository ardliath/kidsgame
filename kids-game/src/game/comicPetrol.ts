import type { Scene } from 'phaser';

const INK = 0x252032;
const CREAM = 0xffedce;
const TEAL = 0x3b827d;
const PALE_TEAL = 0x9ed2c8;
const ORANGE = 0xe9854c;

/** Roof, canopy and pump badge only; the map still owns collision and refuelling. */
export function drawComicPetrol (scene: Scene, x: number, y: number, width: number, height: number, facing?: string)
{
    const art = scene.add.graphics().setName('comic-petrol-station')
        .setPosition(x, y).setScale((width - 14) / 340, (height - 14) / 150);

    art.fillStyle(CREAM).fillRoundedRect(-167, -72, 334, 144, 13);
    art.lineStyle(5, INK).strokeRoundedRect(-167, -72, 334, 144, 13);

    // A squared-off canopy reads differently from the scalloped ice cream awning.
    art.fillStyle(TEAL).fillRoundedRect(-151, -62, 302, 36, 5);
    art.lineStyle(4, INK).strokeRoundedRect(-151, -62, 302, 36, 5);
    art.fillStyle(ORANGE).fillRect(-145, -39, 290, 8);
    art.lineStyle(2, CREAM, 0.8).lineBetween(-139, -55, 139, -55);

    // The existing PETROL label remains above this simple painted fascia.
    art.fillStyle(TEAL).fillRoundedRect(-66, -16, 132, 32, 7);
    art.lineStyle(3, INK).strokeRoundedRect(-66, -16, 132, 32, 7);
    art.fillStyle(PALE_TEAL).fillRoundedRect(-56, 29, 112, 29, 5);
    art.lineStyle(3, INK).strokeRoundedRect(-56, 29, 112, 29, 5);
    art.lineStyle(2, CREAM).lineBetween(-46, 50, -25, 35);
    art.lineBetween(-37, 52, -16, 37);

    // Pump badge goes nearest the approach without covering the map's door.
    const badgeX = facing === 'east' ? 108 : -108;
    art.fillStyle(ORANGE).fillCircle(badgeX, 20, 29);
    art.lineStyle(3, INK).strokeCircle(badgeX, 20, 29);
    art.fillStyle(CREAM).fillRoundedRect(badgeX - 12, 5, 18, 29, 3);
    art.lineStyle(3, INK).strokeRoundedRect(badgeX - 12, 5, 18, 29, 3);
    art.fillStyle(TEAL).fillRect(badgeX - 8, 10, 10, 7);
    art.lineStyle(2, INK);
    art.beginPath().moveTo(badgeX + 6, 27).lineTo(badgeX + 13, 29).lineTo(badgeX + 17, 24)
        .lineTo(badgeX + 17, 13).lineTo(badgeX + 12, 9).strokePath();
    art.lineStyle(3, INK).lineBetween(badgeX - 15, 35, badgeX + 10, 35);

    return art;
}
