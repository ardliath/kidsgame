import { season } from './game/seasonalTheme';
import StartGame from './game/main';

document.addEventListener('DOMContentLoaded', () => {

    document.documentElement.dataset.season = season.id;
    const heading=document.querySelector('#loading-screen h1');
    if (heading) heading.textContent=season.title;
    document.title=season.title;
    const game = StartGame('game-container');

    //  Handy for debugging in the browser console
    (window as any).game = game;

});