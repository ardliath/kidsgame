export const BATTER_INGREDIENTS = ['flour', 'milk', 'egg'] as const;
export const DOUGHNUT_FILLINGS = ['cream', 'chocolate', 'jam'] as const;
export const DOUGHNUT_GLAZES = ['vanilla', 'pink', 'chocolate'] as const;
export const DOUGHNUT_TOPPINGS = ['sprinkles', 'nuts', 'chocolate'] as const;

export type BatterIngredient = typeof BATTER_INGREDIENTS[number];
export type DoughnutFilling = typeof DOUGHNUT_FILLINGS[number];
export type DoughnutGlaze = typeof DOUGHNUT_GLAZES[number];
export type DoughnutTopping = typeof DOUGHNUT_TOPPINGS[number];
export type DoughnutStage = 'batter' | 'mix' | 'fry' | 'fill' | 'glaze' | 'top' | 'serve';

export const STIR_STEPS = 6;
export const FRY_DURATION = 2200;

export class DoughnutRecipe
{
    stage: DoughnutStage = 'batter';
    readonly batter = new Set<BatterIngredient>();
    stirs = 0;
    fryer: 'up' | 'down' | 'ready' = 'up';
    fryingTime = 0;
    filling: DoughnutFilling | null = null;
    glaze: DoughnutGlaze | null = null;
    readonly toppings = new Set<DoughnutTopping>();

    add(ingredient: BatterIngredient)
    {
        if (this.stage !== 'batter' || this.batter.has(ingredient)) return;
        this.batter.add(ingredient);
        if (this.batter.size === BATTER_INGREDIENTS.length) this.stage = 'mix';
    }

    stir()
    {
        if (this.stage !== 'mix') return;
        this.stirs++;
        if (this.stirs === STIR_STEPS) this.stage = 'fry';
    }

    tapFryer()
    {
        if (this.stage !== 'fry') return;
        if (this.fryer === 'up') this.fryer = 'down';
        else if (this.fryer === 'ready') this.stage = 'fill';
    }

    tick(delta: number)
    {
        if (this.stage !== 'fry' || this.fryer !== 'down') return;
        this.fryingTime = Math.min(FRY_DURATION, this.fryingTime + Math.max(0, Math.min(100, delta)));
        if (this.fryingTime === FRY_DURATION) this.fryer = 'ready';
    }

    chooseFilling(filling: DoughnutFilling)
    {
        if (this.stage === 'fill') this.filling = filling;
    }

    inject()
    {
        if (this.stage === 'fill' && this.filling) this.stage = 'glaze';
    }

    coat(glaze: DoughnutGlaze)
    {
        if (this.stage !== 'glaze') return;
        this.glaze = glaze;
        this.stage = 'top';
    }

    toggleTopping(topping: DoughnutTopping)
    {
        if (this.stage !== 'top') return;
        if (!this.toppings.delete(topping)) this.toppings.add(topping);
    }

    leavePlain()
    {
        if (this.stage === 'top') this.toppings.clear();
    }

    serve()
    {
        if (this.stage === 'top') this.stage = 'serve';
    }
}
