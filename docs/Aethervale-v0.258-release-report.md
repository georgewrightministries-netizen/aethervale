# Aethervale v0.258 — Release Report

Cut 2026-12-12 from working-next (content = the adaptive shield pairing
+ Legendary Warrior forms pilot George tested and approved the same
day). Only difference from the working copy: the menu-footer label
v0.246 → v0.258 (single occurrence). No save-format change — the
pairing is computed from gear the hero already wears, and the new
choice forms validate through the existing scalable reconstruction.

## What this release changes

George claimed the adaptive Legendary from the new choice screen,
handed it to his Warrior, and it resolved as a two-hander — the equip
rules moved his shield into his personal bag to make room. The adaptive
took each class's canonical weapon form (Warrior = the two-handed
greatsword) and had no shield-awareness; the Warrior is the one class
with a second established build, the Bulwark sword-and-shield pair the
fixed Frostbound picker has offered since v0.249.

- **The adaptive pairs with a shield.** scalableWeaponType now resolves
  an adaptive weapon as one-handed for a Warrior whose Off Hand holds a
  shield; stats follow dynamically (at level 32 the Legendary reads
  power 68 paired, 135 unpaired). conflict() exempts a shield equip
  onto an adaptive-holding Warrior — the reverse order already works
  through the flip — and the gear-transfer guard judges the resulting
  gear instead of the current gear, so hero-to-hero transfers pair too.
  Removing the shield restores the two-hander. The Eternal pairs
  identically (same item family); non-shield off hands and all other
  classes are untouched. A paired Warrior also draws the shield-Warrior
  role package (threat 9 / taunt 16) from the adaptive. George's
  already-claimed Legendary is repaired in place — no re-kill, no save
  migration.
- **Warrior forms on the Elite choice.** The choice screen gains the
  Legendary Frostbound Bulwark Blade (one-handed) and the Legendary
  Frostbound Bulwark Shield, mirroring the fixed picker's three Warrior
  forms. scalableLegendary learned both (a form parameter; the shield
  name branches on kind), the save validator reconstructs them from the
  item's type, and the scalable art lookup gives them the Warrior blade
  and shield art instead of the greatsword / Paladin shield art.

## Verification

- Regression 518/518 on the working copy and on the release file
  (label-adjusted suite; only the version-label assertion differs).
  Three pre-existing tests were updated for the intended behavior
  change, each with its reason recorded in the suite: the role-package
  expectation for a shield-carrying Warrior, the equip-conflict test
  (now asserts the pairing, with a plain two-hander still conflicting),
  and the ×1.25 curve test (paired values asserted, then unpaired with
  the shield removed).
- Negative controls: reverting the type flip fails 4 tests; removing
  the factory's blade branch fails the forms test.
- Chromium-verified: the choice screen renders all eight forms with
  the correct art and orange names; a level-32 shield-carrying
  Warrior's bag dialog prices the adaptive at 68 power and moves only
  his sword to the bag on equip.

## Release identity

- File: Aethervale-v0.258.html — 18,278,179 bytes
- MD5: 4314001570fa319777169ee86cd21247
- SHA-256: fc2e8cd5c06394b1f06a89d760cee07ed176e67d92bb062cd233c2f6b9a75feb

## Mount

Mounted 2026-12-12 on George's "mount it" (cache veyra-app-v70).
Live MD5s verified after deploy: hosted d385ee58592039260de42848b6f33be3,
guest 55e4e4243e431830aa745ab6f71e780d, download = the release MD5.
Rollback: v0.257.
