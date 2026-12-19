import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { HospitalCare, PATIENTS, PRETEND_MEDICINES, WARD_COUNT, type PretendMedicine } from '../hospitalCare';

const INK = 0x253e4b;
const GREEN = 0x266c61;
const MEDICINE_COLOUR: Record<PretendMedicine, number> = { Star: 0xf6d273, Heart: 0xf3a6b3, Moon: 0xbcc7fa };
const WARD_NAMES = ['Reception', 'Sunflower Ward', 'Robin Ward', 'Seashell Ward', 'Orchard Ward', 'Rainbow Ward', 'Sky Ward'];
const WARD_COLOURS = [0xf3e8d2, 0xf8e8af, 0xf3d6c6, 0xd7eef6, 0xe1eed3, 0xf0def1, 0xe1e9fb];

export class Hospital extends Phaser.Scene {
    private readonly model = new HospitalCare();
    private contents?: Phaser.GameObjects.Container;
    private travelling = false;
    private status = '';

    constructor () { super('Hospital'); }

    create () {
        this.contents = undefined;
        this.travelling = false;
        this.model.visit(0);
        this.status = '';
        this.draw();
        this.input.keyboard?.on('keydown', this.onKey, this);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.onKey, this);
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
            if (p) this.give(p.id);
        }
    }

    private leave () {
        this.scene.stop();
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
    }

    private ride (floor: number) {
        if (this.travelling || floor === this.model.floor || floor < 0 || floor > WARD_COUNT) return;
        this.travelling = true;
        this.status = 'The lift doors are closing…';
        this.draw();
        this.time.delayedCall(420, () => {
            this.model.visit(floor);
            this.travelling = false;
            this.status = floor === 0 ? 'Lift doors open at Reception.' : `Lift doors open on Floor ${floor}.`;
            this.draw();
        });
    }

    private choose (medicine: PretendMedicine) {
        if (this.travelling) return;
        this.model.choose(medicine);
        this.status = `${medicine} chosen. Tap a patient who asks for ${medicine}.`;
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
            this.sparkles(this.model.patientsHere().indexOf(patient) === 0 ? 600 : 1030, 390);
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
        this.contents.add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xfaf7ec).setOrigin(0));
        this.contents.add(this.add.rectangle(0, 0, GAME_WIDTH, 124, GREEN).setOrigin(0));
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
        this.label(177, 733, 'Tap a lift button', 20);
        this.label(177, 769, 'or press 0–6', 18, '#49646a');
        this.label(379, 167, this.model.complete ? 'All patients feel better!' : WARD_NAMES[this.model.floor], 36, '#253e4b', true)
            .setName('hospital-ward-label');
        const tint = WARD_COLOURS[this.model.floor];
        if (this.model.floor === 0) {
            this.box(371, 216, 874, 480, tint);
            this.greet();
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
        this.label(54, 905, this.status || 'Take the lift, match a pretend medicine, and tap a patient to help.',
            22, '#253e4b', true).setName('hospital-status');
    }

    private greet () {
        if (this.model.complete) {
            this.label(808, 324, 'Brilliant work, hospital helper!', 41);
            this.label(808, 396, 'All twelve patients are feeling better.', 29);
            this.button('hospital-reset', 623, 495, 370, 69, 'Start a new shift', 0xa8dfbf, () => {
                if (this.travelling) return;
                this.model.reset();
                this.status = 'A new shift has started. Choose a ward.';
                this.draw();
            });
        } else {
            this.label(808, 306, 'Welcome, hospital helper!', 43);
            this.label(808, 382, '1. Ride the lift to one of six wards.', 30);
            this.label(808, 443, '2. Match the medicine pictured by a patient.', 30);
            this.label(808, 504, '3. Tap Give to help them feel better.', 30);
            this.label(808, 604, 'All the medicines in this game are pretend.', 24, '#49646a');
        }
    }

    private patientCard (id: number, index: number, tint: number) {
        const p = PATIENTS[id];
        const left = 371 + index * 446, centre = left + 212;
        const better = this.model.isBetter(id);
        this.box(left, 216, 428, 480, tint);
        this.label(centre, 251, p.name, 32);
        this.box(left + 61, 291, 307, 223, 0xfffbeb);
        this.box(left + 77, 313, 275, 188, 0xe8ece3);
        this.box(left + 125, 319, 177, 91, 0xffffff, 0);
        // Patient in a bed: faces, blanket and pillow are original simple shapes.
        const person = this.add.graphics();
        this.contents!.add(person);
        const s = [0xa16647, 0xf0bc92, 0xb77953, 0xf2caa3][id % 4];
        const headY = 365;
        person.fillStyle(s).fillCircle(centre, headY, 37);
        person.lineStyle(3, INK).strokeCircle(centre, headY, 37);
        person.fillStyle([0x392e35, 0x59423c, 0x332522, 0x784a3b][id % 4]);
        person.fillRoundedRect(centre - 34, headY - 36, 68, 22, 11);
        person.fillStyle(INK).fillCircle(centre - 12, headY + 1, 3).fillCircle(centre + 12, headY + 1, 3);
        person.lineStyle(3, INK);
        if (better) person.beginPath().arc(centre, headY + 6, 12, .22, Math.PI - .22).strokePath();
        else person.lineBetween(centre - 7, headY + 18, centre + 7, headY + 18);
        this.box(left + 86, 409, 257, 76, better ? 0xb8e4bd : 0xa8cadc, 0);
        if (better) this.label(centre, 448, 'Feeling better!', 25).setName(`patient-${id}-better`);
        else {
            this.symbol(centre - 82, 550, p.medicine);
            this.label(centre + 18, 550, `Needs ${p.medicine}`, 23);
        }
        this.button(`patient-${id}-give`, left + 64, 600, 300, 64,
            better ? 'Helped ✓' : 'Give pretend medicine', better ? 0xc3e8cc : 0xfff1cb,
            () => this.give(id), { disabled: better || this.travelling, size: 23 });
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
