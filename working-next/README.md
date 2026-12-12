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
