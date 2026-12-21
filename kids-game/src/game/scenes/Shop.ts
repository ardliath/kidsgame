import { payWithCoins, showCoinDelta } from '../coinTray';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { createIndoorWalker, stepIndoorWalker } from '../indoorWalker';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import { comicGroceryIcon } from '../comicGroceries';
import { comicShopkeeper } from '../comicShopPeople';
import { drawFoodIcon, RecipeConfig } from '../recipes';
import { supermarketComic } from '../supermarketComic';
import { loadCoins, loadPantry, loadPlayerName, savePantry, saveCoins } from '../storage';

const WALL_TOP = 262;
const FLOOR_Y = 790;

export class Shop extends Scene
{
    houseId = '';
    shopColour = 0xfb8c00;
    sells: string[] = [];
    private bakery = false;
    config: RecipeConfig;

    player: Phaser.GameObjects.Container;
    walker: ReturnType<typeof createIndoorWalker>;

    basket: string[] = [];
    basketPage = 0;
    basketIcons: Phaser.GameObjects.Container;
    basketTotal: Phaser.GameObjects.Text;
    coinCount: Phaser.GameObjects.Text;

    speech: Phaser.GameObjects.Container | null = null;
    speechTimer: Phaser.Time.TimerEvent | null = null;

    cursors: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
    leftPointerId = -1;
    rightPointerId = -1;

    constructor ()
    {
        super('Shop');
    }

    init (data: { houseId: string; colour: number; sells: string[]; bakery?: boolean })
    {
        this.houseId = data.houseId;
        this.shopColour = data.colour;
        this.sells = data.sells;
        this.bakery = data.bakery ?? false;
    }

    create ()
    {
        layoutActivity(this, 0x252032);
        this.config = this.cache.json.get('recipes') as RecipeConfig;
        this.basket = [];
        this.leftPointerId = -1;
        this.rightPointerId = -1;
        this.speech = null;
        this.speechTimer = null;

        if (this.registry.get('coins') === undefined)
        {
            this.registry.set('coins', loadCoins());
        }

        const comic = !this.bakery && supermarketComic(this);
        if (!comic)
        {
            const houseDark = Phaser.Display.Color.IntegerToColor(this.shopColour).darken(35).color;

            //  Backdrop and shop shell
            stretchActivityBackdrop(this, this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x102027), .5);
            this.add.rectangle(GAME_WIDTH / 2, (WALL_TOP + FLOOR_Y) / 2, GAME_WIDTH - 48, FLOOR_Y - WALL_TOP, 0xfff3e0);
            this.add.rectangle(GAME_WIDTH / 2, WALL_TOP - 11, GAME_WIDTH - 8, 22, houseDark);
            this.add.rectangle(GAME_WIDTH / 2, FLOOR_Y + 30, GAME_WIDTH - 8, 60, houseDark);
            this.add.rectangle(12, (WALL_TOP + FLOOR_Y + 60) / 2, 24, FLOOR_Y + 60 - WALL_TOP, houseDark);
            this.add.rectangle(GAME_WIDTH - 12, (WALL_TOP + FLOOR_Y + 60) / 2, 24, FLOOR_Y + 60 - WALL_TOP, houseDark);

            //  Chequered shop floor
            for (let x = 36; x < GAME_WIDTH - 36; x += 40)
            {
                const shade = ((x / 40) % 2 === 0) ? 0xeceff1 : 0xb0bec5;
                this.add.rectangle(x + 20, FLOOR_Y - 8, 40, 16, shade);
            }

            this.add.rectangle(GAME_WIDTH / 2, FLOOR_Y + 6, GAME_WIDTH - 48, 14, 0x8d6e63);
        }

        if (this.bakery) this.drawBakery();
        this.drawDoor();
        this.drawShelves(comic);
        this.drawCounter();
        this.createHud();
        this.createPlayer();
        this.createWalkButtons();

        this.cursors = this.input.keyboard?.createCursorKeys();
        this.input.on('pointerup', this.onPointerUp, this);
        this.input.on('gameout', () => { this.leftPointerId = -1; this.rightPointerId = -1; });
        this.input.keyboard?.on('keydown-ESC', () => this.leave());

        const name = loadPlayerName().trim();
        const greeting = this.bakery ? 'Bonjour' : 'Hello';
        this.say(name.length > 0 ? `${greeting}, ${name}!` : `${greeting}!`);
    }

    private drawBakery ()
    {
        const ink = 0x57363e;
        this.add.rectangle(640, 159, 558, 92, 0xb95355).setStrokeStyle(5, ink);
        this.add.text(640, 157, 'French Bakery', {
            fontFamily: 'Georgia, serif', fontSize: 52, fontStyle: 'bold', color: '#fff1cd'
        }).setOrigin(0.5);
        this.add.rectangle(643, 208, 400, 4, 0xe8b975);
        this.add.text(640, 226, 'BOULANGERIE', {
            fontFamily: 'Arial Black', fontSize: 18, color: '#fff1cd'
        }).setOrigin(0.5);

        this.add.rectangle(555, 483, 665, 225, 0xf5d8aa).setStrokeStyle(5, ink);
        for (const x of [345, 555, 765])
        {
            this.add.rectangle(x, 462, 176, 157, 0xffefd0).setStrokeStyle(3, 0xa27255);
            this.add.rectangle(x, 516, 181, 11, 0x9e6551).setStrokeStyle(2, ink);
        }
        this.add.rectangle(555, 367, 683, 37, 0xb95355).setStrokeStyle(4, ink);
        for (let i = 0; i < 10; i++)
        {
            this.add.rectangle(254 + i * 67, 367, 33, 32, 0xfff1cc);
        }
        this.add.rectangle(555, 588, 685, 16, 0x9e6551).setStrokeStyle(3, ink);
    }

    drawDoor ()
    {
        const x = 110;

        this.add.rectangle(x, FLOOR_Y - 95, 108, 190, 0x377e83).setStrokeStyle(6, 0x252032);
        this.add.rectangle(x, FLOOR_Y - 140, 70, 60, 0xa5d1cd).setStrokeStyle(4, 0x252032);
        this.add.rectangle(x, FLOOR_Y - 139, 4, 55, 0x377e83);
        this.add.rectangle(x, FLOOR_Y - 139, 67, 4, 0x377e83);
        this.add.rectangle(x, FLOOR_Y - 41, 54, 38, 0x73b2ad).setStrokeStyle(3, 0x252032);
        this.add.circle(x + 36, FLOOR_Y - 90, 8, 0xffeb3b);

        const label = this.add.text(x, FLOOR_Y - 215, 'OUT', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffffff', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        this.tweens.add({ targets: label, y: label.y - 8, duration: 600, yoyo: true, repeat: -1 });

        this.add.zone(x, FLOOR_Y - 95, 150, 230).setInteractive().on('pointerdown', () => this.leave());
    }

    itemPrice (id: string): number
    {
        return this.config.ingredients[id]?.price ?? 1;
    }

    private groceryArt (id: string)
    {
        const custom = comicGroceryIcon(this, id);
        if (custom) return custom;
        const def = this.config.ingredients[id];
        return drawFoodIcon(this, def?.icon ?? '', def?.colour ?? '#ffca28');
    }

    drawShelves (comic: boolean)
    {
        //  Two long shelves of goods between the door and the counter
        const shelfYs = [ 430, 590 ];

        this.sells.forEach((id, i) => {

            const x = this.bakery ? 345 + i * 210 : 300 + (i % 4) * 170;
            const y = this.bakery ? 490 : shelfYs[Math.floor(i / 4)];

            const item = this.add.container(x, y - 34, this.groceryArt(id));
            item.setScale(this.bakery ? 1.65 : 1.3);

            const price = this.itemPrice(id);
            this.add.rectangle(x - 5, y + 26, 94, 31, 0xfff3d8).setStrokeStyle(2, 0x252032);
            const dots = price >= 1 && price <= 3 ? price : 1;
            for (let dot = 0; dot < dots; dot++)
            {
                this.add.circle(x - 39 + dot * 14, y + 26, 6, 0xffd54f).setStrokeStyle(2, 0xb87515);
            }
            this.add.text(x + 22, y + 26, String(price), {
                fontFamily: 'Arial Black', fontSize: 22, color: '#5d4037'
            }).setOrigin(0.5);

            if (this.bakery)
            {
                this.add.text(x, y + 64, this.config.ingredients[id].name, {
                    fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: 22, color: '#57363e'
                }).setOrigin(0.5);
            }
            const zone = this.add.zone(x, this.bakery ? y + 12 : y - 20, this.bakery ? 188 : 130, this.bakery ? 152 : 130)
                .setName(`stock-${id}`).setInteractive({ useHandCursor: true });
            zone.on('pointerdown', () => this.addToBasket(id, item));

        });

        for (const y of (comic || this.bakery ? [] : shelfYs))
        {
            this.add.rectangle(510, y + 46, 700, 14, 0x8d6e63).setStrokeStyle(3, 0x5d4037);
            this.add.rectangle(200, y + 70, 12, 40, 0x5d4037);
            this.add.rectangle(820, y + 70, 12, 40, 0x5d4037);
        }
    }

    drawCounter ()
    {
        const keeper = comicShopkeeper(this);
        if (keeper)
        {
            keeper.setPosition(1150, FLOOR_Y - 74).setScale(0.6);
        }
        else
        {
            this.add.rectangle(1150, FLOOR_Y - 160, 46, 66, 0xcc6052).setStrokeStyle(3, 0x252032);
            this.add.rectangle(1150, FLOOR_Y - 150, 34, 44, 0xffffff);
            this.add.circle(1150, FLOOR_Y - 214, 26, 0xd7a97c).setStrokeStyle(3, 0x252032);
            this.add.rectangle(1150, FLOOR_Y - 232, 50, 14, 0x4e342e);
            this.add.circle(1141, FLOOR_Y - 218, 3, 0x263238);
            this.add.circle(1159, FLOOR_Y - 218, 3, 0x263238);
            this.add.ellipse(1150, FLOOR_Y - 205, 13, 5, 0x754537);
        }

        //  Checkout and till sit in front of the clerk.
        this.add.rectangle(1080, FLOOR_Y - 60, 280, 120, 0x377e83).setStrokeStyle(5, 0x252032);
        this.add.rectangle(1080, FLOOR_Y - 124, 300, 14, 0xcc6052).setStrokeStyle(5, 0x252032);
        for (let x = 950; x <= 1200; x += 24)
        {
            this.add.rectangle(x, FLOOR_Y - 64, 3, 92, 0x75b4af);
        }
        this.add.rectangle(1080, FLOOR_Y - 65, 126, 45, 0xfff3d8).setStrokeStyle(3, 0x252032);
        this.add.text(1080, FLOOR_Y - 65, 'CHECKOUT', {
            fontFamily: 'Arial Black', fontSize: 18, color: '#252032'
        }).setOrigin(0.5);

        //  The till
        this.add.rectangle(1000, FLOOR_Y - 156, 70, 50, 0x455a64).setStrokeStyle(4, 0x263238);
        this.add.rectangle(1000, FLOOR_Y - 186, 46, 14, 0x263238);

        const label = this.add.text(1080, FLOOR_Y - 250, 'PAY', {
            fontFamily: 'Arial Black', fontSize: 22, color: '#ffffff', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        this.tweens.add({ targets: label, y: label.y - 8, duration: 600, yoyo: true, repeat: -1 });

        this.add.zone(1090, FLOOR_Y - 140, 260, 220).setInteractive().on('pointerdown', () => this.pay());
    }

    createHud ()
    {
        //  Coins, top left
        const bg = this.add.rectangle(0, 0, 130, 48, 0x102027, 0.85);
        bg.setStrokeStyle(3, 0xffd54f);
        const coin = this.add.circle(-38, 0, 15, 0xffd54f).setStrokeStyle(3, 0xf9a825);

        this.coinCount = this.add.text(10, 0, String(this.registry.get('coins') ?? 0), {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffd54f'
        }).setOrigin(0.5);

        this.add.container(100, 46, [ bg, coin, this.coinCount ]).setDepth(20);

        //  Basket, top middle
        this.add.text(430, 46, 'Basket:', {
            fontFamily: 'Arial Black', fontSize: 24, color: '#ffffff', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5).setDepth(20);

        this.basketPage = 0;
        this.basketIcons = this.add.container(512, 46);
        for (const [ x, direction ] of [[480, -1], [810, 1]])
        {
            this.add.text(x, 46, direction === -1 ? '◀' : '▶', {
                fontFamily: 'Arial Black', fontSize: 22, color: '#ffffff', stroke: '#252032', strokeThickness: 4
            }).setOrigin(.5).setDepth(21);
            this.add.zone(x, 46, 42, 52).setDepth(22).setInteractive().on('pointerdown', () => {
                this.basketPage += direction;
                this.refreshBasket();
            });
        }
        this.basketIcons.setDepth(20);

        this.basketTotal = this.add.text(880, 46, '', {
            fontFamily: 'Arial Black', fontSize: 24, color: '#ffd54f', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5).setDepth(20);
    }

    refreshBasket ()
    {
        this.basketIcons.removeAll(true);

        this.basketPage = Math.max(0, Math.min(this.basketPage, Math.ceil(this.basket.length / 6) - 1));
        const start = this.basketPage * 6;
        this.basket.slice(start, start + 6).forEach((id, i) => {

            const icon = this.add.container(i * 54, 0, this.groceryArt(id));
            icon.setScale(0.6);
            const remove = this.add.zone(i * 54, 0, 48, 52).setName('remove-basket-item')
                .setInteractive().on('pointerdown', () => {
                    this.basket.splice(start + i, 1);
                    this.refreshBasket();
                    showCoinDelta(this, 984, 48, -this.itemPrice(id));
                });
            this.basketIcons.add([icon, remove]);

        });

        const total = this.basket.reduce((sum, id) => sum + this.itemPrice(id), 0);
        this.basketTotal.setText(this.basket.length > 0 ? `Total: ${total}` : '');
    }

    basketCost (): number
    {
        return this.basket.reduce((sum, id) => sum + this.itemPrice(id), 0);
    }

    addToBasket (id: string, item: Phaser.GameObjects.Container)
    {
        const coins = (this.registry.get('coins') as number) ?? 0;

        if (this.basketCost() + this.itemPrice(id) > coins)
        {
            this.say('Not enough coins!');
            this.tweens.add({ targets: item, x: item.x + 8, duration: 60, yoyo: true, repeat: 2 });

            return;
        }

        this.basket.push(id);
        showCoinDelta(this, 984, 48, this.itemPrice(id));
        this.basketPage = Math.floor((this.basket.length - 1) / 6);
        this.refreshBasket();

        //  A copy hops up to the basket row
        const copy = this.add.container(item.x, item.y, this.groceryArt(id));
        copy.setScale(1.3);

        this.tweens.add({
            targets: copy,
            x: 512 + ((this.basket.length - 1) % 6) * 54,
            y: 46,
            scale: 0.6,
            duration: 400,
            ease: 'Back.In',
            onComplete: () => copy.destroy()
        });
    }

    pay ()
    {
        if (this.basket.length === 0)
        {
            this.say('Pick something from the shelves!');

            return;
        }

        const total = this.basketCost();
        payWithCoins(this, total, () => this.finishPayment(total));
    }

    private finishPayment (total: number)
    {
        const coins = ((this.registry.get('coins') as number) ?? 0) - total;

        this.registry.set('coins', coins);
        saveCoins(coins);
        this.coinCount.setText(String(coins));

        //  Stock his pantry (home fridge) with what he bought
        const pantry = loadPantry();

        for (const id of this.basket)
        {
            pantry[id] = (pantry[id] ?? 0) + 1;
        }

        savePantry(pantry);

        this.basket = [];
        this.refreshBasket();

        const name = loadPlayerName().trim();
        const thanks = this.bakery ? 'Merci' : 'Thank you';
        this.say(name.length > 0 ? `${thanks}, ${name}!` : `${thanks}!`);

        //  Coins hop over to the till
        for (let i = 0; i < Math.min(total, 6); i++)
        {
            const c = this.add.circle(100, 46, 12, 0xffd54f).setStrokeStyle(3, 0xf9a825);

            this.tweens.add({
                targets: c,
                x: 1000,
                y: FLOOR_Y - 170,
                duration: 500,
                delay: i * 90,
                ease: 'Quad.In',
                onComplete: () => c.destroy()
            });
        }
    }

    say (text: string)
    {
        this.speech?.destroy(true);
        this.speechTimer?.remove();

        const label = this.add.text(0, 0, text, {
            fontFamily: 'Arial Black', fontSize: 22, color: '#263238'
        }).setOrigin(0.5);

        const bg = this.add.rectangle(0, 0, label.width + 36, 46, 0xffffff).setStrokeStyle(4, 0x263238);
        const tail = this.add.triangle(30, 30, 0, 0, 24, 0, 12, 16, 0xffffff);

        this.speech = this.add.container(Math.min(1150, 1280 - (label.width + 36) / 2 - 20), FLOOR_Y - 290, [ bg, tail, label ]);
        this.speech.setDepth(15);

        this.speechTimer = this.time.delayedCall(2600, () => {
            this.speech?.destroy(true);
            this.speech = null;
        });
    }

    createPlayer ()
    {
        const shirt = (this.registry.get('carColour') as number) ?? 0xe53935;
        this.walker = createIndoorWalker(this, 200, FLOOR_Y, shirt);
        this.player = this.walker.body;
    }

    createWalkButtons ()
    {
        const makeArrow = (x: number, dir: number) => {

            this.add.circle(x, 890, 56, 0x377e83).setStrokeStyle(4, 0xfff3d8).setDepth(20);

            const tri = dir < 0
                ? this.add.triangle(x, 890, 40, 0, 40, 48, 0, 24, 0xffffff)
                : this.add.triangle(x, 890, 0, 0, 0, 48, 40, 24, 0xffffff);
            tri.setDepth(20);

            const zone = this.add.zone(x, 890, 130, 130).setInteractive();

            zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {

                if (dir < 0) { this.leftPointerId = pointer.id; }
                else { this.rightPointerId = pointer.id; }

            });
        };

        makeArrow(110, -1);
        makeArrow(260, 1);
    }

    onPointerUp (pointer: Phaser.Input.Pointer)
    {
        if (pointer.id === this.leftPointerId) this.leftPointerId = -1;
        if (pointer.id === this.rightPointerId) this.rightPointerId = -1;
    }

    leave ()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }

    update (_time: number, delta: number)
    {
        let dir = 0;

        if (this.leftPointerId !== -1 || this.cursors?.left.isDown) dir -= 1;
        if (this.rightPointerId !== -1 || this.cursors?.right.isDown) dir += 1;

        stepIndoorWalker(this.walker, dir, delta);
    }
}
