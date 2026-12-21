import { Boot } from './scenes/Boot';
import { BeachDig } from './scenes/BeachDig';
import { Builder } from './scenes/Builder';
import { Cafe } from './scenes/Cafe';
import { CarWash } from './scenes/CarWash';
import { Chinese } from './scenes/Chinese';
import { Chippy } from './scenes/Chippy';
import { Cooking } from './scenes/Cooking';
import { Dashboard } from './scenes/Dashboard';
import { DeliveryBoard } from './scenes/DeliveryBoard';
import { DoughnutShop } from './scenes/DoughnutShop';
import { Driving } from './scenes/Driving';
import { AUTO, Game, Scale } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './layout';
import { Hospital } from './scenes/Hospital';
import { IceCream } from './scenes/IceCream';
import { Interior } from './scenes/Interior';
import { MiniMap } from './scenes/MiniMap';
import { Options } from './scenes/Options';
import { Preloader } from './scenes/Preloader';
import { Shop } from './scenes/Shop';
import { Yard } from './scenes/Yard';

//  Find out more information about the Game Config at:
//  https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    parent: 'game-container',
    backgroundColor: '#263238',
    scale: {
        mode: Scale.EXPAND,
        autoCenter: Scale.CENTER_BOTH
    },
    physics: {
        default: 'arcade'
    },
    scene: [
        Boot,
        Preloader,
        Driving,
        Dashboard,
        Options,
        Builder,
        Interior,
        Cooking,
        Shop,
        IceCream,
        Cafe,
        MiniMap,
        Yard,
        DeliveryBoard,
        CarWash,
        BeachDig,
        Hospital,
        Chippy,
        Chinese,
        DoughnutShop
    ]
};

const StartGame = (parent: string) => {

    return new Game({ ...config, parent });

}

export default StartGame;
