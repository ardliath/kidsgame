import * as Phaser from 'phaser';
import { BeachWater, BEACH_COLUMNS, BEACH_ROWS, type SandTool } from '../beachWater';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop, horizontalInset } from '../layout';

const CELL = 68;
const LEFT = (GAME_WIDTH - BEACH_COLUMNS * CELL) / 2;
const TOP = 246;
const SHORE = TOP + BEACH_ROWS * CELL;
const TICK_MS = 66;
const TOOLS: { key: SandTool; label: string; colour: number; hint: string }[] = [
    { key: 'dig', label: 'Dig', colour: 0xb85532, hint: 'Drag to dig a channel. Tap again to make it deeper.' },
    { key: 'pile', label: 'Pile sand', colour: 0x9c5d18, hint: 'Drag across a channel to make a dam. Tap again to build it higher.' },
    { key: 'castle', label: 'Castle', colour: 0x894998, hint: 'Build sandcastles on the beach. Use Dig to knock one down.' },
    { key: 'water', label: 'Water', colour: 0x176b8c, hint: 'Tap to start the water. Tap the same spot again to turn it off.' }
];
const SAND_COLOURS = [0xc08551, 0xd59a61, 0xe6ae72, 0xf3c785, 0xf9d89a, 0xffe4aa, 0xffecba];

export class BeachDig extends Phaser.Scene {
    private model = new BeachWater();
    private selected: SandTool = 'dig';
    private field!: Phaser.GameObjects.Graphics;
    private hint!: Phaser.GameObjects.Text;
    private buttons: Phaser.GameObjects.Rectangle[] = [];
    private gestureId = -1;
    private visited = new Set<number>();
    private previous = -1;
    private nextTick = 0;
    private dirty = true;
    private wave = 0;

    constructor () { super('BeachDig'); }

    create () {
        layoutActivity(this, 0xffe8b6);
        this.model = new BeachWater();
        this.selected = 'dig';
        this.buttons = [];
        this.visited.clear();
        this.gestureId = -1;
        this.previous = -1;
        this.nextTick = 0;
        this.dirty = true;
        this.wave = 0;

        stretchActivityBackdrop(this, this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xffe8b6).setOrigin(0));
        stretchActivityBackdrop(this, this.add.rectangle(0, 0, GAME_WIDTH, 119, 0xfff5db).setOrigin(0));
        stretchActivityBackdrop(this, this.add.rectangle(0, 119, GAME_WIDTH, 2, 0xe4b46a).setOrigin(0));
        this.label(64, 44, 'The Sand Lab', 46, '#653c25').setOrigin(0, 0.5);
        this.label(66, 89, 'Dig a river, dam it up, or build a castle!', 25, '#744b33').setOrigin(0, 0.5);
        this.add.circle(GAME_WIDTH - 60, 60, 30, 0xef5350).setStrokeStyle(4, 0x8e0000);
        this.add.text(GAME_WIDTH - 60, 60, 'X', {
            fontFamily: 'Arial Black', fontSize: 28, color: '#ffffff'
        }).setOrigin(0.5);
        this.add.zone(GAME_WIDTH - 60, 60, 90, 90).setInteractive().on('pointerdown', () => this.close());

        TOOLS.forEach((tool, i) => {
            const x = 197 + i * 229;
            const button = this.add.rectangle(x, 165, 210, 64, tool.colour)
                .setInteractive({ useHandCursor: true });
            button.on('pointerdown', () => this.select(tool.key));
            this.buttons.push(button);
            this.label(x, 165, tool.label, 28, '#ffffff');
        });
        const reset = this.add.rectangle(1113, 165, 158, 64, 0xfff2d5)
            .setStrokeStyle(3, 0xbd8f59)
            .setInteractive({ useHandCursor: true });
        reset.on('pointerdown', () => this.reset());
        this.label(1113, 165, 'Smooth out', 22, '#653c25');
        this.hint = this.label(GAME_WIDTH / 2, 223, '', 22, '#653c25');
        this.select('dig');

        this.field = this.add.graphics();
        this.label(GAME_WIDTH / 2, 890, '•  THE SEA  •', 27, '#ffffff');
        this.drawBeach();
        this.input.on('pointerdown', this.startStroke, this);
        this.input.on('pointermove', this.moveStroke, this);
        this.input.on('pointerup', this.endStroke, this);
        this.input.on('pointerupoutside', this.endStroke, this);
        this.events.once('shutdown', () => {
            this.input.off('pointerdown', this.startStroke, this);
            this.input.off('pointermove', this.moveStroke, this);
            this.input.off('pointerup', this.endStroke, this);
            this.input.off('pointerupoutside', this.endStroke, this);
        });
    }

    private label (x: number, y: number, value: string, size: number, color: string) {
        return this.add.text(x, y, value, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: size, color
        }).setOrigin(0.5);
    }

    private select (key: SandTool) {
        this.selected = key;
        this.gestureId = -1;
        TOOLS.forEach((tool, i) => this.buttons[i].setStrokeStyle(tool.key === key ? 5 : 2, tool.key === key ? 0x553624 : 0xfff5db));
        this.hint.setText(TOOLS.find(tool => tool.key === key)!.hint);
    }

    private reset () {
        this.model = new BeachWater();
        this.select('dig');
        this.dirty = true;
    }

    private close () {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }

    private cellAt (pointer: Phaser.Input.Pointer) {
        const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const col = Math.floor((x - LEFT) / CELL);
        const row = Math.floor((y - TOP) / CELL);
        return col >= 0 && col < BEACH_COLUMNS && row >= 0 && row < BEACH_ROWS
            ? row * BEACH_COLUMNS + col : -1;
    }

    private startStroke (pointer: Phaser.Input.Pointer) {
        const i = this.cellAt(pointer);
        if (i < 0 || this.gestureId !== -1) return;
        this.gestureId = pointer.id;
        this.visited.clear();
        this.previous = i;
        this.paint(i);
    }

    private moveStroke (pointer: Phaser.Input.Pointer) {
        if (pointer.id !== this.gestureId) return;
        if (!pointer.isDown) {
            this.endStroke(pointer);
            return;
        }
        if (this.selected === 'water') return;
        const target = this.cellAt(pointer);
        const from = this.previous;
        this.previous = target;
        if (target < 0 || target === from) return;
        if (from < 0) {
            this.paint(target);
            return;
        }
        let x = from % BEACH_COLUMNS;
        let y = Math.floor(from / BEACH_COLUMNS);
        const toX = target % BEACH_COLUMNS;
        const toY = Math.floor(target / BEACH_COLUMNS);
        const dx = Math.abs(toX - x);
        const dy = Math.abs(toY - y);
        const stepX = Math.sign(toX - x);
        const stepY = Math.sign(toY - y);
        // Fill gaps between pointer events, keeping the channel four-connected.
        let progressedX = 0;
        let progressedY = 0;
        while (x !== toX || y !== toY) {
            if (y === toY || (x !== toX && (0.5 + progressedX) * dy <= (0.5 + progressedY) * dx)) {
                x += stepX;
                progressedX++;
            } else {
                y += stepY;
                progressedY++;
            }
            this.paint(y * BEACH_COLUMNS + x);
        }
    }

    private endStroke (pointer: Phaser.Input.Pointer) {
        if (pointer.id === this.gestureId) this.gestureId = -1;
    }

    private paint (i: number) {
        if (this.visited.has(i)) return;
        this.visited.add(i);
        this.model.apply(i, this.selected);
        this.dirty = true;
    }

    update (_time: number, delta: number) {
        this.nextTick += Math.min(delta, TICK_MS * 3);
        while (this.nextTick >= TICK_MS) {
            this.model.step();
            this.wave++;
            this.nextTick -= TICK_MS;
            this.dirty = true;
        }
        if (this.dirty) this.drawBeach();
    }

    private drawBeach () {
        this.dirty = false;
        const g = this.field;
        g.clear();
        g.fillStyle(0xca9659).fillRoundedRect(LEFT - 5, TOP - 5, CELL * BEACH_COLUMNS + 10, CELL * BEACH_ROWS + 10, 12);
        for (let row = 0; row < BEACH_ROWS; row++) {
            for (let col = 0; col < BEACH_COLUMNS; col++) {
                const i = row * BEACH_COLUMNS + col;
                const x = LEFT + col * CELL;
                const y = TOP + row * CELL;
                const sand = this.model.sand[i];
                const depth = this.model.depth[i];
                g.fillStyle(SAND_COLOURS[sand + 3]).fillRoundedRect(x + 1, y + 1, CELL - 2, CELL - 2, 7);
                g.fillStyle(sand < 0 ? 0x865130 : 0xb1763e, 0.33);
                for (let fleck = 0; fleck < 3; fleck++) {
                    g.fillCircle(x + 12 + ((i * 19 + fleck * 27) % 46), y + 12 + ((i * 17 + fleck * 21) % 44), 1.7);
                }
                if (sand !== 0) {
                    g.lineStyle(2, sand > 0 ? 0xfff7d4 : 0x985b38, 0.58);
                    const margin = 5 + Math.abs(sand) * 2;
                    g.strokeRoundedRect(x + margin, y + margin, CELL - 2 * margin, CELL - 2 * margin, 9);
                }
                if (depth > 0.012) {
                    const margin = Math.max(1, 9 - depth * 30);
                    const alpha = Math.min(0.94, 0.42 + depth * 0.85);
                    g.fillStyle(0x2099cb, alpha)
                        .fillRoundedRect(x + margin, y + margin, CELL - 2 * margin, CELL - 2 * margin, 7);
                    const shimmer = Math.sin((this.wave + col + row * 3) * 0.23) * 5;
                    g.lineStyle(3, 0xd9f7ff, 0.65).lineBetween(x + 21 + shimmer, y + 37, x + 40 + shimmer, y + 37);
                }
                if (this.model.castles[i]) this.drawCastle(x, y);
                if (this.model.source === i) {
                    g.fillStyle(0xb7eeff).fillCircle(x + 34, y + 32, 12);
                    g.lineStyle(3, 0x145778).strokeCircle(x + 34, y + 32, 12);
                    g.fillStyle(0xffffff).fillCircle(x + 30, y + 29, 3);
                }
            }
        }
        const inset = horizontalInset(this);
        g.fillStyle(0x2188b2).fillRect(-inset, SHORE + 6, GAME_WIDTH + 2 * inset, GAME_HEIGHT - SHORE - 6);
        for (let x = -inset; x <= GAME_WIDTH + inset; x += 16) {
            const ripple = Math.sin(x / 30 + this.wave * 0.13) * 4;
            g.fillStyle(0x57bbd1).fillRect(x, SHORE + ripple, 17, 36);
            g.fillStyle(0xd1f4ed, 0.92).fillRect(x, SHORE + ripple, 17, 4);
        }
        for (let i = 0; i < 15; i++) {
            const x = 44 + 86 * i;
            const y = SHORE + 52 + (i * 11) % 54;
            g.lineStyle(3, 0xb1eeeb, 0.52).lineBetween(x, y, x + 32, y);
        }
        g.lineStyle(3, 0xffffff, 0.8);
        for (let col = 0; col < BEACH_COLUMNS; col++) {
            if (this.model.outfall[col] <= 0.004) continue;
            const x = LEFT + col * CELL + CELL / 2;
            g.lineBetween(x - 12, SHORE + 15, x + 12, SHORE + 15);
        }
    }

    private drawCastle (x: number, y: number) {
        const g = this.field;
        g.fillStyle(0x8d5737).fillRoundedRect(x + 11, y + 29, 46, 29, 3);
        g.fillStyle(0xffd999).fillRect(x + 15, y + 31, 38, 22);
        for (const offset of [15, 30, 45]) g.fillRect(x + offset, y + 23, 8, 10);
        g.fillStyle(0x9e6241).fillRoundedRect(x + 29, y + 40, 10, 15, 4);
        g.lineStyle(2, 0x714244).lineBetween(x + 33, y + 24, x + 33, y + 10);
        g.fillStyle(0xd74d68).fillTriangle(x + 34, y + 10, x + 50, y + 15, x + 34, y + 20);
    }
}
