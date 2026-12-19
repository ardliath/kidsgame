export const PRETEND_MEDICINES = ['Star', 'Heart', 'Moon'] as const;
export type PretendMedicine = typeof PRETEND_MEDICINES[number];
type Patient = { id: number; name: string; floor: number; medicine: PretendMedicine };
const names = ['Sam', 'Nia', 'Milo', 'Evie', 'Ari', 'Zara', 'Noah', 'Ivy', 'Leo', 'Amira', 'Bo', 'Pip'];
export const WARD_COUNT = 6;
export const PATIENTS: Patient[] = names.map((name, id) => ({
    id, name, floor: Math.floor(id / 2) + 1, medicine: PRETEND_MEDICINES[id % PRETEND_MEDICINES.length]
}));

export class HospitalCare {
    floor = 0;
    selected: PretendMedicine | null = null;
    private helped = new Set<number>();
    get count () { return this.helped.size; }
    get complete () { return this.count === PATIENTS.length; }
    patientsHere () { return PATIENTS.filter(p => p.floor === this.floor); }
    isBetter (id: number) { return this.helped.has(id); }
    visit (floor: number) {
        if (!Number.isInteger(floor) || floor < 0 || floor > WARD_COUNT) return false;
        this.floor = floor;
        return true;
    }
    choose (medicine: PretendMedicine) { this.selected = medicine; }
    help (id: number) {
        const p = this.patientsHere().find(patient => patient.id === id);
        if (!p) return 'not-here';
        if (this.helped.has(id)) return 'better';
        if (!this.selected) return 'choose';
        if (p.medicine !== this.selected) return 'match';
        this.helped.add(id);
        return 'helped';
    }
    reset () { this.floor = 0; this.selected = null; this.helped.clear(); }
}
