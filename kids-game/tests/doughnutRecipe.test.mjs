import assert from 'node:assert/strict';
import test from 'node:test';
import { DoughnutRecipe, BATTER_INGREDIENTS, FRY_DURATION, STIR_STEPS } from '../src/game/doughnutRecipe.ts';

function filledRecipe() {
    const r = new DoughnutRecipe();
    for (const ingredient of BATTER_INGREDIENTS) r.add(ingredient);
    for (let i = 0; i < STIR_STEPS; i++) r.stir();
    r.tapFryer();
    for (let t = 0; t < FRY_DURATION; t += 50) r.tick(50);
    r.tapFryer();
    r.chooseFilling('jam');
    r.inject();
    return r;
}

test('all three ingredients and six mixing gestures are required, repeats cannot skip work', () => {
    const recipe = new DoughnutRecipe();
    recipe.add('flour'); recipe.add('flour');
    recipe.stir();
    assert.equal(recipe.batter.size, 1);
    assert.equal(recipe.stirs, 0);
    recipe.add('egg'); recipe.add('milk');
    for (let i = 0; i < STIR_STEPS - 1; i++) recipe.stir();
    assert.equal(recipe.stage, 'mix');
    recipe.stir(); recipe.stir();
    assert.equal(recipe.stirs, STIR_STEPS);
    assert.equal(recipe.stage, 'fry');
});

test('toy fryer waits before lifting, and filling requires both choice and injection', () => {
    const recipe = new DoughnutRecipe();
    for (const ingredient of BATTER_INGREDIENTS) recipe.add(ingredient);
    for (let i = 0; i < STIR_STEPS; i++) recipe.stir();
    recipe.tapFryer();
    recipe.tapFryer();
    recipe.tick(50_000);
    assert.equal(recipe.fryingTime, 100);
    for (let t = 100; t < FRY_DURATION; t += 100) recipe.tick(100);
    assert.equal(recipe.stage, 'fry');
    assert.equal(recipe.fryer, 'ready');
    recipe.tapFryer();
    recipe.inject();
    assert.equal(recipe.stage, 'fill');
    recipe.chooseFilling('cream');
    assert.equal(recipe.stage, 'fill');
    recipe.inject();
    assert.equal(recipe.stage, 'glaze');
});

test('finish preserves distinct flavour layers and topping choices, including going plain', () => {
    const recipe = filledRecipe();
    recipe.coat('pink');
    recipe.toggleTopping('nuts');
    recipe.toggleTopping('chocolate');
    recipe.toggleTopping('chocolate');
    assert.deepEqual([...recipe.toppings], ['nuts']);
    recipe.serve();
    recipe.toggleTopping('sprinkles');
    assert.deepEqual([recipe.stage, recipe.filling, recipe.glaze, [...recipe.toppings]], ['serve', 'jam', 'pink', ['nuts']]);
    const plain = filledRecipe();
    plain.coat('chocolate');
    plain.toggleTopping('nuts');
    plain.leavePlain(); plain.serve();
    assert.deepEqual([...plain.toppings], []);
    assert.equal(new DoughnutRecipe().stage, 'batter');
});
