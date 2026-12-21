import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hitsPierRail, onPierDeck, pierDeckBounds } from '../src/game/pierWalking.ts';

const map = JSON.parse(readFileSync(new URL('../public/assets/maps/beach-town.json', import.meta.url)));
const { col, row, w, h } = map.objects.find(object => object.kind === 'pier');
const tile = 200;
const deck = pierDeckBounds({ x: (col + w / 2) * tile, y: (row + h / 2) * tile, width: w * tile, height: h * tile });
const foot = 13;

test('pier footprint follows the drawn shore-to-sea deck rather than the whole map tiles', () => {
    assert.deepEqual(deck, {left: 220, right: 580, top: 1810, bottom: 2390});
    assert.equal(map.tiles[9][2], 'S');
    assert.equal(map.tiles[10][2], 'W');
    assert.equal(onPierDeck(deck, 400, 2160, foot), true);
    assert.equal(onPierDeck(deck, 215, 2160, foot), false);
    assert.equal(onPierDeck(deck, 400, 2391, foot), false);
});

test('landward mouth is open, both dry and wet sides are fenced, and tip is buffered', () => {
    for (let y = 1780; y <= 2130; y++) assert.equal(hitsPierRail(deck, 400, y, foot), false);
    for (const y of [1830, 1980, 2100, 2320]) {
        assert.equal(hitsPierRail(deck, 248, y, foot), false);
        assert.equal(hitsPierRail(deck, 247, y, foot), true);
        assert.equal(hitsPierRail(deck, 552, y, foot), false);
        assert.equal(hitsPierRail(deck, 553, y, foot), true);
    }
    for (const x of [248, 400, 552]) {
        assert.equal(hitsPierRail(deck, x, 2362, foot), false);
        assert.equal(hitsPierRail(deck, x, 2363, foot), true);
    }
});
