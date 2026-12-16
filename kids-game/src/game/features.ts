export const tunnelsEnabled = new URLSearchParams(window.location.search).get('tunnels') === '1';

export function savedRoadIsPaved (terrain: string | undefined, tunnel?: boolean): boolean
{
    return terrain === '.' || (tunnelsEnabled && !!tunnel);
}
