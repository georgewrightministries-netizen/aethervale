# Aethervale v0.255 — Release Report

Cut 2026-12-12 from working-next (content = the combined fix pilot George
tested and approved the same day). Only difference from the working copy:
the menu-footer label v0.246 → v0.255 (single occurrence). This is a fix
release for two defects George found in v0.254 on his PC; no content,
combat numbers, or save changes.

## Defect 1 — Elite Frostbound fought in the wrong battle system

George, on live v0.254: "The encounter backdrops have all changed from
ICE to something else. Also, on the PC you cannot tell who has aggro or
what the dragon is doing." Root cause: the v0.254 build never added the
new elite-frostbound mission to the tacticalProgression allowlist, so
elite fights silently fell back to the old-generation battle — whose
renderer has no threat meter and no cast/intent display, and which keys
its scenery off the normal mission only, drawing the Emberwood backdrop
under an "EMBERWOOD · ROUND 1" header. Enemy stats and loot were never
affected (both loot and the old-gen stat builder were correct).

Fix (patch-elite-tactical-fix.py):
- tacticalProgression allowlist += eliteIceMission — elite fights now
  run in the tactical battle layer like every other Elite route:
  ice scenery, AGGRO readouts, cast warnings.
- The old-generation renderer's ice flag also matches the elite
  mission, so any fallback battle still gets the ice location/scene.
- Merchant/Inn "Resume Frostbound" chains accept the elite mission
  (they would otherwise have woken up pointing at Stoneback), and the
  overworld map route line shows Frostbound scenes on elite runs.

## Defect 2 — Stop Auto floats on the PC

George: "We need to address the cancel auto battle feature on the PC as
well. Those buttons float all over the place." Measured before fixing
(auto-float-check.mjs, 1600×900): in the tactical screen at desktop
size the dock's Stop Auto took 4 distinct positions in 10 samples while
auto played (x 635→969→467, y 820→786). Outside the compact-landscape
media query the dock scaler is display:contents, so the buttons form a
wrapping natural-width row whose contents change with every acting
hero. The compact phone layout was already stable.

Fix (patch-auto-stop-desktop.py):
- The tactical top-band Stop Auto button now renders at all sizes,
  pinned absolute at top:6px / right:150px in the top band, clear of
  the Menu zone. The compact rail rule gained position resets, so the
  phone geometry is unchanged (Menu gap still a constant 32.8px at
  every size, font-zoom stress included).
- At non-compact sizes the tactical dock's own auto button hides while
  auto runs (its box is preserved) — one pinned stop target.
- The old-generation battle screen gets a pinned Stop Auto Battle
  button (position:fixed, bottom-right, 240×52 — the v0.245 bar
  button's geometry without the bar), shown only while auto runs; its
  in-row auto buttons hide while auto runs.

## Verification

- Canonical suite on the working copy: **511/511** (508 prior + 3 new:
  a real tactical elite battle with the 4920/108/24 dragon and threat
  table; the fallback battle keeping data-scene ice-4 and the ICE
  DRAGON LAIR header; the pinned-stop CSS and the battle stop rendering
  only while auto runs).
- Release file: 511/511 with a throwaway suite copy whose label
  assertion points at v0.255 (the canonical regression.cjs is
  unchanged).
- Chromium harness (evidence in ../build-dock-pilot/):
  elite-tactical-check.mjs — elite dragon fight renders the tactical
  screen ("ICE DRAGON LAIR · ROUND 1 · 0 potions", AGGRO readout on
  the dragon card, 4920 HP). auto-float-check.mjs — after the fix,
  both pinned stop buttons hold one single position across all samples
  while auto plays, at desktop and compact sizes.
  auto-stop-click-check.mjs — clicking either pinned button stops auto
  in both renderers. gap-check / auto-check compact suites still pass.
- George tested the combined pilot file (SHA-256
  ff77ef875e4ced599da8afc8bc9afeb96c083d4a5fe8689ffbff478ea1052483)
  and approved it 2026-12-12 ("go ahead and ship").

## Release file

- Path: build-v0255/Aethervale-v0.255.html
- Size: 18,272,669 bytes
- MD5: fd15d1711c0ceb2a6db62b53af193a84
- SHA-256: 3818f08f1c3911e43f16b18827b2a5a4304d041a39a84c15d56df36efe42a1c9
- Save format unchanged (key aethervale-v0.001). Rollback: v0.254.
