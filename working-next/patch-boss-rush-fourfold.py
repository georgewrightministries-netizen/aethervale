#!/usr/bin/env python3
"""Fourfold gauntlet joins Boss Rush (George, Dec 12): the batch list
gains the Fourfold Challenge, farm-gated on fourfoldWins like the
engine's own cleared check. George's yield rule for the rush: each
gauntlet win gives one random Fourfold weapon, with the zone's 5%
chance at the scalable Epic (Legs). The manual claim pendings are
cleared, never shown mid-batch; the manual mission is untouched."""
import pathlib, sys

p = pathlib.Path('Aethervale-v0.246.html')
s = p.read_text(encoding='utf-8')
edits = []

def add(name, old, new, count=1):
    found = s.count(old)
    if found != count:
        print(f'ANCHOR FAIL {name}: found {found}, expected {count}')
        sys.exit(1)
    edits.append((name, old, new))

add('missions list',
    "const bossRushMissions = Object.keys(missions).filter(id => id !== fourfoldMission);",
    "const bossRushMissions = Object.keys(missions);")

add('farm gate',
    "    return (state.campaignClears ?? []).includes(mission) || (state.regionalBossClears ?? []).includes(mission);",
    "    return (state.campaignClears ?? []).includes(mission) || (state.regionalBossClears ?? []).includes(mission)\n"
    "      || (mission === fourfoldMission && (state.fourfoldWins ?? 0) > 0);")

add('no wins alignment for the gauntlet',
    "    state.wins += (4-missionStep(state)+5) % 5;",
    "    if (mission !== fourfoldMission) state.wins += (4-missionStep(state)+5) % 5;")

add('fourfold yield',
    "    if (victory) {\n"
    "      const pool = state.bossRushPool ??= [];",
    "    if (victory) {\n"
    "      if (mission === fourfoldMission) {\n"
    "        // George's rush rule: one random Fourfold weapon per win,\n"
    "        // plus the zone's 5% scalable Epic chance. The manual\n"
    "        // claim pendings are cleared, never shown mid-batch.\n"
    "        delete state.fourfoldWeaponPending;\n"
    "        delete state.fourfoldChoicePending;\n"
    "        state.loot = [];\n"
    "        const kinds = Object.keys(fourfoldWeapons);\n"
    "        state.loot.push(fourfoldWeapon(kinds[Math.floor(rng()*kinds.length)],fourfoldMinimumLevel));\n"
    "        if (rng() < .05) state.loot.push(scalableEpic(fourfoldMission));\n"
    "      }\n"
    "      const pool = state.bossRushPool ??= [];")

add('panel hint',
    "'Vortex Eye Beast':'The Vortex Pulse must be burned down before it fires.','Elite Vortex':'The Vortex Pulse must be burned down before it fires.'};",
    "'Vortex Eye Beast':'The Vortex Pulse must be burned down before it fires.','Elite Vortex':'The Vortex Pulse must be burned down before it fires.',"
    "'Fourfold Challenge':'All four bosses at once — Heavy Swing and the Vortex Pulse answered by the playbook.'};")

for name, old, new in edits:
    s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
print('boss-rush fourfold applied:', len(edits), 'edits')
