import type { GameObjects, Scene } from 'phaser';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 960;

export const DASH_HEIGHT = 320;
export const DASH_TOP = GAME_HEIGHT - DASH_HEIGHT;
export const VIEW_HEIGHT = DASH_TOP;

export function horizontalInset (scene: Scene): number
{
    return Math.max(0, (scene.scale.width - GAME_WIDTH) / 2);
}

export function layoutActivity (scene: Scene, background?: number)
{
    const camera = scene.cameras.main;
    if (background !== undefined) camera.setBackgroundColor(background);

    const resize = () => {
        camera.setViewport(0, 0, scene.scale.width, GAME_HEIGHT);
        camera.setScroll(-horizontalInset(scene), 0);
    };
    resize();
    scene.scale.on('resize', resize);
    scene.events.once('shutdown', () => scene.scale.off('resize', resize));
}

export function stretchActivityBackdrop<T extends GameObjects.GameObject & GameObjects.Components.Transform>
    (scene: Scene, backdrop: T, originX = 0): T
{
    const originalX = backdrop.x;
    const originalScale = backdrop.scaleX;

    const resize = () => {
        const extra = horizontalInset(scene);
        backdrop.x = originalX + extra * (2 * originX - 1);
        backdrop.scaleX = originalScale * (GAME_WIDTH + extra * 2) / GAME_WIDTH;
    };
    resize();
    scene.scale.on('resize', resize);
    backdrop.once('destroy', () => scene.scale.off('resize', resize));
    return backdrop;
}

export function dimActivity (scene: Scene, colour: number, alpha: number)
{
    const dim = scene.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, colour, alpha);
    stretchActivityBackdrop(scene, dim, .5);
    return dim.setInteractive();
}
