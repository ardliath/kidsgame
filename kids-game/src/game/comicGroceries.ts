import type { Scene, GameObjects } from 'phaser';

type Ink = (path: string, colour: string, stroke?: number) => void;
const cream = '#fff3db';
const outline = '#252032';

// Hand-drawn package shapes are deliberately distinct even at basket scale.
const stock: Record<string, (ink: Ink) => void> = {
    bread: s => {
        s('M9 46V32Q8 24 17 19Q28 11 48 17Q57 22 57 31V42Q56 51 48 53H18Q9 53 9 46Z', '#c47a41');
        s('M9 36Q8 21 22 18Q40 11 54 23Q60 27 56 35Q48 30 42 34Q34 40 25 35Q18 31 9 36Z', '#e7ad63');
        s('M25 20q-4 3-5 8m14-10q-4 3-5 9m14-8q-5 3-6 8', '', 2);
        s('M15 44q9 5 19 1M42 46h8', '', 1.5);
    },
    pasta: s => {
        s('M13 12h38l4 7v36H13Z', '#366b79');
        s('M13 12l7-5h26l5 5Z', '#87b4b3');
        s('M20 18h28v11H20Z', cream, 1.8);
        s('M25 23h18', '', 2);
        s('M20 33h28v16H20Z', '#e2a542', 1.8);
        s('M24 44l6-6m1 7l6-7m1 7l6-6', '', 1.5);
    },
    'apple-juice': s => {
        s('M18 23l10-11h17l8 11v31H18Z', '#549a74');
        s('M18 23h35l-8-11H28Z', '#a4c58d');
        s('M33 13V8h10v5Z', cream, 2);
        s('M24 30h23v19H24Z', cream, 1.6);
        s('M35 36q-7-4-8 3q1 8 8 6q7 2 8-6q-1-7-8-3Z', '#d36854', 1.5);
        s('M35 36q0-6 6-5', '', 1.5);
    },
    baguette: s => {
        s('M10 49Q2 42 13 33L47 10Q57 4 61 12Q65 20 54 28L19 53Q13 57 10 49Z', '#dd9349');
        s('M20 31q6 1 9 8m1-15q6 1 9 8m1-15q6 1 9 8m0-14q6 1 8 8', '#ffe4a2', 1.4);
    },
    'pain-au-chocolat': s => {
        s('M7 28Q7 22 14 19L46 14Q53 14 57 23L59 39Q58 45 52 47L18 52Q10 52 8 44Z', '#e5a653');
        s('M45 17Q42 26 46 35Q49 45 56 43Q64 39 57 24Q53 17 45 17Z', '#f1c773');
        s('M49 25q5-3 7 4q0 4-4 4q-4-1-3-8Z M51 37q4-3 7 2q0 4-4 4q-3-1-3-6Z', '#664135', 1.3);
        s('M12 34q9-6 28-7M13 42q11-6 28-7', '', 1.6);
    },
    croissant: s => {
        s('M6 49Q5 25 17 19Q28 8 39 14Q55 16 60 36Q62 45 57 48Q51 39 45 40Q38 48 28 44Q20 39 14 44L9 52Z', '#dd9145');
        s('M14 43Q14 31 21 24M23 42Q20 30 28 17M34 44Q29 34 37 15M43 42Q38 31 45 20M51 41Q48 32 52 27', '', 1.6);
        s('M21 25q5-5 8-5m5 2q4-2 7 0', '', 1.3);
    },
    'croissant-dough': s => {
        s('M10 37q0-15 22-20q19 0 23 13l-2 19q-7-8-14-6q-12 11-23 3L9 49Z', '#e5a755');
        s('M14 41q6-19 24-21m-19 26q6-13 24-21m-15 24q4-10 19-20m-8 14q6-4 11-5', '', 2);
        s('M23 27q8-5 12-5', '', 1);
    },
    rice: s => {
        s('M20 12h24l6 9 5 31q-23 9-46 0l5-31Z', '#ecd8ad');
        s('M20 12h24v9H20Z', '#779db2', 2);
        s('M18 29q14-5 28 0l2 13q-16 6-32 0Z', '#779db2', 2);
        s('M22 38l3-3m4 4l3-5m4 5l3-4m2 4l2-3', '', 1.8);
    },
    curry: s => {
        s('M17 17h30l4 7v26q-2 6-19 6t-19-6V24Z', '#cc6253');
        s('M17 10h30v12H17Z', '#75583d');
        s('M23 12v7m6-7v7m6-7v7m6-7v7', '', 1.3);
        s('M17 29q15 3 30 0v18q-15 5-30 0Z', cream, 2);
        s('M24 41q13-1 15-6q5 9-12 9Z', '#d87944', 1.5);
        s('M40 35l2-3', '', 1.5);
    }
};

export function comicGroceryIcon (scene: Scene, id: string): GameObjects.GameObject[] | null
{
    if (typeof Path2D === 'undefined' || !Object.prototype.hasOwnProperty.call(stock, id)) return null;

    const key = 'seaside-comic-grocery-icon-' + id;
    if (!scene.textures.exists(key))
    {
        const texture = scene.textures.createCanvas(key, 128, 128);
        if (!texture) return null;

        const ctx = texture.getContext();
        ctx.scale(2, 2);
        ctx.strokeStyle = outline;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        stock[id]((d, colour, width = 2.8) => {
            const path = new Path2D(d);
            if (colour)
            {
                ctx.fillStyle = colour;
                ctx.fill(path);
            }
            ctx.lineWidth = width;
            ctx.stroke(path);
        });

        texture.refresh();
    }
    return [ scene.add.image(0, 0, key).setScale(0.5) ];
}
