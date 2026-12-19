export type SandTool = 'dig' | 'pile' | 'castle' | 'water';

export const BEACH_COLUMNS = 16;
export const BEACH_ROWS = 8;
const SLOPE = 0.065;
const SAND_STEP = 0.45;
const MIN_SAND = -3;
const MAX_SAND = 3;
const MAX_SOURCE_DEPTH = 2.2;
const SOURCE_RATE = 0.19;
const FLOW_RATE = 0.21;
const CELL_COUNT = BEACH_COLUMNS * BEACH_ROWS;

export class BeachWater {
    readonly sand = new Int8Array(CELL_COUNT);
    readonly depth = new Float64Array(CELL_COUNT);
    readonly castles = new Uint8Array(CELL_COUNT);
    readonly outfall = new Float64Array(BEACH_COLUMNS);
    private readonly delta = new Float64Array(CELL_COUNT);
    private readonly surface = new Float64Array(CELL_COUNT);
    private readonly outflow = new Float64Array(CELL_COUNT);
    private readonly edges: { a: number; b: number; flux: number }[] = [];
    source = -1;
    drained = 0;

    constructor () {
        for (let y = 0; y < BEACH_ROWS; y++) {
            for (let x = 0; x < BEACH_COLUMNS; x++) {
                const a = y * BEACH_COLUMNS + x;
                if (x + 1 < BEACH_COLUMNS) this.edges.push({ a, b: a + 1, flux: 0 });
                // The last row meets an unlimited sea below the beach.
                this.edges.push({ a, b: y + 1 < BEACH_ROWS ? a + BEACH_COLUMNS : -1, flux: 0 });
            }
        }
    }

    apply (i: number, tool: SandTool) {
        if (!Number.isInteger(i) || i < 0 || i >= CELL_COUNT) return;
        switch (tool) {
            case 'dig':
                this.castles[i] = 0;
                this.sand[i] = Math.max(MIN_SAND, this.sand[i] - 1);
                break;
            case 'pile':
                this.sand[i] = Math.min(MAX_SAND, this.sand[i] + 1);
                break;
            case 'castle':
                if (!this.castles[i]) {
                    this.castles[i] = 1;
                    this.sand[i] = Math.min(MAX_SAND, Math.max(1, this.sand[i] + 1));
                }
                break;
            case 'water':
                this.source = this.source === i ? -1 : i;
                break;
        }
    }

    step () {
        if (this.source >= 0) {
            const add = Math.min(SOURCE_RATE, Math.max(0, MAX_SOURCE_DEPTH - this.depth[this.source]));
            this.depth[this.source] += add;
        }
        this.delta.fill(0);
        this.outfall.fill(0);
        this.outflow.fill(0);
        for (let i = 0; i < CELL_COUNT; i++) {
            const slope = (BEACH_ROWS - 1 - Math.floor(i / BEACH_COLUMNS)) * SLOPE;
            this.surface[i] = slope + this.sand[i] * SAND_STEP + this.depth[i];
        }
        for (const edge of this.edges) {
            const { a, b } = edge;
            // The open coastal edge has no retaining lip at any dig depth.
            const difference = b < 0 ? this.depth[a] + SLOPE : this.surface[a] - this.surface[b];
            if (difference > 0) {
                edge.flux = Math.min(this.depth[a], difference * FLOW_RATE);
                this.outflow[a] += edge.flux;
            } else if (b >= 0) {
                edge.flux = -Math.min(this.depth[b], -difference * FLOW_RATE);
                this.outflow[b] -= edge.flux;
            } else {
                edge.flux = 0;
            }
        }
        for (const { a, b, flux } of this.edges) {
            if (flux === 0) continue;
            const donor = flux > 0 ? a : b;
            // Scale all exits equally if they request more than the donor has.
            const amount = flux * Math.min(1, this.depth[donor] / this.outflow[donor]);
            this.delta[a] -= amount;
            if (b >= 0) this.delta[b] += amount;
            else {
                this.drained += amount;
                this.outfall[a % BEACH_COLUMNS] = amount;
            }
        }
        for (let i = 0; i < CELL_COUNT; i++) {
            this.depth[i] = Math.max(0, this.depth[i] + this.delta[i]);
        }
    }
}
