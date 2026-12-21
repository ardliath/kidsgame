import assert from 'node:assert/strict';
import test from 'node:test';
import { deliveryArrowTipY, deliveryMarkerBuilding } from '../src/game/deliveryMarker.ts';

const bakery = { id: 'bakery', x: 400, y: 600, height: 168 };
const house = { id: 'house', x: 600, y: 800, height: 168 };
const clock = { id: 'clock', x: 800, y: 800, height: 200 };
const houses = [bakery, house];
const landmarks = [clock];
const job = { pickupId: 'bakery', pickupMapId: 'home', dropoffId: 'house', dropoffMapId: 'beach', dropoffKind: 'house' };
const target = (state, map, extra = {}) => deliveryMarkerBuilding({ ...job, state, ...extra }, map, houses, landmarks);

test('an accepted delivery marks the exact pickup, then carrying marks only the actual destination', () => {
    assert.equal(target('accepted', 'home'), bakery);
    assert.equal(target('accepted', 'beach'), undefined);
    assert.equal(target('carrying', 'home'), undefined);
    assert.equal(target('carrying', 'beach'), house);
    assert.equal(target('carrying', 'beach', { dropoffKind: 'landmark', dropoffId: 'clock' }), clock);
    assert.equal(target('carrying', 'beach', { dropoffKind: 'landmark' }), undefined);
});

test('offered, cleared and missing stops never mark a property', () => {
    assert.equal(target('offered', 'home'), undefined);
    assert.equal(deliveryMarkerBuilding(null, 'home', houses, landmarks), undefined);
    assert.equal(target('accepted', 'home', { pickupId: 'missing' }), undefined);
});

test('arrow clears the upper edge and parked action control without chasing offscreen stops', () => {
    assert.equal(deliveryArrowTipY(400, 15, 1280, 640), 78);
    assert.equal(deliveryArrowTipY(400, -250, 1280, 640), -250);
    assert.equal(deliveryArrowTipY(1500, 15, 1280, 640), 15);
    assert.equal(deliveryArrowTipY(400, 305, 1280, 640, { x: 400, y: 270 }), 236);
    assert.equal(deliveryArrowTipY(400, 78, 1280, 640, { x: 400, y: 52 }), 158);
});
