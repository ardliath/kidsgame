# Seaside Comic: street art direction

**Status:** Live design guide. The reference frame is a style target, not a screenshot of the game.

## One street camera

Return to the original Seaside Comic pitch: a fixed, roof-heavy three-quarter view, not a diamond-grid isometric view. Left–right roads stay horizontal; up-screen goes deeper into town. Architectural verticals stay upright, and parallel roads do not converge. The current street camera projects ground depth at three quarters of the horizontal scale.

- **Buildings and trees:** Set each asset on a ground anchor that matches its footprint. Height projects upward from there. Show roofs and the near wall; use consistent overlaps and shadows cast down-right. Join paths and forecourts to the kerb, without framing buildings in graphic tiles.
- **Gardens:** A grid cell reserves space, not a visible patch of ground. Keep the street's green ground texture continuous under houses and gardens. Vary the arrangement of paths, flowers, shrubs, small trees and ponds instead of filling the plot with a different colour. Use stable layouts, and keep doors and drives free of decorative obstacles.
- **Builder colours:** Lay sandstone every time. The saved colour changes the roof tiles and window shutters, never the stone, window glass, or door. Use the same selected house artwork and colour rules in the finish preview and on the street. The bungalow has a low hipped roof and horizontal picture windows, but shares the cottage’s footprint and entrance.
- **Shop roofs:** Give a large building one legible form before adding material detail. Align the ridge and eaves; let the faces share edges. Reserve a narrow side return for depth, and avoid stacking unused polygons or extra roof lines merely to suggest volume.
- **Cars:** Keep the wheel contact points on the same road plane. Show the roof and the visible side or end as the car turns. Test directional drawings or a shared projection; don't spin a pre-tilted image as if it were a top-down sprite. Keep the existing models and six paint choices; tint the body only.
- **Street readability:** Inked silhouettes, warm seaside colours and restrained halftone. Use the reference frame for angle and character, not for the amount of foliage, brickwork or pavement detail. At tablet size, roads and entrances should read before textures. Make a driveway visibly meet the street at every drivable entrance.
- **Interface:** Dash, buttons and minimap remain flat, screen-space UI. Keep the same touch areas and action labels.

## Proof before production

1. Review one coherent junction at play size with a car along each street axis, a petrol station, a house, a tree and a joined kerb. This is a composition and camera check, not source art.
2. Build one off-live playable block. Test a full turn, building approach, touch-to-world road placement, and drawing order when the car goes behind a tree or canopy. Preserve control response, collisions, existing saves and shop behaviour. Prove that the map remains the same game underneath the view.
3. Only then create matched asset families and release a coherent street slice. Do not introduce another stand-alone perspective change on the live map.
