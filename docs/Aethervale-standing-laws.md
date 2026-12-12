# Aethervale standing laws

## Defense scaling

- Gear Defense on incoming hits uses bounded mitigation with diminishing returns. When changing enemy Attack or armor scaling, measure starter damage and compare multiple armor tiers at representative levels.

## World and content

- Aethervale contains no gods or religion. The rule covers art, text, class abilities, item names, and mechanics.
- Aether is a natural force. People learn to work with it as a craft.
- Paladin abilities come from personal resolve, courage, and duty. Healing is restorative craft. Fallen heroes are downed.

## Releases

- Start with v0.001 and advance sequentially. Each version is independently playable, carries one explicitly approved change, and keeps earlier behavior outside that change.
- Ask for a ruling before building ambiguous gameplay behavior. Use the exact approved numbers. Measure interactions with scaled systems before proposing values.
- Carry all automated checks forward and report the exact passing count. If a check fails, fix the build or request a ruling on the check.
- Deliver a standalone playable file, a ZIP with the game and project documents, and a separate release report with SHA-256 hashes. Acceptance requires George’s explicit ruling after playtest.
- Record durable rules from playtest defects here when George approves them. No playtest-derived rules have been recorded as of v0.001.

## Embedded artwork and Cloudflare release budget

- Embed artwork as WebP data URIs at quality 85 or higher by default, preserving source dimensions and transparency. JPEG and PNG remain permitted when necessary. Verify visual quality and alpha preservation; flag oversized assets before embedding. Approved v0.168 conversion includes the two original Guild banners at their existing dimensions.
- Measure the final standalone HTML in bytes before completing every release and report its size with the version. The release target is at most 25,000,000 bytes and Cloudflare on Veyra rejects files over 26,214,400 bytes. Compress or resize new art first if the file approaches the budget. Do not ship a file over the release budget.
- Keep the distinct embedded image count and format checks aligned with the actual assets, including both campaign banners. v0.168 uses WebP for all 150 existing image assets.
- Keep all art embedded in the standalone HTML. Preserve the save key `aethervale-v0.001` and run the full check suite against the finished release.
- The converted v0.160 reference size is 23,758,573 bytes.

## Viewport-first design (approved for phased rollout)

- Main game interface fits the available viewport without horizontal or vertical page scrolling. Secondary information may use menus, overlays, dialogs, dedicated screens, or internal scrolling. Prioritize readability and usability. Start with overworld; extend to other screens in subsequent approved releases.
- Update the visible in-game version number for each release; preserve the original save key.

## Audio default (approved v0.199)

- Background music defaults OFF on each page load. Keep the manual Music toggle available and sound effects independent.

## Combat stability (approved direction v0.204)

- Combat controls, top HUD, and battlefield layout must reserve their space; changes in turn, ability availability, warning text, targeting, and log contents must not resize or shift the battlefield. Keep action slots stable for each responsive layout. Long messages and logs may scroll independently. Measure positions across multiple rounds in real browser tests; roster changes may intentionally change the combatant arrangement.

## Hand-slot equipment (approved v0.217; extended to all sets in v0.218)

- One physical one-handed weapon occupies one slot. Rogue Frostwind Daggers are awarded individually; each full Frostbound completion grants one selected class item. Two-handed Frostbound weapons consume both hand slots and have the combined power and critical bonus of two equivalent one-handed Frostbound weapons. Every two-handed weapon in every tier receives two matching one-handed stat budgets, including rarity and regional bonuses. Round the one-handed value first, then double it. Shields, focus items, single weapons, class restrictions, and reward rates remain unchanged. This is item-stat equivalence, not equal class DPS. Preserve historical raw non-Frostbound rolls and calculate effective stats through Game.itemStats; do not multiply saved values on each load.
- The Paladin Frostbound Oak Shield is a separate selectable Epic off-hand reward, not bundled with the mace. Preserve existing saves and migrate legacy dagger items one-for-one.
