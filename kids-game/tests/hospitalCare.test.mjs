// Run with: node --experimental-strip-types --test tests/hospitalCare.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { HospitalCare, PATIENTS, PRETEND_MEDICINES, WARD_COUNT } from '../src/game/hospitalCare.ts';

test('the lift visits reception and all six wards, never an invalid floor', () => {
    const h = new HospitalCare();
    assert.equal(h.floor, 0);
    assert.deepEqual(h.patientsHere(), []);
    for (let floor = 1; floor <= WARD_COUNT; floor++) {
        assert.ok(h.visit(floor));
        assert.equal(h.patientsHere().length, 2);
        assert.ok(h.patientsHere().every(p => p.floor === floor));
    }
    for (const bad of [-1, WARD_COUNT + 1, 2.5, Infinity, NaN]) assert.equal(h.visit(bad), false);
    assert.equal(h.floor, WARD_COUNT);
});

test('each patient needs the matching pretend medicine and only counts once', () => {
    const h = new HospitalCare();
    const p = PATIENTS[0];
    assert.equal(h.help(p.id), 'not-here');
    h.visit(p.floor);
    assert.equal(h.help(p.id), 'choose');
    h.choose(PRETEND_MEDICINES.find(m => m !== p.medicine));
    assert.equal(h.help(p.id), 'match');
    assert.equal(h.count, 0);
    h.choose(p.medicine);
    assert.equal(h.help(p.id), 'helped');
    assert.equal(h.help(p.id), 'better');
    assert.equal(h.count, 1);
});

test('each ward keeps its progress and a finished shift can reset', () => {
    const h = new HospitalCare();
    for (const p of PATIENTS) {
        h.visit(p.floor);
        h.choose(p.medicine);
        assert.equal(h.help(p.id), 'helped');
    }
    assert.ok(h.complete);
    h.visit(0);
    h.visit(1);
    assert.ok(h.patientsHere().every(p => h.isBetter(p.id)));
    h.reset();
    assert.equal(h.floor, 0);
    assert.equal(h.selected, null);
    assert.equal(h.count, 0);
    assert.equal(h.complete, false);
});
