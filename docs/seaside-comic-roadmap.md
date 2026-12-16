# Seaside Comic: gameplay roadmap

Wishlist, not a release commitment. Deliver one playable improvement at a time. Keep the [street art direction](seaside-comic-style.md), touch controls, and existing saves. Do not bundle these features into one release.

## 1. Different houses

- **First release: cottage or bungalow.** Pick a plan before digging. Start with recognisably different rooflines and footprints on the same plot envelope, with the same entrance position. Reuse the existing digging, bricklaying and fitting controls. Match the finished preview to the exact house that appears on the street.
- **Next: a taller townhouse.** Once the two-plan flow works, let the plans differ in brick courses and window placement where the silhouettes call for it. Keep the garden independently varied rather than making it part of a house sprite.
- Preserve sandstone walls and colour selection for roof and shutters. Store a house style separately from its colour; older saves without a style still show their original cottage. Test building both styles, painting both, visiting, and reloading an old town.

## 2. Landscape the town

- **First release: trees, bushes and flowers on already unlocked land.** Add a Landscaping tab to the existing build tools, with a placement preview and an eraser for player-placed items. Start decorative, so nobody can accidentally block an entrance or strand the car. Persist placements by map and tile. Keep roads as the only way to unlock a new map.
- **Next: fences and tarmac.** Connect neighbouring fence segments visually and keep driveways open. Treat tarmac as a ground finish for yards and forecourts, not as a road or a way to unlock the next map. Check that paths, doors and access points remain usable.
- **Later: rivers.** Design the banks, connected bends, crossings and blocked terrain together. This is not just another decoration: a river can cut a town in half. Prototype it separately and prove that all existing destinations remain reachable before going live.

## 3. People and animals on the streets

- **First release: a few walkers and a dog.** Reuse the interior walk animation where it fits. Give them short, authored pavement loops near existing buildings. Draw them at street scale, with ground shadows and correct overlap behind buildings and trees. Start with no vehicle or player collisions.
- **Next: more residents and animals.** Add cats in gardens, people walking between shops and occasional safe crossings. Consider routing around player landscaping only when the fixed routes work well. Keep the active population small and check touch responsiveness on a tablet-sized viewport.

## Ship order

Cottage/bungalow choice → place and remove greenery → a few walkers and a dog. Then add the richer versions. Leave rivers until crossings and access are designed, rather than letting them hold up the rest.
