# Aethervale working-next (based on v0.246, 2026-11-30)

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
- Elite Frostbound + Foundry charm rate (2026-12-12, George: 'up the drop rate of the frost trinkets in the forge to 25%' + 'build an elite version of the dragon that drops legendary weapons that are scalable'; design approved with 'Proceed'): patch-elite-frostbound.py. (1) Foundry final-boss scalable-epic roll 5% -> 25% (zone-conditional; the Foundry Eternal Charm is the forge's trinket — every other zone keeps 5%). (2) New mission elite-frostbound ('Elite Frostbound'), the game's own Elite pattern: eliteRegions mapping to Frostbound, unlocked by the Normal campaign clear (campaignClears — regionalBossClears can never hold Frostbound, its save validator restricts it to the four regional ids), offered as the Elite route on the Frostbound zone screen. Route scaling: regulars HP x1.3 / ATK +8 / DEF +2; Juvenile and Adult dragons HP x1.2 / ATK x1.25 / DEF same — Adult Ice Dragon 4920/108/24, Frost Breath + Glacial Aegis unchanged; Frost Resistance applies. (3) Elite dragon drop: one scalable Legendary weapon guaranteed per kill (adaptive like the Eternal, class form of the wearer, stats scale to wearer level) at x1.25 weapon power/defense over the Epic curve (rarity ladder 200 vs 160) with the Legendary role-stat row; rides the scalableEpic fields + scalableLegendary flag, validScalableEpic extended — no save-format change. The tactical battle layer builds enemies from stonebackLesson's formation table, NOT the old-gen builder — both patched (browser check caught the tactical path running at Normal 4100 HP before the formation fix). Frostbound's zone screen also predated the difficulty toggle (hardcoded 'Normal route', no zoneModeMarkup) — now matches the other zone screens. Regression 508/508 (6 new checks; one superseded assertion updated: the fresh-campaign Frostbound shell test pinned the old Normal-only design — the toggle now renders there, Elite disabled pre-clear). Chromium-verified end to end: toggle renders, Elite accept saves mission elite-frostbound, battle shows 4920/4920 HP (elite-check.mjs; elite-zone-915.png / elite-dragon-915.png in ../build-dock-pilot/). Unversioned on top of v0.253 + the stop-label fix; awaiting George's device check — v0.254 will carry all three.
- v0.254 CUT + APPROVED 2026-12-12: stop-label fix + Foundry charm 25% + Elite Frostbound (see the Elite Frostbound entry above). Release file in ../build-v0254/ (18,271,502 bytes, MD5 19771408f3155395c8c9606226ea0b16, SHA-256 39d5b0d14d6f178c2914b66bfe2d267d029170dbf1e9a42f25a37e2457d50d27); regression 508/508 on working copy and on the release file (label assertion pointed at v0.254). George device-tested the pilot (byte-identical to the working copy) and approved; mount directed the same day.
