// node --experimental-strip-types --test tests/satnav.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { guideRoads } from '../src/game/satnav.ts';

const grid = (tiles, car, heading, target, exit) =>
    guideRoads(tiles[0].length, tiles.length, (x, y) => tiles[y]?.[x] === 'R', car, heading, target, exit);

test('shows a coming left bend and distance rather than a direct bearing across the grass', () => {
    assert.deepEqual(grid(['RRR', '..R', '..R'], { x: 2.5, y: 2.5 }, 0, { x: .5, y: .5 }),
        { turn: 'left', distance: 2 });
});

test('uses the actual passable exit row rather than aiming due east', () => {
    const route = grid(['RRR', 'R..', 'R..'], { x: .5, y: 2.5 }, 0, { x: 3.5, y: 2.5 },
        { direction: 'east', open: [true, false, false] });
    assert.equal(route.turn, 'right');
    assert.equal(route.distance, 2);
});

test('does not claim a bridge that cannot be reached through this road network', () => {
    assert.deepEqual(grid(['R.R', 'R..', 'R..'], { x: .5, y: 2.5 }, 0, { x: 3.5, y: .5 },
        { direction: 'east', open: [true, false, false] }), { turn: 'unavailable', distance: 0 });
});

test('the authored Home Town roads route toward the actual Beach Town border lane', async () => {
    const { readFile } = await import('node:fs/promises');
    const map = JSON.parse(await readFile(new URL('../public/assets/maps/home-town.json', import.meta.url), 'utf8'));
    const beach = JSON.parse(await readFile(new URL('../public/assets/maps/beach-town.json', import.meta.url), 'utf8'));
    assert.equal(map.exits.south, beach.id);
    const open = map.tiles.at(-1).split('').map((tile, i) => /[.SR]/.test(tile) && /[.SR]/.test(beach.tiles[0][i] ?? ''));
    const result = grid(map.tiles, { x: 2.5, y: 3.5 }, Math.PI / 2, { x: 6.5, y: 12.5 },
        { direction: 'south', open });
    assert.notEqual(result.turn, 'unavailable');
});
