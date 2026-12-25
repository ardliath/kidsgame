# Seasonal themes
The visual theme is selected at launch by `src/game/seasonalTheme.ts`.
Christmas runs automatically from 1 December through 1 January inclusive,
in device-local time; refresh on 2 January for classic town. No rollback commit.
For preview use `?theme=christmas` or `?theme=classic` (an override is
session-address based, not a saved-game setting). Unknown overrides use the calendar.
The architecture keeps terrain palettes and visual decorations separate from maps,
economy, collisions, navigation, controls and all saved game keys. Theme identity
belongs in generated texture cache keys. Extend the theme registry/calendar and
add matching decorative routines for future festivities like Halloween; don't
change maps or overwrite a child's house colours. Keep roads, labels, signs and
hit areas readable; decorative objects must never acquire collision bodies.
The first Christmas theme includes snowy grass, frosted festive firs, cottage and
shop roof snow and lights, snowmen in appropriate home gardens, gentle flakes
over the street viewport and a strolling Santa on an existing pedestrian route and a festive loading title. Ordinary sand, water and
roads remain legible. Mini-game content and reward rules are unchanged.
