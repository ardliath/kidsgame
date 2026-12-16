import { Scene } from 'phaser';
import { buildCarShapes, CAR_MODELS } from '../carShapes';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { MapData, mapCacheKey, TILE } from '../mapBuilder';
import { loadFleet, loadPlayerName, saveFleet } from '../storage';
import { Driving } from './Driving';

const CX = GAME_WIDTH / 2;
const YARD_MAP = 'home-town';
const INK = 0x252032;
const CREAM = 0xfff1d1;
const TEAL = 0x317b79;
const DARK_TEAL = 0x275553;
const CORAL = 0xe77f68;
const GOLD = 0xf4ca67;
const TYPE = '#252032';

export class Yard extends Scene
{
    constructor ()
    {
        super('Yard');
    }

    create ()
    {
        this.add.rectangle(CX, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55).setInteractive();

        this.drawWorkshop();

        const name = loadPlayerName().trim();
        const title = name.length > 0 ? `${name}'s Yard` : 'Builders’ Yard';
        const heading = this.add.text(CX, 201, title, {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 40, color: TYPE
        }).setOrigin(0.5);
        if (heading.width > 810) heading.setScale(810 / heading.width);

        this.add.text(CX, 254, 'Pick a vehicle to drive', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 22, color: '#275553'
        }).setOrigin(0.5);

        // Same close target, new comic sticker.
        this.add.circle(CX + 492, 204, 27, INK);
        this.add.circle(CX + 490, 200, 26, CORAL).setStrokeStyle(3, INK);
        const cross = this.add.graphics().lineStyle(5, INK);
        cross.lineBetween(CX + 482, 192, CX + 498, 208);
        cross.lineBetween(CX + 498, 192, CX + 482, 208);
        this.add.zone(CX + 490, 200, 80, 80).setInteractive().on('pointerdown', () => this.close());

        const fleet = loadFleet();
        const colour = this.registry.get('carColour') as number;

        //  Friendly town names for the "out at …" caption
        const townNames: Record<string, string> = {};

        for (const id of [ 'home-town', 'hill-town', 'beach-town', 'cove-town' ])
        {
            const m = this.cache.json.get(mapCacheKey(id)) as MapData | undefined;

            if (m)
            {
                townNames[id] = m.name;
            }
        }

        //  A card per vehicle, 4 across
        CAR_MODELS.forEach((model, i) => {

            const col = i % 4;
            const row = Math.floor(i / 4);
            const x = CX - 3 * 125 + col * 250;
            const y = 380 + row * 210;

            const isCurrent = model.key === fleet.current;
            const parked = fleet.parked[model.key];

            this.drawCard(x, y, isCurrent ? GOLD : 0xd7ebe0, isCurrent ? GOLD : CREAM);

            const preview = this.add.container(x, y - 20, buildCarShapes(this, model.key, colour));
            // The digger’s extended boom needs a little more room on the same card.
            preview.setScale(model.key === 'digger' ? 0.68 : ['lorry', 'mixer', 'forklift'].includes(model.key) ? 0.86 : 1.02);

            this.add.text(x, y + 52, model.name, {
                fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 22, color: TYPE
            }).setOrigin(0.5);

            const status = isCurrent ? 'Driving now'
                : parked ? `Out at ${townNames[parked.mapId] ?? 'town'}`
                    : 'At the yard';

            this.add.text(x, y + 78, status, {
                fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 15,
                color: isCurrent ? TYPE : parked ? '#8d3a32' : '#275553'
            }).setOrigin(0.5);

            this.add.zone(x, y, 230, 190).setInteractive().on('pointerdown', () => this.pickVehicle(model.key));

        });

        //  The one empty slot in the 4-across, 2-row grid — Car Wash, not
        //  a vehicle card
        const washX = CX - 3 * 125 + 3 * 250;
        const washY = 380 + 210;

        this.drawCard(washX, washY, 0xb5dfdf, CREAM);
        this.drawWashBadge(washX, washY - 20);

        this.add.text(washX, washY + 52, 'Car Wash', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 22, color: TYPE
        }).setOrigin(0.5);

        this.add.text(washX, washY + 78, 'Give it a scrub', {
            fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 15, color: '#275553'
        }).setOrigin(0.5);

        this.add.zone(washX, washY, 230, 190).setInteractive().on('pointerdown', () => this.openCarWash());
    }

    private drawWorkshop ()
    {
        const art = this.add.graphics();
        art.fillStyle(INK, 0.7).fillRoundedRect(CX - 511, 158, 1040, 660, 24);
        art.fillStyle(CREAM).fillRoundedRect(CX - 520, 150, 1040, 660, 24);
        art.lineStyle(5, INK).strokeRoundedRect(CX - 520, 150, 1040, 660, 24);
        art.fillStyle(TEAL).fillRoundedRect(CX - 509, 280, 1018, 435, 15);
        art.lineStyle(3, INK).strokeRoundedRect(CX - 509, 280, 1018, 435, 15);

        // Printed pegboard dots stay outside the legible vehicle cards.
        art.fillStyle(CREAM, 0.36);
        for (let x = CX - 490; x <= CX + 490; x += 14) art.fillCircle(x, 704, 2);
        for (const x of [CX - 478, CX + 424])
        {
            art.fillStyle(DARK_TEAL).fillRoundedRect(x, 177, 54, 8, 4);
            art.fillStyle(GOLD).fillRoundedRect(x + 3, 178, 48, 3, 2);
        }

        // Caution stripes beneath the vehicle slots, outside all hit zones.
        art.fillStyle(INK).fillRoundedRect(CX - 504, 747, 1008, 21, 5);
        art.fillStyle(GOLD);
        for (let x = CX - 491; x < CX + 480; x += 29)
        {
            art.beginPath().moveTo(x, 750).lineTo(x + 14, 750).lineTo(x + 23, 765).lineTo(x + 9, 765).closePath().fillPath();
        }
    }

    private drawCard (x: number, y: number, paint: number, label: number)
    {
        const art = this.add.graphics();
        art.fillStyle(INK).fillRoundedRect(x - 108, y - 87, 220, 182, 14);
        art.fillStyle(paint).fillRoundedRect(x - 110, y - 90, 220, 180, 14);
        art.fillStyle(label).fillRoundedRect(x - 108, y + 37, 216, 51, { tl: 0, tr: 0, bl: 12, br: 12 });
        art.lineStyle(3, INK).strokeRoundedRect(x - 110, y - 90, 220, 180, 14);
        art.lineBetween(x - 108, y + 37, x + 108, y + 37);
        art.fillStyle(CREAM, 0.55);
        for (const i of [-90, 90])
        {
            art.fillCircle(x + i, y - 72, 3);
            art.fillCircle(x + i, y - 60, 2);
        }
    }

    private drawWashBadge (x: number, y: number)
    {
        const art = this.add.graphics();
        art.fillStyle(0xf8fbf1).fillCircle(x, y, 38);
        art.lineStyle(3, INK).strokeCircle(x, y, 38);
        art.fillStyle(GOLD).fillRoundedRect(x - 26, y - 9, 49, 23, 8);
        art.lineStyle(3, INK).strokeRoundedRect(x - 26, y - 9, 49, 23, 8);
        art.fillStyle(0xdc9e49);
        for (const dx of [-17, -3, 12]) art.fillCircle(x + dx, y + 3, 2);
        art.fillStyle(0x8dd2de).fillCircle(x + 17, y - 19, 8).fillCircle(x + 1, y - 23, 4);
        art.lineStyle(2, INK).strokeCircle(x + 17, y - 19, 8).strokeCircle(x + 1, y - 23, 4);
    }

    openCarWash ()
    {
        this.scene.launch('CarWash');
        this.scene.pause();
    }

    //  Whether the given world position sits inside the yard, in which case
    //  a dropped vehicle just goes home rather than being left on the spot
    inYard (mapId: string, x: number, y: number): boolean
    {
        if (mapId !== YARD_MAP)
        {
            return false;
        }

        const map = this.cache.json.get(mapCacheKey(YARD_MAP)) as MapData | undefined;
        const yardObj = map?.objects?.find(o => o.type === 'yard');

        if (!yardObj)
        {
            return false;
        }

        const w = yardObj.w ?? 3;
        const h = yardObj.h ?? 2;

        return x >= yardObj.col * TILE && x <= (yardObj.col + w) * TILE
            && y >= yardObj.row * TILE && y <= (yardObj.row + h) * TILE;
    }

    pickVehicle (model: string)
    {
        const driving = this.scene.get('Driving') as Driving;
        const fleet = loadFleet();

        if (model !== fleet.current)
        {
            //  Leave his current vehicle exactly where he stopped (unless he's
            //  standing in the yard, in which case it just goes home)
            const mapId = this.registry.get('mapId') as string;

            if (!this.inYard(mapId, driving.car.x, driving.car.y))
            {
                fleet.parked[fleet.current] = { mapId, x: driving.car.x, y: driving.car.y, heading: driving.heading };
            }
        }

        //  The picked vehicle is recalled to the yard and driven from there
        delete fleet.parked[model];
        fleet.current = model;
        saveFleet(fleet);

        driving.scene.restart({ mapId: YARD_MAP, fromYard: true });
        this.scene.resume('Dashboard');
        this.scene.stop();
    }

    close ()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }
}
