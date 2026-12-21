import { countReward } from '../coinTray';
import { comicNav } from '../comicNav';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { DASH_HEIGHT, DASH_TOP, GAME_WIDTH, horizontalInset } from '../layout';
import { playHorn } from '../sfx';
import { Driving } from './Driving';
import { callKey } from '../deliveries';
import { loadDeliveryCallback } from '../storage';

//  Wheel far left and pedal far right for thumbs, gear stick in the middle
const DASH_MID = DASH_TOP + DASH_HEIGHT / 2;
const COMIC_INK = 0x252032;
const COMIC_CREAM = 0xffedce;

//  The wheel is big enough to poke up above the dashboard, like a real cockpit
const WHEEL_X = 200;
const WHEEL_Y = DASH_TOP + 130;
const WHEEL_RADIUS = 150;
const MAX_TURN = 2.0;

const SPEEDO_X = 465;
const SPEEDO_MAX = 330;
const DIAL_Y = DASH_MID;

const PEDAL_X = 1080;
const PEDAL_Y = DASH_MID;

const WALK_BUTTON = { x: 752, y: 53 };
const FOOT_PAD = { x: 230, y: DASH_MID, step: 84 };

const GEAR_X = 640;
const GEAR_SLOTS = [
    { y: DASH_MID - 90, value: 2, label: '2' },
    { y: DASH_MID, value: 1, label: '1' },
    { y: DASH_MID + 90, value: -1, label: 'R' }
];

export class Dashboard extends Scene
{
    wheel: Phaser.GameObjects.Container;
    wheelPointerId = -1;
    lastPointerAngle = 0;
    wheelRotation = 0;

    pedal: Phaser.GameObjects.Container;
    pedalPointerId = -1;

    knob: Phaser.GameObjects.Container;
    knobHit: Phaser.GameObjects.Arc;
    gearLabels: Map<number, Phaser.GameObjects.Text> = new Map();

    //  Panel pieces repainted to match the car colour
    panelRect: Phaser.GameObjects.Rectangle;
    private piping!: Phaser.GameObjects.Graphics;
    private walkBackground!: Phaser.GameObjects.Rectangle;
    private walkDetails!: Phaser.GameObjects.Container;
    private anchored: { object: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform; x: number; anchor: number }[] = [];
    trimRect: Phaser.GameObjects.Rectangle;
    hubDot: Phaser.GameObjects.Arc;

    private satnavPanel!: Phaser.GameObjects.Container;
    private satnavArrow!: Phaser.GameObjects.Text;
    private satnavDestination!: Phaser.GameObjects.Text;
    private satnavDistance!: Phaser.GameObjects.Text;
    speedNeedle: Phaser.GameObjects.Container;
    fuelNeedle: Phaser.GameObjects.Container;
    tempNeedle: Phaser.GameObjects.Container;

    deliveryIcon: Phaser.GameObjects.Container;
    private deliveryAlert?: Phaser.GameObjects.Text;
    private observedOffer: object | null = null;
    private offerElapsed = 0;
    private deliveryOpening = false;
    private pendingCoinReward = 0;
    private dismissCoinReward?: () => void;
    private callbackKey = '';
    deliveryWiggle: Phaser.Tweens.Tween | null = null;

    //  Keyboard controls for desktop testing: arrows steer/shift, space accelerates
    cursors: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
    keyThrottle = false;

    private walking = false;
    private drivingUi: { object: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible; visible: boolean; input?: boolean }[] = [];
    private walkUi!: Phaser.GameObjects.Container;
    private walkButton!: Phaser.GameObjects.Container;
    private walkButtonZone!: Phaser.GameObjects.Zone;
    private walkButtonLabel!: Phaser.GameObjects.Text;
    private walkHint!: Phaser.GameObjects.Text;
    private carArrow!: Phaser.GameObjects.Container;
    private walkTouches = new Map<number, { pointer: Phaser.Input.Pointer; x: number; y: number }>();
    private walkButtons: { zone: Phaser.GameObjects.Zone; fill: Phaser.GameObjects.Rectangle; x: number; y: number }[] = [];

    constructor ()
    {
        super('Dashboard');
    }

    create ()
    {
        this.wheelPointerId = -1;
        this.pedalPointerId = -1;
        this.wheelRotation = 0;
        this.walking = false;
        this.observedOffer = null;
        this.offerElapsed = 0;
        this.deliveryOpening = false;
        this.pendingCoinReward = 0;
        this.dismissCoinReward = undefined;
        this.callbackKey = loadDeliveryCallback();
        this.walkTouches.clear();
        this.walkButtons = [];
        this.anchored = [];

        this.panelRect = this.add.rectangle(GAME_WIDTH / 2, DASH_MID, GAME_WIDTH, DASH_HEIGHT, 0x263238);
        this.trimRect = this.add.rectangle(GAME_WIDTH / 2, DASH_TOP + 5, GAME_WIDTH, 10, 0x102027);

        //  Enamel piping runs along the painted dash, behind the existing controls.
        this.piping = this.add.graphics();

        //  Dark instrument cluster plate behind the gauges and gear stick
        const cluster = this.add.graphics();
        this.anchored.push({ object: cluster, x: 0, anchor: .5 });
        cluster.fillStyle(COMIC_INK, 0.3);
        cluster.fillRoundedRect(375, DASH_TOP + 15, 615, DASH_HEIGHT - 30, 24);
        cluster.lineStyle(3, COMIC_INK);
        cluster.strokeRoundedRect(375, DASH_TOP + 15, 615, DASH_HEIGHT - 30, 24);
        cluster.lineStyle(1, COMIC_CREAM, 0.4);
        cluster.strokeRoundedRect(380, DASH_TOP + 20, 605, DASH_HEIGHT - 40, 19);

        this.anchorControls(.5, () => {
            this.createSpeedo();
            this.createDials();
            this.createGearStick();
            this.createSatnav();
        });
        this.createWheel();
        this.anchorControls(1, () => {
            this.createPedal();
            this.createSettingsCog();
            this.createMapButton();
            this.createYardButton();
            this.createDeliveryButton();
            this.createRoadButton();
        });
        this.drivingUi = this.children.getChildren().map(object => ({
            object: object as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible,
            visible: true
        }));
        this.createWalkingControls();
        this.layoutControls();
        this.scale.on('resize', this.layoutControls, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.scale.off('resize', this.layoutControls, this);
        });

        this.repaintPanel();
        this.registry.events.on('changedata-carColour', this.repaintPanel, this);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.registry.events.off('changedata-carColour', this.repaintPanel, this);
        });

        this.input.on('pointermove', this.onPointerMove, this);
        this.input.on('pointerup', this.onPointerUp, this);
        this.input.on('pointerupoutside', this.onPointerUp, this);
        this.input.on('gameout', this.releaseAll, this);
        this.game.events.on(Phaser.Core.Events.BLUR, this.releaseAll, this);
        this.input.keyboard?.on('keydown-E', this.onWalkKey, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.input.off('pointermove', this.onPointerMove, this);
            this.input.off('pointerup', this.onPointerUp, this);
            this.input.off('pointerupoutside', this.onPointerUp, this);
            this.input.off('gameout', this.releaseAll, this);
            this.game.events.off(Phaser.Core.Events.BLUR, this.releaseAll, this);
            this.input.keyboard?.off('keydown-E', this.onWalkKey, this);
        });

        this.cursors = this.input.keyboard?.createCursorKeys();
        this.keyThrottle = false;
    }

    private anchorControls (anchor: number, create: () => void)
    {
        const start = this.children.length;
        create();
        for (const child of this.children.getChildren().slice(start))
        {
            const object = child as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
            this.anchored.push({ object, x: object.x, anchor });
        }
    }

    private layoutControls ()
    {
        const width = this.scale.width;
        const extra = horizontalInset(this) * 2;
        this.panelRect.setPosition(width / 2, DASH_MID).setDisplaySize(width, DASH_HEIGHT);
        this.trimRect.setPosition(width / 2, DASH_TOP + 5).setDisplaySize(width, 10);
        this.piping.clear();
        this.piping.lineStyle(3, COMIC_INK).lineBetween(0, DASH_TOP + 11, width, DASH_TOP + 11);
        this.piping.lineStyle(2, COMIC_CREAM, .84).lineBetween(0, DASH_TOP + 15, width, DASH_TOP + 15);
        this.piping.lineStyle(2, COMIC_INK, .62).lineBetween(0, DASH_TOP + DASH_HEIGHT - 12, width, DASH_TOP + DASH_HEIGHT - 12);
        for (const { object, x, anchor } of this.anchored) object.x = x + extra * anchor;
        const clusterRight = 990 + extra / 2;
        const pedalLeft = PEDAL_X + extra - 80;
        if (pedalLeft - clusterRight >= 250) this.satnavPanel.setX((clusterRight + pedalLeft) / 2);
        this.walkBackground.setPosition(width / 2, DASH_MID).setDisplaySize(width, DASH_HEIGHT);
        this.walkDetails.setX(extra / 2);
        this.positionWalkButton();
    }

    private positionWalkButton ()
    {
        const extra = horizontalInset(this) * 2;
        this.walkButton.setPosition((this.walking ? 1040 : WALK_BUTTON.x) + extra, this.walking ? DASH_MID : WALK_BUTTON.y);
        this.walkButtonZone.setPosition(this.walkButton.x, this.walkButton.y);
    }

    createWheel ()
    {
        //  An open ring rather than a filled disc, so the road shows through
        //  the part of the wheel that pokes up above the dashboard
        const spokes = [];

        for (const angle of [ 0, 60, 120 ])
        {
            const spoke = this.add.rectangle(0, 0, 22, (WHEEL_RADIUS - 18) * 2, 0x37474f);
            spoke.setRotation(Phaser.Math.DegToRad(angle));
            spokes.push(spoke);
        }

        const ring = this.add.circle(0, 0, WHEEL_RADIUS - 19);
        ring.setStrokeStyle(38, 0x37474f);

        const ringOuter = this.add.circle(0, 0, WHEEL_RADIUS);
        ringOuter.setStrokeStyle(5, 0x102027);

        const ringInner = this.add.circle(0, 0, WHEEL_RADIUS - 38);
        ringInner.setStrokeStyle(5, 0x102027);

        const hub = this.add.circle(0, 0, 44, 0x455a64).setStrokeStyle(4, 0x102027);

        //  The horn button takes the car colour
        this.hubDot = this.add.circle(0, 0, 20, 0x546e7a).setStrokeStyle(2, COMIC_CREAM);

        //  Marker so you can see the wheel turning
        const marker = this.add.circle(0, -(WHEEL_RADIUS - 19), 10, 0xffeb3b);

        this.wheel = this.add.container(WHEEL_X, WHEEL_Y, [ ...spokes, ring, ringOuter, ringInner, hub, this.hubDot, marker ]);

        const zone = this.add.zone(WHEEL_X, WHEEL_Y, (WHEEL_RADIUS + 25) * 2, (WHEEL_RADIUS + 25) * 2);
        zone.setInteractive();

        zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {

            this.wheelPointerId = pointer.id;
            this.lastPointerAngle = Phaser.Math.Angle.Between(WHEEL_X, WHEEL_Y, pointer.x, pointer.y);

        });

        //  The horn: pressing the hub always honks, whatever the sound
        //  toggle says — it's a deliberate way to test whether any audio
        //  reaches the speakers at all. Added after (so on top of) the
        //  steering zone, so a hub press doesn't also grab the wheel.
        const hubZone = this.add.zone(WHEEL_X, WHEEL_Y, 88, 88);
        hubZone.setInteractive();

        hubZone.on('pointerdown', () => {

            playHorn();
            this.hubDot.setScale(1.25);
            this.tweens.add({ targets: this.hubDot, scale: 1, duration: 200, ease: 'Back.Out' });

        });
    }

    //  Draws a round gauge and returns its needle, ready to be rotated
    createDial (x: number, y: number, radius: number, sweepDeg: number, tickCount: number, redTicks: number): Phaser.GameObjects.Container
    {
        this.add.circle(x, y, radius, 0x102027).setStrokeStyle(5, 0x37474f);

        for (let i = 0; i < tickCount; i++)
        {
            const f = i / (tickCount - 1);
            const angle = Phaser.Math.DegToRad(-sweepDeg / 2 + sweepDeg * f);
            const tickRadius = radius - 15;
            const colour = i >= tickCount - redTicks ? 0xef5350 : 0xcfd8dc;

            const tick = this.add.rectangle(x + Math.sin(angle) * tickRadius, y - Math.cos(angle) * tickRadius, 4, 13, colour);
            tick.setRotation(angle);
        }

        const needle = this.add.container(x, y, [
            this.add.rectangle(0, -(radius - 20) / 2, 5, radius - 20, 0xff7043)
        ]);

        this.add.circle(x, y, 9, 0xcfd8dc);

        return needle;
    }

    createSpeedo ()
    {
        this.speedNeedle = this.createDial(SPEEDO_X, DASH_MID, 85, 240, 9, 2);
    }

    createDials ()
    {
        //  Fuel gauge — Driving drains this while moving, a petrol station refills it
        this.fuelNeedle = this.createDial(790, DIAL_Y, 55, 120, 3, 0);

        this.add.text(790 - 30, DIAL_Y + 36, 'E', { fontFamily: 'Arial Black', fontSize: 16, color: '#ef9a9a' }).setOrigin(0.5);
        this.add.text(790 + 30, DIAL_Y + 36, 'F', { fontFamily: 'Arial Black', fontSize: 16, color: '#cfd8dc' }).setOrigin(0.5);

        //  Temperature gauge, wobbles gently; also just for show
        this.tempNeedle = this.createDial(930, DIAL_Y, 55, 120, 3, 1);

        this.add.text(930 - 30, DIAL_Y + 36, 'C', { fontFamily: 'Arial Black', fontSize: 16, color: '#90caf9' }).setOrigin(0.5);
        this.add.text(930 + 30, DIAL_Y + 36, 'H', { fontFamily: 'Arial Black', fontSize: 16, color: '#ef9a9a' }).setOrigin(0.5);
    }

    repaintPanel ()
    {
        const colour = this.registry.get('carColour') as number;

        this.panelRect.setFillStyle(Phaser.Display.Color.IntegerToColor(colour).darken(35).color);
        this.trimRect.setFillStyle(Phaser.Display.Color.IntegerToColor(colour).darken(65).color);
        this.hubDot.setFillStyle(colour);
    }

    createGearStick ()
    {
        const track = this.add.graphics();
        track.fillStyle(0x102027, 1);
        track.fillRoundedRect(GEAR_X - 26, GEAR_SLOTS[0].y - 44, 52, (GEAR_SLOTS[2].y - GEAR_SLOTS[0].y) + 88, 26);

        for (const slot of GEAR_SLOTS)
        {
            this.add.circle(GEAR_X, slot.y, 8, 0x37474f);

            const label = this.add.text(GEAR_X - 78, slot.y, slot.label, {
                fontFamily: 'Arial Black', fontSize: 40,
                color: slot.value === -1 ? '#ef9a9a' : '#ffffff'
            }).setOrigin(0.5);

            this.gearLabels.set(slot.value, label);

            const slotZone = this.add.zone(GEAR_X, slot.y, 110, 88);
            slotZone.setInteractive();
            slotZone.on('pointerdown', () => this.moveKnobTo(slot.value));
        }

        const knobBase = this.add.circle(0, 0, 34, 0xb0bec5);
        knobBase.setStrokeStyle(5, 0x546e7a);

        const knobDot = this.add.circle(0, 0, 12, 0x78909c);

        this.knob = this.add.container(GEAR_X, GEAR_SLOTS[1].y, [ knobBase, knobDot ]);

        //  Invisible drag handle on top of the knob (and the slot zones)
        this.knobHit = this.add.circle(GEAR_X, GEAR_SLOTS[1].y, 48, 0xffffff, 0.001);
        this.knobHit.setInteractive({ draggable: true });

        this.knobHit.on('drag', (_pointer: Phaser.Input.Pointer, _dragX: number, dragY: number) => {

            const y = Phaser.Math.Clamp(dragY, GEAR_SLOTS[0].y, GEAR_SLOTS[2].y);

            this.knobHit.y = y;
            this.knob.y = y;

            this.setGear(this.nearestSlot(y).value);

        });

        this.knobHit.on('dragend', () => {

            const slot = this.nearestSlot(this.knob.y);

            this.knobHit.y = slot.y;
            this.tweens.add({ targets: this.knob, y: slot.y, duration: 100 });

            this.setGear(slot.value);

        });

        this.setGear(1);
    }

    createPedal ()
    {
        const g = this.add.graphics();
        g.fillStyle(0x455a64, 1);
        g.fillRoundedRect(-65, -95, 130, 190, 22);
        g.lineStyle(6, 0x102027, 1);
        g.strokeRoundedRect(-65, -95, 130, 190, 22);
        g.fillStyle(0x37474f, 1);

        for (let i = 0; i < 4; i++)
        {
            g.fillRoundedRect(-47, -72 + i * 44, 94, 22, 8);
        }

        this.pedal = this.add.container(PEDAL_X, PEDAL_Y, [ g ]);

        const zone = this.add.zone(PEDAL_X, PEDAL_Y, 160, 220);
        zone.setInteractive();

        zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {

            this.pedalPointerId = pointer.id;
            this.registry.set('throttle', 1);
            this.pedal.setScale(0.92);

        });
    }

    createSettingsCog ()
    {
        this.add.container(GAME_WIDTH - 50, 50, [ comicNav(this, 'settings') ]);

        this.add.zone(GAME_WIDTH - 50, 50, 90, 90).setInteractive().on('pointerdown', () => this.openOptions());
    }

    createMapButton ()
    {
        this.add.container(GAME_WIDTH - 140, 50, [ comicNav(this, 'map') ]);

        this.add.zone(GAME_WIDTH - 140, 50, 90, 90).setInteractive().on('pointerdown', () => this.openMap());
    }

    createYardButton ()
    {
        this.add.container(GAME_WIDTH - 230, 50, [ comicNav(this, 'yard') ]);

        this.add.zone(GAME_WIDTH - 230, 50, 90, 90).setInteractive().on('pointerdown', () => this.openYard());
    }

    private createSatnav ()
    {
        const backing = this.add.graphics().fillStyle(0x243844).fillRoundedRect(-113, -60, 226, 120, 17)
            .lineStyle(5, 0x17202d).strokeRoundedRect(-113, -60, 226, 120, 17)
            .lineStyle(2, 0x82c6cf).strokeRoundedRect(-106, -53, 212, 106, 11);
        this.satnavArrow = this.add.text(-65, -10, '↑', { fontFamily: 'Arial', fontSize: 65, color: '#ffe29a', fontStyle: 'bold' }).setOrigin(.5);
        this.satnavDestination = this.add.text(-22, -35, '', { fontFamily: 'Arial', fontSize: 21, color: '#ffffff', fontStyle: 'bold',
            fixedWidth: 124, maxLines: 2, wordWrap: { width: 124, useAdvancedWrap: true } });
        this.satnavDistance = this.add.text(-22, 29, '', { fontFamily: 'Arial', fontSize: 17, color: '#94e8e1', fontStyle: 'bold' });
        this.satnavPanel = this.add.container(843, DASH_TOP + 138, [backing, this.satnavArrow, this.satnavDestination, this.satnavDistance])
            .setDepth(8).setVisible(false);
    }

    private updateSatnav (driving: Driving)
    {
        const cue = driving?.satnavCue;
        this.satnavPanel.setVisible(!!cue && !this.walking && !driving.roadMode);
        if (!cue) return;
        this.satnavArrow.setText({ left: '↰', right: '↱', straight: '↑', back: '↶', here: '★', unavailable: '?' }[cue.turn]);
        this.satnavDestination.setText(cue.icon + ' ' + cue.name);
        this.satnavDistance.setText(cue.turn === 'unavailable' ? 'NO ROAD ROUTE'
            : cue.turn === 'here' ? cue.phase + ' • HERE' : cue.distance ? cue.distance + ' m · ' + cue.phase : cue.phase + ' · NOW');
    }

    createDeliveryButton ()
    {
        this.deliveryIcon = this.add.container(GAME_WIDTH - 320, 50, [ comicNav(this, 'delivery') ]);

        this.deliveryAlert = this.add.text(GAME_WIDTH - 320, 48, '☎', { fontFamily: 'Arial', fontSize: 34, color: '#213742', backgroundColor: '#fff0cb', padding: {x: 7, y: 0} }).setOrigin(.5);
        this.add.zone(GAME_WIDTH - 320, 50, 90, 90).setInteractive().on('pointerdown', () => this.openDelivery());
    }

    createRoadButton ()
    {
        this.add.container(GAME_WIDTH - 410, 50, [ comicNav(this, 'road') ]);

        this.add.zone(GAME_WIDTH - 410, 50, 90, 90).setInteractive().on('pointerdown', () => {

            const driving = this.scene.get('Driving') as Driving;
            driving?.toggleRoadMode();

        });
    }

    private createWalkingControls ()
    {
        this.walkBackground = this.add.rectangle(GAME_WIDTH / 2, DASH_MID, GAME_WIDTH, DASH_HEIGHT, 0x354452)
            .setStrokeStyle(6, COMIC_INK);
        const title = this.add.text(650, DASH_MID - 87, 'ON FOOT', {
            fontFamily: 'Arial Black', fontSize: 38, color: '#fff0cc'
        }).setOrigin(.5);
        this.walkHint = this.add.text(650, DASH_MID - 28, 'Use the arrows to walk', {
            fontFamily: 'Arial, sans-serif', fontSize: 25, color: '#fff0cc',
            align: 'center', wordWrap: { width: 500 }
        }).setOrigin(.5);
        const pointer = this.add.graphics();
        pointer.fillStyle(0xffd970).fillTriangle(21, 0, -12, -13, -12, 13);
        pointer.lineStyle(3, COMIC_INK).strokeTriangle(21, 0, -12, -13, -12, 13);
        this.carArrow = this.add.container(590, DASH_MID + 62, [pointer]);
        const carText = this.add.text(625, DASH_MID + 62, 'Your car', {
            fontFamily: 'Arial Black', fontSize: 24, color: '#fff0cc'
        }).setOrigin(0, .5);
        this.walkDetails = this.add.container(0, 0, [title, this.walkHint, this.carArrow, carText]);
        const parts: Phaser.GameObjects.GameObject[] = [this.walkBackground, this.walkDetails];
        for (const [x, y, symbol] of [[0, -1, '↑'], [-1, 0, '←'], [1, 0, '→'], [0, 1, '↓']] as const)
        {
            const bx = FOOT_PAD.x + x * FOOT_PAD.step;
            const by = FOOT_PAD.y + y * FOOT_PAD.step;
            const fill = this.add.rectangle(bx, by, 80, 80, 0xffedce).setStrokeStyle(4, COMIC_INK);
            const label = this.add.text(bx, by, symbol, {
                fontFamily: 'Arial Black, sans-serif', fontSize: 50, color: '#252032'
            }).setOrigin(.5);
            parts.push(fill, label);
            const zone = this.add.zone(bx, by, 82, 82).setDepth(600).setInteractive();
            zone.input!.enabled = false;
            zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
                this.walkTouches.set(pointer.id, { pointer, x, y });
            });
            zone.on('pointerover', (pointer: Phaser.Input.Pointer) => {
                if (this.walkTouches.has(pointer.id)) this.walkTouches.set(pointer.id, { pointer, x, y });
            });
            this.walkButtons.push({ fill, zone, x, y });
        }
        this.walkUi = this.add.container(0, 0, parts).setDepth(500).setVisible(false);

        const badge = this.add.graphics();
        badge.fillStyle(0x252032).fillRoundedRect(-112, -24, 224, 58, 13);
        badge.fillStyle(0xffedce).fillRoundedRect(-112, -30, 224, 58, 13);
        badge.lineStyle(3, COMIC_INK).strokeRoundedRect(-112, -30, 224, 58, 13);
        this.walkButtonLabel = this.add.text(0, -1, 'GET OUT', {
            fontFamily: 'Arial Black', fontSize: 24, color: '#252032'
        }).setOrigin(.5);
        this.walkButton = this.add.container(WALK_BUTTON.x, WALK_BUTTON.y, [badge, this.walkButtonLabel])
            .setScale(.66, 1).setDepth(700);
        this.walkButtonZone = this.add.zone(WALK_BUTTON.x, WALK_BUTTON.y, 152, 64)
            .setDepth(701).setInteractive().on('pointerdown', () => {
                (this.scene.get('Driving') as Driving).toggleWalking();
            });
    }

    private onWalkKey (event: KeyboardEvent)
    {
        if (!event.repeat) (this.scene.get('Driving') as Driving).toggleWalking();
    }

    setWalking (walking: boolean)
    {
        if (this.walking === walking) return;
        this.releaseControls();
        this.walking = walking;

        for (const ui of this.drivingUi)
        {
            if (walking)
            {
                ui.visible = ui.object.visible;
                ui.input = ui.object.input?.enabled;
                ui.object.setVisible(false);
                if (ui.object.input) ui.object.input.enabled = false;
            }
            else
            {
                ui.object.setVisible(ui.visible);
                if (ui.object.input && ui.input !== undefined) ui.object.input.enabled = ui.input;
            }
        }
        this.walkUi.setVisible(walking);
        for (const button of this.walkButtons) button.zone.input!.enabled = walking;
        this.positionWalkButton();
        this.walkButton.setScale(walking ? 1 : .66, 1);
        this.walkButtonZone.input!.hitArea.setTo(walking ? -36 : 0, 0, walking ? 224 : 152, 64);
        this.walkButtonLabel.setText(walking ? 'GET BACK IN' : 'GET OUT');
    }

    walkDirection ()
    {
        let x = Number(this.cursors?.right.isDown ?? false) - Number(this.cursors?.left.isDown ?? false);
        let y = Number(this.cursors?.down.isDown ?? false) - Number(this.cursors?.up.isDown ?? false);
        for (const [id, direction] of this.walkTouches)
        {
            if (!direction.pointer.isDown)
            {
                this.walkTouches.delete(id);
                continue;
            }
            x += direction.x;
            y += direction.y;
        }
        return { x: Math.sign(x), y: Math.sign(y) };
    }

    //  Drop the controls so the car isn't stuck accelerating while paused
    releaseControls ()
    {
        this.releaseAll();
        this.wheelPointerId = -1;
        this.wheelRotation = 0;
        this.wheel.rotation = 0;
        this.registry.set('steering', 0);
    }

    openOptions ()
    {
        this.releaseControls();

        this.scene.pause('Driving');
        this.scene.launch('Options');
        this.scene.pause();
    }

    openMap ()
    {
        this.releaseControls();

        this.scene.pause('Driving');
        this.scene.launch('MiniMap');
        this.scene.pause();
    }

    openYard ()
    {
        this.releaseControls();

        this.scene.pause('Driving');
        this.scene.launch('Yard');
        this.scene.pause();
    }

    openDelivery ()
    {
        const driving = this.scene.get('Driving') as Driving;

        if (!driving?.deliveryJob || this.deliveryOpening)
        {
            return;
        }

        this.releaseControls();

        this.scene.pause('Driving');
        this.deliveryOpening = true;
        this.scene.launch('DeliveryBoard', { callback: loadDeliveryCallback() === callKey(driving.deliveryJob) });
        this.scene.pause();
    }

    setGearImmediate (value: number)
    {
        const slot = GEAR_SLOTS.find(s => s.value === value);

        if (slot)
        {
            this.knobHit.y = slot.y;
            this.knob.y = slot.y;
            this.setGear(slot.value);
        }
    }

    nearestSlot (y: number)
    {
        return GEAR_SLOTS.reduce((best, slot) => Math.abs(slot.y - y) < Math.abs(best.y - y) ? slot : best);
    }

    moveKnobTo (value: number)
    {
        const slot = GEAR_SLOTS.find(s => s.value === value)!;

        this.knobHit.y = slot.y;
        this.tweens.add({ targets: this.knob, y: slot.y, duration: 120 });

        this.setGear(value);
    }

    setGear (value: number)
    {
        this.registry.set('gear', value);

        for (const [ gearValue, label ] of this.gearLabels)
        {
            label.setAlpha(gearValue === value ? 1 : 0.5);
        }
    }

    onPointerMove (pointer: Phaser.Input.Pointer)
    {
        if (pointer.id !== this.wheelPointerId)
        {
            return;
        }

        const angle = Phaser.Math.Angle.Between(WHEEL_X, WHEEL_Y, pointer.x, pointer.y);
        const delta = Phaser.Math.Angle.Wrap(angle - this.lastPointerAngle);

        this.lastPointerAngle = angle;
        this.wheelRotation = Phaser.Math.Clamp(this.wheelRotation + delta, -MAX_TURN, MAX_TURN);
    }

    onPointerUp (pointer: Phaser.Input.Pointer)
    {
        this.walkTouches.delete(pointer.id);
        if (pointer.id === this.wheelPointerId)
        {
            this.wheelPointerId = -1;
        }

        if (pointer.id === this.pedalPointerId)
        {
            this.releasePedal();
        }
    }

    releasePedal ()
    {
        this.pedalPointerId = -1;
        this.registry.set('throttle', 0);
        this.pedal.setScale(1);
    }

    releaseAll ()
    {
        this.walkTouches.clear();
        this.wheelPointerId = -1;
        this.releasePedal();

        //  Let a still-held space bar re-engage the throttle next frame
        this.keyThrottle = false;
    }

    showDeliveryReward (amount: number)
    {
        this.pendingCoinReward = amount;
    }

    update (time: number, delta: number)
    {
        const driving = this.scene.get('Driving') as Driving;
        this.updateSatnav(driving);
        const parked = !driving.transitioning && Math.abs(driving.speed) < 8 && !this.registry.get('throttle');
        if (this.walking || this.registry.get('throttle') || driving.transitioning)
        {
            this.pendingCoinReward = 0;
            this.dismissCoinReward?.();
        }
        else if (!parked)
        {
            this.dismissCoinReward?.();
        }
        else if (this.pendingCoinReward > 0)
        {
            this.dismissCoinReward?.();
            const amount = this.pendingCoinReward;
            this.pendingCoinReward = 0;
            this.dismissCoinReward = countReward(this, amount, () => {
                this.dismissCoinReward = undefined;
            }, this.scale.width / 2, 324);
        }
        if (this.walking)
        {
            const direction = this.walkDirection();
            for (const button of this.walkButtons)
            {
                button.fill.setFillStyle(button.x * direction.x + button.y * direction.y > 0 ? 0xffd970 : COMIC_CREAM);
            }
            this.carArrow.setRotation(driving.angleToCar);
            this.walkHint.setText(driving.canGetIn ? 'Your car is close'
                : driving.canDigHere ? 'Tap DIG SAND to open the Sand Lab'
                : driving.isSandyBeach ? 'Walk onto the sand to dig' : 'Use the arrows to explore');
            this.walkButton.setAlpha(driving.canGetIn ? 1 : .75);
            return;
        }
        this.walkButton.setAlpha(1);
        const dt = delta / 1000;

        this.updateKeyboard(dt);

        //  Speedo tracks the real speed; fuel tracks the real tank (Driving
        //  drains it); temperature just wobbles around the middle
        const speed = Phaser.Math.Clamp(((this.registry.get('speed') as number) ?? 0) / SPEEDO_MAX, 0, 1);
        this.speedNeedle.rotation = Phaser.Math.DegToRad(-120 + 240 * speed);

        const fuel = (this.registry.get('fuel') as number) ?? 1;
        this.fuelNeedle.rotation = Phaser.Math.DegToRad(-60 + 120 * fuel);

        this.tempNeedle.rotation = Phaser.Math.DegToRad(12 * Math.sin(time / 2600));

        //  Wheel springs back to centre when let go (touch or keys)
        if (this.wheelPointerId === -1 && !this.steeringKeyDown() && this.wheelRotation !== 0)
        {
            this.wheelRotation *= 1 - Math.min(1, dt * 6);

            if (Math.abs(this.wheelRotation) < 0.01)
            {
                this.wheelRotation = 0;
            }
        }

        this.wheel.rotation = this.wheelRotation;
        this.registry.set('steering', this.wheelRotation / MAX_TURN);

        //  Hide the icon entirely when there's nothing to deliver, and
        //  wiggle it while a job is waiting to be accepted
        this.deliveryIcon.setVisible(!!driving?.deliveryJob);

        const job = driving?.deliveryJob;
        const offered = job?.state === 'offered';
        if (this.deliveryOpening && !this.scene.isActive('DeliveryBoard'))
        {
            this.deliveryOpening = false;
            this.callbackKey = loadDeliveryCallback();
        }
        const callback = offered && this.callbackKey === callKey(job);
        this.deliveryAlert?.setVisible(!!offered).setText(callback ? '↶☎' : '☎');
        if (this.observedOffer !== job)
        {
            this.observedOffer = job;
            this.offerElapsed = 0;
        }
        if (offered && !callback && !this.deliveryOpening && !driving.roadMode && !driving.transitioning && Math.abs(driving.speed) < 8 && !this.registry.get('throttle'))
        {
            this.offerElapsed += Math.min(delta, 100);
            if (this.offerElapsed >= 7000) this.openDelivery();
        }
        else if (!callback) this.offerElapsed = 0;


        if (offered && !callback && !this.deliveryWiggle)
        {
            this.deliveryWiggle = this.tweens.add({ targets: this.deliveryIcon, angle: 14, duration: 180, yoyo: true, repeat: -1 });
        }
        else if ((!offered || callback) && this.deliveryWiggle)
        {
            this.deliveryWiggle.stop();
            this.deliveryIcon.angle = 0;
            this.deliveryWiggle = null;
        }
    }

    steeringKeyDown (): boolean
    {
        return !!this.cursors && (this.cursors.left.isDown || this.cursors.right.isDown);
    }

    updateKeyboard (dt: number)
    {
        if (!this.cursors)
        {
            return;
        }

        //  Arrows turn the wheel, unless a finger is already holding it
        if (this.wheelPointerId === -1)
        {
            const turnRate = 5 * dt;

            if (this.cursors.left.isDown && !this.cursors.right.isDown)
            {
                this.wheelRotation = Math.max(this.wheelRotation - turnRate, -MAX_TURN);
            }
            else if (this.cursors.right.isDown && !this.cursors.left.isDown)
            {
                this.wheelRotation = Math.min(this.wheelRotation + turnRate, MAX_TURN);
            }
        }

        //  Space is the accelerator, unless a finger is already on the pedal
        if (this.pedalPointerId === -1)
        {
            if (this.cursors.space.isDown && !this.keyThrottle)
            {
                this.keyThrottle = true;
                this.registry.set('throttle', 1);
                this.pedal.setScale(0.92);
            }
            else if (!this.cursors.space.isDown && this.keyThrottle)
            {
                this.keyThrottle = false;
                this.registry.set('throttle', 0);
                this.pedal.setScale(1);
            }
        }

        //  Up/down arrows shift gear: R -> 1 -> 2
        const order = [ -1, 1, 2 ];
        const index = order.indexOf(this.registry.get('gear') as number);

        if (Phaser.Input.Keyboard.JustDown(this.cursors.up) && index < order.length - 1)
        {
            this.moveKnobTo(order[index + 1]);
        }
        else if (Phaser.Input.Keyboard.JustDown(this.cursors.down) && index > 0)
        {
            this.moveKnobTo(order[index - 1]);
        }
    }
}
