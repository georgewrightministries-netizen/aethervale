# Aethervale v0.259 — Release Report

Cut 2026-12-12 from working-next (content = the Boss Rush pilot George
tested and approved the same day). Only difference from the working
copy: the menu-footer label v0.246 → v0.259 (single occurrence).
Save-format change is additive only: three optional Boss Rush fields,
validated when present; older saves load unchanged and no door progress
clear is needed.

## What this release changes

George asked for a way to run auto battles in batches — then revised
the design himself: the batch is the boss fight only, and bosses cannot
be beaten on strength alone because their mechanics must be answered.

- **Boss Rush.** Every cleared single-boss mission (normals, elites,
  Frostbound, the Foundry; the Fourfold gauntlet excluded) appears in a
  Boss Rush panel on the Emberwood map with Run ×5 / ×10 / ×25. Each
  run is the boss fight only, party at full health, no potions, with a
  progress view and a Stop button between runs. A defeat stops the
  batch with the normal Emberwood revive; pooled loot is kept.
- **The trial gate.** A boss unlocks only when a headless trial —
  20 simulated fights using the rush playbook with the player's exact
  party — wins 20/20 with at least 60% average party health. The panel
  shows the verdict and, for a refused boss, names the mechanic
  (e.g. "Frost Breath downs heroes without Frost Resistance").
- **The playbook.** The game's own auto policy plus mechanic answers:
  Heavy Swing's target Defends; the Slag Brute's marked hero Defends;
  Foundry target priority is Furnace Tender, then Furnace Cores, then
  Pressure Valves, then the Colossus; a charging Vortex Pulse draws
  all fire onto the beast; the dragon is a DPS race weathered by Frost
  Resistance, exactly as in manual play. Tactical-format parties rush
  through the existing tactical auto policy under the same trial.
- **Pooled loot.** Drops from every run pool into a results screen:
  batch totals, then every item with Keep / Salvage, plus Keep All /
  Salvage All. The pool (state.bossRushPool), the batch summary
  (state.bossRushSummary), and banked Elite Legendary choices
  (state.bossRushLegendary — claimed on the results screen instead of
  interrupting the batch) are saved with the campaign and validated
  by decodeCampaign; a forged pool item rejects the save.

## Verification

- Regression 526/526 on the working copy and on this release file
  (label-adjusted throwaway suite). 8 new Boss Rush tests; negative
  controls bite — removing the pool validation, the playbook's Defend
  rule, or the Legendary banking each fails exactly its own test.
- Chromium end-to-end: the panel shows Stoneback ready (20/20, 100%
  health) and Frostbound honestly refused (0/20 with the Frost Breath
  line); a ×5 Stoneback rush completed 5 runs and pooled 5 Rares; a
  salvage click persisted to the save. Evidence in build-dock-pilot
  (boss-rush-check.mjs, rush-panel-1600.png, rush-results-1600.png).

## Release identity

- File: Aethervale-v0.259.html — 18,293,872 bytes
- MD5: 6057207b784d0065fded55d71d65298d
- SHA-256: 1abe0028d3d8fbe2b83c9ca65cd5f080238491c1e99a7d6c1542657a841717c3
- Hosted cache: veyra-app-v71 · Rollback: v0.258
