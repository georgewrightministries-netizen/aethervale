# Aethervale v0.256 — Release Report

Cut 2026-12-12 from working-next (content = the Foundry rate correction
pilot George tested and approved the same day). Only difference from the
working copy: the menu-footer label v0.246 → v0.256 (single occurrence).
No save-format change.

## What this release corrects

George's 2026-12-12 ruling: "The scalable epics are 5%. The ice
resistant items are the 25%." His original request ("up the drop rate
of the frost trinkets in the forge to 25%") meant the Frost-Resistance
charms; v0.254 shipped Bobby's misreading of it (the Foundry Eternal
Charm's scalable roll raised to 25%). v0.256 restores his intent:

- **Foundry Eternal Charm roll 25% → 5%.** The zone conditional in
  campaignLoot is removed; every zone's scalable epic rolls 5%.
- **Ice-resistance charms drop at 25%.** A Forge Colossus kill now
  additionally rolls 25% for a Tempered Ward or Quicksteel Seal (50/50,
  a fresh copy of the foundryRewards template) on top of the guaranteed
  Rare. The one-time "choose one" Foundry completion reward is
  unchanged — the drop is a second, farmable route to Frost Resistance,
  so more than one hero can carry it into the dragon fight. The roll
  consumes rng only on Foundry kills; no other zone's loot stream
  changes.
- **Save-file import fix (rider).** decodeCampaign's iceWindup
  condition also accepts the elite ice mission — a campaign file
  exported mid-windup during an elite dragon fight no longer throws
  'Invalid battle' on import. (Scope, traced during the build: this
  validator serves file import only; in-game reload never passed
  through it.)

Patch: patch-foundry-rates.py (2 anchored edits).

## Verification

- Canonical suite on the working copy: **513/513** (511 prior; the
  v0.254 charm-rate test rewritten to the 5% rate; +1 resistance-drop
  test; +1 elite-windup export/import round-trip test).
- Statistical checks inside the suite (20,000 runs each): charm rate
  inside 4–6%; resistance-drop rate inside 24–26% with both charms
  dropping ~50/50; a dropped charm passes foundryAccessoryKey (the
  Frost Resistance gate) and mutating a drop cannot corrupt the reward
  template.
- Negative control: the elite-windup import test FAILS against a copy
  with the validator edit reverted — the check bites.
- Release file: 513/513 with a throwaway suite copy whose label
  assertion points at v0.256 (the canonical regression.cjs is
  unchanged).

## Release file

- Path: build-v0256/Aethervale-v0.256.html
- Size: 18,272,830 bytes
- MD5: d1388eb788c524c06134e752381cb6ce
- SHA-256: 5745f04cc3625cb01a900e0cde044c023c447e2b241eb9fa82609f22bf1566c9
- Save format unchanged (key aethervale-v0.001). Rollback: v0.255.

## Mount

Mounted to Veyra 2026-12-12 (cache veyra-app-v67 → v68). Hosted-copy
build inverse proofs OK (hosted MD5 96d74331b109f563872cc2d7257573b1,
guest MD5 78bd4992079cec93cdfb99e27f64fb29). Live MD5s verified after
deploy: hosted /games/aethervale/ = 96d74331b109f563872cc2d7257573b1,
guest /play/aethervale/ = 78bd4992079cec93cdfb99e27f64fb29, download =
d1388eb788c524c06134e752381cb6ce (the release MD5).
