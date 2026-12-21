export const PIER_RAIL_INSET = 10;
const RAIL_WIDTH = 15;

export function pierDeckSize(width: number, height: number)
{
    return { width: width - 40, height: height - 20 };
}

export function pierDeckBounds(pier: { x: number; y: number; width: number; height: number })
{
    const { width, height } = pierDeckSize(pier.width, pier.height);
    return { left: pier.x - width / 2, right: pier.x + width / 2,
        top: pier.y - height / 2, bottom: pier.y + height / 2 };
}
type Deck = ReturnType<typeof pierDeckBounds>;

export function onPierDeck(deck: Deck, x: number, y: number, radius = 0)
{
    return x - radius >= deck.left && x + radius <= deck.right &&
        y - radius >= deck.top && y + radius <= deck.bottom;
}

export function hitsPierRail(deck: Deck, x: number, y: number, radius: number)
{
    const overlaps = (left: number, top: number, right: number, bottom: number) =>
        x + radius > left && x - radius < right && y + radius > top && y - radius < bottom;
    return overlaps(deck.left, deck.top, deck.left + RAIL_WIDTH, deck.bottom) ||
        overlaps(deck.right - RAIL_WIDTH, deck.top, deck.right, deck.bottom) ||
        overlaps(deck.left, deck.bottom - RAIL_WIDTH, deck.right, deck.bottom);
}
