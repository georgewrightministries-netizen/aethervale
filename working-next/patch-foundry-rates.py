#!/usr/bin/env python3
"""Foundry rate correction (George, 2026-12-12): scalable epics are 5%
everywhere; the ice-resistance items are the 25%.

1. campaignLoot: the Foundry Eternal Charm roll reverts .25 -> .05 (the
   zone-conditional is removed; every zone's scalable epic rolls .05).
2. campaignLoot: a Foundry final-boss kill additionally rolls .25 for an
   ice-resistance charm — a fresh copy of foundryRewards.ward (Tempered
   Ward) or .seal (Quicksteel Seal), pick() 50/50 — on top of the
   guaranteed Rare. Other zones never roll it; the rng is consumed only
   on Foundry kills, so no other zone's stream changes.
3. UI save validator: the iceWindup condition accepts the elite ice
   mission as well as the normal one (a reload mid-windup during an elite
   old-generation dragon fight no longer throws 'Invalid battle').

Anchored, counted edits; fails closed on any mismatch.
"""
import pathlib, sys

P = pathlib.Path(__file__).with_name('Aethervale-v0.246.html')
s = P.read_text(encoding='utf-8')

EDITS = [
    # 1+2. Loot rolls.
    (
        "const result=[regionalDrop(2)];if(rng()<(zone===foundryMission?.25:.05)){if(zone===iceMission)rng();const epic=scalableEpic(zone);if(epic)result.push(epic);}",
        "const result=[regionalDrop(2)];if(rng()<.05){if(zone===iceMission)rng();const epic=scalableEpic(zone);if(epic)result.push(epic);}if(zone===foundryMission&&rng()<.25){const reward=foundryRewards[pick(['ward','seal'],rng)];result.push({...reward,stats:{...reward.stats}});}",
    ),
    # 3. Elite windup save validation.
    (
        "(battle.iceWindup !== undefined && (battle.iceWindup !== true || campaign.mission !== Game.iceMission ||",
        "(battle.iceWindup !== undefined && (battle.iceWindup !== true || (campaign.mission !== Game.iceMission && campaign.mission !== Game.eliteIceMission) ||",
    ),
]

for old, new in EDITS:
    n = s.count(old)
    if n != 1:
        print(f'ANCHOR FAIL ({n}x): {old[:80]}...')
        sys.exit(1)
    s = s.replace(old, new)

P.write_text(s, encoding='utf-8')
print('patch-foundry-rates: applied', len(EDITS), 'edits')
