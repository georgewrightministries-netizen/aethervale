# Aethervale v0.261 — release report

Shipped Dec 12, 2026 on George's "Mount it all as v0.261".
Live baseline before: v0.260 (cache veyra-app-v72). Rollback: v0.260.

## Contents

1. **Fourfold Challenge joins Boss Rush** (George's design): the
   gauntlet is farm-gated on fourfoldWins, trialled like every other
   boss (20 sims, 20/20 + >=60% average HP to open), and each rush win
   pays out by George's rule — exactly one random Fourfold weapon,
   plus the zone's 5% roll for the scalable Epic Legs. The manual
   Fourfold mission, its choice claim, and its 12% drop rolls are
   untouched; a rush win consumes the engine's pendings silently so
   the batch never stops for a claim screen. state.wins is not
   inflated by gauntlet steps (the engine tracks fourfoldWins).
2. **Frostbound off-hands for the Sorcerer and the Rogue** (George's
   find: "no paladin weapons at the dragon" led to the party rule;
   then "I cannot find a sorcerer off hand — I meant for the dragon
   drop"): Frostbound Crystal Focus (Sorcerer, focus) and Frostbound
   Wind Knife (Rogue, light weapon) join both dragon pickers — fixed
   Epic forms on the normal dragon, scalable Legendary forms on the
   Elite picker and the Boss Rush banked-claim screen. Stats follow
   the one-handed curve (L33: fixed 56 power, Legendary 70) with
   class role budgets (+2 Mana/round focus, +2 Energy/round knife).
   The save validator accepts the fixed forms by exact name/type and
   rejects forgeries (a focus filed as a Main Hand fails
   validScalableEpic; a renamed fixed piece fails save import).

## Verification

- Regression 532/532 on the working copy and on this release file
  (label-adjusted throwaway suite, footer assertion only).
- Negative controls bite: removing the Fourfold yield block fails the
  Fourfold step test (528/529); removing the Legendary off-hand
  factory branch fails both off-hand tests (530/532).
- Chromium end-to-end: the Fourfold panel row reads "Trial: 20/20 ·
  100% health — Boss Rush ready"; a live x5 batch pooled Bow, Staff,
  Dagger, Greatsword, Staff (+315 gold, +450 XP). The Elite choice
  screen renders all nine cards incl. "Legendary Frostbound Crystal
  Focus / Claim Sorcerer focus" and "Legendary Frostbound Wind Knife
  / Claim Rogue knife" with blizzard frames and class art.
- A bare-gear level-33 party honestly fails the Fourfold trial (0/20).

## Release file

Aethervale-v0.261.html — 18,296,620 bytes
MD5 48fcdae004db6c11b7c733709ecbed2e
SHA-256 5c850491d42abe0f0db84b472a0423bf90116229a6426994e2f9751d292d5071

Mounted as cache veyra-app-v73. No save-format change (the Boss Rush
fields shipped in v0.259; the off-hand items validate through the
existing item paths). No door progress clear.
