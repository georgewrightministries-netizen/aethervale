# Aethervale working-next (based on v0.246, 2026-11-30) — v0.257 shipped; adaptive pairing + Warrior forms built on top, unversioned

**v0.251 was cut from this working copy and MOUNTED 2026-12-09** (stable-layout
fix for the v0.250 compact landscape battle view only — panels sized by total
roster instead of living count, fixed chip geometry with downed chips keeping
the same box, single-line aggro, action bar locked to a fixed 11-slot grid;
landscape-short screens only, desktop/portrait unchanged; no
mechanics/balance/save changes; regression 502/502 against the release file;
cache v60; live-verified byte-identical on hosted/guest/download; save format
unchanged). Release package: `../build-v0251/`. Patch scripts:
`patch-compact-landscape.py` + `patch-stable-layout.py`; verification
(geometry measured identical across fight start / after kills / five
characters' turns): `verification-stable-layout/`. This working copy keeps
the v0.246 label and remains the base for the next changes, per the v0.247
precedent.

**v0.250 was cut from this working copy and MOUNTED 2026-12-09** (compact
landscape phone battle view only — single-row enemy + party chips with
threat badges, prepared-cast telegraph banner with interrupt highlight,
one-row actions, collapsed log; landscape-short screens only,
desktop/portrait unchanged; no mechanics/balance/save changes; regression
502/502 against the release file; cache v59; live-verified byte-identical
on hosted/guest/download; save format unchanged). Release package:
`../build-v0250/`. Patch script: `patch-compact-landscape.py`;
verification (landscape measurements + screenshots):
`verification-compact-landscape/`. This working copy keeps the v0.246 label
and remains the base for the next changes, per the v0.247 precedent.

**v0.248 was cut from this working copy and MOUNTED 2026-11-30** (Fourfold
Shield + Emberwood art fix + Fourfold Sword; regression 500/500 against the
release file; cache v57; live-verified on hosted/guest/download). Release
package: `../build-v0248/`. This working copy keeps the v0.246 label and
remains the base for the next changes, per the v0.247 precedent.

**v0.249 was cut from this working copy and MOUNTED 2026-12-01** (three
playtest fixes from George's v0.248 session that morning; regression 502/502
against the release file; cache v58; live-verified byte-identical on
hosted/guest/download; save format unchanged). Release package:
`../build-v0249/`. Changes, all still in this working copy:

- Adult Ice Dragon portrait: `enemyPortrait` gained
  `'Adult Ice Dragon':'ice-dragon'` — the tactical battle screen had no entry
  for the adult dragon and fell back to the Goblin Brute portrait.
- Frostbound reward picker staff art: `iceRewardScreen` now maps Cleric to
  the 'mage' art class like `gearItemArt` does, instead of the nonexistent
  `ice-weapon-cleric` (the Aether Staff tile rendered empty).
  Patch script for both: `patch-art-fixes.py`.
- Frostbound Bulwark Blade + Bulwark Shield (Warrior tanking pair, Epic):
  picker choices 'WarriorBlade'/'WarriorShield' in `iceRewardChoices`,
  mirroring the Paladin mace/shield choices; blade one-handed Main Hand
  (+9 Threat/+16 Taunt baked), shield Off Hand (+38 Defense at 23,
  +9 Threat/+16 Taunt); save-validator Off Hand shield exception extended to
  the Bulwark Shield by name; art `.ice-weapon-warrior-blade` /
  `.ice-weapon-warrior-shield` (sources in
  `~/workspace/aethervale-art/frostbound/`). Patch script:
  `patch-frostbound-tank-set.py`. Screenshot proof:
  `shots/shot-picker-fixed.png`, `shots/shot-dragon-fixed.png`.

This folder is the current working copy for the next Aethervale changes.
It was copied from `../source/Aethervale-v0.246.html` (the released game George plays)
on 2026-11-30. NOTE: `../working/` is a STALE pre-v0.246 lineage (no Eternal/scalable
epics, no campaignLoot) — do not build new changes on it.

Changes vs v0.246 (unversioned, not mounted):
- Fourfold Sword added (Main Hand, one-handed, Warrior only): the tanking sword George asked for on 2026-11-30. Reward-picker choice ('Sword') alongside the Shield, its own 12% drop roll in fourfoldDrops (10th roll, after the shield), valid Fourfold gear, embedded art `.fourfold-art-sword` (source: ~/workspace/aethervale-art/fourfold/Fourfold_Sword.png). Rare role budget gives a Warrior +6 Threat / +8 Taunt, live only with a shield equipped (standing doctrine); sword + shield = 2 Foundry gate units, same as the two-handed Greatsword. Regression 500/500 (1 new test; harness updates: embedded-image count 163->164, Fourfold roll tails 9->10, picker tile count 14->15, scales test equips the Shield by name and excludes Main Hand from its armor loop, art test now counts fifteen Fourfold items). Patch script: patch-tank-sword.py. Screenshot proof: shots/shot-sword-equipped.png.
- Fourfold Shield added (Off Hand, shield): reward-picker choice + own 12% drop roll,
  valid Fourfold gear, embedded art `.fourfold-art-shield`.
- Art fix: mission-prefixed Emberwood loot ("Fourfold Trial Emberwood Blade",
  "Foundry ...", "Frostbound ...") now shows the base Emberwood artwork instead of
  "No artwork" (prefix stripped in regionalGearArt). New regression test covers it.
- Emberwood Blade art re-embedded from Emberwood_Blade_v2.png.
- regression.cjs (copied from build-v0246, updated for the above): 499/499 pass.

- Dock scale pilot (Option B, 2026-12-12): compact-landscape command dock rebuilt as one reference-size unit (100px: 18 title + 62 buttons + 16 prompt, 14px labels) in .tactical-dock-scale, scaled into the 78px band via --dock-scale:.78 (patch-dock-scale.py). Title line restored in compact. Regression 502/502; Chromium geometry verified at 740x360 / 850x390 / 915x412 — dock footprint identical on 9- and 11-button turns. Unversioned, unmounted; evidence in ../build-dock-pilot/. APPROVED by George 2026-12-12 after checking the file on his device.

- QUEUED for next build (George, 2026-12-12): the 'Name your recruit' panel (#hero-name-form) stretches full-width on wide/landscape screens — it has no width cap outside the party workbench. Fix: cap and center the standalone form (max-width ~420px, margin-inline auto); do not disturb the workbench usage (flex-basis:100% rule).
- George's ruling 2026-12-12: HOLD the approved dock pilot in working-next — no version cut or mount now; it ships with the next build (whose queued item is the #hero-name-form width fix above).
- Top-band scale pilot (2026-12-12): same Option B pattern applied to the tactical top band — .tactical-top-scale reference block (88px: 30 heading + 24 order + 20 cast strip, 22px title, 14px chips) scaled into the 66px band via --top-scale:.75 (patch-top-scale.py). Menu-button clearance preserved (86px painted at all sizes). Regression 502/502; Chromium geometry verified at 740x360 / 850x390 / 915x412 — band fixed at 66px, dock unchanged. Unversioned, unmounted; evidence in ../build-dock-pilot/. Awaiting George's verdict; the approved dock pilot + this pilot + the name-panel fix are the next build's contents.
- v0.252 CUT 2026-12-12 (George: 'please proceed'): dock scale pilot + top-band scale pilot + name-form width fix. Release file in ../build-v0252/ (18,268,183 bytes, SHA-256 7e9716f871ac1a99aec247726359f8b35dfebca043fe87aa350a00a8cd64752a); regression 502/502 on working copy and on the release file (label assertion pointed at v0.252). Pushed to GitHub: remote main + tag v0.252 = 6a87fd369828a0466c57ab50267fa97c64767c41, read-back verified (16 files, all blob SHAs match). NOT mounted to Veyra — awaiting George's device test and mount go.
- v0.252 MOUNTED 2026-12-12 after George's approval (cache veyra-app-v63). Live MD5s verified: hosted 87febacb2f0bd14ffcbe97592c1b6ae9, guest 664c6abeb6e1220e610843a87565d283, download 345b81fcce89c6304a3f8f89d7a61809 (byte-pure release file).
- Auto-stop relocation (2026-12-12, George: 'the stop autopilot button wrecks everything — add it to the top band or something'): the v0.245 fixed bottom bar and its 64px main-shrink rule are REMOVED; the dock's own Stop Auto is no longer hidden while auto runs; a Stop Auto Battle button rides the top band as a right rail in compact landscape (124x60 painted, patch-auto-stop-top.py). Regression 502/502; harness-verified at 915x412 and 740x360: no bar, no resize, both stop buttons stop auto. Unversioned working-next change on top of v0.252; evidence in ../build-dock-pilot/. Awaiting George's device test.
- v0.253 MOUNTED 2026-12-12 after George approved the auto-stop pilot (cache veyra-app-v65). Live MD5s verified: hosted ea16c920a543b4413659ed67b8b17aff, guest 408370aa4e1ee24e24cf00b4ee4d5747, download 485fd929850b950d6cc8045f23f056ce (byte-pure release file). GitHub tag v0.253, remote main a62a3f4e4a6e28c161512e8db1ce2f5906bd4dd4, read-back verified (18 files).
- Stop-button clearance fix (2026-12-12, from George's phone on live v0.253: the top-band Stop Auto Battle button ran under the Menu button, label clipped — his device renders the label wider than the desktop harness, and the scaler's 115px reference right padding left only ~7px clearance): label shortened to 'Stop Auto', top scaler right padding 115px -> 150px reference, button min-width 150px -> 118px (patch-stop-label.py). Regression 502/502; gap to Menu now a constant 32.8px at 915/1040/1100 widths, and unchanged under a font-zoom stress pass (button grows leftward, right edge pinned). Unversioned on top of v0.253; awaiting George's device check before a v0.254 cut.
- Legendary presentation + elite choice (2026-12-12, George on live v0.256: his elite drop read 'Legendary Legendary Frostbound Weapon', purple instead of orange, sword art on his Mage, and no weapon-style choice; same art bug on the regular dragon's Eternal): patch-legendary-presentation.py. (1) itemName skips the rarity prefix when the name already starts with it — repairs the item already in his bag (the factory bakes 'Legendary ' in; a suite test had even pinned a 'Rare Rare Hood' doubling, corrected). (2) Scalable presentation is rarity-aware: Legendary scalables get orange scalable-legendary-name/border/art (mirrors the Epic purple), which previously overrode rarity-legendary everywhere. (3) itemFrameEffect: Frostbound scalables get the blizzard frame (they carry no iceClass). (4) gearItemArt/framedGearItemArt take an optional hero — an adaptive Frostbound weapon shows that hero's class art in comparison/preview/loadout contexts (Mage gets the ice staff); hero-less contexts keep the warrior sword. (5) Elite dragon kills no longer drop the adaptive Legendary into loot: the victory block sets state.iceLegendaryPending and a choice screen (mirroring the first-clear ice picker) offers one Legendary form per party class + the Paladin shield + the adaptive form; claimIceLegendary mirrors claimIceReward; pendingReward and decodeCampaign learned the flag (tampered-mission imports reject). Regression 516/516 (elite test rewritten for the choice flow, presentation test, export/import round-trip, tamper rejection — all three fix layers negative-controlled). Chromium-verified (legendary-check.mjs): choice screen renders all six forms with orange titles + blizzard; the Mage's bag dialog shows the single-name orange title, staff art, blizzard frame. Follow-up same day (George flagged the pilot screenshot: the 12rem blizzard frame wrapped the 9rem art left-aligned with a dead frost strip): patch-legendary-frame-fit.py mirrors the fixed-ice pattern — scalable art fills its frame and the frame shrinks to 9rem via :has(); measured 144px frame / 138px art, 3px gaps both sides. Regression stays 516/516 with the new rules asserted. Second follow-up same day: George asked why the bag dialog's 'Choose a bag' dropdown spans the dialog — it inherits the stylesheet's full-width form rule (measured 568px in a 608px dialog); patch-bag-transfer-width.py scopes #bag-transfer-form select to min(100%,18rem) (measured 288px after). Frame geometry re-measured against a fixed iceClass weapon (Ice Scholar Staff) in the same dialog: frame 144x144, art 138x138, canvas 140x140 — identical for the Legendary and the fixed weapon. Note: the first fixed-dialog screenshot was re-sent under the same filename and George's client showed the cached old image — re-deliveries now use fresh filenames. George approved ("looks good. Go ahead an mount with this fix") and it SHIPPED as v0.257 on 2026-12-12 (mounted, cache v69; release build-v0257/: 18,276,856 bytes, MD5 a617c7069e96aac8befdf02d099ee680, SHA-256 82d1ac75c94515cfd8769e1855bf0f8c3225801895f9d591809acfa9fe253dc5; regression 516/516 on working copy and release file; live MD5s hosted 07590def9b959ee37008b755f8741ada, guest 5de38ba1d4be8437862e4a5ab096f1b2, download = release MD5; GitHub tag v0.257 = remote main 0ae7823be745a15a48c5a76a07da4e9ada1c1bab, read-back verified 33/33 blob SHAs).
- Foundry rate correction (2026-12-12, George's correction: "The scalable epics are 5%. The ice resistant items are the 25%" — the v0.254 charm reading was Bobby's misread of 'frost trinkets in the forge'): patch-foundry-rates.py. Built unversioned on top of v0.255 as a pilot; George approved and it SHIPPED as v0.256 on 2026-12-12 (mounted, cache v68; release build-v0256/). (1) Foundry Eternal Charm roll reverts 25% -> 5% — the zone conditional is gone, every scalable epic rolls 5%. (2) Forge Colossus kills gain a 25% roll for an ice-resistance charm (Tempered Ward or Quicksteel Seal, 50/50, fresh copy of the foundryRewards template) on top of the guaranteed Rare — resistance charms are now farmable beyond the one-time completion pick; rng consumed only on Foundry kills, no other zone's stream changes. (3) Save-file import validator (decodeCampaign): the iceWindup condition also accepts eliteIceMission — an exported mid-windup elite dragon save no longer throws 'Invalid battle' on import (import path only; in-game reload never passed through it). Regression 513/513: charm statistical band 4–6%, resistance statistical band 24–26% with both charms dropping ~50/50, dropped charm passes foundryAccessoryKey and template-mutation isolation, export→import round-trip test for an elite windup save — negative-controlled (fails with edit 3 reverted).
- Elite Frostbound + Foundry charm rate (2026-12-12, George: 'up the drop rate of the frost trinkets in the forge to 25%' + 'build an elite version of the dragon that drops legendary weapons that are scalable'; design approved with 'Proceed'): patch-elite-frostbound.py. (1) Foundry final-boss scalable-epic roll 5% -> 25% (zone-conditional; the Foundry Eternal Charm is the forge's trinket — every other zone keeps 5%). (2) New mission elite-frostbound ('Elite Frostbound'), the game's own Elite pattern: eliteRegions mapping to Frostbound, unlocked by the Normal campaign clear (campaignClears — regionalBossClears can never hold Frostbound, its save validator restricts it to the four regional ids), offered as the Elite route on the Frostbound zone screen. Route scaling: regulars HP x1.3 / ATK +8 / DEF +2; Juvenile and Adult dragons HP x1.2 / ATK x1.25 / DEF same — Adult Ice Dragon 4920/108/24, Frost Breath + Glacial Aegis unchanged; Frost Resistance applies. (3) Elite dragon drop: one scalable Legendary weapon guaranteed per kill (adaptive like the Eternal, class form of the wearer, stats scale to wearer level) at x1.25 weapon power/defense over the Epic curve (rarity ladder 200 vs 160) with the Legendary role-stat row; rides the scalableEpic fields + scalableLegendary flag, validScalableEpic extended — no save-format change. The tactical battle layer builds enemies from stonebackLesson's formation table, NOT the old-gen builder — both patched (browser check caught the tactical path running at Normal 4100 HP before the formation fix). Frostbound's zone screen also predated the difficulty toggle (hardcoded 'Normal route', no zoneModeMarkup) — now matches the other zone screens. Regression 508/508 (6 new checks; one superseded assertion updated: the fresh-campaign Frostbound shell test pinned the old Normal-only design — the toggle now renders there, Elite disabled pre-clear). Chromium-verified end to end: toggle renders, Elite accept saves mission elite-frostbound, battle shows 4920/4920 HP (elite-check.mjs; elite-zone-915.png / elite-dragon-915.png in ../build-dock-pilot/). Unversioned on top of v0.253 + the stop-label fix; awaiting George's device check — v0.254 will carry all three.
- v0.254 CUT + APPROVED 2026-12-12: stop-label fix + Foundry charm 25% + Elite Frostbound (see the Elite Frostbound entry above). Release file in ../build-v0254/ (18,271,502 bytes, MD5 19771408f3155395c8c9606226ea0b16, SHA-256 39d5b0d14d6f178c2914b66bfe2d267d029170dbf1e9a42f25a37e2457d50d27); regression 508/508 on working copy and on the release file (label assertion pointed at v0.254). George device-tested the pilot (byte-identical to the working copy) and approved; mount directed the same day.
- v0.254 MOUNTED 2026-12-12 after George's approval (cache veyra-app-v66). Live MD5s verified: hosted b0e83949eaead073c3348be8f89c8b6a, guest 22d0c53b151dc333ece13be263f1af59, download 19771408f3155395c8c9606226ea0b16 (byte-pure release file). GitHub tag v0.254, remote main 07274b88716599fcd91013996a83c9d95fdac0ef, read-back verified (21 files).
- Elite tactical fix (2026-12-12, George on live v0.254, PC: 'The encounter backdrops have all changed from ICE to something else. Also, on the PC you cannot tell who has aggro or what the dragon is doing.'): root cause — patch-elite-frostbound.py never added eliteIceMission to the tacticalProgression allowlist, so tacticalEligible() was false for the elite mission and tacticalStart() silently fell back to the old-generation battle. That renderer (battleScreen) has no threat meter and no cast/intent display at all, and it keys scenery off `state.mission === iceMission`, so elite fights drew the Emberwood backdrop under an 'EMBERWOOD · ROUND 1' header. Stats and loot were unaffected (the old-gen builder and campaignLoot were patched correctly — George's screenshot showed the scaled 247 HP Goblin Shaman). Fix (patch-elite-tactical-fix.py): (1) tacticalProgression += eliteIceMission — elite fights now run in the tactical layer like every other Elite route; (2) battleScreen's ice flag also matches the elite mission, so any fallback battle still gets ice scenery; (3) Merchant/Inn 'Resume Frostbound' chains accept the elite mission (they would have woken up with fix 1 pointing at Stoneback); (4) the overworld map route line shows Frostbound scenes on elite runs. Regression 510/510 (2 new checks: a real tactical elite battle — tacticalProgression/Eligible true, tactical dragon 4920/108/24 with threat table; and the fallback battle keeping data-scene ice-4 + 'ICE DRAGON LAIR' header). Chromium-verified (elite-tactical-check.mjs): heading 'ICE DRAGON LAIR · ROUND 1 · 0 potions', AGGRO readout on the dragon card, tactical dock/top present, 4920 HP. NOTE on earlier evidence: the v0.254 elite-check Phase B battle was itself an old-gen battle (its header read EMBERWOOD) — the 4920 HP proof was valid for the old-gen builder, and the formation-table fix was proven by the regression formation test; this fix now puts the played battle in the tactical layer where the formation table applies. Unversioned on top of v0.254; awaiting George's device check — v0.255 on his go.
- Desktop auto-stop stability (2026-12-12, George on PC: 'We need to address the cancel auto battle feature on the PC as well. Those buttons float all over the place.'): measured first (auto-float-check.mjs, 1600x900) — in the tactical screen at desktop size the dock's Stop Auto took 4 distinct positions in 10 samples (x 635->969->467, y 820->786): outside the compact media query the dock scaler is display:contents, so the buttons form a wrapping natural-width row whose contents change with every acting hero. The compact phone layout was already stable (fixed grid + top rail). Fix (patch-auto-stop-desktop.py), same medicine at every size: (1) the tactical top-band Stop Auto button now renders at ALL sizes — pinned absolute at top:6px/right:150px in the top band, 36px class height, clear of the Menu zone; the compact rail rule gained position:static resets so phone geometry is unchanged (gap-check still 32.8px everywhere incl. font-zoom); (2) at non-compact sizes the tactical dock's own auto button hides while auto runs (box preserved) — one pinned target; (3) the old-generation battle screen gets #battle-stop-button — fixed bottom-right 240x52 (the v0.245 bar button's geometry, no bar) shown only while auto runs, its in-row auto buttons hidden (rule scoped :not(.tactical-home)). Regression 511/511 (1 new check: CSS pins + the battle stop renders only while auto runs). Harness after-fix: both pinned buttons hold ONE box across all samples while auto plays, and clicking either stops auto (auto-stop-click-check.mjs); compact float check unchanged; elite-tactical and auto checks still green. Unversioned on top of v0.254 + the elite tactical fix; the combined pilot is what ships as v0.255 on George's go.
- v0.255 CUT + PUSHED + MOUNTED 2026-12-12 (George: 'go ahead and ship'): label-only cut from this working copy. Release `../build-v0255/Aethervale-v0.255.html` (18,272,669 bytes; MD5 fd15d1711c0ceb2a6db62b53af193a84; SHA-256 3818f08f1c3911e43f16b18827b2a5a4304d041a39a84c15d56df36efe42a1c9); 511/511 with the label-adjusted suite copy. GitHub: staging commit f18a084 (9 files), remote main + tag v0.255 = 9616063d99cec6c80a3844e204de8d91ebe6c576, 25/25 files read-back verified. Mounted to Veyra (cache v66 -> v67): hosted MD5 3466677d07f498ca9bf91a0184cdf29c, guest 791d57902f092017194fa9472adca524, download = release MD5 — all live-verified. v0.255 is the live baseline; rollback is v0.254.

## Adaptive shield pairing + Legendary Warrior forms (George, 2026-12-12 — built on v0.257, pilot)

George claimed the adaptive Legendary, handed it to his Warrior, and it resolved as a two-hander — the equip rules kicked his shield into his personal bag. Diagnosis: scalableWeaponType mapped the adaptive to each class's canonical ice-weapon type (Warrior = two-handed greatsword) with no shield-awareness, and conflict() ejected the other piece in both equip orders. The fixed Frostbound picker knows the Warrior's second build (Bulwark Blade/Shield); the adaptive did not. George approved building both fixes.

- Pairing (patch-adaptive-shield-pairing.py): scalableWeaponType resolves an adaptive weapon as 'one-handed' for a Warrior whose Off Hand holds a shield (itemStats follow dynamically — at level 32 the Legendary reads power 68 paired, 135 unpaired); conflict() exempts shield equips onto an adaptive-holding Warrior (the reverse order already works through the flip); planGearTransfer's two-handed guard now judges the RESULTING gear ({...hero,gear}) so transfers pair too. Removing the shield restores the two-hander. The Eternal pairs identically; non-shield off hands and other classes are untouched. A paired Warrior also draws the shield-Warrior role package (threat 9 / taunt 16) from the adaptive — the rows the "(shield Warrior)" labels always described.
- Warrior forms on the Elite choice: scalableLegendary gains a form parameter — 'Warrior' + one-handed yields the Legendary Frostbound Bulwark Blade, 'Warrior' + shield the Legendary Frostbound Bulwark Shield (validator reconstructs via item.type; a Paladin-claimed Warrior shield and a two-handed "blade" both fail validation). iceLegendaryChoices inserts WarriorBlade/WarriorShield after the Warrior entry; the screen maps their art (ice-weapon-warrior-blade / -shield) and claim labels; gearItemArt gives scalable Warrior shields/blades their own art instead of the Paladin shield / greatsword.
- Three pre-existing tests updated for the intended behavior change (role package for a shield-carrying Warrior; the equip-conflict test now asserts the pairing plus a plain two-hander still conflicting; the ×1.25 curve test asserts the paired 48/60 values, then the unpaired 96/120 with the shield removed). Regression 518/518; negative controls bite (flip reverted → 4 failures; blade branch removed → the forms test fails). One build stumble: an apostrophe in the new choice-screen prose ("Warrior's") broke the JS string and the suite's compile — reworded; check new prose strings for apostrophes.
- Chromium-verified: the choice screen renders 8 cards with the blade/shield art and orange names; a level-32 shield-carrying Warrior's bag dialog prices the adaptive at 68 power with only his sword moving to the bag. Pilot: build-dock-pilot/Aethervale-v0258-pilot.html; screenshots legendary-choice-v2.png, adaptive-paired-v1.png. George approved ("mount it") and it SHIPPED as v0.258 on 2026-12-12 (mounted, cache v70; release build-v0258/: 18,278,179 bytes, MD5 4314001570fa319777169ee86cd21247, SHA-256 fc2e8cd5c06394b1f06a89d760cee07ed176e67d92bb062cd233c2f6b9a75feb; regression 518/518 on working copy and release file; live MD5s hosted d385ee58592039260de42848b6f33be3, guest 55e4e4243e431830aa745ab6f71e780d, download = release MD5; GitHub tag v0.258 = remote main 523afd8e1b068ee35c7770d21852b553bf8e9ef5, read-back verified 36/36 blob SHAs).

## Boss Rush — SHIPPED as v0.259 Dec 12, 2026 (cache v71; GitHub tag v0.259 = 52538ba978c3382c070125b57722ab4bd6b9976b, read-back verified 40/40)

George's design, revised by him: the batch is the BOSS FIGHT ONLY, and it
exists only where the party has already farmed the boss. A Boss Rush panel
on the Emberwood map lists every cleared single-boss mission (normals,
elites, Frostbound, the Foundry; the Fourfold gauntlet is excluded) with a
trial verdict. The trial fights the boss 20 times headlessly with the
rush playbook and the player's exact party; the Run x5 / x10 / x25
buttons unlock only at 20/20 wins with at least 60% average party health,
and the verdict line names the mechanic when a boss refuses (e.g. "Frost
Breath downs heroes without Frost Resistance").

The playbook is the game's own auto policy plus mechanic answers:
Heavy Swing's target Defends; the Slag Brute's marked hero Defends;
Foundry target priority is Furnace Tender, then Furnace Cores, then
Pressure Valves, then the Colossus; a charging Vortex Pulse draws all
fire onto the beast; the dragon is a pure DPS race weathered by Frost
Resistance, exactly as in manual play. No potions. Party starts each run
at full health. A defeat stops the batch (normal revive in Emberwood);
everything already pooled is kept.

Loot pools across the batch into state.bossRushPool (saved with the
campaign; closing the app mid-sort loses nothing) and the results screen
shows run totals with Keep / Salvage per item plus Keep All / Salvage
All. Elite dragon kills bank their Legendary as a claim on the results
screen (state.bossRushLegendary) instead of interrupting the batch.
Batch totals live in state.bossRushSummary; all three fields are
validated by decodeCampaign (a forged pool item rejects the save).

Implementation: patch-boss-rush-core.py (Game.bossRushMissions,
bossRushFarm, bossRushTrial, bossRushStep, bossRushPlaybook, pool
keep/salvage, claimBossRushLegendary, decode validation) and
patch-boss-rush-ui.py (map panel with fingerprint-cached trials, stepped
runner with progress + Stop, results and claim screens). Tactical-format
parties rush through the game's existing tacticalAuto policy and are
judged by the same trial. Regression 526/526 (8 new tests; negative
controls bite: pool validation, the Defend rule, and Legendary banking
each fail exactly their own test when reverted). Chromium-verified end
to end: panel verdicts, a x5 Stoneback rush (5 runs, 5 pooled Rares),
and a salvage click persisting to the save. Pilot:
build-dock-pilot/Aethervale-v0259-pilot.html; evidence in
build-dock-pilot/rush-panel-1600.png and rush-results-1600.png, driver
boss-rush-check.mjs, fixtures via gen-rush-fixtures.cjs.

**Panel fix — SHIPPED as v0.260 Dec 12, 2026 (cache v72):** George's
live screenshot showed the panel at 1028px on a 1000px screen with
eleven farm rows, swallowing the footer and squeezing the map. The
panel is now a flex column capped at min(42vh, 470px) with the header
pinned and the rows scrolling inside (.boss-rush-rows); measured after:
panel 420px, footer 452px. Patch: patch-boss-rush-panel-fix.py.
Fixture law learned: decodeCampaign requires partyXp >=
20*(partyLevel-1) with hero xp === partyXp.

**Fourfold rush + dragon off-hands — SHIPPED as v0.261 Dec 12, 2026
(cache v73):** (1) The Fourfold Challenge joins Boss Rush on George's
tap: farm-gated on fourfoldWins, trialled like every other boss, and
each rush win yields exactly one random Fourfold weapon plus the
zone's 5% scalable Epic Legs roll; the manual mission's pendings are
consumed silently so batches never stop, and state.wins is not
inflated by gauntlet steps. Patch: patch-boss-rush-fourfold.py.
(2) Frostbound off-hands (George: "I cannot find a sorcerer off hand —
I meant for the dragon drop"): Frostbound Crystal Focus (Sorcerer)
and Frostbound Wind Knife (Rogue) join both dragon pickers — fixed
Epic forms on the normal picker, scalable Legendary forms on the
elite picker and the Boss Rush banked-claim screen; stats follow the
one-handed curve with class role budgets; the save validator accepts
the fixed forms by exact name/type and rejects forgeries. Patch:
patch-dragon-offhands.py. Regression 532/532; negative controls bite
(yield block and Legendary off-hand branch). Chromium-verified: a x5
Fourfold batch pooled Bow/Staff/Dagger/Greatsword/Staff (+315 gold,
+450 XP); the elite screen renders all nine cards. Pilot:
build-dock-pilot/Aethervale-v0261-pilot.html; evidence
rush-fourfold-results-1600.png, legendary-offhands-1600.png.
