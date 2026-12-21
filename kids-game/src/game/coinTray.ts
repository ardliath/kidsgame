import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './layout';

const INK = 0x252032;
const GOLD = 0xffd54f;
const active = new WeakMap<Scene, () => void>();
const feedback = new WeakMap<Scene, GameObjects.Container>();

export function showCoinDelta (scene: Scene, x: number, y: number, amount: number)
{
    if (!amount) return;
    feedback.get(scene)?.destroy();
    const coin = scene.add.circle(-21, 0, 10, GOLD).setStrokeStyle(2, 0x995813);
    const text = scene.add.text(8, 0, (amount > 0 ? '+' : '−') + Math.abs(amount), {
        fontFamily: 'Arial Black', fontSize: 23, color: '#fff3d8', stroke: '#252032', strokeThickness: 5
    }).setOrigin(.5);
    const pop = scene.add.container(x, y, [coin, text]).setDepth(32);
    feedback.set(scene, pop);
    scene.tweens.add({targets: pop, y: y - 14, alpha: .32, duration: 820, ease: 'Quad.In',
        onComplete: () => {
            if (feedback.get(scene) === pop) feedback.delete(scene);
            pop.destroy();
        }});
}

export function payWithCoins (scene: Scene, total: number, commit: () => void)
{
    if (active.has(scene)) return;
    const wallet = () => Number(scene.registry.get('coins') ?? 0);
    if (total <= 0 || wallet() < total) return;
    showCoinTray(scene, total, false, () => {
        if (wallet() >= total) commit();
    });
}

// Reward trays only count money that has already been credited.
export function countReward (scene: Scene, amount: number, done?: () => void, x = GAME_WIDTH / 2, y = GAME_HEIGHT / 2)
{
    active.get(scene)?.();
    return showCoinTray(scene, amount, true, undefined, done, x, y);
}

export function decrementButton (scene: Scene, x: number, y: number, remove: () => void)
{
    scene.add.circle(x, y, 24, 0xffefd0).setStrokeStyle(3, INK);
    scene.add.text(x, y - 2, '−', {fontFamily: 'Arial Black', fontSize: 32, color: '#252032'}).setOrigin(.5);
    return scene.add.zone(x, y, 52, 52).setInteractive().on('pointerdown', remove);
}

function showCoinTray (scene: Scene, total: number, reward: boolean, commit?: () => void, done?: () => void,
    x = GAME_WIDTH / 2, y = GAME_HEIGHT / 2)
{
    const tray = scene.add.container(x, y).setDepth(1000).setName(reward ? 'coin-reward' : 'coin-checkout');
    const add = (item: GameObjects.GameObject) => tray.add(item);
    const buttonZones: GameObjects.Zone[] = [];
    let closed = false;
    let count = 0;
    const close = (finish = false) => {
        if (closed) return;
        closed = true;
        active.delete(scene);
        scene.events.off('shutdown', shutdown);
        buttonZones.forEach(zone => zone.destroy());
        tray.destroy();
        if (finish) commit?.();
        done?.();
    };
    const shutdown = () => {
        closed = true;
        active.delete(scene);
    };
    scene.events.once('shutdown', shutdown);
    const dismiss = () => close();
    active.set(scene, dismiss);
    if (!reward)
    {
        add(scene.add.rectangle(0, 0, GAME_WIDTH * 3, GAME_HEIGHT, 0x181426, .58)
            .setInteractive().setName('coin-shield'));
    }
    add(scene.add.rectangle(0, 0, 648, 434, 0xfff3d8).setStrokeStyle(6, INK).setInteractive());
    const label = (x: number, y: number, text: string, size: number, white = false) => scene.add.text(x, y, text,
        {fontFamily: 'Arial Black', fontSize: size, color: white ? '#ffffff' : '#252032'}).setOrigin(.5);
    const button = (bx: number, by: number, w: number, text: string, fill: number, name: string, hit: () => void) => {
        add(scene.add.rectangle(bx, by, w, 52, fill).setStrokeStyle(3, INK));
        add(label(bx, by, text, 21, true));
        const zone = scene.add.zone(x + bx, y + by, w, 56).setName(name).setDepth(1001).setInteractive();
        zone.on('pointerdown', hit);
        buttonZones.push(zone);
    };
    add(label(-68, -175, reward ? '🎁' : '👛', 37));
    add(label(0, -175, '→', 32));
    add(label(68, -175, reward ? '👛' : '🧺', 37));
    const amount = label(0, -125, '0 / ' + total, 30).setName('coin-progress');
    add(amount);
    button(280, -177, 53, '✕', 0xb43d45, 'coin-cancel', dismiss);
    const visible = Math.min(total, 20);
    for (let i = 0; i < visible; i++)
    {
        const row = i < 10 ? 0 : 1;
        const col = i % 10;
        const px = (visible <= 5 ? -106 : -254) + col * 53 + (col >= 5 ? 27 : 0);
        const py = -54 + row * 72;
        if (col === 0 || col === 5)
        {
            add(scene.add.rectangle(px + 106, py, 262, 61, 0xe5cda7).setStrokeStyle(2, 0xba9c67));
        }
        const face = scene.add.circle(px, py, 21, GOLD).setStrokeStyle(4, 0x995813);
        add(face);
        const hit = scene.add.zone(px, py, 46, 51).setName('count-coin-' + i).setInteractive()
            .on('pointerdown', () => {
                if (closed || !hit.input?.enabled) return;
                hit.disableInteractive();
                face.setFillStyle(0x78986b).setStrokeStyle(4, 0x45683d);
                add(label(px, py, '✓', 22, true));
                count++;
                amount.setText(count + ' / ' + total);
                if (!reward && count === total)
                {
                    close(true);
                    return;
                }
                const flying = scene.add.circle(px, py, 15, GOLD).setStrokeStyle(3, 0x995813);
                add(flying);
                scene.tweens.add({
                    targets: flying, x: 68, y: -175, scale: .35, duration: 240,
                    ease: 'Quad.Out', onComplete: () => flying.destroy()
                });
            });
        add(hit);
    }
    if (total > 20) add(label(0, 89, '+ ' + (total - 20), 21));
    button(0, 153, 240, reward ? '✓  Done' : '✓  Pay all', 0x26734e, reward ? 'coin-done' : 'coin-pay-all',
        () => close(!reward));
    return dismiss;
}
