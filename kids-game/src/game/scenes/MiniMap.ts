import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, dimActivity } from '../layout';
import { loadActiveMaps, MapData, TILE } from '../mapBuilder';
import { listKnownDestinations } from '../navigation';
import { loadFleet, NavTarget } from '../storage';
import { drawConnectors, drawTownGrid, GAP, layoutTowns, TILE_PX } from '../townGrid';
import { Driving } from './Driving';

const CX = GAME_WIDTH / 2;
const VIEW = { x: 36, y: 134, w: 864, h: 762 };
const PADDING = 30;

export class MiniMap extends Scene
{
    constructor ()
    {
        super('MiniMap');
    }

    create ()
    {
        layoutActivity(this);
        //  Dim the game behind and swallow stray taps
        dimActivity(this, 0x000000, .6);

        const maps = loadActiveMaps(this);

        //  Place the towns on a grid by following their exits, so the map
        //  reflects however the JSON connects them
        const pos = layoutTowns(maps);
        // The shared layout parks unconnected towns on row 99. Keep them in
        // the overview without fitting almost a hundred empty rows.
        const rows = [...new Set(Object.values(pos).map(p => p.gy))].sort((a, b) => a - b);
        const compactRows = new Map<number, number>();
        let nextRow = 0;
        for (const [i, row] of rows.entries())
        {
            if (i > 0) nextRow += Math.min(2, row - rows[i - 1]);
            compactRows.set(row, nextRow);
        }
        for (const p of Object.values(pos)) p.gy = compactRows.get(p.gy)!;

        let minGx = Infinity, minGy = Infinity, maxGx = -Infinity, maxGy = -Infinity;

        for (const p of Object.values(pos))
        {
            minGx = Math.min(minGx, p.gx);
            minGy = Math.min(minGy, p.gy);
            maxGx = Math.max(maxGx, p.gx);
            maxGy = Math.max(maxGy, p.gy);
        }

        const maxCols = Math.max(...Object.values(maps).map(m => m.tiles[0].length));
        const maxRows = Math.max(...Object.values(maps).map(m => m.tiles.length));
        const cellW = maxCols * TILE_PX;
        const cellH = maxRows * TILE_PX;

        const gridCols = maxGx - minGx + 1;
        const gridRows = maxGy - minGy + 1;

        const totalW = gridCols * cellW + (gridCols - 1) * GAP;
        const totalH = gridRows * cellH + (gridRows - 1) * GAP;

        const originX = PADDING;
        const originY = PADDING;

        //  Panel behind the whole thing
        const panel = this.add.graphics();
        panel.fillStyle(0x263238, 1);
        panel.fillRoundedRect(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32, 24);
        panel.lineStyle(6, 0x102027, 1);
        panel.strokeRoundedRect(16, 16, GAME_WIDTH - 32, GAME_HEIGHT - 32, 24);

        this.add.text(CX, 68, 'Town Map', {
            fontFamily: 'Arial Black', fontSize: 40, color: '#ffffff'
        }).setOrigin(0.5);

        //  Close button
        this.add.circle(GAME_WIDTH - 73, 68, 26, 0xef5350).setStrokeStyle(4, 0x8e0000);
        this.add.text(GAME_WIDTH - 73, 68, 'X', {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffffff'
        }).setOrigin(0.5);
        this.add.zone(GAME_WIDTH - 73, 68, 102, 102).setInteractive().on('pointerdown', () => this.close());

        const cellOf = (id: string) => ({
            x: originX + (pos[id].gx - minGx) * (cellW + GAP),
            y: originY + (pos[id].gy - minGy) * (cellH + GAP)
        });

        this.add.rectangle(VIEW.x, VIEW.y, VIEW.w, VIEW.h, 0x1d292c).setOrigin(0);
        const firstMapChild = this.children.list.length;
        const markers: { x: number; y: number; dest: NavTarget; delivery?: boolean }[] = [];
        let delivery: typeof markers[number] | undefined;
        //  Road bridges between neighbouring towns
        drawConnectors(this, maps, cellOf);

        const currentMap = this.registry.get('mapId') as string;

        for (const id of Object.keys(maps))
        {
            const townMarkers = drawTownGrid(this, maps[id], cellOf(id), id === currentMap);
            const destinations = listKnownDestinations({ [id]: maps[id] });

            //  Tapping a known destination's marker sets it as the compass
            //  target and closes the map — this is the whole "GPS" UI
            for (const marker of townMarkers)
            {
                const obj = marker.obj;
                const w = obj.w ?? (obj.type === 'yard' ? 3 : 1);
                const h = obj.h ?? (obj.type === 'yard' ? 2 : 1);
                const worldX = (obj.col + w / 2) * TILE;
                const worldY = (obj.row + h / 2) * TILE;
                const dest = destinations.find(d => d.x === worldX && d.y === worldY);

                if (dest) markers.push({ x: marker.cx, y: marker.cy, dest });
            }
        }

        //  His parked vehicles, then the you-are-here marker on top
        this.drawFleet(maps, cellOf);
        this.drawPlayer(maps, cellOf, currentMap);

        const driving = this.scene.get('Driving') as Driving;
        const job = driving.deliveryJob;
        if (job && job.state !== 'offered')
        {
            const pickup = job.state === 'accepted';
            const dest = pickup
                ? { id: job.pickupId, name: job.pickupName, mapId: job.pickupMapId, x: job.pickupX, y: job.pickupY }
                : { id: job.dropoffId, name: job.dropoffName, mapId: job.dropoffMapId, x: job.dropoffX, y: job.dropoffY };
            if (maps[dest.mapId])
            {
                const cell = cellOf(dest.mapId);
                delivery = { x: cell.x + dest.x / TILE * TILE_PX, y: cell.y + dest.y / TILE * TILE_PX, dest, delivery: true };
                markers.push(delivery);
                this.add.circle(delivery.x, delivery.y, 18, 0xffbd42).setStrokeStyle(4, 0x493016);
                this.add.text(delivery.x, delivery.y - 1, '📦', { fontSize: 23 }).setOrigin(0.5);
            }
        }

        const world = this.add.container(0, 0, this.children.list.slice(firstMapChild));
        const clip = this.make.graphics({}, false);
        clip.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
        const mask = clip.createGeometryMask();
        world.setMask(mask);
        this.events.once('shutdown', () => { mask.destroy(); clip.destroy(); });

        const width = totalW + PADDING * 2;
        const height = totalH + PADDING * 2 + 20;
        const fit = Math.min(VIEW.w / width, VIEW.h / height, 0.9);
        const detail = Math.max(fit * 2.2, 1.3);
        let zoom = fit;
        let x = width / 2;
        let y = height / 2;
        const arrows: Phaser.GameObjects.Rectangle[] = [];
        const label = this.add.text(1080, 188, '', { fontSize: 29, color: '#ffffff', align: 'center' }).setOrigin(0.5);
        const draw = () =>
        {
            const halfX = VIEW.w / zoom / 2;
            const halfY = VIEW.h / zoom / 2;
            x = halfX * 2 < width ? Phaser.Math.Clamp(x, halfX, width - halfX) : width / 2;
            y = halfY * 2 < height ? Phaser.Math.Clamp(y, halfY, height - halfY) : height / 2;
            world.setScale(zoom).setPosition(VIEW.x + VIEW.w / 2 - x * zoom, VIEW.y + VIEW.h / 2 - y * zoom);
            label.setText(zoom === fit ? 'All towns' : 'Close-up');
            const active = [y > halfY, x > halfX, x < width - halfX, y < height - halfY];
            arrows.forEach((arrow, i) => arrow.setAlpha(zoom === fit || active[i] ? 1 : 0.42));
        };
        const pan = (dx: number, dy: number) =>
        {
            if (zoom === fit) zoom = detail;
            x += dx * VIEW.w * 0.32 / zoom;
            y += dy * VIEW.h * 0.32 / zoom;
            draw();
        };
        arrows.push(this.button(1080, 294, 108, 98, '↑', () => pan(0, -1)));
        arrows.push(this.button(975, 399, 108, 98, '←', () => pan(-1, 0)));
        arrows.push(this.button(1185, 399, 108, 98, '→', () => pan(1, 0)));
        arrows.push(this.button(1080, 504, 108, 98, '↓', () => pan(0, 1)));
        this.button(1080, 624, 313, 93, 'All towns  /  Zoom', () =>
        {
            if (zoom === fit)
            {
                zoom = detail;
                if (maps[currentMap])
                {
                    const cell = cellOf(currentMap);
                    x = cell.x + maps[currentMap].tiles[0].length * TILE_PX / 2;
                    y = cell.y + maps[currentMap].tiles.length * TILE_PX / 2;
                }
            }
            else
            {
                zoom = fit;
            }
            draw();
        });
        if (delivery)
        {
            const spot = delivery;
            this.button(1080, 752, 313, 106, '📦 Find delivery', () =>
            {
                zoom = detail;
                x = spot.x;
                y = spot.y;
                draw();
            });
        }
        this.add.text(1080, 865, 'Tap a place\nfor directions', {
            fontSize: 26, color: '#ffffff', align: 'center'
        }).setOrigin(0.5);
        this.add.zone(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2, VIEW.w, VIEW.h)
            .setInteractive().on('pointerdown', (pointer: Phaser.Input.Pointer) =>
            {
                const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
                const hit = markers.map(marker => ({
                    marker, x: world.x + marker.x * zoom, y: world.y + marker.y * zoom
                })).filter(marker => marker.x >= VIEW.x && marker.x < VIEW.x + VIEW.w
                    && marker.y >= VIEW.y && marker.y < VIEW.y + VIEW.h)
                    .map(marker => ({ ...marker, distance: Math.hypot(point.x - marker.x, point.y - marker.y) }))
                    .filter(marker => marker.distance <= (zoom === fit ? 28 : 62))
                    .sort((a, b) => a.distance - b.distance || Number(!!b.marker.delivery) - Number(!!a.marker.delivery))[0];
                if (hit)
                {
                    driving.setNavTarget(hit.marker.dest);
                    this.close();
                }
            });
        const closeOnEscape = () => this.close();
        this.input.keyboard?.on('keydown-ESC', closeOnEscape);
        this.events.once('shutdown', () => this.input.keyboard?.off('keydown-ESC', closeOnEscape));
        draw();
    }

    private button (x: number, y: number, w: number, h: number, text: string, action: () => void)
    {
        const face = this.add.rectangle(x, y, w, h, 0x416671).setStrokeStyle(4, 0x75939d);
        this.add.text(x, y, text, {
            fontSize: text.length === 1 ? 66 : 30, fontFamily: 'Arial Black', color: '#ffffff'
        }).setOrigin(0.5);
        face.setInteractive({ useHandCursor: true }).on('pointerdown', action);
        return face;
    }

    drawPlayer (maps: Record<string, MapData>, cellOf: (id: string) => { x: number; y: number }, currentMap: string)
    {
        const driving = this.scene.get('Driving') as Driving;

        if (!driving?.car || !maps[currentMap])
        {
            return;
        }

        const cell = cellOf(currentMap);
        const col = Phaser.Math.Clamp(Math.floor(driving.car.x / TILE), 0, maps[currentMap].tiles[0].length - 1);
        const row = Phaser.Math.Clamp(Math.floor(driving.car.y / TILE), 0, maps[currentMap].tiles.length - 1);

        const x = cell.x + col * TILE_PX + TILE_PX / 2;
        const y = cell.y + row * TILE_PX + TILE_PX / 2;

        const marker = this.add.text(x, y, '🚗', { fontSize: 30 }).setOrigin(0.5);

        this.tweens.add({ targets: marker, scale: 1.3, duration: 500, yoyo: true, repeat: -1 });
    }

    //  Vehicles he's left parked out in the world (home ones live in the yard)
    drawFleet (maps: Record<string, MapData>, cellOf: (id: string) => { x: number; y: number })
    {
        const fleet = loadFleet();

        for (const [ , spot ] of Object.entries(fleet.parked))
        {
            const map = maps[spot.mapId];

            if (!map)
            {
                continue;
            }

            const cell = cellOf(spot.mapId);
            const col = Phaser.Math.Clamp(Math.floor(spot.x / TILE), 0, map.tiles[0].length - 1);
            const row = Phaser.Math.Clamp(Math.floor(spot.y / TILE), 0, map.tiles.length - 1);

            this.add.text(cell.x + col * TILE_PX + TILE_PX / 2, cell.y + row * TILE_PX + TILE_PX / 2, '🚙', { fontSize: 22 }).setOrigin(0.5);
        }
    }

    close ()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }
}
