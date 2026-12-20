import { BUILD_PLANS, brickSpans, foundationTrench, type Fitting, type Span } from '../buildPlans';
import { drawBuilderBackdrop, drawDigGrass, drawTrench, stoneColour } from '../comicBuilder';
import { cottagePaintTexture, cottageTrimColour } from '../comicStreet';
import { houseArtHeightFactor, isPaintedHouseStyle, paintedHouseTexture, HOUSE_PLAN_CARDS, HOUSE_STYLE_NAMES, type HouseStyle } from '../houseStyles';
import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, layoutActivity, stretchActivityBackdrop } from '../layout';
import { NAMED_COLOURS } from '../mapBuilder';
import { loadCoins, saveBuiltHouse, saveCoins } from '../storage';
import { Driving } from './Driving';

const CX = GAME_WIDTH / 2;

const GROUND_Y = 700;
const FLOOR_Y = GROUND_Y - 28;
const SWATCH_NAMES = [ 'red', 'orange', 'yellow', 'green', 'blue', 'purple' ];
const BUILD_REWARD = 5;
const DIG_TILE = 72;
const DIG_CENTRE_Y = 470;

//  One tile of the foundation trench, seen from above
interface DirtTile
{
    rect: Phaser.GameObjects.Rectangle;
    dug: boolean;
    row: number;
    col: number;
}

//  A single brick-shaped space in the wall. Rows alternate between full
//  bricks and a "running bond" offset (half brick, fulls, half brick), so
//  each brick overlaps the joint between the two bricks beneath it — just
//  like real brickwork — rather than sitting in a plain stack.
//  xUnits are in half-brick units from the left edge of the wall, so
//  overlap between rows can be compared directly.
interface BrickSlot
{
    row: number;
    index: number;
    xUnits: Span;
    x: number;
    width: number;
    rect: Phaser.GameObjects.Rectangle;
    laid: boolean;
}

//  A door- or window-shaped gap, tapped by hand once the wall is up
interface OpeningSlot
{
    zone: Phaser.GameObjects.Zone;
    marker: Phaser.GameObjects.Rectangle;
    tween: Phaser.Tweens.Tween;
    filled: boolean;
    build: () => void;
}

export class Builder extends Scene
{
    siteId = '';
    restoresSpecialBuilding = false;
    houseStyle: HouseStyle = 'cottage';
    choosingPlan = false;
    instruction: Phaser.GameObjects.Text;

    dirtTiles: DirtTile[] = [];
    allDigRects: Phaser.GameObjects.Rectangle[] = [];
    digBackground: Phaser.GameObjects.Container | null = null;
    trenchArt: Phaser.GameObjects.Graphics | null = null;
    dugCount = 0;

    masonry: Phaser.GameObjects.GameObject[] = [];
    paintedCottage: Phaser.GameObjects.Image | null = null;
    brickSlots: BrickSlot[] = [];
    pulseTweens: Map<string, Phaser.Tweens.Tween> = new Map();
    totalPieces = 0;
    laidCount = 0;

    openings: OpeningSlot[] = [];
    openingsFilled = 0;

    chosenColour = 'red';
    swatchRings: Map<string, Phaser.GameObjects.Arc> = new Map();
    finished = false;

    constructor ()
    {
        super('Builder');
    }

    init (data: { siteId: string; restoresSpecialBuilding?: boolean })
    {
        this.siteId = data.siteId;
        this.restoresSpecialBuilding = data.restoresSpecialBuilding ?? false;
    }

    create ()
    {
        layoutActivity(this, 0x8aa66a);
        this.dirtTiles = [];
        this.allDigRects = [];
        this.digBackground = null;
        this.dugCount = 0;
        this.masonry = [];
        this.trenchArt = null;
        this.paintedCottage = null;
        this.brickSlots = [];
        this.pulseTweens.clear();
        this.totalPieces = 0;
        this.laidCount = 0;
        this.openings = [];
        this.openingsFilled = 0;
        this.chosenColour = 'red';
        this.houseStyle = 'cottage';
        this.choosingPlan = !this.restoresSpecialBuilding;
        this.swatchRings.clear();
        this.finished = false;

        //  Digging is a top-down look at the plot, so it's grass all the
        //  way to every edge — no sky until we stand the wall up afterwards
        this.digBackground = stretchActivityBackdrop(this, drawDigGrass(this,GAME_WIDTH,GAME_HEIGHT));

        this.instruction = this.add.text(CX, 90, 'Dig out the foundations!', {
            fontFamily: 'Arial Black', fontSize: 44, color: '#ffffff',
            stroke: '#503d39', strokeThickness: 7
        }).setOrigin(0.5);

        //  Quit button
        this.add.circle(GAME_WIDTH - 60, 60, 30, 0xffe9bd).setStrokeStyle(4, 0x503d39);
        this.add.text(GAME_WIDTH - 60, 60, 'X', {
            fontFamily: 'Arial Black', fontSize: 28, color: '#503d39'
        }).setOrigin(0.5);
        this.add.zone(GAME_WIDTH - 60, 60, 90, 90).setInteractive().on('pointerdown', () => this.cancel());

        if (this.choosingPlan) this.showPlanPicker();
        else this.beginDigging();
    }

    showPlanPicker ()
    {
        this.instruction.setText('Choose a house to build!');
        const picker = this.add.container(0, 0).setName('comic-builder-plan-picker');
        for (const [i, { style, caption }] of HOUSE_PLAN_CARDS.entries()) {
            // Two wide rows leave each plan a full-sized touch target, even on tablets.
            const x = i < 3 ? 234 + i*406 : 437 + (i-3)*406;
            const y = i < 3 ? 321 : 690;
            const card = this.add.rectangle(x, y, 376, 322, 0xffedc9).setStrokeStyle(5, 0x503d39);
            const name = this.add.text(x, y+104, HOUSE_STYLE_NAMES[style], {
                fontFamily: 'Arial Black', fontSize: 32, color: '#503d39'
            }).setOrigin(.5);
            const note = this.add.text(x, y+140, caption, {
                fontFamily: 'Arial, sans-serif', fontSize: 21, color: '#503d39'
            }).setOrigin(.5);
            const art = this.add.image(x, y+68, this.houseTexture(style, NAMED_COLOURS.red))
                .setOrigin(.5, .94).setDisplaySize(259, 218 * houseArtHeightFactor(style));
            const hit = this.add.zone(x, y, 376, 322).setInteractive({ useHandCursor: true })
                .setName('build-plan-' + style);
            hit.on('pointerover', () => card.setFillStyle(0xfff6df));
            hit.on('pointerout', () => card.setFillStyle(0xffedc9));
            hit.on('pointerdown', () => {
                if (!this.choosingPlan) return;
                this.choosingPlan = false;
                this.houseStyle = style;
                picker.destroy();
                this.beginDigging();
            });
            picker.add([card, art, name, note, hit]);
        }
    }

    beginDigging ()
    {
        this.instruction.setText('Dig the ' + HOUSE_STYLE_NAMES[this.houseStyle].toLowerCase() + ' foundations!');
        this.trenchArt = this.add.graphics().setName('comic-builder-trench');
        this.createDirtGrid();
    }

    houseTexture (style: HouseStyle, colour: number): string
    {
        return isPaintedHouseStyle(style) ? paintedHouseTexture(this, style, colour) : cottagePaintTexture(this, colour);
    }

    housePreviewHeight (): number
    {
        return Math.round(548 * houseArtHeightFactor(this.houseStyle));
    }

    get buildPlan () { return BUILD_PLANS[this.houseStyle]; }

    createDirtGrid ()
    {
        const { footprint } = this.buildPlan;
        const left = CX - Math.max(...footprint.map(row => row.length))*DIG_TILE/2;
        const top = DIG_CENTRE_Y - footprint.length*DIG_TILE/2;
        for (const {row,col} of foundationTrench(footprint)) {
            const x=left+(col+.5)*DIG_TILE, y=top+(row+.5)*DIG_TILE;
            const rect=this.add.rectangle(x,y,DIG_TILE-6,DIG_TILE-6,0xf6eac8,.13);
            rect.setStrokeStyle(3,0xfcf0c8,.77).setInteractive();
            this.allDigRects.push(rect);
            const tile: DirtTile = { rect,row,col,dug:false };
            this.dirtTiles.push(tile);
            rect.on('pointerdown',()=>this.digTile(tile));
        }
    }

    digTile (tile: DirtTile)
    {
        if (tile.dug)
        {
            return;
        }

        tile.dug = true;
        tile.rect.disableInteractive();
        tile.rect.setAlpha(0);
        if (this.trenchArt)
        {
            drawTrench(this.trenchArt, this.dirtTiles.filter(t => t.dug).map(t => ({
                x: t.rect.x, y: t.rect.y, row: t.row, col: t.col
            })), DIG_TILE);
        }

        this.dugCount++;

        if (this.dugCount === this.dirtTiles.length)
        {
            for (const rect of this.allDigRects)
            {
                rect.destroy();
            }

            this.allDigRects = [];
            this.trenchArt?.destroy();
            this.trenchArt = null;

            this.digBackground?.destroy();
            this.digBackground = null;

            this.buildFrontBackdrop();
            this.startBricks();
        }
    }

    //  Standing the view up from looking-straight-down at the plot to
    //  looking-straight-at the wall we're about to build: sky, sun, grass.
    //  Sent behind everything already on screen (the instruction text, quit
    //  button) since it's added well after them.
    buildFrontBackdrop ()
    {
        stretchActivityBackdrop(this, drawBuilderBackdrop(this,GAME_WIDTH,GAME_HEIGHT,GROUND_Y));
    }

    startBricks ()
    {
        //  Concrete pours into the trench
        const concrete = this.add.rectangle(CX, GROUND_Y - 12, this.buildPlan.wallWidth + 16, 0, 0xa99a80);
        this.tweens.add({ targets: concrete, height: 32, displayHeight: 32, duration: 300 });

        this.instruction.setText(this.houseStyle === 'townhouse' ? 'Build the wall up to the top floor!' : 'Lay the sandstone blocks!');

        this.buildBrickSlots();
    }

    brickY (row: number): number
    {
        return FLOOR_Y-(row+.5)*this.buildPlan.courseHeight;
    }

    get wallLeft () { return CX-this.buildPlan.wallWidth/2; }
    get unitWidth () { return this.buildPlan.wallWidth/this.buildPlan.units; }

    buildBrickSlots ()
    {
        const { courses, courseHeight } = this.buildPlan;
        for (let row=0; row<courses.length; row++) {
            brickSpans(this.buildPlan,row).forEach((units,index)=>{
                const width=(units[1]-units[0])*this.unitWidth;
                const x=this.wallLeft+(units[0]+units[1])/2*this.unitWidth;
                const rect=this.add.rectangle(x,this.brickY(row),width-8,courseHeight-8,0xffffff,.08);
                rect.setStrokeStyle(3,0xffffff,.35);
                const slot:BrickSlot={row,index,xUnits:units,x,width,rect,laid:false};
                this.brickSlots.push(slot);
                rect.on('pointerdown',()=>this.layBrick(slot));
            });
        }

        this.totalPieces=this.brickSlots.length;
        for (const slot of this.brickSlots) if (slot.row===0) this.unlockSlot(slot);
    }

    overlaps (a: Span, b: Span): boolean
    {
        return a[0] < b[1] && b[0] < a[1];
    }

    isSupported (slot: BrickSlot): boolean
    {
        if (slot.row === 0)
        {
            return true;
        }

        return this.brickSlots
            .filter(s => s.row === slot.row - 1 && this.overlaps(s.xUnits, slot.xUnits))
            .every(s => s.laid);
    }

    unlockSlot (slot: BrickSlot)
    {
        slot.rect.setInteractive();

        const tween = this.tweens.add({
            targets: slot.rect,
            fillAlpha: 0.3,
            strokeAlpha: 1,
            duration: 400,
            yoyo: true,
            repeat: -1
        });

        this.pulseTweens.set(`${slot.row}-${slot.index}`, tween);
    }

    layBrick (slot: BrickSlot)
    {
        //  Needs its supporting brick(s) below in place first
        if (slot.laid || !this.isSupported(slot))
        {
            this.tweens.add({ targets: slot.rect, x: slot.x + 6, duration: 50, yoyo: true, repeat: 1 });

            return;
        }

        slot.laid = true;
        this.laidCount++;

        const key = `${slot.row}-${slot.index}`;
        this.pulseTweens.get(key)?.destroy();
        this.pulseTweens.delete(key);

        slot.rect.destroy();

        const colour = stoneColour(slot.row, slot.index);
        const darker = 0xa58a66;

        const brick = this.add.rectangle(slot.x, this.brickY(slot.row), slot.width - 8, this.buildPlan.courseHeight - 8, colour);
        brick.setStrokeStyle(4, darker);
        brick.setScale(0);
        this.tweens.add({ targets: brick, scaleX: 1, scaleY: 1, duration: 140, ease: 'Back.Out' });

        this.masonry.push(brick);
        const finish=this.add.graphics().setName('comic-builder-stone-grain');
        const left=slot.x-slot.width/2+7, top=this.brickY(slot.row)-this.buildPlan.courseHeight/2+8;
        finish.lineStyle(2,0xffe8be,.8).lineBetween(left+2,top+2,slot.x+slot.width/2-9,top+2);
        finish.lineStyle(2,0x886b50,.48).lineBetween(left+2,top+this.buildPlan.courseHeight-18,slot.x+slot.width/2-9,top+this.buildPlan.courseHeight-18);
        for(let i=0;i<(this.houseStyle==='farmhouse'?11:7);i++)finish.fillStyle(i%2?0x967052:0xffedc6,.34)
            .fillEllipse(left+5+(i*17)%(slot.width-24),top+7+(i*11)%29,3+i%4,1.2+i%2);
        this.masonry.push(finish);

        //  This may have just freed up bricks in the row above
        for (const above of this.brickSlots)
        {
            if (above.row === slot.row + 1 && !above.laid && !this.pulseTweens.has(`${above.row}-${above.index}`) && this.isSupported(above))
            {
                this.unlockSlot(above);
            }
        }

        if (this.laidCount === this.totalPieces)
        {
            this.decorate();
        }
    }

    decorate ()
    {
        this.instruction.setText(this.houseStyle === 'farmhouse'
            ? 'Fit the windows, door and barn doors!'
            : 'Tap in the doors and windows!');

        for (const fitting of this.buildPlan.fittings) {
            const x=this.wallLeft+(fitting.span[0]+fitting.span[1])/2*this.unitWidth;
            const y=FLOOR_Y-(fitting.base+fitting.courses/2)*this.buildPlan.courseHeight;
            const width=(fitting.span[1]-fitting.span[0])*this.unitWidth-8;
            const height=fitting.courses*this.buildPlan.courseHeight-8;
            this.addOpening(x,y,width,height,()=>this.placeFitting(fitting,x,y,width,height));
        }
    }

    addOpening (x: number, y: number, width: number, height: number, build: () => void)
    {
        const marker = this.add.rectangle(x, y, width, height, 0xffffff, 0.08).setStrokeStyle(3, 0xffffff, 0.35);
        const zone = this.add.zone(x, y, width + 8, height + 8).setInteractive();

        const tween = this.tweens.add({
            targets: marker,
            fillAlpha: 0.3,
            strokeAlpha: 1,
            duration: 400,
            yoyo: true,
            repeat: -1
        });

        const slot: OpeningSlot = { zone, marker, tween, filled: false, build };
        this.openings.push(slot);

        zone.on('pointerdown', () => this.fillOpening(slot));
    }

    fillOpening (slot: OpeningSlot)
    {
        if (slot.filled)
        {
            return;
        }

        slot.filled = true;
        slot.tween.destroy();
        slot.zone.destroy();
        slot.marker.destroy();

        slot.build();
        this.openingsFilled++;

        if (this.openingsFilled === this.openings.length)
        {
            this.raiseRoof();
        }
    }

    placeFitting (fitting: Fitting, x: number, y: number, width: number, height: number)
    {
        const part=this.add.graphics().setPosition(x,y).setName('comic-builder-'+fitting.kind).setScale(0);
        const w=width*.45, h=height*.47, ink=0x503d39;
        const trim=cottageTrimColour(NAMED_COLOURS[this.chosenColour]);
        const box=(left:number,top:number,wide:number,tall:number,colour:number,radius=3)=>{
            part.fillStyle(colour).fillRoundedRect(left,top,wide,tall,radius);
            part.lineStyle(3,ink).strokeRoundedRect(left,top,wide,tall,radius);
        };
        if (fitting.kind==='barn') {
            box(-w,-h,w*2,h*2,0x55776b);
            for(let i=-3;i<=3;i++) part.lineStyle(2,0x3d584c).lineBetween(i*w/4,-h,i*w/4,h);
            part.lineStyle(3,0xb7bc93).lineBetween(-w,-h,0,h).lineBetween(0,h,w,-h);
            part.lineStyle(3,ink).lineBetween(0,-h,0,h);
        } else if (fitting.kind==='door') {
            box(-w,-h,w*2,h*2,0x416d68,5);
            box(-w*.62,-h*.76,w*1.24,h*.52,0xa3c6b9);
            part.lineStyle(2,ink).lineBetween(0,-h*.76,0,-h*.24);
            part.fillStyle(0xe5c875).fillCircle(w*.62,h*.16,4);
        } else if (fitting.kind==='loft') {
            box(-w*.78,-h,w*1.56,h*2,0xf8e5bd,8);
            part.fillStyle(0x779c9f).fillRoundedRect(-w*.61,-h*.74,w*1.22,h*1.48,4);
            part.lineStyle(2,0xffe9b7).lineBetween(0,-h*.74,0,h*.74);
        } else {
            const shutter=w*(fitting.kind==='picture'?.19:.24);
            box(-w,-h,shutter,h*2,trim);
            box(w-shutter,-h,shutter,h*2,trim);
            for(const edge of [-w,w-shutter]) {
                for(let t=-.68;t<.85;t+=.35) part.lineStyle(1,ink,.5).lineBetween(edge+2,t*h,edge+shutter-2,t*h);
            }
            const inner=w-shutter;
            box(-inner,-h,inner*2,h*2,0xffe6bb);
            part.fillStyle(0x779c9f).fillRect(-inner+4,-h+4,inner*2-8,h*2-8);
            part.lineStyle(2,0xffe9b7).lineBetween(0,-h+4,0,h-4);
            if(fitting.kind==='shutters') part.lineBetween(-inner+4,0,inner-4,0);
            if(fitting.kind==='picture') part.lineBetween(-inner+5,h*.5,-inner*.15,-h*.75);
            part.fillStyle(0xc5a588).fillRoundedRect(-inner-3,h-1,inner*2+6,5,2);
        }
        this.masonry.push(part);
        this.tweens.add({targets:part,scaleX:1,scaleY:1,duration:200,ease:'Back.Out'});
    }

    raiseRoof ()
    {
        this.paintedCottage=this.add.image(CX,GROUND_Y-80,this.houseTexture(this.houseStyle,NAMED_COLOURS[this.chosenColour]))
            .setName('comic-builder-finished-' + this.houseStyle).setOrigin(.5,.94).setDisplaySize(600,this.housePreviewHeight()).setAlpha(0);
        this.tweens.add({targets:this.masonry,alpha:0,duration:300});
        this.tweens.add({targets:this.paintedCottage,y:GROUND_Y-1,alpha:1,duration:450,ease:'Cubic.Out'});

        this.time.delayedCall(650, () => this.showColourPicker());
    }

    showColourPicker ()
    {
        this.instruction.setText('Paint the roof and shutters!');
        this.add.text(CX,780,'The sandstone stays the same.',{
            fontFamily:'Arial, sans-serif',fontStyle:'bold',fontSize:23,color:'#493b39'
        }).setOrigin(.5);

        SWATCH_NAMES.forEach((name, i) => {

            const x = CX - 225 + i * 90;

            const ring = this.add.circle(x, 850, 40);
            ring.setStrokeStyle(5, 0xffffff);
            ring.setVisible(name === this.chosenColour);
            this.swatchRings.set(name, ring);

            this.add.circle(x, 850, 32, NAMED_COLOURS[name]).setStrokeStyle(3, 0x455a64);

            this.add.zone(x, 850, 84, 84).setInteractive().on('pointerdown', () => this.pickColour(name));

        });

        //  Big friendly DONE button
        const g = this.add.graphics();
        g.fillStyle(0x43a047, 1);
        g.fillRoundedRect(1010, 810, 200, 80, 20);
        g.lineStyle(5, 0x1b5e20, 1);
        g.strokeRoundedRect(1010, 810, 200, 80, 20);

        this.add.text(1110, 850, 'DONE', {
            fontFamily: 'Arial Black', fontSize: 34, color: '#ffffff'
        }).setOrigin(0.5);

        this.add.zone(1110, 850, 210, 90).setInteractive().on('pointerdown', () => this.finish());
    }

    pickColour (name: string)
    {
        this.chosenColour = name;

        const colour = NAMED_COLOURS[name];
        this.paintedCottage?.setTexture(this.houseTexture(this.houseStyle,colour)).setDisplaySize(600,this.housePreviewHeight());

        for (const [ ringName, ring ] of this.swatchRings)
        {
            ring.setVisible(ringName === name);
        }
    }

    finish ()
    {
        if (this.finished)
        {
            return;
        }

        this.finished = true;

        saveBuiltHouse(this.siteId, this.chosenColour, this.restoresSpecialBuilding ? undefined : this.houseStyle);

        //  Pay the builder
        const coins = ((this.registry.get('coins') as number) ?? loadCoins()) + BUILD_REWARD;
        this.registry.set('coins', coins);
        saveCoins(coins);

        this.instruction.setText(`You built a house! +${BUILD_REWARD} coins!`);
        this.tweens.add({ targets: this.instruction, scale: 1.25, duration: 300, yoyo: true, repeat: 2 });

        //  Coin shower
        for (let i = 0; i < BUILD_REWARD; i++)
        {
            const coin = this.add.circle(CX - 100 + i * 50, -30, 18, 0xffd54f).setStrokeStyle(4, 0xf9a825);

            this.tweens.add({
                targets: coin,
                y: 240 + Math.random() * 60,
                duration: 500 + i * 120,
                ease: 'Bounce.Out',
                delay: i * 90
            });
        }

        //  Give the celebration a moment, then drive off with the new house in place
        this.time.delayedCall(1400, () => {

            const driving = this.scene.get('Driving') as Driving;

            driving.scene.restart({
                mapId: this.registry.get('mapId') as string,
                entry: { x: driving.car.x, y: driving.car.y, heading: driving.heading, speed: 0 }
            });

            this.scene.resume('Dashboard');
            this.scene.stop();

        });
    }

    cancel ()
    {
        this.scene.resume('Driving');
        this.scene.resume('Dashboard');
        this.scene.stop();
    }
}
