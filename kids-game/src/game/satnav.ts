// Navigator coordinates are tile units so the route solver has no Phaser dependency.
export type CompassEdge = 'north' | 'east' | 'south' | 'west';
export type Position = { x: number; y: number };
export type Maneuver = 'left' | 'right' | 'straight' | 'back' | 'here' | 'unavailable';
export interface Guidance { turn: Maneuver; distance: number; }
const ANGLE = { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 };
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const gap = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const bearing = (a: Position, b: Position) => Math.atan2(b.x - a.x, a.y - b.y);
const turnToward = (heading: number, target: number): Maneuver => {
    const d = Math.atan2(Math.sin(target - heading), Math.cos(target - heading));
    return Math.abs(d) < Math.PI / 4 ? 'straight' : Math.abs(d) >= 3 * Math.PI / 4 ? 'back' : d < 0 ? 'left' : 'right';
};

export function guideRoads (
    width: number, height: number, isRoad: (x: number, y: number) => boolean,
    car: Position, heading: number, target: Position, exit?: { direction: CompassEdge; open: readonly boolean[] }
): Guidance {
    const roads: number[] = [];
    const center = (i: number) => ({ x: i % width + .5, y: Math.floor(i / width) + .5 });
    const direct = (): Guidance => ({ turn: gap(car, target) < .65 ? 'here' : turnToward(heading, bearing(car, target)), distance: gap(car, target) });
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (isRoad(x, y)) roads.push(y * width + x);
    let seed = -1;
    let seedDistance = Infinity;
    for (const i of roads) {
        const dist = gap(center(i), car);
        if (dist < seedDistance) { seedDistance = dist; seed = i; }
    }
    if (seed === -1) return exit ? { turn: 'unavailable', distance: 0 } : direct();
    const previous = new Int32Array(width * height).fill(-2);
    previous[seed] = -1;
    const queue = [seed];
    let end = -1;
    let best = Infinity;
    for (let cursor = 0; cursor < queue.length; cursor++) {
        const i = queue[cursor], x = i % width, y = Math.floor(i / width);
        if (exit) {
            const e = exit.direction;
            const border = e === 'north' ? y === 0 : e === 'south' ? y === height - 1 : e === 'east' ? x === width - 1 : x === 0;
            if (border && exit.open[e === 'north' || e === 'south' ? x : y]) { end = i; break; }
        } else {
            const distance = gap(center(i), target);
            if (distance < best) { best = distance; end = i; }
        }
        for (const [dx, dy] of STEPS) {
            const nx = x + dx, ny = y + dy, n = ny * width + nx;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height || previous[n] !== -2 || !isRoad(nx, ny)) continue;
            previous[n] = i; queue.push(n);
        }
    }
    if (end < 0) return { turn: 'unavailable', distance: 0 };
    if (!exit && (gap(car, target) < .65 || best > 1.8)) return direct();
    const path: Position[] = [];
    for (let at = end; at >= 0; at = previous[at]) path.push(center(at));
    path.reverse();
    if (exit) {
        const last = path[path.length - 1], a = ANGLE[exit.direction];
        path.push({ x: last.x + Math.sin(a), y: last.y - Math.cos(a) });
    } else {
        path.push(target);
    }
    if (seedDistance > .6) return { turn: turnToward(heading, bearing(car, path[0])), distance: seedDistance };
    const first = bearing(path[0], path[1]);
    const immediate = turnToward(heading, first);
    if (immediate !== 'straight') return { turn: immediate, distance: gap(car, path[0]) < .65 ? 0 : gap(car, path[0]) };
    let distance = gap(car, path[1]);
    for (let i = 1; i < path.length - 1; i++) {
        const turn = turnToward(first, bearing(path[i], path[i + 1]));
        if (turn !== 'straight') return { turn, distance };
        distance += gap(path[i], path[i + 1]);
    }
    return { turn: 'straight', distance };
}
