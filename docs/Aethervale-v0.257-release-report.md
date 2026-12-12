# Aethervale v0.257 — Release Report

Cut 2026-12-12 from working-next (content = the Legendary presentation
+ elite choice pilot George tested and approved the same day, including
his two pilot catches: the frame fit and the transfer dropdown width).
Only difference from the working copy: the menu-footer label
v0.246 → v0.257 (single occurrence). No save-format change — the new
state flag is set only by elite victories and cleared by its claim.

## What this release changes

George beat the Elite dragon on live v0.256 and reported the drop was
wrong four ways: the name read "Legendary Legendary Frostbound Weapon,"
it was purple instead of orange, his Mage got the Warrior's sword art,
and there was no weapon-style choice. All four were presentation/delivery
defects in the Legendary tier; stats, loot math, and saves were correct
(weapon power 135 = exactly 1.25 × the Epic's 108).

- **Doubled name fixed at the display layer.** itemName now skips the
  rarity prefix when the item's name already starts with it (the
  Legendary factory bakes "Legendary " into its names; the Eternal does
  not bake "Epic"). The item already sitting in George's bag renders
  correctly — no factory rename, no save migration. A regression test
  had even pinned a synthetic "Rare Rare Hood" doubling; corrected.
- **Legendary scalables are orange.** The scalable-epic name/border
  treatment was rarity-blind and overrode rarity-legendary everywhere.
  Presentation classes are now rarity-aware: Legendary scalables get a
  mirrored orange treatment (scalable-legendary-name / -border / -art,
  same breathing glow); Epic scalables keep the purple.
- **Blizzard frame for Frostbound scalables.** itemFrameEffect only
  returned 'blizzard' for items carrying iceClass, which the scalables
  never have. Frostbound scalables (Eternal and Legendary, adaptive and
  class forms) now get the frame.
- **Class-true art in hero contexts.** gearItemArt/framedGearItemArt
  take an optional hero; an adaptive Frostbound weapon shows the viewing
  hero's class art in the comparison, gear preview, and loadout tiles
  (George's Mage gets the ice staff). Hero-less contexts (shared bag
  grids) keep the warrior sword as the neutral face. This also repairs
  the regular dragon's Eternal, which is the same adaptive form.
- **The Elite dragon offers a choice.** The guaranteed Legendary no
  longer drops into loot as the generic adaptive. The victory sets
  state.iceLegendaryPending; a choice screen mirroring the first-clear
  ice picker offers one Legendary form per party class, the Paladin
  shield, or the adaptive form. claimIceLegendary mirrors
  claimIceReward; pendingReward and the save-file validator learned the
  flag (a choice filed under the wrong mission rejects as an invalid
  save). George's already-dropped adaptive Legendary is untouched.
- **Frame fit (George's pilot catch).** The blizzard frame (up to 12rem)
  wrapped the 9rem scalable art left-aligned, leaving a dead frost
  strip. Following the fixed ice weapons' established pattern, the
  scalable art now fills its frame and the frame shrinks to 9rem via
  :has() — measured 144px frame / 138px art, 3px gaps, and pixel-identical
  geometry to a fixed Ice Scholar Staff in the same dialog.
- **Transfer dropdown width (George's pilot catch).** The bag dialog's
  "Choose a bag" select inherited the stylesheet's full-width form rule
  (568px in a 608px dialog). Scoped to min(100%, 18rem) — 288px.

## Verification

- Regression 516/516 on the working copy and on the release file
  (label-adjusted suite; only the version-label assertion differs).
  New/updated tests: the elite drop test rewritten for the choice flow
  (loot is Rare-only, the pending flag holds the mission open, claim by
  class form validates and completes the mission); a presentation test
  (single rarity in the rendered name, legendary classes, Mage staff
  art, blizzard canvas, CSS presence); an export→import round-trip for
  the pending choice; a tampered-mission import rejection.
- Negative controls: reverting the itemName fix fails the presentation
  test (and the corrected sort test); reverting the victory flag fails
  both elite-choice tests; reverting the validator condition fails
  exactly the tamper test.
- Chromium-verified end to end (legendary-check.mjs, frame-compare.mjs):
  the choice screen renders all six forms with orange titles and
  blizzard frames; the Mage's bag dialog shows the single-name orange
  title, the staff art, and the fitted frame.

## Release identity

- File: Aethervale-v0.257.html — 18,276,856 bytes
- MD5: a617c7069e96aac8befdf02d099ee680
- SHA-256: 82d1ac75c94515cfd8769e1855bf0f8c3225801895f9d591809acfa9fe253dc5

## Mount

Mounted 2026-12-12 on George's "looks good. Go ahead an mount with
this fix" (cache veyra-app-v69). Live MD5s verified after deploy:
hosted 07590def9b959ee37008b755f8741ada, guest
5de38ba1d4be8437862e4a5ab096f1b2, download = the release MD5.
Rollback: v0.256.
