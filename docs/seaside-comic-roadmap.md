# Seaside Comic art roadmap

**Goal:** redraw the whole driving game in the same inked seaside-comic style, one small, finished visual change at a time. Keep the existing game and its saves playable throughout. This is an art pass, not a rewrite.

## Art direction

- Clear black ink lines, warm paper, flat sea-blue and coral colours, and sparse print texture in backgrounds. Keep controls high contrast and free of grain.
- Keep the same top-down camera and alignment outdoors. Inside, use a close comic panel, as if the camera moved closer in the same town. Retain landmarks and distinctive colours so returning players know where they are.
- Use generated art where useful for illustrated backdrops and props; use reusable sprites and UI for touch targets, text, scene state and vanishing-point-free map tiles. Do not ship a flat mock-up as a playable screen.
- No gameplay additions, tunnel redesign, monetisation, tracking, likenesses, quotes or other identifying family details. Preserve maps, input, scene flow, sound behaviour and save schema. If a separate preview shares an origin with production, isolate its storage keys through the existing storage helper before making the preview playable; do not copy or migrate live saves automatically.

## Ordered work queue

Each semicolon separates possible daily slices, not a single day's scope. Split further if necessary; tick only what was verified.

- [ ] **Ice Cream pilot:** striped awning/counter trim (first slice); illustrated tub faces; working cone and scoop presentation; pictorial order bubble backed by actual order data; one feedback pose/detail. Keep recipe logic, controls and hit areas. Test complete order and return to driving.
- [ ] **Beach Town pilot:** shop frontage using the same stripe rhythm; pier rails and sign; seawall and water treatment; review shop-to-pier route at tablet size. Keep collision and exits.
- [ ] **Outdoor kit:** one set of road markings/kerbs; grass and trees; simple water and shoreline joins; vehicle silhouettes and colours; one prop family (signs, lamps, furniture) at a time. Verify turns, tile seams, occlusion and route readability.
- [ ] **Remaining towns:** Home, Cove, Hill and Orchard, one neighbourhood or landmark per day. Retain street layouts, links and each town's distinct palette. Check both sides of exits.
- [ ] **Food interiors:** Shop, Cafe, Chippy, Chinese and Cooking, one counter, sign, ingredient set or feedback state per day. Reuse the Ice Cream panel language without changing recipe or inventory data.
- [ ] **Other interiors and services:** house interiors, Car Wash, Yard, Builder and Delivery Board, one panel or object family at a time. Do not alter placement, purchases, deliveries or building decisions.
- [ ] **Driving UI and front end:** Dashboard, MiniMap, MainMenu, Options, loading (Boot/Preloader) and any reachable legacy/end screens. Keep controls in their established locations, joystick/wheel/pedal/gear behaviour and map legibility; do not restyle several screens at once.
- [ ] **Close-out:** reconcile palette, visual seams, asset sizes and tablet readability; test each reachable town and mini-game, fresh and pre-existing save fixtures, touch and keyboard fallback. Test on an actual iPad with approval before any production merge. Then stop the daily job. Publishing preview builds does not authorise merging to main.

## Daily rule

One user-visible improvement in one place, one scoped commit to `seaside-comic`. Start from the latest remote branch; no catches or batches on missed days. Run `npm run build-nolog`, TypeScript checking and a browser smoke test at tablet dimensions with touch emulation. Exercise the actual changed flow, including exit/return if affected. Record the commit and checks in the daily report. Keep the working tree clean, preserve other people's work, and never force-push. If a slice can't be made safe and small, split it, or skip that day with the last good deployment intact. No content-free commits to keep a streak.

Deployment is a separate choice: do not target the existing live Pages site or change main without explicit approval. Once a preview destination is approved, verify the actually served commit and assets after a push; a successful build alone is not a deployment.
