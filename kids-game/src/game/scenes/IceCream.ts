import { payWithCoins, decrementButton, showCoinDelta } from '../coinTray';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import { loadCoins, loadPlayerName, saveCoins } from '../storage';

const CX = GAME_WIDTH / 2;
const CONE_TIP_Y = 660;
const SCOOP_R = 52;
const COMIC_FLAVOURS = [ 'vanilla', 'strawberry', 'chocolate', 'mint' ];

interface Flavour
{
    id: string;
    name: string;
    colour: string;
    price: number;
}

interface IceCreamConfig
{
    maxScoops: number;
    flavours: Flavour[];
}

export class IceCream extends Scene
{
    houseId = '';
    shopColour = 0xf48fb1;
    sells: string[] = [];
    config: IceCreamConfig;

    scoops: Flavour[] = [];
    sprinkles = false;
    coneLayer: Phaser.GameObjects.Container;
    totalText: Phaser.GameObjects.Text;
    coinCount: Phaser.GameObjects.Text;
    enjoyZone: Phaser.GameObjects.Zone | null = null;

    speech: Phaser.GameObjects.Container | null = null;
    speechTimer: Phaser.Time.TimerEvent | null = null;

    constructor ()
    {
        super('IceCream');
    }

    init (data: { houseId: string; colour: number; sells: string[] })
    {
        this.houseId = data.houseId;
        this.shopColour = data.colour;
        this.sells = data.sells;
    }

    preload ()
    {
        this.load.setPath('assets/comic-ice');
        if (!this.textures.exists('ice-comic-shop'))
        {
            this.load.image('ice-comic-shop', 'shop.webp');
            for (const name of [ 'door', 'keeper', 'cone', 'scoop', 'tub', 'bubble', 'sprinkles', 'sprinkles-on', 'enjoy' ])
            {
                this.load.svg(`ice-comic-${name}`, `${name}.svg`);
            }
            for (const flavour of COMIC_FLAVOURS)
            {
                for (const prop of [ 'scoop', 'tub' ])
                {
                    this.load.svg(`ice-comic-${prop}-${flavour}`, `${prop}-${flavour}.svg`);
                }
            }
        }
    }

    comicProp (prop: 'scoop' | 'tub', flavour: Flavour)
    {
        return `ice-comic-${prop}${COMIC_FLAVOURS.includes(flavour.id) ? '-' + flavour.id : ''}`;
    }

    private displayedCost = 0;

    create ()
    {
        this.displayedCost = 0;
        layoutActivity(this, 0x302622);
        this.config = this.cache.json.get('icecream') as IceCreamConfig;
        this.scoops = [];
        this.sprinkles = false;
        this.speech = null;
        this.speechTimer = null;
        this.enjoyZone = null;

        if (this.registry.get('coins') === undefined)
        {
            this.registry.set('coins', loadCoins());
        }

        stretchActivityBackdrop(this, this.add.image(CX, GAME_HEIGHT / 2, 'ice-comic-shop').setDisplaySize(GAME_WIDTH, GAME_HEIGHT), .5);
        this.add.rectangle(CX + 3, 95, 492, 70, 0x3d2925).setAngle(-0.6);
        this.add.rectangle(CX, 90, 492, 70, 0xffefd2).setStrokeStyle(4, 0x302622).setAngle(-0.6);

        this.instructionText('Pick your scoops!');

        this.drawDoor();
        this.drawShopkeeper();
        this.createHud();
        this.coneLayer = this.add.container(0, 0);
        this.drawCone();
        this.drawFlavours();
        this.drawExtras();

        const name = loadPlayerName().trim();
        this.say(name.length > 0 ? `Hello, ${name}!` : 'Hello!');
    }

    instructionText (text: string)
    {
        this.add.text(CX, 90, text, {
            fontFamily: 'Georgia', fontStyle: 'bold italic', fontSize: 38, color: '#2c221e'
        }).setOrigin(0.5).setName('instruction');
    }

    setInstruction (text: string)
    {
        const existing = this.children.getByName('instruction') as Phaser.GameObjects.Text;
        existing?.setText(text);
    }

    drawDoor ()
    {
        const x = 90;

        this.add.image(x, 850, 'ice-comic-door').setDisplaySize(96, 170);

        const label = this.add.text(x, 745, 'OUT', {
            fontFamily: 'Arial Black', fontSize: 20, color: '#ffffff', stroke: '#000000', strokeThickness: 5
        }).setOrigin(0.5);

        this.tweens.add({ targets: label, y: label.y - 8, duration: 600, yoyo: true, repeat: -1 });

        this.add.zone(x, 850, 120, 200).setInteractive().on('pointerdown', () => this.close());
    }

    drawShopkeeper ()
    {
        const x = GAME_WIDTH - 110;

        this.add.image(x, 778, 'ice-comic-keeper').setDisplaySize(118, 160);
    }

    createHud ()
    {
        //  Quit
        this.add.circle(GAME_WIDTH - 60, 60, 30, 0xffedca).setStrokeStyle(4, 0x302622);
        this.add.text(GAME_WIDTH - 60, 60, '‹', {
            fontFamily: 'Arial Black', fontSize: 48, color: '#302622'
        }).setOrigin(0.5);
        this.add.zone(GAME_WIDTH - 60, 60, 90, 90).setInteractive().on('pointerdown', () => this.close());

        //  Coins
        this.add.rectangle(100, 60, 130, 48, 0x102027, 0.85).setStrokeStyle(3, 0xffd54f);
        this.add.circle(62, 60, 15, 0xffd54f).setStrokeStyle(3, 0xf9a825);

        this.coinCount = this.add.text(148, 60, String(this.registry.get('coins') ?? 0), {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffd54f'
        }).setOrigin(0.5);
    }

    drawCone ()
    {
        this.coneLayer.removeAll(true);

        this.coneLayer.add(this.add.image(CX, CONE_TIP_Y + 90, 'ice-comic-cone').setDisplaySize(100, 130));

        //  Scoops stack up from the cone tip
        this.scoops.forEach((flavour, i) => {

            const y = CONE_TIP_Y - i * (SCOOP_R * 1.15);

            const scoop = this.add.image(CX, y + 10, this.comicProp('scoop', flavour));
            this.coneLayer.add(scoop);

            //  Sprinkles go on the very top scoop
            if (this.sprinkles && i === this.scoops.length - 1)
            {
                for (let s = 0; s < 8; s++)
                {
                    const angle = (s / 8) * Math.PI * 2;
                    const sx = CX + Math.cos(angle) * (SCOOP_R * 0.6);
                    const sy = y + Math.sin(angle) * (SCOOP_R * 0.6) * 0.6 - SCOOP_R * 0.2;
                    const sprinkle = this.add.rectangle(sx, sy, 4, 12, [ 0xffeb3b, 0x42a5f5, 0x66bb6a, 0xff7043 ][s % 4]);
                    sprinkle.setRotation(angle);
                    this.coneLayer.add(sprinkle);
                }
            }

        });

        //  A little pop when a scoop lands
        if (this.scoops.length > 0)
        {
            const top = this.coneLayer.list[this.coneLayer.list.length - (this.sprinkles ? 9 : 1)] as Phaser.GameObjects.Image;

            if (top?.setScale)
            {
                top.setScale(0);
                this.tweens.add({ targets: top, scale: 1, duration: 200, ease: 'Back.Out' });
            }
        }
    }

    cost (): number
    {
        return this.scoops.reduce((sum, f) => sum + f.price, 0);
    }

    drawFlavours ()
    {
        const flavours = this.config.flavours.filter(f => this.sells.length === 0 || this.sells.includes(f.id));

        flavours.forEach((flavour, i) => {

            const x = 300 + i * 170;
            const y = 460;

            this.add.image(x, y, this.comicProp('tub', flavour));

            this.add.circle(x + 32, y + 34, 15, 0xffd54f).setStrokeStyle(3, 0xf9a825);
            this.add.text(x + 32, y + 34, String(flavour.price), {
                fontFamily: 'Arial Black', fontSize: 18, color: '#5d4037'
            }).setOrigin(0.5);

            this.add.text(x, y + 66, flavour.name, {
                fontFamily: 'Arial Black', fontSize: 18, color: '#302622', stroke: '#fff0d6', strokeThickness: 5
            }).setOrigin(0.5);

            const zone = this.add.zone(x, y, 110, 110).setInteractive();
            zone.on('pointerdown', () => this.addScoop(flavour, zone));

        });
    }

    addScoop (flavour: Flavour, zone: Phaser.GameObjects.Zone)
    {
        if (this.scoops.length >= this.config.maxScoops)
        {
            this.say(`Only ${this.config.maxScoops} scoops fit on a cone!`);
            this.tweens.add({ targets: zone, x: zone.x + 8, duration: 60, yoyo: true, repeat: 2 });

            return;
        }

        const coins = (this.registry.get('coins') as number) ?? 0;

        if (this.cost() + flavour.price > coins)
        {
            this.say('Not enough coins!');
            this.tweens.add({ targets: zone, x: zone.x + 8, duration: 60, yoyo: true, repeat: 2 });

            return;
        }

        this.scoops.push(flavour);
        this.drawCone();
        this.refreshTotal();
    }

    drawExtras ()
    {
        //  Sprinkles toggle
        const sprinkleBg = this.add.image(1080, 400, 'ice-comic-sprinkles').setDisplaySize(174, 66);
        const sprinkleLabel = this.add.text(1080, 400, 'Sprinkles?', {
            fontFamily: 'Arial Black', fontSize: 20, color: '#ffffff'
        }).setOrigin(0.5);

        this.add.zone(1080, 400, 180, 70).setInteractive().on('pointerdown', () => {

            this.sprinkles = !this.sprinkles;
            sprinkleBg.setTexture(this.sprinkles ? 'ice-comic-sprinkles-on' : 'ice-comic-sprinkles');
            sprinkleLabel.setText(this.sprinkles ? 'Sprinkles! ✓' : 'Sprinkles?');
            this.drawCone();

        });

        decrementButton(this, 1195, 480, () => {
            if (!this.enjoyZone?.active || this.scoops.length === 0) return;
            this.scoops.pop();
            this.drawCone();
            this.refreshTotal();
        });

        //  Start over
        const resetLabel = this.add.text(1080, 480, 'Start over', {
            fontFamily: 'Arial Black', fontSize: 20, color: '#3a2520', stroke: '#fff0d5', strokeThickness: 5
        }).setOrigin(0.5);

        this.add.zone(1080, 480, 180, 50).setInteractive().on('pointerdown', () => {

            resetLabel.setAlpha(0.5);
            this.time.delayedCall(100, () => resetLabel.setAlpha(1));

            this.scoops = [];
            this.sprinkles = false;
            sprinkleBg.setTexture('ice-comic-sprinkles');
            sprinkleLabel.setText('Sprinkles?');
            this.drawCone();
            this.refreshTotal();

        });

        //  Total + ENJOY
        this.totalText = this.add.text(1080, 550, '', {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffd54f', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        this.add.image(1080, 625, 'ice-comic-enjoy');

        this.add.text(1080, 625, 'ENJOY!', {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffffff'
        }).setOrigin(0.5);

        this.enjoyZone = this.add.zone(1080, 625, 180, 80).setInteractive();
        this.enjoyZone.on('pointerdown', () => this.enjoyCone());
    }

    refreshTotal ()
    {
        const currentCost = this.cost();
        showCoinDelta(this, this.totalText.x + 109, this.totalText.y, currentCost - this.displayedCost);
        this.displayedCost = currentCost;
        this.totalText.setText(this.scoops.length > 0 ? `Total: ${this.cost()}` : '');
    }

    enjoyCone ()
    {
        if (this.scoops.length === 0)
        {
            this.say('Pick a scoop first!');

            return;
        }

        const total = this.cost();
        if (!this.enjoyZone?.active) return;
        payWithCoins(this, total, () => this.finishPayment(total));
    }

    private finishPayment (total: number)
    {
        const coins = ((this.registry.get('coins') as number) ?? 0) - total;

        this.registry.set('coins', coins);
        saveCoins(coins);
        this.coinCount.setText(String(coins));

        this.enjoyZone?.destroy();
        this.setInstruction('Yum yum yum!');

        const name = loadPlayerName().trim();
        this.say(name.length > 0 ? `Enjoy, ${name}!` : 'Enjoy!');

        //  The cone shrinks bite by bite while stars burst around it
        this.tweens.add({
            targets: this.coneLayer,
            scale: 0,
            y: 40,
            duration: 1200,
            ease: 'Back.In',
            delay: 400
        });

        for (let i = 0; i < 8; i++)
        {
            const angle = (i / 8) * Math.PI * 2;
            const star = this.add.circle(CX, CONE_TIP_Y - 60, 9, [ 0xffeb3b, 0xff7043, 0x4dd0e1, 0xaed581 ][i % 4]);

            this.tweens.add({
                targets: star,
                x: CX + Math.cos(angle) * 220,
                y: CONE_TIP_Y - 60 + Math.sin(angle) * 160,
                alpha: 0,
                duration: 900,
                delay: 500,
                ease: 'Cubic.Out'
            });
        }

        this.time.delayedCall(2000, () => this.close());
    }

    say (text: string)
    {
        this.speech?.destroy(true);
        this.speechTimer?.remove();

        const label = this.add.text(0, 0, text, {
            fontFamily: 'Arial Black', fontSize: 22, color: '#263238'
        }).setOrigin(0.5);

        const bg = this.add.image(0, 6, 'ice-comic-bubble').setDisplaySize(label.width + 50, 66);

        this.speech = this.add.container(GAME_WIDTH - 220, 670, [ bg, label ]);
        this.speech.setDepth(15);

        this.speechTimer = this.time.delayedCall(2400, () => {
            this.speech?.destroy(true);
            this.speech = null;
        });
    }

    close ()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }
}
