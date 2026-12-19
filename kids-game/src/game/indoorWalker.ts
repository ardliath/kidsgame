import * as Phaser from 'phaser';
import { comicShopper } from './comicShopPeople';

interface IndoorWalker
{
    body: Phaser.GameObjects.Container;
    sprite: Phaser.GameObjects.Sprite | null;
    fallbackLegs: [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Rectangle] | null;
    stride: number;
}

const SPEED = 280;
const STRIDE_LENGTH = 150;
const WALK_FRAMES = 8;

export function createIndoorWalker (scene: Phaser.Scene, x: number, floor: number, shirt: number): IndoorWalker
{
    const sprite = comicShopper(scene, shirt);
    if (sprite)
    {
        return { body: scene.add.container(x, floor, [sprite]).setDepth(10), sprite, fallbackLegs: null, stride: 0 };
    }

    const left = scene.add.rectangle(-8, -18, 13, 36, 0x37474f);
    const right = scene.add.rectangle(8, -18, 13, 36, 0x37474f);
    const body = scene.add.container(x, floor, [
        left, right,
        scene.add.rectangle(0, -64, 40, 60, shirt).setStrokeStyle(3, 0x263238),
        scene.add.circle(0, -112, 22, 0xffcc80),
        scene.add.rectangle(0, -128, 44, 12, shirt),
        scene.add.circle(-7, -115, 3, 0x263238),
        scene.add.circle(7, -115, 3, 0x263238)
    ]).setDepth(10);

    return { body, sprite: null, fallbackLegs: [left, right], stride: 0 };
}

export function stepIndoorWalker (walker: IndoorWalker, direction: number, deltaMs: number, minX = 70, maxX = 1210)
{
    const { body, sprite, fallbackLegs } = walker;
    const x = Phaser.Math.Clamp(body.x + direction * SPEED * deltaMs / 1000, minX, maxX);
    const distance = Math.abs(x - body.x);
    body.x = x;

    if (direction)
    {
        if (sprite) sprite.setFlipX(direction < 0);
        else body.setScale(direction < 0 ? -1 : 1, 1);
    }

    // Distance drives the animation: the avatar idles when keys are
    // released or when it reaches a wall, rather than walking on the spot.
    walker.stride = distance > 0 ? (walker.stride + distance) % STRIDE_LENGTH : 0;
    if (sprite)
    {
        const frame = distance > 0 ? String(1 + Math.floor(walker.stride * WALK_FRAMES / STRIDE_LENGTH)) : '0';
        if (sprite.frame.name !== frame) sprite.setFrame(frame);
    }
    else if (fallbackLegs)
    {
        const swing = Math.sin(walker.stride * Math.PI * 2 / STRIDE_LENGTH) * 14;
        fallbackLegs[0].x = -8 + swing;
        fallbackLegs[1].x = 8 - swing;
    }
}
