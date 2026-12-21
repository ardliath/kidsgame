import type { DeliveryJob } from './deliveries';

type Building = { id: string; x: number; y: number; height: number };

export const DELIVERY_ARROW_HEIGHT = 70;

export function deliveryMarkerBuilding(job: DeliveryJob | null, mapId: string, houses: readonly Building[], landmarks: readonly Building[])
{
    const stop = job?.state === 'accepted' ? { id: job.pickupId, mapId: job.pickupMapId, buildings: houses }
        : job?.state === 'carrying' ? { id: job.dropoffId, mapId: job.dropoffMapId,
            buildings: job.dropoffKind === 'landmark' ? landmarks : houses } : null;
    return stop?.mapId === mapId ? stop.buildings.find(building => building.id === stop.id) : undefined;
}

export function deliveryArrowTipY(x: number, y: number, width: number, height: number, placard?: { x: number; y: number })
{
    const inside = x >= 0 && x <= width && y >= 0 && y <= height;
    if (!inside) return y;
    const minimum = DELIVERY_ARROW_HEIGHT + 8;
    const tip = Math.max(y, minimum);
    if (!placard || Math.abs(x - placard.x) >= 124 || tip < placard.y - 34 || tip - DELIVERY_ARROW_HEIGHT > placard.y + 34)
    {
        return tip;
    }
    // Leave the stop button clear without moving the arrow to a different property.
    return placard.y - 34 >= minimum ? placard.y - 34 : placard.y + 36 + DELIVERY_ARROW_HEIGHT;
}
