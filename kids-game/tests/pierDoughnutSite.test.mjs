// node --experimental-strip-types --test tests/pierDoughnutSite.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { withPierDoughnutSite } from '../src/game/pierDoughnutSite.ts';

const beach = JSON.parse(readFileSync(new URL('../public/assets/maps/beach-town.json', import.meta.url), 'utf8'));
const doughnuts = map => map.objects.find(obj => obj.id === 'pier-doughnuts');

test('the shop takes sand beside the pier, not a buildable grass plot or its deck', () => {
    assert.equal(withPierDoughnutSite(beach, []), beach);
    const shop = doughnuts(beach);
    const pier = beach.objects.find(obj => obj.id === 'beach-pier');
    assert.equal(beach.tiles[shop.row][shop.col], 'S');
    assert.equal(shop.row, pier.row);
    assert.equal(shop.col, pier.col + pier.w);
    assert.equal(beach.tiles[shop.row - 1][shop.col], '.');
    assert.equal(shop.facing, 'north');
    assert.equal(shop.sells, undefined);
    assert.ok(beach.objects.some(obj => obj.id === 'beach-plot-1'));
});

test('a conflicting saved tunnel gets a neighbouring shop site, not a save rewrite', () => {
    const roads = Object.freeze([Object.freeze({ col: 3, row: 9, tunnel: true })]);
    const resolved = withPierDoughnutSite(beach, roads);
    assert.equal(doughnuts(resolved).col, 4);
    assert.equal(doughnuts(resolved).row, 9);
    assert.equal(doughnuts(beach).col, 3);
    assert.equal(resolved.tiles, beach.tiles);
    assert.deepEqual(roads, [{ col: 3, row: 9, tunnel: true }]);
    assert.equal(resolved.objects.find(obj => obj.id === 'beach-pier'), beach.objects.find(obj => obj.id === 'beach-pier'));
});

test('even a fully occupied sand row leaves saved routes alone', () => {
    const roads = Object.freeze(Array.from({ length: beach.tiles[9].length }, (_, col) => Object.freeze({ col, row: 9, tunnel: true })));
    assert.equal(doughnuts(withPierDoughnutSite(beach, roads)), undefined);
    assert.equal(roads.length, 12);
});
