import { Scene, type GameObjects, type Input } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import {
    BATTER_INGREDIENTS, DOUGHNUT_FILLINGS, DOUGHNUT_GLAZES, DOUGHNUT_TOPPINGS,
    DoughnutRecipe, FRY_DURATION, STIR_STEPS, type DoughnutStage
} from '../doughnutRecipe';

const INK = 0x362132;
const CREAM = 0xfff1ce;
const ROSE = 0xe7798d;
const JADE = 0x418c79;
const AMBER = 0xffc764;
const STAGE_X = 469;
const STAGE_Y = 514;
const CARD_X = 1044;
const CARD_START = 320;
const CARD_GAP = 132;

type Prop = 'bowl' | 'spoon' | 'fryer' | 'inject' | 'glaze' | 'toppings' | 'doughnut' |
    'flour' | 'milk' | 'egg' | 'cream' | 'chocolate' | 'jam' | 'vanilla' | 'pink' |
    'sprinkles' | 'nuts' | 'plain' | 'done' | 'again' | 'down' | 'up';
type G = GameObjects.Graphics;
type Layer = GameObjects.Container;

const STAGES: { id: DoughnutStage; icon: Prop; label: string }[] = [
    { id: 'batter', icon: 'bowl', label: 'BATTER' },
    { id: 'mix', icon: 'spoon', label: 'MIX' },
    { id: 'fry', icon: 'fryer', label: 'FRY' },
    { id: 'fill', icon: 'inject', label: 'FILL' },
    { id: 'glaze', icon: 'glaze', label: 'GLAZE' },
    { id: 'top', icon: 'toppings', label: 'TOP' },
    { id: 'serve', icon: 'doughnut', label: 'DONE' }
];
const FILL_COLOUR = { cream: 0xffedb3, chocolate: 0x60382b, jam: 0xc43862 };
const GLAZE_COLOUR = { vanilla: 0xffdfb0, pink: 0xec759e, chocolate: 0x764535 };
const LABEL: Partial<Record<Prop, string>> = {
    flour: 'Flour', milk: 'Milk', egg: 'Egg', cream: 'Cream', chocolate: 'Chocolate',
    jam: 'Berry jam', vanilla: 'Vanilla', pink: 'Strawberry', sprinkles: 'Sprinkles', nuts: 'Nuts'
};

function rect(g: G, x: number, y: number, w: number, h: number, colour: number, radius = 10, border = 4)
{
    g.fillStyle(colour).fillRoundedRect(x, y, w, h, radius);
    if (border) g.lineStyle(border, INK).strokeRoundedRect(x, y, w, h, radius);
}

function ellipse(g: G, x: number, y: number, w: number, h: number, colour: number, border = 4)
{
    g.fillStyle(colour).fillEllipse(x, y, w, h);
    if (border) g.lineStyle(border, INK).strokeEllipse(x, y, w, h);
}

function line(g: G, x: number, y: number, x2: number, y2: number, colour = INK, width = 5)
{
    g.lineStyle(width, colour).lineBetween(x, y, x2, y2);
}

function path(g: G, points: [number, number][], colour: number, border = 4)
{
    const [first, ...rest] = points;
    g.beginPath().moveTo(...first);
    for (const point of rest) g.lineTo(...point);
    g.closePath().fillStyle(colour).fillPath();
    if (border) g.lineStyle(border, INK).strokePath();
}

function arrow(g: G, up: boolean)
{
    const direction = up ? -1 : 1;
    path(g, [[-9,-29*direction],[9,-29*direction],[9,1*direction],[23,1*direction],
        [0,29*direction],[-23,1*direction],[-9,1*direction]], AMBER);
}

export class DoughnutShop extends Scene
{
    private houseId = '';
    private recipe = new DoughnutRecipe();
    private frame!: Layer;
    private art!: G;
    private status!: GameObjects.Text;
    private stageHotspot?: GameObjects.Zone;
    private stirOrigin?: { x: number; y: number };
    private previousTime = 0;

    constructor()
    {
        super('DoughnutShop');
    }

    init(data: { houseId?: string })
    {
        this.houseId = data?.houseId ?? '';
    }

    create()
    {
        this.recipe = new DoughnutRecipe();
        this.stirOrigin = undefined;
        this.stageHotspot = undefined;
        this.previousTime = 0;
        layoutActivity(this, 0x673b4b);
        const backdrop = this.add.graphics().setName('doughnut-room').setData('houseId', this.houseId);
        this.drawRoom(backdrop);
        stretchActivityBackdrop(this, backdrop);
        this.drawCounters(this.add.graphics());
        const title = this.add.graphics().setPosition(640, 68);
        rect(title, -254, -31, 508, 70, INK, 22, 0);
        rect(title, -254, -38, 508, 70, CREAM, 22);
        this.label(640, 66, 'Pier Doughnuts', 40, 'Georgia');
        const emblem = this.add.graphics().setPosition(443, 65).setScale(.63);
        this.prop(emblem, 'doughnut');
        const emblem2 = this.add.graphics().setPosition(837, 65).setScale(.63);
        this.prop(emblem2, 'doughnut');

        this.add.circle(GAME_WIDTH - 62, 62, 32, 0xe95e69).setStrokeStyle(5, INK);
        this.label(GAME_WIDTH - 62, 60, '×', 46).setColor('#fff5dc');
        this.add.zone(GAME_WIDTH - 62, 62, 110, 110).setName('doughnut-close')
            .setInteractive({ useHandCursor: true }).on('pointerdown', () => this.close());

        this.frame = this.add.container(0, 0);
        this.render();
        this.input.on('pointermove', this.dragStir, this);
        this.input.on('pointerup', this.clearStir, this);
        this.input.on('pointerupoutside', this.clearStir, this);
        this.events.once('shutdown', () => {
            this.input.off('pointermove', this.dragStir, this);
            this.input.off('pointerup', this.clearStir, this);
            this.input.off('pointerupoutside', this.clearStir, this);
        });
    }

    private label(x: number, y: number, value: string, size: number, font = 'Arial Rounded MT Bold, Arial')
    {
        return this.add.text(x, y, value, {
            fontFamily: font, fontStyle: 'bold', fontSize: size, color: '#362132'
        }).setOrigin(.5);
    }

    private drawRoom(g: G)
    {
        g.fillStyle(0xfee5cf).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
        for (let x = 0; x < GAME_WIDTH; x += 80)
        {
            g.fillStyle(x % 160 === 0 ? 0xffd9d2 : 0xffecd7).fillRect(x, 0, 80, 480);
        }
        rect(g, 0, 414, GAME_WIDTH, 546, 0xefaaa1, 6, 0);
        for (let y = 445; y < GAME_HEIGHT; y += 79)
        {
            line(g, 0, y, GAME_WIDTH, y, 0xfbc8b7, 2);
        }
        rect(g, 0, 876, GAME_WIDTH, 84, 0x673b4b, 8, 0);
        for (let x = 0; x < GAME_WIDTH; x += 57) rect(g, x, 891, 43, 61, x % 114 === 0 ? 0x7d485a : 0x875062, 9, 0);
        line(g, 0, 875, GAME_WIDTH, 875, INK, 7);
    }

    private drawCounters(g: G)
    {
        rect(g, 43, 113, 101, 98, 0x8cd6db, 14, 4);
        g.fillStyle(0x55afc5).fillRect(50, 159, 87, 41);
        g.fillStyle(0xffe478).fillCircle(68, 137, 13);
        g.fillStyle(0xffe9a0).fillEllipse(94, 198, 87, 12);
        line(g, 93, 118, 93, 205, CREAM, 5);
        line(g, 47, 157, 140, 157, CREAM, 5);
        rect(g, 42, 250, 792, 607, ROSE, 30, 0);
        rect(g, 42, 237, 792, 607, 0xf9d3ae, 30, 6);
        rect(g, 65, 262, 746, 554, 0xffedce, 25, 3);
        for (let x = 92; x <= 793; x += 33)
        {
            ellipse(g, x, 286, 4, 4, 0xe5b48e, 0);
            ellipse(g, x, 792, 4, 4, 0xe5b48e, 0);
        }
        rect(g, 854, 237, 383, 607, 0x743446, 30, 6);
        rect(g, 877, 253, 337, 572, 0xa95e70, 21, 0);
    }

    private render()
    {
        const step = STAGES.findIndex(stage => stage.id === this.recipe.stage);
        this.stageHotspot = undefined;
        this.frame.removeAll(true);
        const rail = this.add.graphics();
        rect(rail, 162, 120, 956, 91, 0xf9d8bd, 30);
        line(rail, 239, 157, 1041, 157, 0xac686e, 6);
        this.frame.add(rail);
        STAGES.forEach((stage, index) =>
        {
            const x = 239 + 134 * index;
            const badge = this.add.graphics().setPosition(x, 157);
            ellipse(badge, 0, 0, index === step ? 65 : 57, index === step ? 65 : 57, index === step ? AMBER : index < step ? 0xa7d2aa : 0xffe7d3, index === step ? 5 : 3);
            const art = this.add.graphics().setPosition(x, 156).setScale(.39);
            this.prop(art, stage.icon);
            this.frame.add([badge, art, this.label(x, 195, stage.label, 15)]);
        });
        this.art = this.add.graphics().setPosition(STAGE_X, STAGE_Y);
        this.status = this.label(STAGE_X, 765, '', 31);
        this.frame.add([this.art, this.status]);

        const recipe = this.recipe;
        switch (recipe.stage)
        {
            case 'batter':
                this.status.setText('Tap the three ingredients');
                BATTER_INGREDIENTS.forEach((id, i) => this.card(i, id, LABEL[id]!, () => { recipe.add(id); this.render(); }, recipe.batter.has(id), recipe.batter.has(id)));
                break;
            case 'mix':
                this.status.setText('Stir the bowl');
                this.stageTap(() => this.stir(), 'doughnut-stir');
                this.card(0, 'spoon', 'Stir', () => this.stir());
                break;
            case 'fry':
                this.status.setText(recipe.fryer === 'up' ? 'Lower the basket' : recipe.fryer === 'ready' ? 'Lift the basket!' : 'Watch it bubble…');
                if (recipe.fryer !== 'down')
                {
                    const lift = recipe.fryer === 'ready';
                    const tap = () => { recipe.tapFryer(); this.render(); };
                    this.stageTap(tap, lift ? 'doughnut-lift' : 'doughnut-lower');
                    this.card(0, lift ? 'up' : 'down', lift ? 'Lift' : 'Lower', tap);
                }
                break;
            case 'fill':
                this.status.setText(recipe.filling ? 'Tap the doughnut to fill it' : 'Pick a filling');
                DOUGHNUT_FILLINGS.forEach((id, i) => this.card(i, id, LABEL[id]!, () => { recipe.chooseFilling(id); this.render(); }, recipe.filling === id));
                if (recipe.filling) this.stageTap(() => { recipe.inject(); this.render(); }, 'doughnut-inject');
                break;
            case 'glaze':
                this.status.setText('Choose a glaze');
                DOUGHNUT_GLAZES.forEach((id, i) => this.card(i, id, LABEL[id]!, () => { recipe.coat(id); this.render(); }, false, false, GLAZE_COLOUR[id]));
                break;
            case 'top':
                this.status.setText('Sprinkle some on, or leave it plain');
                DOUGHNUT_TOPPINGS.forEach((id, i) => this.card(i, id, LABEL[id]!, () => { recipe.toggleTopping(id); this.render(); }, recipe.toppings.has(id)));
                this.card(3, 'plain', 'No toppings', () => { recipe.leavePlain(); this.render(); }, recipe.toppings.size === 0);
                this.card(4, 'done', 'Done', () => { recipe.serve(); this.render(); }, false, false, 0xbbe1ad);
                break;
            case 'serve':
                this.status.setText('Made by you!');
                this.card(0, 'again', 'Make another', () => { this.recipe = new DoughnutRecipe(); this.render(); }, false, false, 0xbbe1ad);
                break;
        }
        this.paintStage(this.previousTime);
    }

    private card(index: number, prop: Prop, label: string, activate: () => void, selected = false, disabled = false, colour = CREAM)
    {
        const y = this.recipe.stage === 'top' ? 310 + 112 * index : CARD_START + CARD_GAP * index;
        const panel = this.add.graphics().setPosition(CARD_X, y);
        rect(panel, -148, -47, 296, 106, INK, 21, 0);
        rect(panel, -148, -54, 296, 106, disabled ? 0xe0dbbf : selected ? 0xd3e7ad : colour, 21, selected ? 6 : 4);
        const icon = this.add.graphics().setPosition(CARD_X - 90, y - 3).setScale(.84);
        this.prop(icon, prop);
        const text = this.label(CARD_X + 29, y - 2, label, label.length > 10 ? 23 : 26);
        this.frame.add([panel, icon, text]);
        if (selected)
        {
            const check = this.add.graphics().setPosition(CARD_X + 121, y - 34).setScale(.37);
            this.prop(check, 'done');
            this.frame.add(check);
        }
        if (!disabled)
        {
            const zone = this.add.zone(CARD_X, y, 299, 108).setName('doughnut-card-' + prop)
                .setInteractive({ useHandCursor: true }).on('pointerdown', activate);
            this.frame.add(zone);
        }
    }

    private stageTap(activate: () => void, name: string)
    {
        this.stageHotspot = this.add.zone(STAGE_X, STAGE_Y, 600, 420).setName(name)
            .setInteractive({ useHandCursor: true }).on('pointerdown', (pointer: Input.Pointer) => {
                if (this.recipe.stage === 'mix') this.stirOrigin = { x: pointer.worldX, y: pointer.worldY };
                activate();
            });
        this.frame.add(this.stageHotspot);
    }

    private stir()
    {
        this.recipe.stir();
        if (this.recipe.stage !== 'mix')
        {
            this.clearStir();
            this.render();
        }
        else this.paintStage(this.previousTime);
    }

    private dragStir(pointer: Input.Pointer)
    {
        if (!this.stirOrigin || !pointer.isDown || this.recipe.stage !== 'mix') return;
        if (Math.abs(pointer.worldX - STAGE_X) > 300 || Math.abs(pointer.worldY - STAGE_Y) > 210) return;
        if (Math.hypot(pointer.worldX - this.stirOrigin.x, pointer.worldY - this.stirOrigin.y) < 34) return;
        this.stirOrigin = { x: pointer.worldX, y: pointer.worldY };
        this.stir();
    }

    private clearStir()
    {
        this.stirOrigin = undefined;
    }

    update(time: number, delta: number)
    {
        this.previousTime = time;
        if (this.recipe.stage === 'fry' && this.recipe.fryer === 'down')
        {
            this.recipe.tick(delta);
            if (this.recipe.fryer !== 'down') this.render();
            else this.paintStage(time);
        }
    }

    private paintStage(time: number)
    {
        const g = this.art;
        const r = this.recipe;
        g.clear();
        if (r.stage === 'batter' || r.stage === 'mix')
        {
            ellipse(g, 0, 152, 468, 64, 0xe7bc99, 0);
            ellipse(g, 0, 62, 404, 190, 0x4b9791, 6);
            ellipse(g, 0, 24, 426, 122, 0x6db3a4, 7);
            ellipse(g, 0, 28, 383, 87, 0x316c6c, 4);
            if (r.batter.has('flour')) ellipse(g, -68, 31, 157, 50, 0xffefd1, 2);
            if (r.batter.has('milk')) ellipse(g, 49, 30, 177, 38, 0xfff9ec, 2);
            if (r.batter.has('egg'))
            {
                ellipse(g, 11, 32, 182, 50, 0xffdd92, 0);
                ellipse(g, 55, 24, 49, 28, 0xffb13b, 2);
            }
            if (r.stage === 'mix')
            {
                ellipse(g, 0, 29, 367, 72, 0xfed88f, 3);
                const phase = r.stirs * 1.08;
                for (let i = 0; i < 23; i++)
                {
                    const a = i * .34 + phase;
                    const reach = 16 + i * 5.6;
                    ellipse(g, Math.cos(a) * reach, 27 + Math.sin(a) * reach / 4, 9, 5, 0xf4b86c, 0);
                }
                const px = Math.cos(phase) * 115;
                line(g, px, 13, 70 - px * .3, -132, INK, 19);
                line(g, px, 13, 70 - px * .3, -132, 0xb87957, 13);
                ellipse(g, px, 20, 62, 30, 0xcd925d, 4);
                this.progress(g, r.stirs, STIR_STEPS);
            }
        }
        else if (r.stage === 'fry')
        {
            rect(g, -228, -120, 456, 272, 0x63858d, 28, 7);
            rect(g, -216, -132, 432, 234, 0x8db1b3, 28, 7);
            rect(g, -179, -98, 358, 161, 0xe0a855, 26, 6);
            rect(g, -165, -88, 330, 141, 0xfac870, 18, 2);
            const basketY = r.fryer === 'up' ? -63 : 0;
            rect(g, -129, -44 + basketY, 258, 93, r.fryer === 'up' ? 0xc9d4c2 : 0xf2bc64, 19, 3);
            for (let i = -103; i <= 103; i += 19) line(g, i, -34 + basketY, i, 39 + basketY, 0x69766b, 2);
            for (let i = -28; i <= 32; i += 14) line(g, -118, i + basketY, 118, i + basketY, 0x69766b, 2);
            line(g, 126, 1 + basketY, 223, 1 + basketY, INK, 11);
            rect(g, 185, -12 + basketY, 77, 24, 0x8d5063, 9);
            this.doughnut(g, -22, 1 + basketY, .48, r.fryer === 'up' ? 0xf5ce91 : 0xce7837);
            if (r.fryer === 'down')
            {
                for (let i = 0; i < 25; i++)
                {
                    const x = ((i * 47) % 282) - 141;
                    const y = 38 - ((time / 18 + i * 13) % 103);
                    const size = 6 + i % 5;
                    ellipse(g, x, y, size, size, 0xffedb3, 1.5);
                }
            }
            if (r.fryer === 'ready') ellipse(g, 176, 121, 23, 23, 0x8de5a0, 3);
            else ellipse(g, 176, 121, 23, 23, 0xe78a72, 3);
            this.progress(g, Math.ceil(r.fryingTime * 6 / FRY_DURATION), 6);
        }
        else
        {
            const scale = r.stage === 'serve' ? 1.7 : 1.43;
            ellipse(g, 0, 95, 500, 190, 0xe9bc96, 0);
            ellipse(g, 0, 66, 489, 179, r.stage === 'serve' ? 0x95c4b5 : 0xffe5b0, 6);
            ellipse(g, 0, 58, 426, 133, r.stage === 'serve' ? 0xcde3bc : 0xffedcd, 3);
            this.doughnut(g, 0, 20, scale, 0xd48645, r.glaze ? GLAZE_COLOUR[r.glaze] : undefined);
            if (r.filling && r.stage !== 'fill')
            {
                ellipse(g, 113 * scale, 40 * scale + 20, 30, 19, FILL_COLOUR[r.filling], 3);
                ellipse(g, 119 * scale, 38 * scale + 20, 9, 5, CREAM, 0);
            }
            if (r.stage === 'fill' && r.filling)
            {
                line(g, 118, 13, 181, -30, INK, 6);
                path(g, [[174,-30],[242,-115],[267,-36],[185,-16]], FILL_COLOUR[r.filling]);
                ellipse(g, 145, 4, 18, 13, FILL_COLOUR[r.filling], 3);
                g.lineStyle(5, 0xc55f74).strokeCircle(119, 20, 28);
            }
            if (r.stage === 'serve')
            {
                for (const [x,y] of [[-226,-101],[-162,-132],[179,-113],[223,-72]])
                {
                    line(g, x-12,y,x+12,y, 0xffb94e, 6);
                    line(g, x,y-12,x,y+12, 0xffb94e, 6);
                }
            }
        }
    }

    private progress(g: G, filled: number, total: number)
    {
        for (let i = 0; i < total; i++)
        {
            const x = (i - (total - 1) / 2) * 42;
            ellipse(g, x, 182, 27, 27, i < filled ? 0x73ba8a : 0xeaccaa, 3);
            if (i < filled) ellipse(g, x - 3, 178, 7, 7, 0xe9ffcb, 0);
        }
    }

    private doughnut(g: G, x: number, y: number, scale = 1, bread = 0xd48645, icing?: number)
    {
        ellipse(g, x, y + 16 * scale, 253 * scale, 126 * scale, 0xb56b43, 5);
        ellipse(g, x, y, 249 * scale, 130 * scale, bread, 5);
        ellipse(g, x, y - 5 * scale, 225 * scale, 111 * scale, icing ?? 0xf0ac5f, 3);
        if (icing)
        {
            for (let i = 0; i < 7; i++)
                ellipse(g, x + (i - 3) * 25 * scale, y + (47 - Math.abs(i - 3) * 5) * scale, 26 * scale, (i % 2 ? 24 : 18) * scale, icing, 0);
        }
        ellipse(g, x, y - 1 * scale, 74 * scale, 39 * scale, 0xae5937, 4);
        ellipse(g, x, y + 6 * scale, 62 * scale, 24 * scale, 0xffe7b7, 2);
        if (icing)
        {
            for (const [pool, topping] of DOUGHNUT_TOPPINGS.entries())
            {
                if (!this.recipe.toppings.has(topping)) continue;
                for (let i = 0; i < 11; i++)
                {
                    const a = i * (Math.PI * 2 / 11) + pool * .29;
                    const tx = x + Math.cos(a) * (83 + pool * 6) * scale;
                    const ty = y + Math.sin(a) * (39 + pool * 2) * scale - 4;
                    if (topping === 'sprinkles') line(g, tx, ty, tx + 8 * scale, ty - 4 * scale, [0xe55a84, 0xffe163, 0x93d06f, 0x7db8dd][i % 4], 4 * scale);
                    else if (topping === 'nuts') ellipse(g, tx, ty, 10 * scale, 6 * scale, 0xe0a66a, 1.2);
                    else ellipse(g, tx, ty, 7 * scale, 7 * scale, 0x442428, 1.2);
                }
            }
        }
    }

    private prop(g: G, prop: Prop)
    {
        if (prop === 'doughnut') this.doughnut(g, 0, -2, .29, 0xe3a062, 0xe972a0);
        else if (prop === 'bowl')
        {
            ellipse(g, 0, 10, 83, 56, 0x4b9791);
            ellipse(g, 0, -5, 87, 33, 0x8ec8ae);
            ellipse(g, 0, -5, 69, 19, 0xffd99b, 2);
        }
        else if (prop === 'spoon')
        {
            line(g, -21, 24, 27, -26, INK, 11);
            line(g, -21, 24, 27, -26, 0xbd7954, 7);
            ellipse(g, -22, 19, 36, 26, 0xcd925d);
        }
        else if (prop === 'fryer')
        {
            rect(g, -42, -28, 84, 60, 0x6f919b, 13);
            rect(g, -34, -23, 67, 34, 0xe9ac50, 9);
            for (let i = -22; i <= 22; i += 11) line(g, i, -18, i, 6, INK, 2);
            ellipse(g, 23, 21, 10, 10, 0x9bdc89, 2);
        }
        else if (prop === 'inject')
        {
            line(g, 10, 6, 31, 30, INK, 5);
            path(g, [[-37,-31],[27,-17],[11,10],[-5,9]], 0xfca4ba);
            ellipse(g, 32, 34, 9, 12, 0xda6884, 2);
        }
        else if (prop === 'glaze')
        {
            path(g, [[-32,-6],[-8,-25],[25,-11],[38,18],[18,33],[-23,32],[-40,15]], 0xf77ca7);
            line(g, -3, -18, 32,-38, INK, 12);
            line(g, -3, -18, 32,-38, 0xcd925d, 7);
        }
        else if (prop === 'sprinkles' || prop === 'toppings')
        {
            rect(g, -28, -20, 47, 55, 0xafd4a0, 11);
            rect(g, -31, -34, 53, 18, 0xe77e94, 4);
            for (const [x,y,c] of [[-15,-1,0xe9668e],[3,0,0xe7ac50],[-8,17,0x4aaec8],[25,23,0xe9668e],[37,8,0xe7ac50]])
                line(g, x, y, x + 8, y - 4, c, 5);
        }
        else if (prop === 'flour')
        {
            path(g, [[-22,-34],[24,-34],[37,22],[28,34],[-28,34],[-37,22]], 0xecd4a4);
            line(g, -23, -25, 24, -25, 0xb3785d, 4);
            for (const y of [-14,-1,12]) { ellipse(g, -6, y + 5, 12, 7, 0xbb9254, 0); ellipse(g, 6, y, 12, 7, 0xbb9254, 0); }
            line(g, 0, -18, 0, 23, 0xbb9254, 3);
        }
        else if (prop === 'milk')
        {
            path(g, [[-24,-15],[-12,-34],[17,-34],[30,-15],[30,36],[-24,36]], 0xfdf1d3);
            path(g, [[-24,-15],[30,-15],[30,24],[-24,24]], 0x83badb, 2);
            ellipse(g, 2, 4, 28, 21, 0xfff9df, 2);
        }
        else if (prop === 'egg')
        {
            ellipse(g, 0, 3, 54, 71, 0xffe8bf);
            ellipse(g, -10, -11, 12, 22, 0xfff6d4, 0);
        }
        else if (prop === 'vanilla' || prop === 'pink' || prop === 'cream' || prop === 'jam')
        {
            const colour = prop === 'vanilla' || prop === 'pink' ? GLAZE_COLOUR[prop] : FILL_COLOUR[prop];
            rect(g, -25, -22, 50, 57, colour, 13);
            rect(g, -28, -36, 56, 18, prop === 'jam' ? 0xbb4968 : 0xf7dda4, 5);
            ellipse(g, 0, 7, 30, 29, CREAM, 2);
            ellipse(g, 0, 7, 17, 17, colour, 1);
        }
        else if (prop === 'chocolate')
        {
            rect(g, -29, -34, 58, 69, 0x935841, 5);
            for (const x of [-23, 3]) for (const y of [-28, -8, 12]) rect(g, x, y, 19, 13, 0x714233, 3, 2);
        }
        else if (prop === 'nuts')
        {
            for (const [x, y] of [[-16,-8],[15,-13],[-5,17],[27,14],[-25,20]])
            {
                ellipse(g, x, y, 24, 17, 0xd69355, 3);
                line(g, x - 4, y - 1, x + 4, y + 2, 0x995d43, 2);
            }
        }
        else if (prop === 'plain') this.doughnut(g, 0, -2, .32);
        else if (prop === 'done' || prop === 'again')
        {
            ellipse(g, 0, 0, 71, 71, JADE);
            if (prop === 'done')
            {
                line(g, -17, 2, -4, 14, CREAM, 7);
                line(g, -4, 14, 19, -13, CREAM, 7);
            }
            else
            {
                g.lineStyle(7, CREAM).beginPath().arc(0, 0, 17, -.7, Math.PI * 1.45).strokePath();
                path(g, [[-13,-20],[3,-23],[1,-7]], CREAM, 0);
            }
        }
        else arrow(g, prop === 'up');
    }

    close()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }
}
