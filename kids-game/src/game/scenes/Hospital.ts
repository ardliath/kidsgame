import * as Phaser from 'phaser';
import { createIndoorWalker, stepIndoorWalker } from '../indoorWalker';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import { HospitalCare, PATIENTS, PRETEND_MEDICINES, WARD_COUNT, type PretendMedicine } from '../hospitalCare';

const INK = 0x253e4b;
const GREEN = 0x266c61;
const MEDICINE_COLOUR: Record<PretendMedicine, number> = { Star: 0xf6d273, Heart: 0xf3a6b3, Moon: 0xbcc7fa };
const WARD_NAMES = ['Reception', 'Sunflower Ward', 'Robin Ward', 'Seashell Ward', 'Orchard Ward', 'Rainbow Ward', 'Sky Ward'];
const FLOOR_Y = 704;
const LEFT_WALL = 405, RIGHT_WALL = 1210, LIFT_X = 438, DESK_X = 976;
const bedX = (index: number) => index === 0 ? 626 : 1042;
const WARD_COLOURS = [0xf3e8d2, 0xf8e8af, 0xf3d6c6, 0xd7eef6, 0xe1eed3, 0xf0def1, 0xe1e9fb];

export class Hospital extends Phaser.Scene {
    private readonly model = new HospitalCare();
    private contents?: Phaser.GameObjects.Container;
    private travelling = false;
    private status = '';
    private walker?: ReturnType<typeof createIndoorWalker>;
    private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
    private pointerDirections = new Map<number, number>();
    private destination?: { x: number; arrive?: () => void };

    constructor () { super('Hospital'); }

    create () {
        layoutActivity(this, 0xfaf7ec);
        this.contents = undefined;
        this.travelling = false;
        this.model.visit(0);
        this.status = '';
        this.destination = undefined;
        this.pointerDirections.clear();
        this.walker = createIndoorWalker(this, LIFT_X, FLOOR_Y, (this.registry.get('carColour') as number) ?? 0xe53935);
        this.walker.body.setScale(.73);
        this.draw();
        this.cursors = this.input.keyboard?.createCursorKeys();
        this.input.keyboard?.on('keydown', this.onKey, this);
        this.input.on('pointerup', this.releasePointer, this);
        this.input.on('pointerupoutside', this.releasePointer, this);
        this.input.on('gameout', this.clearDirections, this);
        this.game.events.on('blur', this.clearDirections, this);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.onKey, this);
            this.input.off('pointerup', this.releasePointer, this);
            this.input.off('pointerupoutside', this.releasePointer, this);
            this.input.off('gameout', this.clearDirections, this);
            this.game.events.off('blur', this.clearDirections, this);
            this.clearDirections();
            this.destination = undefined;
            this.walker = undefined;
            this.contents = undefined;
        });
    }

    private onKey (event: KeyboardEvent) {
        if (event.repeat) return;
        if (event.key === 'Escape') { this.leave(); return; }
        const key = event.key.toLowerCase();
        if (/^[0-6]$/.test(key)) this.ride(Number(key));
        if (key === 'z') this.choose('Star');
        if (key === 'x') this.choose('Heart');
        if (key === 'c') this.choose('Moon');
        if (key === 'a' || key === 'd') {
            const p = this.model.patientsHere()[key === 'a' ? 0 : 1];
            if (p) this.goTo(bedX(p.id % 2), () => this.give(p.id));
        }
    }

    private releasePointer (pointer: Phaser.Input.Pointer) {
        this.pointerDirections.delete(pointer.id);
    }

    private clearDirections () {
        this.pointerDirections.clear();
    }

    private goTo (x: number, arrive?: () => void) {
        if (!this.travelling) this.destination = { x, arrive };
    }

    update (_time: number, delta: number) {
        const walker = this.walker;
        if (!walker || this.travelling) return;
        const directions = [...this.pointerDirections.values()];
        const left = this.cursors?.left.isDown || directions.includes(-1);
        const right = this.cursors?.right.isDown || directions.includes(1);
        if (left || right) this.destination = undefined;
        const target = this.destination;
        const dir = target ? Math.sign(target.x - walker.body.x) : Number(!!right) - Number(!!left);
        if (target && Math.abs(target.x - walker.body.x) <= 2) {
            walker.body.x = target.x;
            this.destination = undefined;
            stepIndoorWalker(walker, 0, delta, LEFT_WALL, RIGHT_WALL);
            target.arrive?.();
        } else {
            const min = target && dir < 0 ? target.x : LEFT_WALL;
            const max = target && dir > 0 ? target.x : RIGHT_WALL;
            stepIndoorWalker(walker, dir, Math.min(delta, 70), min, max);
        }
        walker.body.setScale(Math.sign(walker.body.scaleX || 1) * .73, .73);
    }

    private leave () {
        this.scene.stop();
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
    }

    private ride (floor: number) {
        if (this.travelling || floor === this.model.floor || floor < 0 || floor > WARD_COUNT) return;
        this.goTo(LIFT_X, () => this.takeLift(floor));
    }

    private takeLift (floor: number) {
        this.travelling = true;
        this.clearDirections();
        this.walker?.body.setVisible(false);
        this.status = 'The lift doors are closing…';
        this.draw();
        this.time.delayedCall(420, () => {
            this.model.visit(floor);
            this.travelling = false;
            this.walker?.body.setVisible(true);
            this.status = floor === 0 ? 'Lift doors open at Reception.' : `Lift doors open on Floor ${floor}.`;
            this.draw();
        });
    }

    private choose (medicine: PretendMedicine) {
        if (this.travelling) return;
        this.model.choose(medicine);
        this.status = `${medicine} chosen. Tap a matching patient to walk over and help.`;
        this.draw();
    }

    private give (id: number) {
        if (this.travelling) return;
        const result = this.model.help(id);
        const patient = PATIENTS.find(p => p.id === id);
        if (result === 'not-here' || !patient) return;
        this.status = result === 'helped' ? `${patient.name} feels better. Thank you, hospital helper!`
            : result === 'better' ? `${patient.name} is already feeling better.`
                : result === 'choose' ? 'Pick a pretend medicine from the tray first.'
                    : `${patient.name} needs ${patient.medicine}. Try matching the picture and name.`;
        this.draw();
        if (result === 'helped') {
            this.sparkles(bedX(id % 2), 390);
        }
    }

    private box (x: number, y: number, w: number, h: number, fill: number, stroke = INK) {
        const g = this.add.graphics();
        g.fillStyle(fill).fillRoundedRect(x, y, w, h, 16);
        if (stroke) g.lineStyle(3, stroke).strokeRoundedRect(x, y, w, h, 16);
        this.contents!.add(g);
        return g;
    }

    private label (x: number, y: number, value: string, size: number, colour = '#253e4b', left = false) {
        const t = this.add.text(x, y, value, {
            fontFamily: 'Arial, sans-serif', fontSize: size, fontStyle: 'bold', color: colour
        }).setOrigin(left ? 0 : .5, .5);
        this.contents!.add(t);
        return t;
    }

    private button (name: string, x: number, y: number, w: number, h: number, value: string, fill: number,
        onPress: () => void, opts: { disabled?: boolean; light?: boolean; size?: number; active?: boolean } = {}) {
        this.box(x, y, w, h, fill, opts.active ? 0x18846d : INK);
        const t = this.label(x + w / 2, y + h / 2, value, opts.size ?? 24,
            opts.light ? '#ffffff' : '#253e4b').setName(`${name}-label`);
        const hit = this.add.zone(x + w / 2, y + h / 2, w, h).setName(name);
        this.contents!.add(hit);
        if (!opts.disabled) {
            hit.setInteractive({ useHandCursor: true }).on('pointerdown', onPress);
        } else t.setAlpha(.72);
    }

    private symbol (x: number, y: number, medicine: PretendMedicine, scale = 1) {
        const g = this.add.graphics().setPosition(x, y).setScale(scale);
        this.contents!.add(g);
        const c = MEDICINE_COLOUR[medicine];
        g.lineStyle(3, INK).fillStyle(c);
        if (medicine === 'Star') {
            g.beginPath();
            for (let i = 0; i < 10; i++) {
                const angle = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 10 : 21;
                const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
                if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.closePath().fillPath().strokePath();
        } else if (medicine === 'Heart') {
            // Small pictogram, independent of platform emoji rendering.
            g.fillCircle(-7, -4, 10).fillCircle(7, -4, 10).fillTriangle(-16, -1, 16, -1, 0, 19);
        } else {
            g.fillCircle(0, 0, 18).strokeCircle(0, 0, 18);
            g.fillStyle(0xfffcf4).fillCircle(9, -6, 13);
        }
    }

    private draw () {
        this.contents?.destroy(true);
        this.contents = this.add.container(0, 0);
        this.contents.add(stretchActivityBackdrop(this, this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xfaf7ec).setOrigin(0)));
        this.contents.add(stretchActivityBackdrop(this, this.add.rectangle(0, 0, GAME_WIDTH, 124, GREEN).setOrigin(0)));
        this.label(42, 49, 'Home Town Hospital', 48, '#ffffff', true);
        this.label(45, 101, 'Pretend medicine • Help the town feel better', 24, '#ecfff0', true);
        this.label(985, 61, `${this.model.count} / ${PATIENTS.length} better`, 27, '#ffffff').setName('hospital-score');
        this.button('hospital-exit', 1128, 29, 116, 61, 'Exit', 0xffefc6, () => this.leave());
        this.box(32, 150, 289, 695, 0xe0eae8);
        this.label(177, 197, 'Lift', 39);
        this.box(66, 233, 221, 69, 0x253e4b, 0);
        this.label(177, 267, this.travelling ? 'Going…' : this.model.floor ? `Floor ${this.model.floor}` : 'Ground floor',
            26, '#efffda').setName('lift-display');
        this.label(177, 333, 'Choose a floor', 21);
        const liftButtons = [6, 5, 4, 3, 2, 1, 0];
        liftButtons.forEach((floor, i) => {
            const selected = this.model.floor === floor;
            const clear = floor > 0 && PATIENTS.filter(p => p.floor === floor).every(p => this.model.isBetter(p.id));
            this.button(`lift-floor-${floor}`, 62 + (i % 2) * 119, 365 + Math.floor(i / 2) * 78,
                floor ? 108 : 227, 64, floor ? `F${floor}${clear ? ' ✓' : ''}` : 'G • Reception',
                selected ? 0xf6db85 : 0xf7fbf6, () => this.ride(floor),
                { disabled: this.travelling, active: selected, size: floor ? 28 : 23 });
        });
        this.label(177, 692, 'Walk left or right', 20);
        this.walkButton(109, -1);
        this.walkButton(245, 1);
        this.label(379, 167, this.model.complete ? 'All patients feel better!' : WARD_NAMES[this.model.floor], 36, '#253e4b', true)
            .setName('hospital-ward-label');
        const tint = WARD_COLOURS[this.model.floor];
        this.room(tint);
        if (this.model.floor === 0) {
            this.reception();
        } else {
            this.model.patientsHere().forEach((p, i) => this.patientCard(p.id, i, tint));
        }

        this.box(371, 726, 874, 120, 0xe7f2eb);
        this.label(398, 754, 'Pretend medicine tray', 21, '#253e4b', true);
        PRETEND_MEDICINES.forEach((medicine, i) => {
            const x = 396 + i * 276;
            const isSelected = this.model.selected === medicine;
            this.button(`medicine-${medicine.toLowerCase()}`, x, 777, 252, 52, medicine, MEDICINE_COLOUR[medicine],
                () => this.choose(medicine), { active: isSelected, disabled: this.travelling });
            this.symbol(x + 36, 803, medicine, .69);
            if (isSelected) this.label(x + 215, 803, '✓', 26);
        });

        this.box(32, 877, 1213, 56, 0xf5e9b6);
        this.label(54, 905, this.status || 'Hold an arrow or tap the floor to walk. Visit the desk or take the lift.',
            22, '#253e4b', true).setName('hospital-status');
    }

    private walkButton (x: number, direction: number) {
        const y = 775;
        this.contents!.add(this.add.circle(x, y, 49, GREEN).setStrokeStyle(4, INK));
        const points = direction < 0 ? [34, 0, 34, 40, 0, 20] : [0, 0, 0, 40, 34, 20];
        this.contents!.add(this.add.triangle(x, y, points[0], points[1], points[2], points[3], points[4], points[5], 0xffffff));
        const zone = this.add.zone(x, y, 112, 110).setName(direction < 0 ? 'hospital-walk-left' : 'hospital-walk-right');
        this.contents!.add(zone);
        if (!this.travelling) zone.setInteractive().on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.destination = undefined;
            this.pointerDirections.set(pointer.id, direction);
        });
    }

    private room (tint: number) {
        this.box(371, 216, 874, 505, tint);
        const g = this.add.graphics();
        this.contents!.add(g);
        g.fillStyle(0xffffff, .42).fillRect(375, 239, 865, 49);
        g.fillStyle(0x80919b).fillRect(375, 548, 865, 9);
        g.fillStyle(0xdbe5e6).fillRect(375, 557, 865, 159);
        g.lineStyle(2, 0xb7c9c9);
        for (let x = 395; x < 1240; x += 49) g.lineBetween(x, 557, Math.max(375, Math.min(1240, x + (x - 808) * .13)), 716);
        for (const y of [585, 624, 672]) g.lineBetween(375, y, 1240, y);
        this.box(386, 366, 105, 189, 0x657c84);
        this.box(398, 410, 81, 143, this.travelling ? 0x475b64 : 0xe0efea);
        this.contents!.add(this.add.rectangle(438, 481, 3, 143, INK));
        this.label(LIFT_X, 386, this.travelling ? '…' : 'LIFT', 18, '#ffffff');
        const walkZone = this.add.zone(808, 670, 862, 94).setName('hospital-walk-floor');
        this.contents!.add(walkZone);
        if (!this.travelling) walkZone.setInteractive().on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
            this.goTo(Phaser.Math.Clamp(point.x, LEFT_WALL, RIGHT_WALL));
        });
    }

    private reception () {
        this.label(808, 268, this.model.complete ? 'Everybody is feeling better!' : 'Welcome to Reception', 32);
        this.box(546, 392, 228, 146, 0xb4d9d3);
        this.box(558, 459, 202, 51, 0x7bb1a9);
        this.label(659, 420, 'Waiting area', 19);
        this.box(872, 360, 207, 198, 0xcce9dd);
        this.label(DESK_X, 384, 'RECEPTION', 23);
        const clerk = this.add.graphics();
        this.contents!.add(clerk);
        clerk.fillStyle(0x497d72).fillRoundedRect(DESK_X - 33, 461, 66, 48, 14);
        clerk.fillStyle(0xb87b55).fillCircle(DESK_X, 441, 26);
        clerk.fillStyle(0x392e35).fillRoundedRect(DESK_X - 26, 415, 52, 17, 8);
        clerk.fillStyle(INK).fillCircle(DESK_X - 8, 442, 2.6).fillCircle(DESK_X + 8, 442, 2.6)
            .lineStyle(3, INK).lineBetween(DESK_X - 5, 454, DESK_X + 5, 454);
        this.box(855, 490, 241, 67, 0x7bb1a9);
        this.button(this.model.complete ? 'hospital-reset' : 'hospital-reception-desk', 853, 573, 246, 52,
            this.model.complete ? 'Start a new shift' : 'Talk to reception', 0xffefc6, () => this.goTo(DESK_X, () => {
                if (this.model.complete) {
                    this.model.reset();
                    this.status = 'A new shift has started. Choose a ward.';
                } else this.status = 'Hello, helper! Take the lift and match each patient’s pretend medicine.';
                this.draw();
            }), { disabled: this.travelling, size: 20 });
    }

    private patientCard (id: number, index: number, tint: number) {
        const p = PATIENTS[id];
        const centre = bedX(index), left = centre - 156;
        const better = this.model.isBetter(id);
        this.box(centre - 112, 301, 224, 219, tint);
        this.label(centre, 320, p.name, 27);
        this.box(left + 39, 348, 234, 208, 0xe8ece3);
        this.box(left + 83, 351, 146, 79, 0xffffff, 0);
        const person = this.add.graphics();
        this.contents!.add(person);
        const s = [0xa16647, 0xf0bc92, 0xb77953, 0xf2caa3][id % 4];
        const headY = 394;
        person.fillStyle(s).fillCircle(centre, headY, 37);
        person.lineStyle(3, INK).strokeCircle(centre, headY, 37);
        person.fillStyle([0x392e35, 0x59423c, 0x332522, 0x784a3b][id % 4]);
        person.fillRoundedRect(centre - 34, headY - 36, 68, 22, 11);
        person.fillStyle(INK).fillCircle(centre - 12, headY + 1, 3).fillCircle(centre + 12, headY + 1, 3);
        person.lineStyle(3, INK);
        if (better) person.beginPath().arc(centre, headY + 6, 12, .22, Math.PI - .22).strokePath();
        else person.lineBetween(centre - 7, headY + 18, centre + 7, headY + 18);
        this.box(left + 42, 436, 228, 85, better ? 0xb8e4bd : 0xa8cadc, 0);
        if (better) this.label(centre, 476, 'Feeling better!', 23).setName(`patient-${id}-better`);
        else {
            this.symbol(centre - 58, 474, p.medicine, .69);
            this.label(centre + 19, 474, `Needs ${p.medicine}`, 20);
        }
        this.button(`patient-${id}-give`, centre - 122, 568, 244, 55,
            better ? 'Helped ✓' : 'Walk over & help', better ? 0xc3e8cc : 0xfff1cb,
            () => this.goTo(centre, () => this.give(id)), { disabled: better || this.travelling, size: 20 });
    }

    private sparkles (x: number, y: number) {
        for (let i = 0; i < 7; i++) {
            const angle = i * Math.PI * 2 / 7, radius = 73;
            const dot = this.add.star(x, y, 5, 4, 11, 0xf6c859).setDepth(3);
            this.tweens.add({ targets: dot, x: x + Math.cos(angle) * radius,
                y: y + Math.sin(angle) * radius, alpha: 0, scale: .4, duration: 525,
                onComplete: () => dot.destroy() });
        }
    }
}
