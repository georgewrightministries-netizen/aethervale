# Aethervale v0.218 reorientation

Open the HTML directly in a browser. The only runtime is the browser. v0.218 uses the same local-storage key, `aethervale-v0.001`, and loads earlier saves. Open Game to download the active campaign as a JSON save file, start a new game, or load a previously downloaded save. The current campaign can be backed up before replacing it. Saved files include active battles and pending loot and can be carried across browsers or file paths. The Game menu pauses battle turns until it closes.

If the browser isolates older autosaves by file URL, keep a backup of the old HTML and run a copy of v0.029 at the old file path in the same browser profile once. Export the recovered campaign from the Game menu. Future releases can use the save file directly. The last explicitly accepted baseline is v0.217 (v0.175 was superseded by v0.176). v0.187 received layout revision feedback; incomplete v0.188 was superseded by v0.189. v0.190 established the desired immersive direction but v0.191 and v0.192 did not resolve overlap. v0.193 was accepted by the player; v0.194 layout was approved with a request to remove the enemy-name labels; v0.195 is accepted; v0.196 is accepted; v0.197 is accepted; v0.198 is accepted; v0.199 is accepted; v0.200 is accepted; v0.201 is accepted; v0.202 is accepted; v0.203 received combat-dock instability feedback; v0.204 received enemy-card feedback; v0.205 is accepted; v0.206 is accepted; v0.207 Battle Loot layout was approved except the Compare Party overlay, which required redesign; v0.208 is accepted; v0.209 layout was approved except for the ice weapon artwork; v0.210 was an unsuccessful temporary test; v0.211 is accepted; v0.212 is accepted; v0.213 is accepted; v0.214 is accepted; v0.215 is accepted; v0.216 is accepted; v0.217 is accepted; v0.218 is the current playtest candidate.

New in v0.218: all weapon families use the two-slot stat budget. Ordinary drops (including Foundry), all four regional Normal/Elite families, Stoneback first-clear class rewards and Fourfold now match two identical one-handed weapons in effective stats, rounding each one-handed power value before doubling. Applicable rolled crit, speed, HP and regional bonuses double. Existing non-Frostbound raw rolls stay unchanged; Game.itemStats derives the effective value on every read, so saves, exports and imports are idempotent. Frostbound uses the already approved v0.217 formula unchanged. Fourfold XP units, one-handed weapons, shields, drop rates, salvage prices, restrictions, slots, art, audio and save key unchanged. Party Gear and Battle Loot identify both-hand cost. 428 Node checks and 18 targeted Chromium cases passed across desktop, mobile landscape and portrait. HTML 14,989,846 bytes; remaining 10,010,154 bytes. Full game-wide QA and class DPS balancing are not part of this release.

New in v0.217: Frostbound Epic hand-slot balance. Rogue reward is a single Frostwind Dagger (one per complete run, each hand independently equippable); legacy Twin Frostwind Daggers renamed one-for-one without stat changes or duplication. Paladin may choose the separate Frostbound Oak Shield (Off Hand, defense round(1.6 × (level + 1)), class-locked). Warrior greatsword, Ranger bow and Mage staff give 2 × round(1.6 × (level + 2)) weapon power and 10 pp crit; one-handed weapons retain round(1.6 × (level + 2)) power and 5 pp crit. Earlier gear tiers unchanged. Existing two-handed Frostbound items rebalance on load/import. Two supplied assets embedded WebP quality 88 at 1254 × 1254. 423 Node checks and 9 targeted Chromium cases passed. Actual player save not tested. HTML 14,988,325 bytes; 10,011,675 bytes remain. Music off by default. Comprehensive QA remains pending.

New in v0.216: Reserve Roster fills the viewport with existing Emberwood scenery, selectable active and reserve hero cards with HP and combat stats, and persistent Swap, Bench and Bring In selection and confirmation controls. Existing party-size and average-level previews and roster rules retained. Selection alone never changes the lineup. Confirmation returns to Party & Gear as before. Small screens use internal scrolling. Engine, assets, save key and music-off default unchanged. 419 Node checks, 35 Chromium layout and 21 interaction cases passed on simulated campaigns. Final screen in redesign roadmap; accepted by player.

New in v0.215: full-viewport Animal Stall with original companion artwork, live combat stats and XP, active/reserve Ranger indicators, capacity and deployable-pet summary, and internally scrolling cards. Existing bring, house, rename and confirmed release actions preserved, as are Charm acquisition, capacity and battle assignment rules. No purchase mechanic introduced. Engine, assets, save key and music-off default unchanged. 418 Node checks, 42 Chromium layout cases and 24 interaction cases passed with simulated campaigns. Next: Reserve Roster after approval.

New in v0.214: Inn is a full-viewport recovery hall with existing Emberwood scenery and innkeeper art, active hero portraits and current/max HP, downed and recovery status, and a persistent five-gold rest action. Active mission and insufficient gold restrictions remain unchanged. Hero cards and small-screen welcome copy can scroll internally. Engine, embedded assets, save key and music-off default unchanged. 417 Node checks, 42 Chromium layout cases and 15 interaction cases passed using simulated campaigns. Next: Animal Stall after approval.

New in v0.213: Merchant uses a full-screen Emberwood workbench with provisions and merchant artwork on the left, item preview, hero bag filters and inventory cards with visible stats and sale prices on the right. Portrait phones use Provisions / Sell gear tabs. Selected sale controls remain visible while long descriptions and inventories scroll internally; bag scroll position is retained on selection. All existing potion and sale rules, engine, save key and media unchanged. 416 Node checks, 28 Chromium layout cases and 18 interaction cases passed with simulated campaigns. Music defaults off. Next: Inn after approval.

New in v0.212: item cards retain their dark resting surfaces on hover. A subtle neutral outline indicates hover without replacing selected or keyboard focus outlines. Existing rarity colors, animated effects, hover previews and all game scripts/media unchanged. 415 Node checks and 60 targeted Chromium hover checks passed. Merchant full-screen redesign remains next after approval.

New in v0.211: all six supplied Frostbound weapon illustrations replace their older embedded counterparts. The original 1024 × 1024 dimensions are retained at WebP quality 88; square centered contain framing replaces the old portrait art. No v0.210 zoom rules carried forward. All item identities, stats, effects, engine, saves, and other media unchanged. 414 Node checks and 21 targeted Chromium artwork cases passed across desktop and two mobile orientations. Music defaults off. Merchant remains next after approval.

New in v0.209: Party & Gear is a full-viewport workbench using existing Emberwood scenery, grouped party selection, larger hero art and eight labelled equipment slots, hero totals/progress and separate bag panels with visible names and wearer-relative stat bonuses. Desktop and landscape show equipment and bags side by side; portrait phones use Equipment & stats / Bags & item details tabs (selecting an occupied equipment slot opens its details). Internal scrolling accommodates long bags and narrow views. Existing inventory, transfer, equipped-slot and bag comparison behavior retained; no game balance or save changes. 413 Node checks, 28 Chromium layout cases and 12 interaction cases passed using simulated campaigns. Music defaults off. v0.208 accepted. Next proposed scope: Merchant.

New in v0.208: Battle Loot Compare Party is a centered responsive modal with existing artwork, selectable hero and weapon-hand cards, color-coded net stat changes, best-upgrade badges, replacement details and a single explicit Equip action. Selection and cancellation do not mutate gear. Incompatible choices remain visible and disabled. Small screens may scroll the card region internally; the action footer remains available. Equipped-slot and Bag comparisons outside Battle Loot are unchanged. 412 Node checks, 35 Chromium layout and 18 interaction cases passed using simulated campaigns. Engine, images, audio, save key and music-off default unchanged.

New in v0.207: Battle Loot fills the viewport using the existing Emberwood outpost artwork. Larger item art, separate scrollable stat comparison, integrated notice and hero selector, and reserved action dock. All existing equipment, both Rogue hands, recommendation, Compare Party, keep, salvage and campaign return behavior preserved. Special boss reward screens remain unchanged. 411 Node checks, 35 Chromium layout cases and 10 interaction cases passed on simulated campaigns. Music defaults off.

New in v0.206: post-victory navigation returns to the correct campaign zone, including Elite, replay, and final reward claims. Start captures mission context and loading an unfinished battle or pending loot/reward reconstructs it from the existing mission field. No save schema change; ordinary noncombat reloads retain the prior map behavior. Defeat retains Emberwood revival. The Last Battle Report is available on zone maps as well as Emberwood. 410 Node checks and 14 Chromium navigation cases passed.

New in v0.205: enemy combat cards are compact, artwork-first battle tiles with responsive width and height bounded by the available enemy grid, a fixed name/HP footer, and separately positioned Elite and Charm/Dominate chance badges. Landscape artwork uses a 16:9 target area; portrait-oriented sources are cropped with a higher focal point. Four enemies in one row on desktop, multiple rows as needed; narrow portrait layouts adapt. Hero cards, combat actions, stable command center, engine, music-off default, save key and all artwork remain unchanged. 407 Node checks, 56 Chromium layout cases (including Frozen Mountain Pass), four browser interactions, and 455 measured combat updates passed. Simulated campaigns only; accepted by player.

New in v0.204: fixed-height top HUD, command center, independent reserved warning/prompt channels and permanent battle-log row. Six fixed desktop command slots, with unavailable extra ability indicated by a dash; compact mobile Attack / ability / Auto / More arrangement retained. Targeting highlights the selected ability. All combat actions, engine, art, audio and save key unchanged. 406 Node checks, 49 Chromium layout cases, four interaction cases, and 455 measured updates across seven four-round simulated battles passed; no measured change in command slots, top HUD, card bounds or page extent. Card art proportions remain for the next proposed release. Music defaults off. v0.203 superseded for playtest, last accepted v0.202.

New in v0.203: full-viewport combat interface with full-bleed existing scenery, responsive enemy/party portrait grids, floating Menu, integrated turn order and aura controls, full-width command dock, and overlay battle log. On narrow portrait screens the sides stack; on landscape they sit side by side. The turn order may scroll horizontally, and long warnings and the battle log have internal scrolling. All actions and gameplay remain unchanged. 405 Node checks, 49 Chromium layout cases and 4 interaction cases passed. Music remains off by default.

New in v0.202: enlarge the original animated Frostbound dragon in the center of the map behind the trail and all encounter markers. Its original nine-frame WebP and reduced-motion fallback are unchanged. CSS-only placement and scale change, responsive on portrait and landscape. 404 Node checks and 49 Frostbound Chromium layout cases passed; decorative overlap is intentional and marker hit-testing passed. Music remains off by default. Combat interface is implemented in v0.203.

New in v0.201: Frostbound Expedition completes the seven-zone full-viewport rollout. Original frozen mountain artwork fills the screen; the original transparent nine-frame dragon is retained in the lower ice field on landscape screens and occupies its own cell beside the final stop in portrait. All five clean encounter markers, single route, gates, progression, battle and replay controls preserved. Music defaults off. 403 Node checks and 280 Chromium layout cases passed (49 Frostbound and 231 prior-zone cases). Engine, embedded artwork/audio and save key unchanged. Browser tests used simulated campaigns. Combat interface is the next proposed phase.

New in v0.200: Shattered Foundry shares the approved full-screen mission shell, with industrial terrain as a full-bleed backdrop and five clean encounter markers in the central map area. The trail curves connect the existing stop coordinates without clipping. Original single route, requirements, progression, replay and abandonment controls preserved. Music remains off by default. 402 Node checks and 231 Chromium layout cases passed (35 Foundry and 196 prior-zone cases). Engine, embedded images/audio and save key unchanged. Frostbound awaits conversion. Browser testing used simulated campaigns.

New in v0.199: Fourfold Challenge uses the shared full-viewport mission shell. Its Stone Bridge arena remains the sole battle stop and four surrounding portraits are informational. Original scenery, unlocks, four-boss combat and rewards preserved. Music defaults off on each page load; the Music toggle can enable it during the session, and sound effects are unchanged. 401 Node checks and 196 Chromium layout cases passed (35 Fourfold, 42 Vortex, 42 Ogre, 42 Cyclops, 35 Stoneback). Engine, embedded artwork/audio and save key unchanged. Foundry and Frostbound await conversion.

New in v0.198: Vortex Hollow shares the approved full-screen mission shell. Original violet terrain and five encounter portraits, names and statuses retained; enemy formation labels removed. Normal/Elite gating, replay, abandonment and combat unchanged. 399 Node checks and 161 Chromium layout cases passed (42 Vortex, 42 Ogre, 42 Cyclops, 35 Stoneback). Engine, embedded images and save key unchanged. Fourfold, Foundry and Frostbound still use their earlier layouts. Browser tests used simulated campaigns.

New in v0.197: Ogre Marsh uses the approved full-screen shared zone shell, with the original marsh terrain, five encounter portraits and names, and no enemy formation text. Normal/Elite gates, progression, battle, repeat and abandonment controls preserved. 398 Node checks and 119 Chromium layout cases passed (42 Ogre, 42 Cyclops, 35 Stoneback). No changes to engine, embedded images or save key. Four remaining zones unchanged. Browser tests used simulated campaigns.

New in v0.196: Cyclops Ruins shares the approved Stoneback responsive shell, with its original ruins terrain as full-bleed backdrop and five route markers in the reserved map area. Enemy formation labels removed, existing portraits, names, statuses, Normal/Elite modes, battle and repeat controls retained. 397 Node checks and 77 Chromium layout cases passed (42 Cyclops, 35 Stoneback). No engine, save or artwork changes. Other five zone maps unchanged.

New in v0.195: remove enemy-name formation labels from all five Stoneback encounter markers in Normal and Elite routes. Portraits, names, status, gameplay, and all other zones unchanged. 396 Node checks and 35 Chromium layout cases passed.

New in v0.194: Stoneback Troll alone uses the full-viewport grid, floating menu, grouped party and resources, town rail/dock and footer for route selection and battle controls. Existing map terrain is full bleed and the route is laid out in the reserved central area. Phone portrait uses a two-column encounter grid. Normal/Elite, replay, unlocks and combat rules unchanged. 395 Node checks and 35 Chromium layout cases passed. No new image assets. Other six zone maps retain their existing presentation.

New in v0.193: home-only responsive grid replaces the old absolute-position layout, groups portraits and resources in normal layout flow, reserves menu space, and separates the town controls, map routes and footer. Terrain fills the viewport; route paths and nodes share the central map area. Portrait phones use a two-column destination grid. Gameplay engine, embedded artwork and save key are unchanged. All 394 Node checks and 21 Chromium viewport/campaign combinations passed. The browser checks load the actual HTML into an isolated page with in-memory storage, not a deployed site or the player's save. See the separate release report for details.

New in v0.154 (presentation only; no gameplay or save changes): the eight equipped gear slots now render inside the player card as one panel instead of in boxes flanking it, equipped-slot artwork fills its tile, and every button and dropdown in the app uses the Parchment & Brass style George chose — light parchment plaques with brass borders and dark text, a brass chevron on dropdowns, and the selected item's actions (Unequip, Move gear, Compare Party) joined into one segmented bar. Controls that sit on artwork (gear tiles, Bag tiles, battle units, Emberwood party cards) keep their dark faces so rarity colors and art still read.

New in v0.155 (presentation only; no gameplay or save changes): fixes George found on his device in v0.154. Open dropdown lists are readable again — they render in a light scheme with parchment options and dark text instead of dark-on-black. Selected gear preview artwork now fills its tile instead of sitting small with black bars. Emberwood town shortcut icons now fill the full width of their parchment tiles instead of reading as small dark stamps. In Party & Gear the equipped gear stacks now hug the hero portrait as one centered group — hero controls across the top, the two stacks immediately beside the portrait and aligned with its edges, and the HP/XP footer across the bottom — instead of sitting at the card's outer edges with wide empty bands between them and the portrait; the narrow-phone layout (410px and under) is unchanged.

New in v0.158: Fourfold gear uses a brighter silver glow with an even pulse on all four edges. It appears on equipped tiles, Bag icons, selected item artwork, loot, and reward choices. Reduced-motion settings keep the glow steady. Gameplay and saves are unchanged.

New in v0.162 (World Map Hub Integration): the illustrated campaign atlas is now the home screen, replacing the separate Mercenary Guild destination. Existing mission definitions, unlocks, combat, economy, rewards, and save key are preserved. No art is added or duplicated; the atlas is inline SVG and CSS. Existing qualifying Foundry unlocks are recorded when the hub is first loaded.

New in v0.163: compact map-first hub. The large outpost banner is replaced by a compact region heading, gold and party level; town shortcuts are compact. Battle and trail progress are shown only during an active mission. The map panel includes a color-keyed encounter legend and healing-potion count. No gameplay or artwork changes. On mobile only the map scrolls horizontally.

New in v0.164: portrait shortcuts replaced bottom party cards; desktop hover shows stats, and wide screens use a landscape-first layout.

New in v0.165: remove the separate region/status header and consolidate its content and Last Battle Report into the map header Activity menu. No gameplay changes.

New in v0.167: six dedicated square boss face images supplied by George, optimized to 256 × 256 JPEGs at quality 88 and used only on the map. No gameplay or save changes.

New in v0.168: all embedded JPEG and PNG artwork converted to WebP at quality 85, retaining original dimensions and exact transparency. Audio, game logic and save data unchanged.

New in v0.169: character sheet now uses the compact map-style header, active party portraits for selection, an Activity menu, Hero options for reserve selection and renaming, a larger character portrait, separate base/equipped stats, and compact gear preview and inventory panels. All artwork, save data, equipment effects, and gameplay rules unchanged. On narrow screens panels stack; landscape screens use two columns where space permits.

## Player controls and loop

Open Menu to find Help for gameplay, combat stats, and companion guidance. Help pauses battle turns while open. Choose Full Screen in Menu to fill the display. Exit with Exit Full Screen or Esc. Switching full screen mode leaves your campaign and battle state in place.

Begin a new game as a solo Warrior in Emberwood with Stoneback Troll already accepted. Choose Battle to start Battle 1. Use the illustrated shortcuts for Party & Gear, Merchant, Inn, and the Animal Stall when available. On phones, Attack, the main ability, and Auto Battle stay visible. Use More for the other combat controls. On a hero’s turn click or tap an action in the command dock below both sides and choose a target portrait when prompted. On landscape displays enemies appear on the left and party members on the right; on portrait displays the two sides stack. Portrait grids resize within the viewport; swipe the turn order to see additional turns. The recent battle log opens over the battlefield. For Twin Shot choose a target twice. The illustrated battlefield highlights the actor, displays recent damage, and dims downed portraits. Open Battle log to see recent actions. All artwork is embedded in the HTML. Battle Loot shows available gear art above the stat comparison. Choose the hero to compare, then equip, keep, or salvage. In Party & Gear, select an active hero via the header portraits. The Hero options menu contains the hero picker (including reserves), Rename Hero and navigation. The level, equipped count, and labeled HP and XP bars sit below the portrait. The hero’s base and equipped stat rows sit in a dedicated panel beside the portrait on wider displays and below it on narrower displays. The latest notice appears as a compact status line. The split preview above the bags shows the item description on the left and artwork on the right. The Personal Bag sits above the Community Bag beside the character on wider screens and below it on narrow screens. The Slot and Sort controls apply to both bags. Between battles select a Bag item in Party & Gear. On phones, use More for Compare Party and Salvage. Equip and Transfer stay visible, and Compare Party can send the item directly to a hero’s Personal Bag. A fifth victory beats the Troll milestone. Battle remains available for the next cycle.

Repeat Battle in Emberwood replays a cleared regular fight in the active mission using the current encounter scaling. You earn the usual gold, XP, and loot without advancing or resetting the mission. Resolve pending loot first.

Between fights, use the Merchant healing controls for an injured, living hero after resolving any loot. The shared potion count appears in the map header.

## Merchant

The Merchant shows Healing Potions beside the split item preview and stacked Personal and Community Bags. Choose a hero to view their Personal Bag, including reserve heroes. Slot and Sort apply to both bags. Select an item to see its sale price and Sell button. Temporary previews of other items are read-only.

## World map hub

Emberwood leads to Stoneback Troll, Cyclops Warlord, Two-Headed Ogre, Vortex Eye Beast, and the Fourfold Challenge. Elite routes are available inside the corresponding zone, not on separate overworld branches. The road forks directly from Fourfold to the Shattered Foundry and Frostbound Expedition. The campaign map is part of the Emberwood start screen; there is no separate Guild destination. Each stop uses a dedicated boss face portrait in a circular medallion; the Elite stops reuse their regular boss portraits, Fourfold shows four faces, and the Foundry and Frostbound use dedicated Colossus and Ice Dragon portraits. Original combat portraits and banners remain embedded and unchanged. Select a boss to see its live status, unlock requirements, or acceptance control. On narrow screens swipe the atlas sideways. The existing Battle, Abandon Mission, Repeat Battle, town shortcuts and party portrait shortcuts stay on the hub. The map header contains region, gold, party level, potion count, and an Activity menu for milestones, the latest notification and Last Battle Report. Older saves whose view was the Guild return to the map.

Older saves return player-owned gear held by a hired fighter to the Community Bag. An unfinished duel returns to Emberwood at the Warrior's entry HP. A battle saved with a hired fighter present restarts at the same mission step. Gold, campaign progress, and existing recruits carry forward.

## Abandoning a mission

Between battles or after a defeat, choose Abandon Mission between Battle and the town icons on the world map hub. Confirm to return to the hub with no active mission. You keep earned XP, gold, gear, and claimed loot. If you accept the mission again, it starts at fight one. Resolve pending battle loot or an Ice Epic reward before abandoning.

## Frostbound Expedition

Frostbound unlocks alongside the Shattered Foundry at permanent party average level 22 and eight equipped Fourfold slots. You can enter either campaign first. The route ends at Ice Dragon Lair with the adult Ice Dragon alone. The Inn restores the party for 5 gold after the mission ends or is abandoned.

The adult Dragon stays solo and has 4,100 HP, 86 Attack, 24 Defense, and 7 Speed. On rounds 2, 5, 8, and every third round thereafter, the dragon adopts its offensive pose and charges Frost Breath. The next turn downs living characters without an equipped Foundry trinket. Tempered Ward and Quicksteel Seal both limit the breath to 19% of maximum HP, rounded up. Guarding halves that percentage. Frost Breath always hits. Bite retains its usual damage and dodge rules.

After resolving ordinary finale loot, claim one Epic weapon for a class represented in your permanent party. It goes into the Bag. Selecting an Epic Ice weapon in the Bag or Main Hand shows its artwork. The weapon follows the eligible wearer's level. Its weapon power is 160% of wearer level plus 2 for one-handed or plus 3 for two-handed, with the multiplier applied to the sum before rounding. Each weapon also adds 5 percentage points of crit chance.

## The Shattered Foundry

Unlock this five-fight Guild mission at a permanent-party average of level 22 or higher with eight Fourfold slots equipped across active permanent heroes. Two-handed Fourfold weapons count as two slots. The unlock persists after gear changes. Buy potions before accepting the mission. The Foundry has its own five battle backgrounds and portraits for all ten enemies and targets. The Colossus uses its sweep portrait during the existing windup. The two Epic accessory images appear on the claim screen and in selected gear details.

| Fight | Mechanic |
|---|---|
| The Cinder Gate | The Furnace Tender restores up to 175 HP to the most damaged living sentry by HP percentage. |
| The Slag Channel | The Slag Brute marks a hero on rounds 1, 4, 7, and every third round thereafter. Its next strike against that hero uses 1.9 times regular damage. |
| The Twin Crucibles | The constructs alternate which one is exposed. The exposed construct skips its attack and has 12 Defense. The other has 53 Defense. |
| The Pressure Hall | The Pressure Engine charges on rounds 2, 5, 8, and every third round thereafter. On its next turn, it blasts at 1.85 times regular damage with both valves, 0.85 with one, and skips the blast with zero. |
| The Forge Colossus | Each surviving core adds 22 Defense. Below half HP, the Colossus can wind up on rounds 2, 5, 8, and every third round thereafter. Its base Defense drops from 24 to 10 until the 1.75-times-damage sweep resolves. |

The Forge Colossus has 1,750 HP and 81 Attack.

After resolving normal finale loot, claim one level-25 Epic Charm. Tempered Ward starts at +30 Defense and +50 Max HP. It gains +1 Defense and +2 Max HP per wearer level above 25, including Wards earned in earlier saves. Quicksteel Seal grants +3 Speed and +12 percentage points of crit chance. Both trinkets grant Frost Resistance while equipped, including existing copies. The choice goes into the Bag.

## Campaign regions

The four regions use the active permanent party's average level, rounded down. This determines which missions can be accepted and sets encounter levels where the mission scales. Previously accepted missions can continue. Each region remains replayable past its suggested range.

| Campaign | Common | Fine | Rare | Epic | Legendary |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stoneback Troll | +1 | +2 | +3 | +4 | +5 |
| Elite Stoneback | +2 | +3 | +4 | +5 | +6 |
| Cyclops Warlord | +3 | +4 | +5 | +6 | +7 |
| Elite Cyclops | +4 | +5 | +6 | +7 | +8 |
| Two-Headed Ogre | +5 | +6 | +7 | +8 | +9 |
| Elite Ogre | +6 | +7 | +8 | +9 | +10 |
| Vortex Eye Beast | +7 | +8 | +9 | +10 | +11 |
| Elite Vortex | +8 | +9 | +10 | +11 | +12 |

New regional drops carry the region name and can be equipped at any hero level. Class and slot restrictions still apply. Older regional items convert when loaded. Drop chance and rarity odds stay the same. Fourfold, Frostbound, and Foundry keep their existing encounter scaling.

## Ranger companions

On a permanent Ranger's turn, use Charm on a Thornwolf or Frost Wolf. The chance is 30% above half HP and 60% at half HP or below. A failed attempt spends the turn and directs the wolf's next attack at the Ranger. Success removes the wolf from that fight and gives the Ranger a permanent pet in the stall. Pets begin at the encounter level rounded down, capped at their Ranger's level when caught.

Each permanent Ranger has three stall spaces. Use Animal Stall in Emberwood to choose one pet for battle, house it, or release it after confirmation. Only one pet accompanies the party, and its Ranger must be in the active lineup. The pet automatically uses basic attacks and can take damage, receive healing, and appear in the Battle Report. It uses its own XP and the hero level thresholds. Housed pets gain no XP. The Inn restores the selected pet alongside the active Ranger. Pets cannot tame wolves. Companions do not change encounter sizing.

## Finale recruitment

A new campaign starts with a single Warrior. Bring the Warrior to the Stoneback Troll finale to fight alongside the Paladin. After recruiting the Paladin, bring the Warrior to the Cyclops Warlord finale to fight alongside the Ranger. Win to recruit the helper at the Warrior’s level. Both helpers fight with a level-1 Common kit during their finale. The Paladin joins with that kit, and the Ranger receives a Common kit at their recruit level. After recruiting the Ranger, bring the Warrior to the Two-Headed Ogre finale to fight alongside and recruit the Mage. The Mage helps with a level-1 Common kit and receives a level-matched Common kit on recruitment. After recruiting the Mage, bring the Warrior to the Vortex Eye Beast finale to recruit the Sorcerer. The Sorcerer helps with level-1 Common gear and receives a level-matched Common kit on recruitment. After recruiting the Sorcerer, bring the Warrior to the Forge Colossus finale to recruit the Rogue. The Rogue helps with level-1 Common gear and receives a level-matched Common kit on recruitment. Recruits own their gear and fill open places in the active party or join the reserves when the lineup is full.

## Stoneback and Cyclops progression

A Stoneback Troll clear unlocks Elite Stoneback, a five-fight mission at fixed levels 5, 5, 5, 6, and 6. Each of its first four fights has one gold-bordered elite. Regional drops use a flat bonus per core stat based on mission tier and rarity. Speed adds at most +1 on standard regional gear, and crit retains its existing percentage-point values. Regional drops have no item level or wearer level requirement. Old regional items in equipped slots, bags, and pending loot convert on load. Existing salvage values, item art, and special rewards are preserved. A prior Stoneback clear counts toward the unlock. The enhanced Troll finale is the fight with the Paladin helper. A party with the Paladin already recruited can replay the standard finale without a helper. The Cyclops campaign unlocks at permanent party average level 6. Aim for roughly half Elite Stoneback gear before attempting it.

The first regular Cyclops Warlord victory unlocks Elite Cyclops. The first four fights each have one gold-bordered elite, with 40% more HP and +2 Attack. Enemy stats stay fixed, and the Warlord keeps Heavy Swing. Elite Cyclops gear uses Cyclops artwork and its own loot tier.

The Two-Headed Ogre mission unlocks at permanent party average level 11. Its five fights use fixed enemy stats and familiar enemy formations. The finale alternates Crushing Blow and Storm Sweep.

The first regular Two-Headed Ogre victory unlocks Elite Ogre. Four fights each feature one gold-bordered elite, and the finale keeps Crushing Blow and Storm Sweep. Enemy stats are fixed. Elite Ogre drops reuse Ogre artwork.

The Vortex Eye Beast mission unlocks at permanent party average level 16. The five fights use fixed enemy stats. The finale requires 90 damage during the charge to interrupt Vortex Pulse, using the existing 8% of maximum HP threshold.

The first regular Eye Beast victory unlocks Elite Vortex. The first four fights each have one gold-bordered elite. Enemy stats are fixed, and the finale requires 106 damage during the charge to interrupt Vortex Pulse. Elite Vortex loot uses Vortex artwork.

## Fourfold progression

Fourfold unlocks after all four individual regular boss victories and at permanent party average level 20. After resolving random loot and any random weapon choice, choose one additional Rare Fourfold piece. The choices include all six class weapons and all seven other pieces. Fourfold gear requires wearer level 20 for new equips and scales at Rare strength above level 20. The existing XP bonuses and independent 12% drop rolls remain in effect.

## Regional gear art

Party & Gear uses square equipped slots in two evenly spaced stacks and shows a selected animal below its Ranger’s portrait with the animal’s species and level. Party & Gear shows artwork for standard Emberwood, Stoneback, Cyclops, Ogre, and Vortex gear in occupied slots and item details, including gear already in a campaign save. Select equipped gear or a Bag item to keep it in the preview. Hover over or focus another item to see its bonuses and artwork temporarily. Moving away restores the selection. On touch, tap to select. Bag items still open their popup, and closing it keeps the item selected. Use the Slot filter to show one equipment slot or select All slots to show the full Bag. Rarity sorting and Compare Party work on the filtered items. The compact Equipped gear panel keeps the full hero portrait in view. Both preview cards use the displayed item’s rarity border, with white for Fourfold gear. Select an equipped item to access Unequip and Compare Party in the description. Move gear appears when another active hero is available. The equipped item buttons sit beneath the fixed-height preview and always refer to the item named above them. The buttons stay on one row. Swipe across the row if the buttons extend beyond the card. Temporary previews of other items are read-only.

## Sorcerer Dominate

On the Sorcerer’s turn, choose Dominate and target a Goblin Brute, Goblin Slinker, Cinder Imp, Ice Imp, Ice Troll, Cinder Sentry, Furnace Tender, Slag Skirmisher, or Slag Brute. The chance is 30% above half HP and 60% at half HP or lower. A failed attempt spends the turn and makes the target focus the Sorcerer on its next normal attack. A captured humanoid joins at its current HP up to its companion maximum, starts acting next round, and takes automatic basic attacks. It can fight beside the Ranger’s pet and earns its own XP. The party can keep one dominated humanoid. Open the Sorcerer’s profile in Party & Gear to release it between fights.

## Pet names

After a successful Charm, enter a name or choose Keep species name. Use Rename Pet in the Animal Stall to change it later. A selected pet’s name appears in Emberwood, under the Ranger’s portrait in Party & Gear, and in battle. The Stall compares pet portraits, species, level, current and maximum HP, Attack, Defense, Speed, and XP in uniform-width cards that wrap on narrower screens. The XP row includes a gold progress bar beside the numeric total. Each card offers its own battle selection controls. Thornwolves have 20% more max HP rounded down and one additional Defense per level, with 7 Speed. Frost Wolves keep 10 Speed and add one ice damage per pet level to each landed basic attack.

## Hero names

After winning a finale with a recruit, enter a name or choose Keep default name. In Party & Gear, select an active or reserve hero and choose Rename Hero. Names can be up to 24 characters and are stored in the campaign save.

## Reserve Roster

In Party & Gear, open Reserve Roster between fights after resolving pending loot or rewards. Choose Bench, Bring In, or Swap and review the permanent party size and average level before confirming. You can field one to four permanent heroes. Reserves keep their level, XP, gear, and current HP. Only participating heroes earn battle XP. New campaigns gain heroes through recruitment trials. Older campaigns retain access to their level-1 reserves. A solo Ranger can fight with a selected pet. A contracted mercenary sits out below four permanent heroes and rejoins automatically when the fourth returns. The contract still ends on its normal terms. New Guild mission level requirements use the current active permanent lineup.

The Party & Gear hero selector groups active heroes and reserves. Select a reserve to see their stats and eight gear slots. Select a Bag item to preview its effect on that hero and equip it. Standard class and handedness rules apply, and displaced gear returns to the wearer’s Personal Bag. Reserve equips leave the active lineup in place.

## Battle Report

After a victory or defeat, the page returns to the top and the Battle Report stays closed. In Emberwood, compact hero cards fit four across on desktop and wrap on narrower screens. Select a card to open Party & Gear with that hero selected. The Party & Gear town icon also opens the screen. Each card shows the hero portrait, HP and XP bars with numbers, and any selected companion at the bottom with its own XP bar. Click Last Battle Report on the main Emberwood screen to show it. Return to Emberwood from Battle Loot, aura selection, or town services to open it. In the report, Damage by hero ranks the party, including a hired mercenary, by actual enemy HP removed. It counts every landed hit, including individual hits from area and multi-hit attacks, and caps each hit at remaining target HP. If a Paladin used Healing Aura, the report shows their name and total HP actually restored by the aura, excluding Mending Touch. A separate Mending Touch section shows the actual HP each casting Paladin restored with that ability. Mending Touch totals for older unfinished battles start on resuming in v0.058. For battles resumed from before v0.057, the total covers healing from when tracking began. The full battle log opens at the end and can be scrolled back to the first recorded action. Choose Continue to close it and use Last Battle Report to reopen it until you start another fight. The most recent report is included when saving or exporting the campaign. Battles that began in an earlier release keep their full log and display damage totals from when they were resumed with damage tracking.

## Music

The game includes three short instrumental loops. Emberwood plays in town, regular battle music plays in encounters without a boss, and boss music plays in encounters with a boss. Music starts after a game interaction and can be toggled from the header. Music On/Off controls the soundtrack independently of Sound On/Off, which controls the existing effects. All tracks are embedded and play offline.

## Paladin auras

When starting a fight with a living Paladin, choose an aura before the first turn. The last aura used by each Paladin is saved with the hero and preselected for the next battle. If both remembered auras match, change one before starting. Defense adds 10% of equipped max HP to current and maximum HP. Attack adds 10% of total Attack, with weapon power calculated separately. Healing restores 5% of each living hero's base max HP starting in round two and on each subsequent round. Base max HP includes level growth. Bonuses round down.

When two living Paladins channel auras, choose distinct auras. Each works at half strength for that fight. If a Paladin falls, that aura ends immediately, and the other remains at half strength. If more than two Paladins are alive at battle entry, the first two in party order channel the auras. Defense HP is capped at the normal maximum when its aura ends or the battle finishes.

## Approved combat numbers

Each new fight displays the battlefield and first actor before resolving the opening turn. The opening strike shows the usual portrait damage cue. The read-only Turn order strip under the round heading shows the active combatant and the remaining turns from the actual queue. It omits downed units and turns already taken. Swipe the fixed-height strip sideways when it overflows. The scrollbar space and round status messages use that same strip. Its scroll position resets when the turn advances and is never saved.

Auto Battle is optional and starts off each fight and after a reload. It uses available class abilities and attacks during cooldown, prioritizing the living enemy with the lowest current HP. Twin Shot chooses the two weakest targets, or the only living enemy twice. Paladins choose the living hero with the lowest HP percentage and use Mending Touch at or below 50%, or Oathshield otherwise. Stop Auto cancels the next automated hero turn. Existing enemy turns resolve normally. Auto stops when the battle ends and leaves loot decisions to the player.

The middle combat band reserves six button slots and two message rows. A narrow display uses two rows of buttons. Unavailable actions are disabled, and the second ability slot stays empty for classes without one. Targeting prompts and boss warnings use separate fixed-height rows.

Damaging strikes against living targets roll separately for each strike and target. Heroes hit at 95%. Enemy hit chance starts at 90% and drops by 2 percentage points per point of hero Speed advantage, to a minimum of 78%. Use total Speed including gear. Equal or slower heroes retain the base 10% chance to dodge. A miss spends the action and any ability cooldown, deals zero damage, and skips the hero crit roll. Mending and guarding do not roll. A miss appears on the target and enters the existing battle log. The portrait cue is temporary. The optional Speed & Dodge comparison display was removed in v0.172; the underlying speed and dodge formulas are unchanged.

On phones, Party & Gear keeps the Hero picker and stats visible and groups navigation and Rename Hero under More. On Party & Gear, change the selected hero to inspect their eight equipped slots around the class portrait. Base stats include current level growth. Equipped stats include gear, with increases shown in green and weapon power listed separately. The side panel shows hero totals. Hover, focus, or tap an equipped slot to see the item name, bonuses, and any level requirement as transparent text over the portrait. The Compare Party button opens the full interactive panel. Personal and Community Bag icons show item stats on hover or keyboard focus.

| Class | HP | Attack | Defense | Speed | Ability |
|---|---:|---:|---:|---:|---|
| Warrior | 34 | 9 | 6 | 4 | Cleave, full damage to target and adjacent enemy slots |
| Paladin | 38 | 7 | 8 | 3 | Oathshield halves damage to an ally until the caster’s next turn. Mending Touch restores 25% max HP. Both share cooldown. |
| Ranger | 26 | 9 | 4 | 8 | Twin Shot, two targeted 75% hits |
| Rogue | 24 | 10 | 3 | 9 | Shadowstrike, 150% damage with 30% base crit |
| Mage | 20 | 11 | 2 | 5 | Fireball, 70% damage per living enemy |
| Sorcerer | 22 | 10 | 2 | 6 | Wild Surge, equal chances of a 200% hit, three random 50% hits, or 20% max HP mending to living allies |

- Initiative is descending Speed, with hero-first ties and slot order within each side. Abilities used in round 1 become available in round 4. Defend lasts until the hero’s next turn. Guard effects halve without stacking.
- Damage begins at Attack plus weapon power minus Defense with a minimum base of 1. Hero hits normally crit at 10% for ×1.5 damage. Round the final damage down with a minimum of 1. Healing rounds down with a minimum of 1 before applying the missing-HP cap.
- Incoming enemy hits subtract base Defense at the hero's current level, with a minimum of 1. Gear then reduces that remainder by 0.75 × gear Defense / (enemy Attack + gear Defense). Apply boss move and guard multipliers before flooring and enforcing minimum 1. Hero damage retains its existing flat-subtraction formula.
- Enemy target weights are 3 on the first two hero slots and 2 on rear slots. Enemy speeds are Thornwolf 7, Goblin Slinker 6, Goblin Brute 3, Mire Slime 3, Cinder Imp 5, Stoneback Troll 4.
- With average party level L, enemy HP is floor(10 + 6L), Attack floor(5 + 1.5L), and Defense floor(1 + 0.5L). The Troll triples the rounded HP and adds 2 Attack.
- Regular battle sizes are 2/2/2/3, 2/3/3/4, 3/4/5/6, or 4/5/6/8 for parties of one through four. The Troll has one support for parties of one or two and two for parties of three or four. The regular enemy cycle starts at the current victory count modulo five and advances by enemy slot.
- Start with 10 gold. Each regular enemy awards 5 XP per hero and 3 gold. The Troll awards 15 XP per hero and 10 gold. Each level costs 20 × current level XP, with excess kept. Level-ups restore health and add 4 max HP and 1 Attack, plus 1 Defense on even levels.
- On victory, downed heroes return at 1 HP before XP is awarded. Defeat returns the party to Emberwood. A loss in a main campaign fight moves the party back one fight, with Battle 1 as the floor. Earned XP, gear, and lifetime victories remain. Repeat Battle losses keep the current mission step. A flat 10-gold fee revives the party at full HP. Below 10 gold the party returns at 1 HP per hero and keeps its gold. The Inn fully heals for 5 gold outside active missions, and lost recruitment duels carry no fee.

## Approved equipment and loot numbers

Each hero starts with a one-handed +2 power weapon. Victories over regular enemies roll a 40% chance for one gear drop. Encounters containing a boss retain a 70% first drop and a 15% second drop conditional on the first. Slots are equally likely. Item level P is the floored starting battle level, with a 25% chance of P being one higher.

| Slot | Base stats and type odds |
|---|---|
| Main Hand | One-handed 2 + P power (70%), two-handed 3 + P power (30%) |
| Off Hand | Shield 1 + P Defense, focus P Attack, or light weapon P Attack, each equally likely |
| Head, Hands, Feet | P Defense and P HP |
| Body | Light 1 + P Defense (60%) or heavy 2 + P Defense (40%), both with 2P HP |
| Legs | P Defense and 2P HP |
| Charm | P Attack and P HP |

Rarities from Common through Legendary have odds 55/27/12/5/1%, stat multipliers 1/1.15/1.35/1.6/2, and salvage surcharges 0/1/2/4/7 gold on top of P. Round each multiplied stat to nearest, halves up. Epic and Legendary each add either 1 Speed or 5 crit points with equal odds. Crit chance is capped at 100%.

Bag salvage uses the saved value for drops and pays 1 gold for starter weapons without an item value. Salvage takes the selected item out of the Bag and saves the result immediately. Equipped items have no salvage action.

The Forest Outpost merchant shows the Community Bag and any populated Personal Bags and buys items from all eight slots using those same prices. Sell removes one Bag entry, credits gold, and saves immediately. The existing Party & Gear salvage and post-battle salvage actions remain available.

In Party & Gear, use Move gear on an occupied slot, select a receiving hero, and confirm the preview. An occupied matching slot swaps items, and an empty slot receives the item. The preview blocks class and two-handed conflicts on either side. Confirmation moves both items as one operation and clamps each hero’s HP to their new maximum where needed. The Bag and gold are unaffected.

The Inn fully restores the party for 5 gold when no mission is active. The Merchant sells 15-gold Healing Potions. Buy them from the Merchant before accepting a mission. Use those you brought at the Merchant between fights. You can buy more after finishing or abandoning the mission. Each restores 40% of one living hero’s maximum HP, rounded down and capped at missing HP.

Mercenary hiring and recruitment duels were retired in v0.151. Legacy save migration returns player-owned gear from hired fighters, discards Guild loaners, and preserves permanent party and campaign progress. In v0.162 the former Guild screen is retired as well.

New games begin with Stoneback Troll active. Choose later missions on the world map. Hiring was retired in v0.151. Stoneback uses fixed battle levels 1–5, including on replays. Ordinary Stoneback loot matches the battle level and requires that wearer level. Fight 3 has one gold-bordered elite with 50% more HP and +1 Attack. Its battle retains the 40% regular drop chance, shifting eight percentage points from Common to Rare on a successful loot roll. Fight 4 enemies have 25 HP and 8 Attack. The Troll has 68 HP and 10 Attack, and each supporting enemy has 23 HP and 7 Attack. The first recorded individual Troll clear adds one level-7 weapon for the leading permanent hero’s class, with no wearer-level requirement. The weapon rolls 80% Rare, 18% Epic, or 2% Legendary. All six class rewards show their Stoneback artwork on Battle Loot, in the Bag, and when equipped. Already-owned rewards use the same art. Blue-white lightning runs inside the first-clear Stoneback weapon’s rarity border. Epic Ice weapons show frost, snow gusts, and mist inside their purple border, including on previously earned weapons. Tempered Ward and Quicksteel Seal show yellow-orange flames and drifting embers inside their purple Epic borders, including on previously earned accessories. Reduced-motion settings show static effects. Later clears use the normal boss loot table. Defeat keeps the mission active and rolls its main route back one fight when there is an earlier fight to return to. The world map allows a new mission after final loot. Older saves already in a campaign infer the Troll mission from their encounter progress, active battle, or unresolved loot.

Fourfold Challenge unlocks after the four individual regional bosses are defeated. The world map lists recorded clears. Existing saves without those records start the checklist empty, and an already accepted Fourfold mission can still be completed. Fourfold Challenge takes the party directly to Stone Bridge against the Troll, Cyclops, Ogre, and Vortex Beast together, with no support enemies. A newly started fight scales those bosses to the unrounded party average level plus eight, with a minimum of twelve. Their individual stat formulas and moves still apply. The warning band reserves space for simultaneous warnings. Victory awards 90 XP per hero and 63 gold before loot or salvage, with the usual drop rolls at actual party level. Fourfold clears are counted separately from regular victories so the existing five-fight cycle retains its progression. A defeat preserves the mission for a retry.
Each Fourfold victory independently rolls a 12% chance for each gear slot in addition to ordinary loot. A Main Hand success lets you choose one of the six class-specific Rare Fourfold weapons after normal loot. All 13 Fourfold items have artwork in the Bag and equipped gear details. Fourfold tiles and artwork frames have white borders, and the set still sorts and scales as Rare. The weapon choice shows all six class weapon images. Fourfold gear uses Rare stats at the wearer's level. Each equipped piece adds 12.5% battle XP to its wearer. Two-handed weapons add 25% and replace the Off Hand contribution. The Rogue can equip a Fourfold Dagger in each hand, with +12.5% battle XP per dagger. The total XP bonus caps at 100%, and earned XP rounds down after applying the bonus.


The Cyclops Warlord mission uses the same encounter counts. Regular enemies cycle through Goblin Brute, Goblin Slinker, Cinder Imp, Mire Slime, and Thornwolf, carrying the order across regular battles. At Forest Ruins the Cyclops brings a Brute, then a Slinker for 3–5 heroes, plus a Cinder Imp for five. The Cyclops has triple regular HP, +2 Attack, normal Defense, and Speed 5. The dragon uses the Regal Ice Dragon in Ruined Kingdom portrait outside the windup. On rounds 2, 5, 8, and so on it marks a living hero using ordinary targeting weights. On its following turn Heavy Swing hits that hero for 1.75 times normal damage with existing rounding and guard, or misses if they are downed. The marked target is saved with the battle. The Cyclops pays 20 XP per hero and 15 gold before support rewards, with existing loot odds.

The Two-Headed Ogre mission uses the same encounter counts. Regular enemies cycle through Goblin Brute, Cinder Imp, Goblin Slinker, Thornwolf, and Mire Slime across battles. At Forest Ruins the Ogre brings a Brute, then a Cinder Imp for 3–5 heroes, plus a Slinker for five. Its HP is 3.5 times regular HP rounded down. It has +3 Attack, normal Defense, and Speed 3. On odd rounds Crushing Blow deals 1.25 times damage to one hero. On even rounds Storm Sweep deals 0.8 times damage each to up to two distinct living heroes. Both use existing target weights, guard, and rounding. The upcoming move is derived from the battle round and needs no separate save field. The Ogre pays 25 XP per hero and 18 gold before support rewards, with existing loot odds.

The Vortex Eye Beast mission uses the same encounter counts. Regular enemies cycle through Mire Slime, Cinder Imp, Thornwolf, Goblin Slinker, and Goblin Brute. At Riverside Mill the Beast brings a Slime, then a Cinder Imp for 3–5 heroes, plus a Slinker for five. It has 3.5 times regular HP rounded down, +2 Attack, +1 Defense, and Speed 6. The dragon uses the Regal Ice Dragon in Ruined Kingdom portrait outside the windup. On rounds 2, 5, 8, and so on it charges Vortex Pulse. Dealing at least 8% of its maximum HP rounded up to the Beast before its next turn interrupts the charge. Each hit counts. On its next turn the Beast skips the attack if interrupted or deals normal damage to every living hero, with the existing Defense and guard rules. The pending damage count is saved, including zero for a successful interruption. The Beast pays 30 XP per hero and 20 gold before support rewards.

Mage and Sorcerer cannot use shields or heavy Body gear. Rogues can equip compatible one-handed weapons in either hand. Both weapons contribute their listed Weapon Power. Use the hand-specific Equip actions and comparisons to choose a slot. Rogues cannot use two-handed weapons. Two-handed weapons and Off Hand gear displace each other to the wearer’s Personal Bag, with all displaced gear previewed. HP changes from gear affect maximum HP and clamp current HP if needed.

## Verification and next ruling

From Games/Aethervale run `node --test checks/Aethervale-v0.157-checks.cjs`, or run the bundled check script beside the extracted HTML. Playable HTML files are in Games/Aethervale. Release ZIPs are in `archive`, release reports in `docs/release-reports`, and source artwork in `artwork`. The 377 automated checks include replay persistence, campaign progress, potion use, loot odds, and the Inn lock.

The original Defense issue and the v0.019 formula are recorded in the version history. Actual balance still needs playtesting. Also watch recovery when a defeated party has fewer than 5 gold and nothing to salvage. The approved rules can leave a party at 1 HP per hero with no affordable full heal, which can strand a slow solo hero. Changes to the Troll cycle require separate approval. The current contract uses the existing five-battle cycle and records the victory count at which the contract ends.

The battlefield uses George’s six hero `_01` portraits and six matching enemy portraits from the photorealistic art ZIP. Hub and rest use Forest Outpost. Battles one and two use Forest Ruins, three and four use Riverside Mill, and the Troll battle uses Stone Bridge. Battle scenery derives from the victory count, so a retry or reload keeps the backdrop. The artwork is embedded as JPEGs. The source PNGs remain in the artwork ZIPs.

Sound starts enabled when the page opens and unlocks after an interaction. The header toggle mutes the full dry and reverb output for the current page. George’s Sound Lab recipes are embedded and synthesized offline. The package uses its own random stream for noise. Chest Open remains unused until the game has a chest interaction.

In Party & Gear, select an equipment slot to inspect its item and modifiers. The six stat readouts show equipped totals, base values, and positive gear bonuses around the supplied silhouette. Narrow screens move the stats beneath the silhouette. Existing gear actions and saves retain their behavior.

Party & Gear uses off-white for starter and Common items, green for Fine, blue for Rare, purple for Epic, and orange for Legendary. Selection uses a neutral outline. Bag cards show stat bonuses before selection and still open the normal comparison and actions.

Select an equipped slot and choose Unequip to send its item to the wearer’s Personal Bag and autosave. An empty Main Hand gives zero weapon power. Removing HP gear clamps current HP to the new maximum if needed.

The selected equipment card fits its content up to 24 rem. Personal and Community Bag icon grids appear side by side beneath Equipped gear and stack on narrow screens. Both respond to Slot and Rarity controls. Existing inventory and newly kept loot use the Community Bag.

Selecting a Bag icon opens a popup with the selected hero’s stat comparison, Equip, Transfer, and Salvage. Transfer moves the item to a Personal or Community Bag without equipping it. Compare Party beside Equip opens an optional list of party-wide stat changes and lets you send the item directly to a hero’s Personal Bag. Battle loot keeps its separate comparison panel.

Hover or keyboard-focus a Bag icon for its own stats. Open the icon to compare net changes for the selected hero. For equipped items, select the slot and choose Compare Party in the item details. Bag previews account for displaced gear. Equipped previews account for both sides of a potential move or swap. No preview changes equipment or saves.

The Compare Party button opens an actionable panel. Select Equip in the Bag item popup, or Move or Swap on another hero’s row for equipped gear. The existing gear rules apply. Successful actions autosave and keep the selected hero. Hover and focus previews are read-only.

Best upgrade ranks compatible recipients by net stat gain after replacing or displacing gear. Attack, Weapon Power, and Defense are worth 1 point each, Speed is worth 2, Max HP is worth 0.25, and Crit Chance is worth 0.5 per percentage point. Losses subtract at the same rates. All highest positive ties receive the badge. Swaps rank the recipient and still show the original hero's change separately.

Every Bag row has a Compare Party button. Battle loot uses the same comparison and Best upgrade badge. Equipping from loot resolves only the current drop and follows normal mission and contract completion rules. Hover stays read-only.

Battle loot displays Best upgrade and an Equip shortcut for each highest-scoring compatible hero. If no score is positive, it displays No recommended upgrade. The usual hero selector and Compare Party remain available.

Bag Sort by defaults to Slot with highest rarity first inside each slot. Rarity sorts across the whole Bag from Legendary down to Common, with starter items alongside Common. Ties preserve Bag order. Sorting changes the display only and keeps comparisons attached to the original item.




























New in v0.159: Frostbound Expedition uses Ice Dragon in the Crystal Cavern artwork on the Mercenary Guild campaign map.

New in v0.160: Both Guild fork buttons use the approved banner artwork. The Foundry image is aligned to show the golem head.

New in v0.161: Set Default Aura in Party & Gear. The Aura selector in battle switches the active aura for free. Defense is the fallback for Paladins with no saved default.

New in v0.170: unified service screens.
New in v0.171: Activity dropdown removed everywhere; compact notices and region progress remain visible. From the map, Menu → Game → Last Battle Report opens the saved report.

New in v0.172: remove the Speed & Dodge comparison control from desktop and mobile combat. Move combat actions into a compact full-width command dock beneath both sides, with dark green and brass styling, distinct active/auto/disabled states, responsive layouts and preserved targeting prompts and boss warnings. No game engine, save or asset changes.

New in v0.173: compact Battle Loot header, recipient and recommendation controls, smaller item art, responsive stat comparison and grouped action dock. No gameplay, artwork or save changes.

New in v0.174: compact Fourfold weapon and gear reward picker, grouped item tiles and a shared stat preview with explicit claim. Selection does not spend or save a reward. No game engine, save schema or artwork changes.

## v0.176 local maps
Select an overworld destination to open its zone. Stoneback has a five-stop illustrated route using existing enemy portraits and scenery. The highlighted current stop starts combat; cleared stops in the active mission replay using existing rules. Normal/Elite selection is available before accepting a mission. Other zones retain the preliminary route list. The overworld retains quick resume and repeat controls. Returning from a battle started inside Stoneback keeps the zone open in the current session; reload/import opens the overworld with mission progress intact. v0.175 zone saves are accepted and normalized to the overworld. No engine or media changes.

## v0.177 Cyclops Ruins
Cyclops now uses a five-stop local atlas with ruins landmarks and existing encounter portraits, the current stop and replay controls, and a dedicated finale portrait. Normal and Elite share geography. Other zones remain unchanged. v0.176 accepted.

## v0.178 Ogre Marsh
Ogre Marsh now has a five-stop local atlas with wetlands, bone piles and an ogre den, existing enemy portraits and Forest Ruins scenery. Normal and Elite share geography; current stop and replay controls follow the approved zone standard. v0.177 accepted. No engine or media changes.

## v0.179 Vortex Hollow
Vortex Hollow has a five-stop local atlas with blighted terrain, mill landmarks and a vortex den. Existing enemy portraits and scenery are reused. Normal and Elite share geography, with active stop and replay controls. v0.178 accepted. No engine or media changes.

## v0.180 Fourfold Challenge
Stone Bridge has an illustrated arena with four informational boss portraits surrounding one interactive battle stop. Existing level-20 and boss-clear requirements, single simultaneous battle, rewards and save behavior remain unchanged. v0.179 accepted. Foundry and Frostbound retain preliminary layouts.

## v0.181 Shattered Foundry
Five-stop industrial atlas with existing scenes and portraits, active stop and replay controls. v0.180 accepted. Engine and embedded media unchanged. Frostbound remains preliminary.


## v0.183
Frostbound ambient dragon now uses nine source frames in a losslessly assembled animated WebP, 250 ms per frame. Reduced-motion preference uses the existing still. v0.182 remains awaiting explicit acceptance; v0.181 accepted.


v0.184: v0.183 accepted. Supplied Frozen Mountain Pass artwork embedded as full-width map backdrop at original dimensions, WebP quality 88; nine-frame dragon moved to bottom right. Existing route and engine retained. 391 checks passed; browser visual testing outstanding.


## v0.185
v0.184 accepted. Optimize dragon animated WebP at quality 90, Frozen Mountain Pass at 1440 × 810 and the two campaign banners at width 768, quality 88. All nine frames, 250 ms timing, alpha, existing engine and layout retained. No exact duplicate assets found. 391 checks passed. Visual browser test not performed.


v0.186 accepted. v0.187: viewport-first main overworld only. Desktop and landscape retain geographic layout; narrow portrait uses destination grid. In-game menu now shows v0.187. All prior 391 checks restored from v0.185 package and one added; selectors updated for new home class and accepted dragon location. Engine and embedded assets unchanged. Other screens await phased redesign.

## v0.189 — cleanup and immersive overworld
Rebuilt the v0.188 immersive intent on the uploaded v0.187 game and documentation. The main map fills the viewport with a transparent, floating brand and Menu, town and party controls, mission actions and status on the same backdrop. No shared-header relocation or new gameplay behavior. Seven destinations, replay, abandonment and save controls retained. The visible version is v0.189. Other screens retain their existing layouts. Restored all seven zone artwork inventories, all 392 inherited checks, and added one immersive-layout check (393/393 pass). Browser navigation was blocked by the test environment; visual sizing and overlay hit-testing require player validation.
