#!/usr/bin/env python3
"""Elite Frostbound tactical fix (George, 2026-12-12, on live v0.254).

George, playing the new Elite route on PC: "The encounter backdrops have
all changed from ICE to something else. Also, on the PC you cannot tell
who has aggro or what the dragon is doing."

Root cause: patch-elite-frostbound.py never added eliteIceMission to the
tacticalProgression mission allowlist. With the elite mission missing,
tacticalEligible() is false, so tacticalStart() silently falls back to
the old-generation battle — whose renderer (battleScreen) has no threat
meter and no cast/intent display at all, and which computes its scenery
from `state.mission === iceMission`, so elite fights drew the Emberwood
backdrop under an "EMBERWOOD · ROUND 1" header. Both symptoms, one
missing list entry.

Fixes:
 1. tacticalProgression allowlist += eliteIceMission (the fix: elite
    fights now run in the tactical battle layer like every other Elite
    route — threat meters, cast warnings, ice scenery).
 2. battleScreen's `ice` flag also matches eliteIceMission, so if a
    battle ever falls back to the old-generation renderer in Elite
    Frostbound (e.g. a legacy hero without a class model), it still
    gets the ice location name and ice-N battlefield scene.
 3. Merchant/Inn "Resume Frostbound" button chains (label + zone value)
    accept the elite mission — once fix 1 makes the button render
    during elite runs, its fallthrough would otherwise have said
    "Resume Stoneback" and opened the wrong zone.
 4. The overworld map's route line shows the Frostbound scene names
    during an elite run too.

Anchored, count-verified, fail-closed, same style as the other patches.
"""
import pathlib

p = pathlib.Path(__file__).with_name('Aethervale-v0.246.html')
s = p.read_text(encoding='utf-8')
orig = len(s)


def rep(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, f'ANCHOR FAIL ({found} != {count}): {old[:80]}...'
    s = s.replace(old, new)


# --- 1. The tactical allowlist -------------------------------------------------
rep(
    "fourfoldMission,foundryMission,iceMission].includes(s.mission)",
    "fourfoldMission,foundryMission,iceMission,eliteIceMission].includes(s.mission)",
)

# --- 2. Old-gen renderer: ice scenery for elite fights too ---------------------
rep(
    "const ice = state.mission === Game.iceMission;",
    "const ice = state.mission === Game.iceMission || state.mission === Game.eliteIceMission;",
)

# --- 3. Resume Frostbound chains (Merchant + Inn headers, 2 copies each) -------
rep(
    "state.mission===Game.iceMission?'Resume Frostbound'",
    "[Game.iceMission,Game.eliteIceMission].includes(state.mission)?'Resume Frostbound'",
    count=2,
)
rep(
    "state.mission===Game.iceMission?Game.iceMission:state.mission===Game.foundryMission?Game.foundryMission:state.mission===Game.fourfoldMission?Game.fourfoldMission:",
    "[Game.iceMission,Game.eliteIceMission].includes(state.mission)?Game.iceMission:state.mission===Game.foundryMission?Game.foundryMission:state.mission===Game.fourfoldMission?Game.fourfoldMission:",
    count=2,
)

# --- 4. Overworld map route line ------------------------------------------------
rep(
    "const route = state.mission === Game.iceMission ? Game.iceScenes :",
    "const route = state.mission === Game.iceMission || state.mission === Game.eliteIceMission ? Game.iceScenes :",
)

p.write_text(s, encoding='utf-8')
print(f'patched OK, bytes: {orig} -> {len(s)}')
