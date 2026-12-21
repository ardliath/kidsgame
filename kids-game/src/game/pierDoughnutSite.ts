import type { MapData } from './mapBuilder';

// Conventional building/paving doesn't use sand. Experimental saves can
// still have a tunnel here; find the nearest unoccupied sand without touching
// the saved route. All consumers see the same resolved map and marker.
export function withPierDoughnutSite (map: MapData, roads: ReadonlyArray<{ col: number; row: number }>): MapData
{
    if (map.id !== 'beach-town') return map;
    const shop = map.objects?.find(obj => obj.id === 'pier-doughnuts');
    if (!shop) return map;
    const others = map.objects!.filter(obj => obj !== shop);
    const col = [shop.col, 4, 5, 0, 6, 7, 8, 9, 10, 11].find(c =>
        map.tiles[shop.row]?.[c] === 'S'
        && !roads.some(road => road.col === c && road.row === shop.row)
        && !others.some(obj => c >= obj.col && c < obj.col + (obj.w ?? 1)
            && shop.row >= obj.row && shop.row < obj.row + (obj.h ?? 1)));
    if (col === shop.col) return map;
    return {
        ...map,
        objects: col === undefined ? others : map.objects!.map(obj => obj === shop ? { ...shop, col } : obj)
    };
}
