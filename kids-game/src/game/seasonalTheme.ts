export type SeasonId = 'classic' | 'christmas';
export interface SeasonalTheme {
    id: SeasonId;
    title: string;
    grass?: readonly [string, string, string];
    decorations: 'none' | 'winter';
    snow: boolean;
}

export const SEASONS: Record<SeasonId, SeasonalTheme> = {
    classic: { id: 'classic', title: 'Home Town', decorations: 'none', snow: false },
    christmas: {
        id: 'christmas',
        title: 'Christmas in Home Town',
        grass: ['#dae9eb', '#f7fcfc', '#a8c6d3'],
        decorations: 'winter',
        snow: true
    }
};

const seasonalCalendar: ReadonlyArray<{ id: SeasonId; active: (month: number, day: number) => boolean }> = [
    { id: 'christmas', active: (month, day) => month === 12 || (month === 1 && day === 1) }
];

export function resolveSeason(date: Date, override: string | null = null): SeasonalTheme {
    if (override && Object.prototype.hasOwnProperty.call(SEASONS, override)) return SEASONS[override as SeasonId];
    const rule = seasonalCalendar.find(entry => entry.active(date.getMonth() + 1, date.getDate()));
    return SEASONS[rule?.id ?? 'classic'];
}

// Resolve once per launch: the visual theme cannot affect or overwrite saved game state.
export const season = resolveSeason(new Date(),
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('theme'));
