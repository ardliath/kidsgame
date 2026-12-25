import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSeason,SEASONS } from '../src/game/seasonalTheme.ts';
test('Christmas begins in December and ends after New Year’s Day', () => {
    assert.equal(resolveSeason(new Date(2026,10,30)).id,'classic');
    assert.equal(resolveSeason(new Date(2026,11,1)).id,'christmas');
    assert.equal(resolveSeason(new Date(2026,11,25)).id,'christmas');
    assert.equal(resolveSeason(new Date(2027,0,1,23,59)).id,'christmas');
    assert.equal(resolveSeason(new Date(2027,0,2)).id,'classic');
});
test('Preview and normal overrides are optional and do not require storage', () => {
    assert.equal(resolveSeason(new Date(2026,11,25),'classic'),SEASONS.classic);
    assert.equal(resolveSeason(new Date(2027,5,10),'christmas'),SEASONS.christmas);
    assert.equal(resolveSeason(new Date(2026,11,25),'__proto__').id,'christmas');
    assert.equal(resolveSeason(new Date(2026,11,25),'unknown').id,'christmas');
});
