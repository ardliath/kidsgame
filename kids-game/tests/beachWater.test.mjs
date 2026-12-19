// Run with: node --experimental-strip-types --test tests/beachWater.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { BeachWater, BEACH_COLUMNS, BEACH_ROWS } from '../src/game/beachWater.ts';

const cell = (x, y) => y * BEACH_COLUMNS + x;
const run = (model, ticks) => {
    for (let tick = 0; tick < ticks; tick++) model.step();
};

test('a spring follows a dug channel all the way to the sea', () => {
    const model = new BeachWater();
    for (let y = 0; y < BEACH_ROWS; y++) model.apply(cell(7, y), 'dig');
    model.apply(cell(7, 0), 'water');
    run(model, 160);

    const mouth = cell(7, BEACH_ROWS - 1);
    assert.ok(model.drained > 1);
    assert.ok(model.outfall[7] > model.outfall[6]);
    assert.ok(model.depth[mouth] > model.depth[mouth - 1]);
});

test('a deep hole keeps its pond after the player turns off the spring', () => {
    const model = new BeachWater();
    const pond = cell(7, 4);
    for (let i = 0; i < 20; i++) model.apply(pond, 'dig');
    assert.equal(model.sand[pond], -3);
    model.apply(pond, 'water');
    run(model, 4);
    model.apply(pond, 'water');
    run(model, 180);

    assert.ok(Math.abs(model.depth[pond] - 0.76) < 1e-9);
    assert.equal(model.drained, 0);
});

test('a sand dam backs up a channel; digging it out releases the water', () => {
    const open = new BeachWater();
    const dammed = new BeachWater();
    const dam = cell(7, 4);
    for (const model of [open, dammed]) {
        for (let y = 0; y < BEACH_ROWS; y++) {
            model.apply(cell(7, y), 'dig');
            for (let i = 0; i < 3; i++) {
                model.apply(cell(6, y), 'pile');
                model.apply(cell(8, y), 'pile');
            }
        }
        model.depth[cell(7, 2)] = 1.3;
    }
    for (let i = 0; i < 4; i++) dammed.apply(dam, 'pile');
    run(open, 240);
    run(dammed, 240);

    assert.ok(open.drained > dammed.drained + 0.2);
    assert.ok(dammed.depth[cell(7, 3)] > open.depth[cell(7, 3)] + 0.2);
    const alreadyDrained = dammed.drained;
    for (let i = 0; i < 4; i++) dammed.apply(dam, 'dig');
    run(dammed, 240);
    assert.ok(dammed.drained > alreadyDrained + 0.2);

    for (const model of [open, dammed]) {
        const total = model.depth.reduce((sum, water) => sum + water, model.drained);
        assert.ok(Math.abs(total - 1.3) < 1e-9);
        assert.ok(model.depth.every(depth => depth >= 0));
    }
});

test('castles are idempotent and a shovel can remove them', () => {
    const model = new BeachWater();
    const tile = cell(3, 3);
    model.apply(tile, 'castle');
    model.apply(tile, 'castle');
    assert.equal(model.castles[tile], 1);
    assert.equal(model.sand[tile], 1);
    model.apply(tile, 'dig');
    assert.equal(model.castles[tile], 0);
    assert.equal(model.sand[tile], 0);
});
