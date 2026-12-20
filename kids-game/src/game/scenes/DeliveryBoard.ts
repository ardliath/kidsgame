import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { drawComicHospital } from '../comicHospital';
import { drawComicStreetShop } from '../comicStreetShop';
import { drawComicLandmark } from '../comicLandmarks';
import { callKey, type DeliveryJob, type DeliveriesConfig } from '../deliveries';
import type { MapObject } from '../mapBuilder';
import { loadActiveMaps, TILE } from '../mapBuilder';
import { saveDeliveryCallback, saveDeliveryIntroSeen } from '../storage';
import { Driving } from './Driving';

const CX = GAME_WIDTH / 2;
const INK = 0x2c2941;
type Stage = 'ring' | 'callback' | 'offer' | 'active';

export class DeliveryBoard extends Scene
{
    job: DeliveryJob | null = null;
    private timeout?: Phaser.Time.TimerEvent;
    private done = false;

    constructor () { super('DeliveryBoard'); }

    create (data: { callback?: boolean } = {})
    {
        this.done = false;
        this.timeout = undefined;
        const driving = this.scene.get('Driving') as Driving;
        this.job = driving.deliveryJob;
        this.show(this.job?.state !== 'offered' ? 'active' : data.callback ? 'callback' : 'ring');
        const escape = () => this.dismiss();
        this.input.keyboard?.on('keydown-ESC', escape);
        this.events.once('shutdown', () => this.input.keyboard?.off('keydown-ESC', escape));
    }

    private text (x: number, y: number, label: string, size: number, color = '#fff2db')
    {
        return this.add.text(x, y, label, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: size, color,
            align: 'center', wordWrap: { width: 245 }
        }).setOrigin(.5);
    }

    private box (x: number, y: number, w: number, h: number, color: number, radius = 24)
    {
        return this.add.graphics().fillStyle(color).fillRoundedRect(x, y, w, h, radius)
            .lineStyle(5, INK).strokeRoundedRect(x, y, w, h, radius);
    }

    show (stage: Stage)
    {
        this.timeout?.remove(false);
        this.tweens.killAll();
        this.children.removeAll(true);
        this.add.rectangle(CX, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x151326, .73).setInteractive();
        this.box(165, 78, 950, 807, 0x2d3251, 39);
        this.action(1050, 143, '×', '', false, () => this.dismiss(), 64);
        const job = this.job;
        if (!job)
        {
            this.text(CX, 430, 'No calls yet', 32);
            return;
        }
        if (stage === 'ring' || stage === 'callback')
        {
            const baker = job.pickupId === 'home-bakery';
            this.text(CX, 139, stage === 'ring' ? 'Incoming delivery call' : 'Delivery callbacks', 30);
            this.box(332, 202, 616, 374, baker ? 0xead2a2 : 0x8dcac5);
            this.drawCaller(CX, 380, baker);
            this.text(CX, 610, job.pickupName, 24);
            if (stage === 'ring')
            {
                this.action(475, 744, '☎', 'Answer', true, () => this.show('offer'));
                this.action(805, 744, '☎', 'Decline call', false, () => this.dismiss());
                this.timeout = this.time.delayedCall(14000, () => this.dismiss());
            }
            else
            {
                this.action(640, 744, '☎', 'Call back', true, () => this.show('offer'));
            }
            return;
        }

        this.text(CX, 144, stage === 'offer' ? 'Can you deliver this?' : 'Your delivery', 34);
        if (stage === 'active')
            this.text(CX, 188, job.state === 'carrying' ? 'Take the parcel to the right-hand stop' : 'Pick up the parcel from the left-hand stop', 19);
        this.box(218, 262, 287, 267, 0xf0d4a6);
        this.box(776, 262, 287, 267, 0xbbdbd0);
        this.drawPlace(job.pickupMapId, job.pickupId, job.pickupX, job.pickupY, 361, 384);
        this.drawPlace(job.dropoffMapId, job.dropoffId, job.dropoffX, job.dropoffY, 918, 384);
        this.text(548, 385, '➜', 47);
        this.text(732, 385, '➜', 47);
        this.drawParcel(CX, 380, job.parcelId);
        this.text(361, 563, job.pickupName, 24);
        this.text(918, 563, job.dropoffName, 24);
        const parcels = (this.cache.json.get('deliveries') as DeliveriesConfig | undefined)?.parcels;
        this.text(CX, 563, parcels?.find(p => p.id === job.parcelId)?.name ?? 'Parcel', 20);
        if (stage === 'offer')
        {
            this.action(475, 744, '✓', 'Take delivery', true, () => this.decide(true));
            this.action(805, 744, '×', 'Pass', false, () => this.decide(false));
        }
        else
        {
            this.action(640, 744, '➜', 'Back to route', true, () => {
                (this.scene.get('Driving') as Driving).setDeliveryJob(job);
                this.close();
            });
        }
    }

    private action (x: number, y: number, glyph: string, label: string, yes: boolean, go: () => void, size = 122)
    {
        if (yes) this.add.circle(x, y, size / 2, 0x19834c).setStrokeStyle(6, 0x10382a);
        else this.box(x - size / 2, y - size / 2, size, size, 0xb63a43, 17);
        this.text(x, y, glyph, size * .61);
        if (!yes && glyph === '☎') this.add.rectangle(x, y, size * .62, 7, 0xffeed3).setRotation(-.64);
        if (label) this.text(x, y + size / 2 + 27, label, 23);
        this.add.zone(x, y, size + 14, size + 14).setName(label || 'Close call').setInteractive({ useHandCursor: true }).once('pointerdown', go);
    }

    private drawCaller (x: number, y: number, baker: boolean)
    {
        const g = this.add.graphics({ x, y });
        g.fillStyle(baker ? 0x618ba7 : 0x527699).fillRoundedRect(-156, 77, 312, 103, 31);
        g.fillStyle(baker ? 0xffedce : 0x59a68e).fillRoundedRect(-93, 84, 186, 96, 15);
        g.fillStyle(0x784b39).fillCircle(0, -10, 107);
        g.fillStyle(baker ? 0xc88457 : 0xa77354).fillCircle(0, 7, 90).fillCircle(-86, 14, 20).fillCircle(86, 14, 20);
        g.fillStyle(0xffedd8).fillEllipse(-34, -2, 33, 28).fillEllipse(34, -2, 33, 28);
        g.fillStyle(INK).fillCircle(-32, 0, 8).fillCircle(35, 0, 8);
        g.fillStyle(0xa65c50).fillCircle(-56, 21, 12).fillCircle(56, 21, 12);
        g.fillStyle(INK).fillEllipse(3, 46, 73, 35);
        g.fillStyle(0xffe6c3).fillRoundedRect(-23, 36, 49, 8, 4);
        if (baker)
        {
            g.fillStyle(0xfff3d9).fillRoundedRect(-67, -94, 134, 37, 7).fillCircle(-50, -99, 29).fillCircle(0, -116, 34).fillCircle(48, -100, 29);
            for (const [a,b] of [[-57,35],[55,34],[-53,58],[29,78],[-55,118],[51,127],[64,149]])
                g.fillStyle(0xfff4da).fillCircle(a,b,4).fillCircle(a+8,b-3,3);
        }
        else g.fillStyle(0xf3ca73).fillRoundedRect(-77, -95, 144, 32, 13).fillRect(-22,-70,105,12);
        this.tweens.add({ targets: g, y: y - 5, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }

    private drawPlace (mapId: string, id: string, worldX: number, worldY: number, x: number, y: number)
    {
        const map = loadActiveMaps(this)[mapId];
        const obj: MapObject | undefined = map?.objects?.find(o => o.id === id || ((o.col + (o.w ?? 1) / 2) * TILE === worldX && (o.row + (o.h ?? 1) / 2) * TILE === worldY));
        if (obj?.shopType === 'hospital') drawComicHospital(this, x, y, 252, 150, id);
        else if (obj?.kind) drawComicLandmark(this, id, obj.kind, x, y, 220, 153);
        else if (obj?.sign)
        {
            const kind = obj.shopType;
            drawComicStreetShop(this, x, y, 252, 164, kind === 'bakery' || kind === 'cafe' || kind === 'chippy' || kind === 'chinese' || kind === 'grocery' ? kind : 'shop', obj.facing);
        }
        else
        {
            const g = this.add.graphics({x,y});
            g.fillStyle(0xc19676).fillRoundedRect(-91, -42, 182, 103, 9);
            g.fillStyle(0x815b68).fillTriangle(-105, -38, 104, -38, 0, -106);
            g.fillStyle(0x7eb5bf).fillRect(-70,-17,45,32).fillRect(26,-17,45,32);
            g.fillStyle(0x865243).fillRoundedRect(-20, 12, 40, 49, 6);
        }
    }

    private drawParcel (x: number, y: number, id: string)
    {
        this.box(x - 59, y - 41, 118, 90, 0xd29959, 10);
        const g = this.add.graphics({x,y});
        g.fillStyle(0xf3c27d).fillRect(-13, -37, 26, 80);
        this.text(x, y, id === 'croissants' ? '🥐' : id === 'cake' ? '🍰' : id === 'flowers' ? '🌷' : id === 'teddy' ? '🧸' : '📦', 44, '#322947');
    }

    private decide (accept: boolean)
    {
        if (!this.job || this.done) return;
        saveDeliveryIntroSeen();
        saveDeliveryCallback('');
        const driving = this.scene.get('Driving') as Driving;
        driving.setDeliveryJob(accept ? { ...this.job, state: 'accepted' } : null);
        this.close();
    }

    private dismiss ()
    {
        if (this.job?.state === 'offered') saveDeliveryCallback(callKey(this.job));
        this.close();
    }

    close ()
    {
        if (this.done) return;
        this.done = true;
        this.timeout?.remove(false);
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }
}
