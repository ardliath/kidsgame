import type { HouseStyle } from './houseStyles';

export type Span = readonly [left: number, right: number];
export type FittingKind = 'door' | 'shutters' | 'picture' | 'loft' | 'barn';

export interface Fitting {
    readonly span: Span;
    readonly base: number;
    readonly courses: number;
    readonly kind: FittingKind;
}

export interface BuildPlan {
    readonly footprint: readonly string[];
    readonly wallWidth: number;
    readonly units: number;
    readonly courseHeight: number;
    // One front-wall span per course, from foundation to eaves.
    readonly courses: readonly Span[];
    readonly fittings: readonly Fitting[];
}

const fitting = (kind: FittingKind, left: number, right: number, base: number, courses = 1): Fitting =>
    ({ kind, span: [left, right], base, courses });

export const BUILD_PLANS: Record<HouseStyle, BuildPlan> = {
    cottage: {
        footprint: ['#####','#####','#####','#####','#####'],
        wallWidth: 520, units: 10, courseHeight: 56,
        courses: [[0,10],[0,10],[0,10],[0,10]],
        fittings: [fitting('door',4,6,0,2),fitting('shutters',2,4,2),fitting('shutters',6,8,2)]
    },
    bungalow: {
        footprint: ['######','######','######','######'],
        wallWidth: 610, units: 12, courseHeight: 56,
        courses: [[0,12],[0,12],[0,12]],
        fittings: [fitting('door',5,7,0,2),fitting('picture',1,4,1),fitting('picture',8,11,1)]
    },
    townhouse: {
        footprint: ['####','####','####','####','####'],
        wallWidth: 430, units: 8, courseHeight: 48,
        courses: [[0,8],[0,8],[0,8],[0,8],[0,8],[0,8],[0,8]],
        fittings: [
            fitting('door',3,5,0,2),
            fitting('shutters',1,2,1),fitting('shutters',6,7,1),
            ...[3,5].flatMap(course => [
                fitting('shutters',1,2,course),fitting('shutters',3,5,course),fitting('shutters',6,7,course)
            ])
        ]
    },
    villa: {
        footprint: ['######','######','######','######','...###'],
        wallWidth: 600, units: 12, courseHeight: 52,
        courses: [[0,12],[0,12],[0,12],[0,12],[0,6]],
        fittings: [
            fitting('door',6,8,0,2),fitting('picture',2,5,1,2),
            fitting('shutters',9,11,2),fitting('loft',2,4,4)
        ]
    },
    farmhouse: {
        footprint: ['#####..','#####..','#######','#######'],
        wallWidth: 650, units: 14, courseHeight: 52,
        courses: [[0,14],[0,14],[0,14],[0,10]],
        fittings: [
            fitting('door',4,6,0,2),fitting('shutters',1,3,2),fitting('shutters',7,9,2),fitting('barn',11,13,0,2)
        ]
    }
};

export function foundationTrench(footprint: readonly string[]): { row: number; col: number }[] {
    const edge = [];
    for (let row=0; row<footprint.length; row++) {
        for (let col=0; col<footprint[row].length; col++) {
            if (footprint[row][col]!=='#') continue;
            // Include the inside corner of a notch so that the two actual
            // trench runs join on the grid rather than only at a pixel.
            const outside = [-1,0,1].some(dy => [-1,0,1].some(dx => footprint[row+dy]?.[col+dx]!=='#'));
            if (outside) edge.push({row,col});
        }
    }
    return edge;
}

export function brickSpans(plan: BuildPlan, row: number): Span[] {
    const [left,right] = plan.courses[row];
    let stones: Span[] = [];
    // Offset each odd course by one half-brick. Trim cleanly at each edge.
    for (let first = row%2 ? -1 : 0; first<right; first+=2) {
        const start=Math.max(left,first), end=Math.min(right,first+2);
        if (end>start) stones.push([start,end]);
    }
    for (const hole of plan.fittings.filter(f=>row>=f.base && row<f.base+f.courses)) {
        const [a,b]=hole.span;
        stones=stones.flatMap(([start,end]):Span[]=>{
            if (end<=a || start>=b) return [[start,end]];
            const remains:Span[]=[];
            if (start<a) remains.push([start,a]);
            if (end>b) remains.push([b,end]);
            return remains;
        });
    }
    return stones;
}
