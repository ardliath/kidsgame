# Seaside Comic: street art direction

**Status:** Working brief. The reference frame is a style proof, not an approved asset pack or a change to the live game.

## One street camera

Return to the original Seaside Comic pitch: a fixed, roof-heavy three-quarter view, not a diamond-grid isometric view. Left–right roads stay horizontal; up-screen goes deeper into town. Architectural verticals stay upright, and parallel roads do not converge. Start by testing ground depth at about three quarters of the horizontal scale; tune it in the playable slice.

- **Buildings and trees:** Set each asset on a ground anchor that matches its footprint. Height projects upward from there. Show roofs and the near wall; use consistent overlaps and shadows cast down-right. Join paths and forecourts to the kerb, without framing buildings in graphic tiles.
- **Cars:** Keep the wheel contact points on the same road plane. Show the roof and the visible side or end as the car turns. Test directional drawings or a shared projection; don't spin a pre-tilted image as if it were a top-down sprite. Keep the existing models and six paint choices; tint the body only.
- **Street readability:** Inked silhouettes, warm seaside colours and restrained halftone. Use the reference frame for angle and character, not for the amount of foliage, brickwork or pavement detail. At tablet size, roads and entrances should read before textures. Make a driveway visibly meet the street at every drivable entrance.
- **Interface:** Dash, buttons and minimap remain flat, screen-space UI. Keep the same touch areas and action labels.

## Proof before production

1. Review one coherent junction at play size with a car along each street axis, a petrol station, a house, a tree and a joined kerb. This is a composition and camera check, not source art.
2. Build one off-live playable block. Test a full turn, building approach, touch-to-world road placement, and drawing order when the car goes behind a tree or canopy. Preserve control response, collisions, existing saves and shop behaviour. Prove that the map remains the same game underneath the view.
3. Only then create matched asset families and release a coherent street slice. Do not introduce another stand-alone perspective change on the live map.
