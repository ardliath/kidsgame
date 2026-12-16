import type { Scene } from 'phaser';

type Draw = (path: string, fill: string, line?: number) => void;

const ink = '#252032';
const tread = '#544b59';
const glass = '#a9dce7';
const glint = '#fff5d5ad';
const shadow = '#25203238';
const lamp = '#fff0ae';
const tail = '#f1636c';
const steel = '#9fa9ac';
const cream = '#f9e7c4';

function hatch (shape: Draw, paint: string)
{
    for (const [ x, y ] of [[ 5, 9 ], [ 44, 9 ], [ 5, 56 ], [ 44, 56 ]])
    {
        shape(`M${x+3} ${y}h5q3 0 3 4v17q0 4 -3 4h-5q-3 0 -3 -4v-17q0 -4 3 -4z`, ink);
        shape(`M${x+2} ${y+4}h2v16h-2z`, '#544b59');
    }

    shape('M17 6Q30 2 43 6Q52 9 53 20L53 66Q53 78 45 81Q30 85 15 81Q7 78 7 66V20Q8 9 17 6Z', paint, 3);
    shape('M46 12Q51 17 51 24V65Q51 76 44 79L47 69V24Z', '#25203238');
    shape('M14 19Q18 13 38 13L34 16Q19 16 14 21Z', '#fff5d5ad');
    shape('M16 31Q30 26 44 31L42 40H18Z', '#a9dce7', 2);
    shape('M19 33l12 -2 -6 6h-7z', '#effcff');
    shape('M18 60H42L44 68Q30 72 16 68Z', '#94bbcc', 2);
    shape('M19 62h10l-4 5 -7 -1z', '#d9eff3');
    shape('M12 13l9 -4 -1 5 -8 4zM48 13l-9 -4 1 5 8 4z', '#fff0ae', 1.2);
    shape('M12 72l8 2v4l-7 -2zM48 72l-8 2v4l7 -2z', '#f1636c', 1.2);
    shape('M24 76h12l-1 3h-10z', '#f9e7c4', 1);
}

function tyres (shape: Draw, xs: number[], ys: number[], height = 22)
{
    for (const x of xs)
    {
        for (const y of ys)
        {
            shape(`M${x} ${y}h6q3 0 3 4v${height - 8}q0 4 -3 4h-6q-3 0 -3 -4v-${height - 8}q0 -4 3 -4z`, ink);
            shape(`M${x - 1} ${y + 4}h2v${height - 8}h-2z`, tread);
        }
    }
}

function cab (shape: Draw, paint: string)
{
    shape('M11 14q0 -10 10 -12h18q10 2 10 12v23H11z', paint, 3);
    shape('M15 18q15 -5 30 0l-2 8H17z', glass, 2);
    shape('M19 19l10 -1 -6 5h-3z', '#effcff');
    shape('M14 9l9 -4v5l-8 3zM46 9l-9 -4v5l8 3z', lamp, 1.2);
}

const topArt: Record<string, (shape: Draw, paint: string) => void> = {
    hatch,
    racer: (s, p) => {
        tyres(s, [8, 46], [15, 63]);
        s('M26 5q4 -4 8 0l6 22 11 16 -5 42H14L9 42l11 -16z', p, 3);
        s('M28 6h4l2 71h-8z', cream);
        s('M18 41q12 -8 24 0l-2 14H20z', glass, 2);
        s('M22 43l9 -2 -5 8h-4z', '#effcff');
        s('M6 79h48v10H6z', p, 3);
        s('M10 82h40v2H10z', glint);
        s('M21 18l5 -7 -1 8 -5 4zM39 18l-5 -7 1 8 5 4z', lamp, 1.2);
    },
    truck: (s, p) => {
        tyres(s, [6, 48], [15, 66], 25);
        s('M11 12q3 -8 12 -9h14q9 1 12 9l4 23v54q0 6 -6 7H13q-6 -1 -6 -7V35z', p, 3);
        s('M14 47h32v40H14z', steel, 2);
        s('M17 50h26v34H17z', tread);
        for (const x of [21, 27, 33, 39]) s(`M${x} 53h1v27h-1z`, steel);
        s('M14 24q16 -5 32 0l-2 11H16z', glass, 2);
        s('M16 13l8 -5 -1 6 -7 4zM44 13l-8 -5 1 6 7 4z', lamp, 1.2);
        s('M12 89h9v4h-9zM39 89h9v4h-9z', tail, 1);
    },
    lorry: (s, p) => {
        tyres(s, [6, 48], [10, 53, 85]);
        cab(s, p);
        s('M7 34h46v73q0 4 -4 4H11q-4 0 -4 -4z', cream, 3);
        s('M45 36h6v72h-6z', shadow);
        s('M9 47h42v16H9z', p);
        s('M9 49h42v2H9z', glint);
        s('M12 102h36v5H12z', steel, 1.4);
        s('M12 103h7v4h-7zM41 103h7v4h-7z', tail, 1);
    },
    forklift: (s, p) => {
        tyres(s, [7, 47], [48, 79], 20);
        s('M12 60h36l3 29q0 15 -13 15H22q-13 0 -13 -15z', p, 3);
        s('M16 63h28v21H16z', glass, 2);
        s('M20 66h12l-6 7h-6z', '#effcff');
        s('M14 24h6v38h-6zM40 24h6v38h-6z', steel, 2);
        s('M12 28h36v9H12z', tread, 2);
        s('M17 35V6l5 -3 2 3v29zM36 35V6l5 -3 2 3v29z', steel, 2);
        s('M15 92h30v7H15z', glint);
    },
    digger: (s, p) => {
        s('M9 65h7q5 0 5 6v66q0 6 -5 6H9q-5 0 -5 -6V71q0 -6 5 -6zM46 65h7q5 0 5 6v66q0 6 -5 6h-7q-5 0 -5 -6V71q0 -6 5 -6z', ink);
        for (let y = 72; y < 139; y += 8) s(`M7 ${y}h11v3H7zM44 ${y}h11v3H44z`, tread);
        s('M16 88q15 -9 31 0l4 32q0 16 -17 16h-9q-15 0 -15 -16z', p, 3);
        s('M14 88h18v22H14z', glass, 2);
        s('M18 91h10l-10 8z', '#effcff');
        s('M36 121l-3 -31 -8 -35 7 -7 11 7 4 42 -3 24z', p, 2.5);
        s('M25 56l-4 -37h11l5 34 -5 8z', steel, 2);
        s('M16 12l22 -3 3 15 -4 3 -4 -3 -4 4 -4 -3 -4 3 -5 -4z', steel, 2);
        s('M38 70l4 32 -2 9 -4 -33z', glint);
    },
    mixer: (s, p) => {
        tyres(s, [6, 48], [15, 55, 94]);
        cab(s, p);
        s('M13 37h34l5 65H8z', steel, 3);
        s('M23 103h14l3 19H20z', steel, 2.5);
        s('M18 41q12 -9 24 0 13 15 9 40 -5 25 -21 27Q14 106 9 81q-4 -25 9 -40z', p, 3);
        s('M12 52q18 4 37 14v8Q28 64 10 60zM10 77q20 3 38 14l-3 6q-14 -10 -33 -12z', cream);
        s('M38 42q10 10 11 31 0 19 -10 27 6 -14 5 -27 -2 -21 -6 -31z', shadow);
        s('M15 47l10 -5 -5 7 -7 4z', glint);
    }
};

function wheel (s: Draw, x: number, r = 15)
{
    s(`M${x-r} ${-r}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 -${r*2} 0z`, ink);
    s(`M${x-7} ${-r}a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z`, steel, 2);
    s(`M${x-2} ${-r-4}h4v4h-4z`, cream);
}

const sideArt: Record<string, (s: Draw, p: string) => void> = {
    hatch: (s, p) => {
        s('M-46 -22l3 -18 15 -4 12 -19h40l14 24 9 5 1 14H-44z', p, 3);
        s('M-19 -44l11 -15h29l11 15z', glass, 2);
        s('M8 -58h2v14H8z', ink);
        s('M-40 -30h76v3h-76z', glint);
        s('M39 -36l8 4v7h-8z', lamp, 1);
        s('M-44 -36h7v8h-7z', tail, 1);
        wheel(s, -25); wheel(s, 26);
    },
    racer: (s, p) => {
        s('M-49 -19v-16l17 -1 11 -13 24 -8 20 7 9 13 17 7v12z', p, 3);
        s('M-15 -44l17 -8 17 6 6 9H-20z', glass, 2);
        s('M-44 -29h79l5 5h-84z', cream);
        s('M-49 -51h18v6h-7v10h-6v-10h-5z', p, 2.5);
        s('M43 -32l6 3v6h-6z', lamp, 1);
        wheel(s, -27, 14); wheel(s, 28, 14);
    },
    truck: (s, p) => {
        s('M-48 -18v-30h44l7 -16h30l11 20 6 6v19z', p, 3);
        s('M-43 -43h37v11h-37z', tread, 2);
        s('M7 -46l5 -13h17l9 14z', glass, 2);
        s('M-42 -29h82v3h-82z', glint);
        s('M42 -36h8v9h-8z', lamp, 1);
        s('M-48 -37h6v8h-6z', tail, 1);
        wheel(s, -29, 17); wheel(s, 30, 17);
    },
    lorry: (s, p) => {
        s('M-56 -16v-52h71v36h6v-25h21l13 20v20z', p, 3);
        s('M-56 -74h72v51h-72z', cream, 3);
        s('M-54 -64h68v13h-68z', p);
        s('M-53 -61h65v2h-65z', glint);
        s('M26 -51h14l10 15H26z', glass, 2);
        s('M49 -32h7v8h-7z', lamp, 1);
        wheel(s, -41); wheel(s, -19); wheel(s, 39);
    },
    forklift: (s, p) => {
        s('M-43 -19v-22l10 -8 3 -27h34l12 27 10 7v23z', p, 3);
        s('M-25 -71h24l10 25h-37z', glass, 2);
        s('M-39 -38h55v3h-55z', glint);
        s('M24 -91h9v69h27v7H24z', steel, 2.5);
        s('M32 -29l29 -3v5l-29 5z', steel, 2);
        s('M20 -91h18v6H20z', tread, 2);
        wheel(s, -25); wheel(s, 15);
    },
    digger: (s, p) => {
        s('M-38 -32h45q14 0 18 14 0 18 -17 18h-47q-15 0 -16 -15 1 -16 17 -17z', ink, 1);
        s('M-39 -26h46q10 0 11 10 -1 10 -10 10h-47q-10 0 -10 -10t10 -10z', tread, 2);
        for (const x of [-37, -23, -9, 5]) s(`M${x} -21h6v11h-6z`, steel, 1);
        s('M-44 -30v-26l9 -10h39l7 36z', p, 3);
        s('M-34 -61h20v24h-23z', glass, 2);
        s('M-2 -42l12 -29 29 -22 9 7 -23 25 -13 28z', p, 3);
        s('M37 -89l9 -3 18 33 -9 6z', steel, 2.5);
        s('M52 -63l13 3 3 14 7 3 -5 5 -6 -2 -2 5 -11 -5z', steel, 2.5);
        s('M6 -44l9 -24 22 -17 -17 19z', glint);
    },
    mixer: (s, p) => {
        s('M-58 -17v-20l9 -7h67l6 -17h23l10 18 4 8v20z', p, 3);
        s('M28 -55h16l10 16H28z', glass, 2);
        s('M-48 -38l-13 7 -8 14 7 4 16 -17z', steel, 2);
        s('M-51 -65q9 -11 22 -13h34q18 0 18 22 0 22 -19 22h-19q-18 -3 -36 -16z', p, 3);
        s('M-41 -72l9 -4 28 42h-10zM-14 -78h10l24 30 -5 9z', cream);
        s('M-42 -63l13 -8h27l-7 5h-18z', glint);
        s('M53 -33h8v8h-8z', lamp, 1);
        wheel(s, -43); wheel(s, -19); wheel(s, 42);
    }
};

const topFrames: Record<string, [number, number, number]> = {
    // Width, height and artwork y at the existing vehicle centre.
    hatch: [60, 88, 44], racer: [60, 94, 45], truck: [60, 100, 49],
    lorry: [60, 114, 56], forklift: [60, 108, 66], digger: [64, 148, 96],
    mixer: [60, 126, 57]
};

export function comicVehicle (scene: Scene, model: string, colour: number, view: 'top' | 'side' = 'top')
{
    if (typeof Path2D === 'undefined') return null;

    const art = view === 'top' ? topArt : sideArt;
    const kind = Object.prototype.hasOwnProperty.call(art, model) ? model : 'hatch';
    const paint = '#' + (colour & 0xffffff).toString(16).padStart(6, '0');
    const key = `comic-${view}-${kind}-${paint.slice(1)}`;
    // Frames retain the existing visual pivot; side views rest at local y = 0.
    const [ width, height, centreY ] = view === 'top' ? topFrames[kind] : [160, 104, 100];

    if (!scene.textures.exists(key))
    {
        const texture = scene.textures.createCanvas(key, width * 2, height * 2);
        if (!texture) return null;

        const ctx = texture.getContext();
        ctx.scale(2, 2);
        if (view === 'side') ctx.translate(width / 2, centreY);
        art[kind]((d, fill, line = 0) => {
            const path = new Path2D(d);
            ctx.fillStyle = fill;
            ctx.fill(path);
            if (!line) return;
            ctx.lineJoin = 'round';
            ctx.strokeStyle = ink;
            ctx.lineWidth = line;
            ctx.stroke(path);
        }, paint);
        texture.refresh();
    }

    return scene.add.image(0, 0, key).setOrigin(0.5, centreY / height).setScale(0.5).setName('comic-vehicle');
}
