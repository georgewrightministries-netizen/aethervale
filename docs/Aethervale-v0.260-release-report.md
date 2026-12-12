# Aethervale v0.260 — Release Report

Cut 2026-12-12 from working-next (content = the Boss Rush panel fix
George approved the same day). Only difference from the working copy:
the menu-footer label v0.246 → v0.260 (single occurrence). No
save-format change.

## What this release changes

Minutes after the v0.259 mount, George opened the hosted game with his
real level-33 save and sent a screenshot: with eleven farm missions
listed, the Boss Rush panel grew past the bottom of the screen and
distorted the overworld layout around it. The panel sat unbounded in
the map's footer flex row, so its height was whatever the longest
boss list demanded.

- **The panel is bounded.** It is now a flex column capped at
  min(42vh, 470px). The "Boss Rush" header and the pooled-loot notice
  stay pinned; the mission rows live in a `.boss-rush-rows` region
  that scrolls inside the panel. Measured on a level-33 all-clears
  state at a 1000px-tall viewport: panel 1028px → 420px, footer
  1060px → 452px, with 1090px of boss rows scrolling in a 320px
  window — the full Emberwood map, left rail included, is visible
  again (build-dock-pilot/panel-fix-check.mjs,
  rush-panel-fixed-1600.png).

## Verification

- Regression 526/526 on the working copy and on this release file
  (label-adjusted throwaway suite).
- Chromium geometry check, pre-fix pilot vs this build, same fixture
  and viewport: the numbers above. Fixture law recorded in the check:
  decodeCampaign requires partyXp at or above the current level's
  floor (20 × (partyLevel − 1)) with every hero's xp equal to it.

## Release identity

- File: Aethervale-v0.260.html — 18,294,189 bytes
- MD5: 86224b114414d83755a1255a72c22fd1
- SHA-256: 77bb82b7a104578800a9786c59b208a3c771472dc6eac81f0fce83ecc8f20d11
- Hosted cache: veyra-app-v72 · Rollback: v0.259
