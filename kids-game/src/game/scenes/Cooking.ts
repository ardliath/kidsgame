import { CURRY_JAR_MOUTH_Y, drawComicCookingFood, drawComicCurryJar } from '../comicCookingFood';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { applianceShell, cookingBackdrop } from '../seasideIndoorArt';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import { CookStep, foodColour, RecipeConfig, RecipeDef, recipeSteps } from '../recipes';
import { loadCompletedRecipes, loadPantry, Pantry, saveCompletedRecipe, savePantry } from '../storage';
import { Interior } from './Interior';

const CX = GAME_WIDTH / 2;
const COUNTER_Y = 700;
const GLASS_FULL = 120;
const WATER_COLOUR = 0x4fc3f7;
const PALE_FOOD = 0xfff3c4;

//  How far the jug/carton tips while pouring (radians, clockwise)
const POUR_TILT = 0.5;

//  How many recipe tiles fit on the "what shall we make?" screen at once
const RECIPES_PER_PAGE = 3;

export class Cooking extends Scene
{
    config: RecipeConfig;
    recipe: RecipeDef | null = null;
    steps: CookStep[] = [];
    stepIndex = 0;

    //  surfaceLayer holds the pan and its contents, kept across the steps of
    //  one recipe; stepLayer is the transient UI for the current step
    surfaceLayer: Phaser.GameObjects.Container;
    stepLayer: Phaser.GameObjects.Container;
    instruction: Phaser.GameObjects.Text;
    busy = false;
    lastFetched = '';

    //  Pan, created lazily the first time a step needs it
    panCreated = false;
    panX = CX;
    panY = COUNTER_Y - 60;
    panContents: Phaser.GameObjects.Ellipse | null = null;

    //  Pour step
    pourActive = false;
    pourTarget: 'pan' | 'glass' = 'glass';
    pourProgress = 0;
    pouringPointer = -1;
    carton: Phaser.GameObjects.Container | null = null;
    stream: Phaser.GameObjects.Rectangle | null = null;
    liquid: Phaser.GameObjects.Rectangle | null = null;

    //  Stir step
    stirsLeft = 0;
    stirFrom = PALE_FOOD;
    spoon: Phaser.GameObjects.Graphics | null = null;

    //  His pantry (home fridge) — the only food store. Fetch steps draw from
    //  it wherever he's cooking; empty means a trip to the shop.
    houseId = '';
    pantry: Pantry = {};

    //  Which page of the recipe picker we're looking at
    recipePage = 0;

    constructor ()
    {
        super('Cooking');
    }

    init (data: { houseId: string })
    {
        this.houseId = data?.houseId ?? '';
    }

    create ()
    {
        layoutActivity(this, 0xffebce);
        this.config = this.cache.json.get('recipes') as RecipeConfig;
        this.recipe = null;
        this.busy = false;
        this.recipePage = 0;

        this.pantry = loadPantry();

        stretchActivityBackdrop(this, cookingBackdrop(this, GAME_WIDTH, GAME_HEIGHT, COUNTER_Y));

        this.surfaceLayer = this.add.container(0, 0);
        this.stepLayer = this.add.container(0, 0);

        this.instruction = this.add.text(CX, 90, '', {
            fontFamily: 'Arial Black', fontSize: 44, color: '#5d4037',
            stroke: '#ffffff', strokeThickness: 8
        }).setOrigin(0.5).setDepth(20);

        //  Quit button
        this.add.circle(GAME_WIDTH - 60, 60, 30, 0xef5350).setStrokeStyle(4, 0x8e0000).setDepth(20);
        this.add.text(GAME_WIDTH - 60, 60, 'X', {
            fontFamily: 'Arial Black', fontSize: 28, color: '#ffffff'
        }).setOrigin(0.5).setDepth(20);
        this.add.zone(GAME_WIDTH - 60, 60, 90, 90).setInteractive().on('pointerdown', () => this.close());

        this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {

            if (pointer.id === this.pouringPointer)
            {
                this.pouringPointer = -1;
            }

        });

        this.showChoose();
    }

    newStepLayer ()
    {
        this.stepLayer.destroy(true);
        this.stepLayer = this.add.container(0, 0);
        this.pourActive = false;
        this.pouringPointer = -1;
        this.carton = null;
        this.stream = null;
        this.liquid = null;
        this.spoon = null;
    }

    foodIcon (icon: string, colour: string, x: number, y: number, scale = 1): Phaser.GameObjects.Container
    {
        const container = this.add.container(x, y, drawComicCookingFood(this, icon, colour));
        container.setScale(scale);
        this.stepLayer.add(container);

        return container;
    }

    //  ---- Choose a recipe ----

    showChoose ()
    {
        this.newStepLayer();
        this.instruction.setText('What shall we make?');

        const done = loadCompletedRecipes();
        const recipes = this.config.recipes;

        const remainingToUnlock = (recipe: RecipeDef) => recipe.requiresCompleted === undefined
            ? 0
            : Math.max(0, recipe.requiresCompleted - recipes.filter(r => r.id !== recipe.id && done.includes(r.id)).length);

        const pageCount = Math.ceil(recipes.length / RECIPES_PER_PAGE);
        this.recipePage = Phaser.Math.Clamp(this.recipePage, 0, Math.max(0, pageCount - 1));

        const pageStart = this.recipePage * RECIPES_PER_PAGE;
        const pageRecipes = recipes.slice(pageStart, pageStart + RECIPES_PER_PAGE);

        pageRecipes.forEach((recipe, i) => {

            const x = CX + (i - (pageRecipes.length - 1) / 2) * 300;
            const y = 450;
            const left = remainingToUnlock(recipe);
            const locked = left > 0;

            this.stepLayer.add(this.add.rectangle(x, y, 250, 300, 0xffe6bb).setStrokeStyle(5, 0x544541).setAlpha(locked ? 0.5 : 1));

            const icon = this.foodIcon(recipe.result.icon, recipe.result.colour, x, y - 60, 2);
            icon.setAlpha(locked ? 0.4 : 1);

            this.stepLayer.add(this.add.text(x, y + 90, recipe.name, {
                fontFamily: 'Arial Black', fontSize: 26, color: '#36353c'
            }).setOrigin(0.5).setAlpha(locked ? 0.5 : 1));

            if (locked)
            {
                this.stepLayer.add(this.add.text(x, y - 60, '🔒', { fontSize: 48 }).setOrigin(0.5));
                this.stepLayer.add(this.add.text(x, y + 130, `Cook ${left} more first`, {
                    fontFamily: 'Arial Black', fontSize: 18, color: '#725044'
                }).setOrigin(0.5));
            }
            else
            {
                const zone = this.add.zone(x, y, 260, 310).setInteractive();
                zone.on('pointerdown', () => this.startRecipe(recipe));
                this.stepLayer.add(zone);
            }

        });

        //  Paging arrows, only shown when there's somewhere else to page to —
        //  keeps the picker from ever needing more than RECIPES_PER_PAGE
        //  tiles in a row, however many dishes get added over time
        if (this.recipePage > 0)
        {
            this.addPageArrow(90, -1);
        }

        if (this.recipePage < pageCount - 1)
        {
            this.addPageArrow(GAME_WIDTH - 90, 1);
        }
    }

    addPageArrow (x: number, dir: number)
    {
        const y = 450;

        this.stepLayer.add(this.add.circle(x, y, 56, 0x102027, 0.55).setStrokeStyle(4, 0xffffff, 0.6));

        const tri = dir < 0
            ? this.add.triangle(x, y, 40, 0, 40, 48, 0, 24, 0xffffff)
            : this.add.triangle(x, y, 0, 0, 0, 48, 40, 24, 0xffffff);
        this.stepLayer.add(tri);

        const zone = this.add.zone(x, y, 130, 130).setInteractive();
        zone.on('pointerdown', () => {
            this.recipePage += dir;
            this.showChoose();
        });
        this.stepLayer.add(zone);
    }

    startRecipe (recipe: RecipeDef)
    {
        this.recipe = recipe;
        this.steps = recipeSteps(recipe);
        this.stepIndex = -1;
        this.busy = false;
        this.lastFetched = '';

        //  Fresh cooking surface for this recipe
        this.panCreated = false;
        this.panContents = null;
        this.surfaceLayer.destroy(true);
        this.surfaceLayer = this.add.container(0, 0);

        //  Keep the step UI above the surface
        this.children.bringToTop(this.stepLayer);

        this.nextStep();
    }

    nextStep ()
    {
        this.stepIndex++;

        if (this.stepIndex >= this.steps.length)
        {
            this.finish();

            return;
        }

        this.runStep(this.steps[this.stepIndex]);
    }

    runStep (step: CookStep)
    {
        this.newStepLayer();
        this.instruction.setText(step.instruction ?? '');

        switch (step.type)
        {
            case 'fetch': this.setupFetch(step); break;
            case 'pour': this.setupPour(step); break;
            case 'add': this.setupAdd(step); break;
            case 'stir': this.setupStir(step); break;
            case 'toast': this.setupToaster(step); break;
        }
    }

    ensurePan ()
    {
        if (this.panCreated)
        {
            return;
        }

        this.panCreated = true;

        const x = this.panX;
        const y = this.panY;

        const enamel = this.add.graphics({ x, y }).setName('comic-pasta-pan');
        const ink = 0x40313b;
        enamel.fillStyle(0x574035, .30).fillEllipse(8, 48, 269, 31);
        enamel.fillStyle(ink).fillRoundedRect(-157, 43, 314, 15, 5);
        enamel.fillStyle(0x777e70).fillRoundedRect(-152, 45, 305, 5, 2);
        enamel.fillStyle(ink).fillRoundedRect(96, -16, 137, 26, 11);
        enamel.fillStyle(0x64847a).fillRoundedRect(107, -12, 119, 17, 8);
        enamel.fillStyle(0xc4ad8e).fillRoundedRect(144, -8, 71, 4, 2);
        enamel.fillStyle(ink).fillRoundedRect(-159, -14, 62, 25, 10);
        enamel.fillStyle(0x9aad94).fillRoundedRect(-154, -10, 51, 16, 7);
        enamel.fillStyle(0x564348).fillRoundedRect(-143, -7, 22, 8, 3);
        enamel.fillStyle(ink).fillRoundedRect(-118, -1, 236, 52, 24);
        enamel.fillStyle(0x426660).fillRoundedRect(-113, 3, 226, 43, 21);
        enamel.fillStyle(0x719589).fillRoundedRect(-105, 8, 181, 27, 15);
        enamel.fillStyle(0xb4c0a4, .74).fillRoundedRect(-88, 29, 130, 5, 3);
        enamel.fillStyle(ink).fillEllipse(0, -2, 238, 68);
        enamel.fillStyle(0xe3ceb0).fillEllipse(0, -3, 225, 59);
        enamel.fillStyle(0x475d5a).fillEllipse(0, -5, 208, 48);
        enamel.fillStyle(0x697f74).fillEllipse(-4, -3, 192, 42);
        enamel.lineStyle(2, 0xece0bd, .9).lineBetween(-72, -24, -34, -29);
        this.surfaceLayer.add(enamel);

        //  Contents start invisible: an empty pan
        this.panContents = this.add.ellipse(x, y - 6, 190, 36, WATER_COLOUR).setAlpha(0);
        this.surfaceLayer.add(this.panContents);
    }

    //  ---- fetch: find it in the fridge ----

    setupFetch (step: CookStep)
    {
        //  What we're after, shown at the top
        const tracker = this.add.container(CX, 190);
        tracker.add(this.add.circle(0, 0, 46, 0xffffff, 0.6).setStrokeStyle(4, 0xbcaaa4));
        tracker.add(this.add.container(0, 0, this.fetchFoodArt(step.ingredient ?? '')));
        this.stepLayer.add(tracker);

        //  The fridge, door open, shelves stocked
        this.stepLayer.add(applianceShell(this, 330, 470, 340, 470, 0xa6bfa9, 'comic-cook-fridge'));
        this.stepLayer.add(applianceShell(this, 132, 470, 56, 470, 0xd4b796, 'comic-cook-fridge-door'));

        const shelfYs = [ 350, 470, 590 ];

        for (const y of shelfYs)
        {
            this.stepLayer.add(this.add.rectangle(330, y + 42, 320, 8, 0xb0bec5));
        }

        //  The wanted item plus decoys
        const allIds = Object.keys(this.config.ingredients);
        const decoys = allIds.filter(id => id !== step.ingredient);
        const stock = [ step.ingredient ?? '', ...Phaser.Utils.Array.Shuffle(decoys) ].slice(0, 6);

        Phaser.Utils.Array.Shuffle(stock);

        stock.forEach((id, i) => {

            const x = 240 + (i % 2) * 180;
            const y = shelfYs[Math.floor(i / 2)];

            const item = this.add.container(x, y, this.fetchFoodArt(id));
            item.setScale(1.4);
            this.stepLayer.add(item);

            //  How many we have in the pantry
            const count = this.available(id);

            if (count > 0)
            {
                const badge = this.add.text(x + 38, y - 38, `x${count}`, {
                    fontFamily: 'Arial Black', fontSize: 20, color: '#5d4037',
                    stroke: '#ffffff', strokeThickness: 5
                }).setOrigin(0.5);
                this.stepLayer.add(badge);
            }
            else
            {
                item.setAlpha(0.35);
            }

            const zone = this.add.zone(x, y, 100, 100).setInteractive();
            zone.on('pointerdown', () => this.fetchItem(step.ingredient ?? '', id, item, zone, tracker));
            this.stepLayer.add(zone);

        });
    }

    fetchFoodArt (id: string)
    {
        if (this.recipe?.id === 'curry' && id === 'curry') return [drawComicCurryJar(this, false)];
        const def = this.config.ingredients[id];
        return drawComicCookingFood(this, def?.icon ?? '', def?.colour ?? '#ffca28');
    }

    available (id: string): number
    {
        return this.pantry[id] ?? 0;
    }

    fetchItem (want: string, got: string, item: Phaser.GameObjects.Container, zone: Phaser.GameObjects.Zone, tracker: Phaser.GameObjects.Container)
    {
        if (got !== want)
        {
            //  Not what we need: wiggle and stay put
            this.tweens.add({ targets: item, x: item.x + 10, duration: 60, yoyo: true, repeat: 2 });

            return;
        }

        if (this.available(want) <= 0)
        {
            //  The right item, but none left: send him shopping
            const def = this.config.ingredients[want];
            this.instruction.setText(`No ${def?.name.toLowerCase() ?? 'food'} left! Buy some at the shop`);
            this.tweens.add({ targets: item, x: item.x + 10, duration: 60, yoyo: true, repeat: 2 });

            return;
        }

        //  Use one up from the pantry
        this.pantry[want] = Math.max(0, (this.pantry[want] ?? 0) - 1);
        savePantry(this.pantry);

        this.lastFetched = got;
        zone.destroy();

        this.tweens.add({ targets: item, x: 900, y: COUNTER_Y - 50, scale: 1.2, duration: 400, ease: 'Back.In' });

        tracker.add(this.add.text(32, -32, '✓', { fontFamily: 'Arial Black', fontSize: 32, color: '#2e7d32' }).setOrigin(0.5));

        this.time.delayedCall(500, () => this.nextStep());
    }

    //  ---- pour: hold to fill a glass, or fill the pan with water ----

    setupPour (step: CookStep)
    {
        const def = this.config.ingredients[step.ingredient ?? ''];
        const colour = foodColour(def?.colour);

        this.pourActive = true;
        this.pourProgress = 0;
        this.pourTarget = step.into ?? 'glass';
        this.pouringPointer = -1;

        //  Where the spout ends up once the container tilts by POUR_TILT, so the
        //  stream can start exactly at the spout rather than floating beside it
        const spoutAfterTilt = (sx: number, sy: number, scale: number) => ({
            x: (sx * scale) * Math.cos(POUR_TILT) - (sy * scale) * Math.sin(POUR_TILT),
            y: (sx * scale) * Math.sin(POUR_TILT) + (sy * scale) * Math.cos(POUR_TILT)
        });

        if (this.pourTarget === 'glass')
        {
            const glassX = CX + 90;
            const glassBottom = COUNTER_Y - 14;
            const scale = 2.4;

            //  The carton pours from its top spout
            const spout = spoutAfterTilt(0, -25, scale);
            const spoutX = glassX;
            const spoutY = glassBottom - 220;

            this.stepLayer.add(this.add.rectangle(glassX, glassBottom - 70, 110, 140, 0xe3f2fd, 0.4).setStrokeStyle(5, 0x90caf9));

            this.liquid = this.add.rectangle(glassX, glassBottom - 6, 96, GLASS_FULL, colour).setOrigin(0.5, 1).setScale(1, 0.01);
            this.stepLayer.add(this.liquid);

            this.stream = this.add.rectangle(spoutX, spoutY, 14, (glassBottom - 40) - spoutY, colour).setOrigin(0.5, 0).setVisible(false);
            this.stepLayer.add(this.stream);

            const cartonX = spoutX - spout.x;
            const cartonY = spoutY - spout.y;

            this.carton = this.add.container(cartonX, cartonY, drawComicCookingFood(this, def?.icon ?? 'carton', def?.colour ?? '#9ccc65'));
            this.carton.setScale(scale);
            this.stepLayer.add(this.carton);

            const zone = this.add.zone(cartonX, cartonY, 170, 190).setInteractive();
            zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => { this.pouringPointer = pointer.id; });
            this.stepLayer.add(zone);
        }
        else
        {
            this.ensurePan();

            if (this.panContents)
            {
                this.panContents.setFillStyle(colour).setAlpha(0);
            }

            const scale = 2.2;

            //  The jug pours from its right-hand spout, aimed at the pan's middle
            const spout = spoutAfterTilt(24, -10, scale);
            const spoutX = this.panX;
            const spoutY = this.panY - 170;

            this.stream = this.add.rectangle(spoutX, spoutY, 14, (this.panY - 6) - spoutY, colour).setOrigin(0.5, 0).setVisible(false);
            this.stepLayer.add(this.stream);

            const jugX = spoutX - spout.x;
            const jugY = spoutY - spout.y;

            this.carton = this.add.container(jugX, jugY, drawComicCookingFood(this, def?.icon ?? 'jug', def?.colour ?? '#4fc3f7'));
            this.carton.setScale(scale);
            this.stepLayer.add(this.carton);

            const zone = this.add.zone(jugX, jugY, 180, 200).setInteractive();
            zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => { this.pouringPointer = pointer.id; });
            this.stepLayer.add(zone);
        }
    }

    //  ---- add: tap an ingredient to tip it into the pan ----

    setupAdd (step: CookStep)
    {
        this.ensurePan();

        if (this.recipe?.id === 'curry' && step.ingredient === 'curry')
        {
            this.setupCurryPour();
            return;
        }

        const def = this.config.ingredients[step.ingredient ?? ''];

        const icon = this.add.container(this.panX, this.panY - 200, drawComicCookingFood(this, def?.icon ?? '', def?.colour ?? '#ffca28'));
        icon.setScale(1.8);
        this.stepLayer.add(icon);

        const zone = this.add.zone(this.panX, this.panY - 200, 140, 140).setInteractive();
        this.stepLayer.add(zone);

        zone.on('pointerdown', () => {

            if (this.busy)
            {
                return;
            }

            this.busy = true;
            zone.destroy();

            this.tweens.add({
                targets: icon,
                y: this.panY - 6,
                scale: 0.5,
                alpha: 0,
                duration: 450,
                ease: 'Quad.In',
                onComplete: () => {

                    this.busy = false;

                    if (this.panContents)
                    {
                        this.panContents.setFillStyle(PALE_FOOD).setAlpha(1);
                    }

                    //  A few bits bobbing in the pan
                    for (let i = 0; i < 4; i++)
                    {
                        const bit = this.add.rectangle(this.panX - 60 + i * 40, this.panY - 6, 20, 8, foodColour(def?.colour));
                        this.surfaceLayer.add(bit);
                    }

                    this.instruction.setText('In it goes!');
                    this.time.delayedCall(500, () => this.nextStep());

                }
            });

        });
    }

    setupCurryPour ()
    {
        const x = this.panX - 48;
        const y = this.panY - 192;
        const sauce = foodColour(this.config.ingredients.curry?.colour);
        const stream = this.add.graphics().setName('comic-curry-sauce-stream').setVisible(false);
        const jar = this.add.container(x, y, [drawComicCurryJar(this, true)])
            .setScale(2).setName('comic-curry-pouring-jar');
        const zone = this.add.zone(x, y, 150, 150).setInteractive().setName('comic-curry-pour-target');
        this.stepLayer.add([stream, jar, zone]);

        zone.on('pointerdown', () => {
            if (this.busy) return;
            this.busy = true;
            zone.destroy();

            this.tweens.add({
                targets: jar, y: y + 25, rotation: 2.05, duration: 230, ease: 'Quad.Out',
                onComplete: () => {
                    const mouthX = jar.x - Math.sin(jar.rotation) * CURRY_JAR_MOUTH_Y * jar.scaleX;
                    const mouthY = jar.y + Math.cos(jar.rotation) * CURRY_JAR_MOUTH_Y * jar.scaleY;
                    const panY = this.panY - 6;
                    const pour = { progress: 0 };
                    const from = Phaser.Display.Color.IntegerToColor(this.panContents?.fillColor ?? sauce);
                    const to = Phaser.Display.Color.IntegerToColor(0xa94422);
                    stream.setVisible(true);

                    this.tweens.add({
                        targets: pour, progress: 1, duration: 700,
                        onUpdate: () => {
                            const endY = Phaser.Math.Linear(mouthY, panY, Math.min(pour.progress * 4, 1));
                            const width = 10 + Math.sin(pour.progress * Math.PI) * 6;
                            stream.clear().fillStyle(sauce).fillRect(mouthX - width / 2, mouthY, width, endY - mouthY);
                            stream.fillStyle(0xffad66).fillRect(mouthX - width / 4, mouthY, 3, endY - mouthY);
                            if (endY >= panY)
                            {
                                stream.fillStyle(sauce).fillEllipse(mouthX, panY, 22 + width, 12);
                                const mix = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, Math.floor(pour.progress * 100));
                                this.panContents?.setFillStyle(Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b)).setAlpha(1);
                            }
                        },
                        onComplete: () => {
                            stream.setVisible(false);
                            this.tweens.add({
                                targets: jar, rotation: 0, alpha: 0, duration: 210,
                                onComplete: () => {
                                    this.busy = false;
                                    this.instruction.setText('In it goes!');
                                    this.time.delayedCall(400, () => this.nextStep());
                                }
                            });
                        }
                    });
                }
            });
        });
    }

    //  ---- stir: stir the pan a number of times ----

    setupStir (step: CookStep)
    {
        this.ensurePan();

        this.stirsLeft = step.stirs ?? 5;
        this.stirFrom = this.panContents ? this.panContents.fillColor : PALE_FOOD;
        this.instruction.setText(`Stir it ${this.stirsLeft} times!`);

        const spoon = this.add.graphics({ x: this.panX + 40, y: this.panY - 70 }).setName('comic-wooden-spoon');
        spoon.fillStyle(0x573b3a).fillRoundedRect(-6, -59, 12, 99, 6).fillEllipse(0, 44, 32, 39);
        spoon.fillStyle(0xaf764c).fillRoundedRect(-4, -57, 8, 94, 4).fillEllipse(0, 43, 26, 34);
        spoon.fillStyle(0xce965f).fillRoundedRect(-3, -54, 3, 82, 2).fillEllipse(-2, 40, 19, 25);
        spoon.lineStyle(1.5, 0x98603e, .85).lineBetween(3, 30, 5, 49).lineBetween(-4, 37, -2, 51);
        spoon.fillStyle(0xebba7d, .85).fillEllipse(-6, 33, 6, 11);
        this.spoon = spoon;
        this.stepLayer.add(this.spoon);

        const zone = this.add.zone(this.panX, this.panY - 30, 280, 160).setInteractive();
        this.stepLayer.add(zone);

        zone.on('pointerdown', () => this.stir(zone));
    }

    stir (zone: Phaser.GameObjects.Zone)
    {
        if (this.stirsLeft <= 0 || !this.spoon || !this.panContents)
        {
            return;
        }

        this.stirsLeft--;

        this.tweens.add({ targets: this.spoon, x: this.panX - 40, duration: 160, yoyo: true });
        this.tweens.add({ targets: this.spoon, rotation: -0.35, duration: 160, yoyo: true });

        for (let i = 0; i < 2; i++)
        {
            const puff = this.add.circle(this.panX - 40 + Math.random() * 80, this.panY - 50, 12 + Math.random() * 8, 0xffffff, 0.75);
            this.surfaceLayer.add(puff);
            this.tweens.add({ targets: puff, y: puff.y - 90, alpha: 0, duration: 700, onComplete: () => puff.destroy() });
        }

        const total = this.steps[this.stepIndex].stirs ?? 5;
        const progress = (total - this.stirsLeft) / total;
        const from = Phaser.Display.Color.IntegerToColor(this.stirFrom);
        const to = Phaser.Display.Color.IntegerToColor(foodColour(this.recipe!.result.colour));
        const mixed = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, Math.round(progress * 100));

        this.panContents.setFillStyle(Phaser.Display.Color.GetColor(mixed.r, mixed.g, mixed.b));

        if (this.stirsLeft > 0)
        {
            this.instruction.setText(`Stir it ${this.stirsLeft} more!`);
        }
        else
        {
            zone.destroy();
            this.instruction.setText('Smells great!');
            this.time.delayedCall(800, () => this.nextStep());
        }
    }

    //  ---- toast: push the lever ----

    setupToaster (_step: CookStep)
    {
        const x = CX;
        const y = COUNTER_Y - 80;

        const ingredient = this.config.ingredients[this.lastFetched];
        const breadColour = foodColour(ingredient?.colour ?? '#e0b070');

        const slices = [
            this.add.rectangle(x - 45, y - 80, 60, 50, breadColour).setStrokeStyle(3, 0xb08a50),
            this.add.rectangle(x + 45, y - 80, 60, 50, breadColour).setStrokeStyle(3, 0xb08a50)
        ];
        slices.forEach(s => this.stepLayer.add(s));

        const ink = 0x45313a;
        const body = this.add.graphics({ x, y }).setName('comic-enamel-toaster');
        body.fillStyle(0x594337, 0.26).fillEllipse(12, 79, 296, 33);
        body.fillStyle(ink).fillRoundedRect(-109, 59, 38, 25, 7).fillRoundedRect(66, 59, 38, 25, 7);
        body.fillStyle(0xa38672).fillRoundedRect(-107, 62, 34, 14, 4).fillRoundedRect(68, 62, 34, 14, 4);
        body.fillStyle(ink).fillRoundedRect(-143, -65, 287, 135, 30);
        body.fillStyle(0x658880).fillRoundedRect(-140, -61, 281, 122, 27);
        body.fillStyle(0x91b0a2).fillRoundedRect(-135, -56, 239, 104, 24);
        body.fillStyle(0xaec3ad, .78).fillRoundedRect(-128, -45, 218, 47, 19);
        body.fillStyle(0xd9d0ad, .88).fillRoundedRect(-117, -41, 166, 5, 2);
        body.fillStyle(ink, .27).fillRoundedRect(-127, 32, 229, 11, 5);
        body.fillStyle(0x85a399).fillRoundedRect(110, -43, 21, 82, 9);
        body.fillStyle(ink).fillRoundedRect(-145, -80, 290, 31, 16);
        body.fillStyle(0xa68b75).fillRoundedRect(-141, -76, 282, 24, 12);
        body.fillStyle(0xeee1c1).fillRoundedRect(-139, -78, 278, 19, 9);
        for (const offset of [-45, 45])
        {
            body.fillStyle(0xb5a087).fillRoundedRect(offset - 38, -75, 76, 13, 5);
            body.fillStyle(ink).fillRoundedRect(offset - 34, -74, 68, 9, 4);
        }
        body.fillStyle(ink).fillCircle(-78, 13, 13);
        body.fillStyle(0xe2be91).fillCircle(-78, 13, 10);
        body.lineStyle(2, ink).lineBetween(-79, 14, -74, 6);
        body.fillStyle(0x865d55).fillCircle(-51, 13, 5);
        this.stepLayer.add(body);

        const glow = this.add.graphics({ x, y }).setAlpha(0);
        glow.fillStyle(0xe98e52, .8).fillRoundedRect(-77, -72, 64, 5, 3).fillRoundedRect(13, -72, 64, 5, 3);
        glow.fillStyle(0xffca71, .30).fillEllipse(-45, -77, 73, 19).fillEllipse(45, -77, 73, 19);
        glow.fillStyle(0xffa354).fillCircle(-51, 13, 4);
        this.stepLayer.add(glow);

        const track = this.add.graphics();
        track.fillStyle(ink).fillRoundedRect(x + 139, y - 58, 13, 115, 6);
        track.fillStyle(0xd0b69e).fillRoundedRect(x + 144, y - 53, 3, 106, 1);
        this.stepLayer.add(track);
        const lever = this.add.graphics({ x: x + 155, y: y - 40 }).setName('comic-toaster-lever');
        lever.lineStyle(6, ink).lineBetween(-17, 1, 11, 1);
        lever.fillStyle(ink).fillRoundedRect(-8, -12, 32, 25, 8);
        lever.fillStyle(0xad5e4e).fillRoundedRect(-5, -9, 26, 18, 6);
        lever.fillStyle(0xe9a97b).fillRoundedRect(-3, -8, 20, 4, 2);
        this.stepLayer.add(lever);

        const zone = this.add.zone(x + 150, y - 20, 110, 130).setInteractive();
        this.stepLayer.add(zone);

        zone.on('pointerdown', () => {

            if (this.busy)
            {
                return;
            }

            this.busy = true;
            zone.destroy();
            glow.setAlpha(1);

            this.tweens.add({ targets: lever, y: y + 40, duration: 200 });
            this.tweens.add({ targets: slices, y: '+=40', duration: 200 });
            this.tweens.add({ targets: [body, glow], x: x + 3, duration: 70, yoyo: true, repeat: 8, delay: 300 });

            this.instruction.setText('Toasting...');

            this.time.delayedCall(1600, () => {

                glow.setAlpha(0);
                const toastColour = foodColour(this.recipe!.result.colour);

                slices.forEach(s => s.setFillStyle(toastColour));
                this.tweens.add({ targets: slices, y: '-=70', duration: 300, ease: 'Back.Out' });
                this.tweens.add({ targets: lever, y: y - 40, duration: 200 });

                const ding = this.add.text(x, y - 180, 'DING!', {
                    fontFamily: 'Arial Black', fontSize: 40, color: '#fb8c00',
                    stroke: '#ffffff', strokeThickness: 8
                }).setOrigin(0.5).setScale(0);
                this.stepLayer.add(ding);
                this.tweens.add({ targets: ding, scale: 1, duration: 250, ease: 'Back.Out' });

                this.busy = false;
                this.time.delayedCall(900, () => this.nextStep());

            });

        });
    }

    //  ---- ta-da ----

    finish ()
    {
        if (!this.recipe)
        {
            return;
        }

        const recipe = this.recipe;

        saveCompletedRecipe(recipe.id);

        this.newStepLayer();
        this.busy = false;
        this.pourActive = false;

        this.instruction.setText(`You made ${recipe.name.toLowerCase()}!`);

        this.stepLayer.add(this.add.ellipse(CX, 560, 300, 60, 0xffffff).setStrokeStyle(5, 0xb0bec5));
        this.foodIcon(recipe.result.icon, recipe.result.colour, CX, 480, 3);

        for (let i = 0; i < 8; i++)
        {
            const angle = (i / 8) * Math.PI * 2;
            const star = this.add.circle(CX, 470, 9, [ 0xffeb3b, 0xff7043, 0x4dd0e1, 0xaed581 ][i % 4]);
            this.stepLayer.add(star);

            this.tweens.add({
                targets: star,
                x: CX + Math.cos(angle) * 220,
                y: 470 + Math.sin(angle) * 160,
                alpha: 0,
                duration: 900,
                ease: 'Cubic.Out'
            });
        }

        this.time.delayedCall(1700, () => this.close());
    }

    close ()
    {
        const interior = this.scene.get('Interior') as Interior;

        this.scene.resume('Interior');

        //  A resident in the kitchen thanks the chef by name
        if (this.recipe)
        {
            interior.onCooked(this.recipe);
        }

        this.scene.stop();
    }

    update (_time: number, delta: number)
    {
        if (!this.pourActive || !this.carton || !this.stream)
        {
            return;
        }

        const pouring = this.pouringPointer !== -1;

        //  Tip the spout towards the pan/glass, which sit to the lower-right
        this.carton.rotation = Phaser.Math.Linear(this.carton.rotation, pouring ? POUR_TILT : 0, 0.2);
        this.stream.setVisible(pouring);

        if (!pouring || this.pourProgress >= 1)
        {
            return;
        }

        const rate = this.pourTarget === 'glass' ? 0.42 : 0.55;
        this.pourProgress = Math.min(1, this.pourProgress + (delta / 1000) * rate);

        if (this.pourTarget === 'glass' && this.liquid)
        {
            this.liquid.setScale(1, Math.max(this.pourProgress, 0.01));
        }
        else if (this.panContents)
        {
            this.panContents.setAlpha(this.pourProgress);
        }

        if (this.pourProgress >= 1)
        {
            this.pourActive = false;
            this.pouringPointer = -1;
            this.stream.setVisible(false);
            this.carton.rotation = 0;
            this.instruction.setText(this.pourTarget === 'glass' ? 'Perfect!' : 'In it goes!');
            this.time.delayedCall(600, () => this.nextStep());
        }
    }
}
