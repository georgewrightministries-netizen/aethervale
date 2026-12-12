#!/usr/bin/env python3
"""Aethervale working-copy patch: two artwork lookup fixes (2026-12-01, George's playtest reports).
1. Adult Ice Dragon portrait: the battle portrait table (enemyPortrait) has the Hatchling and
   Juvenile but no 'Adult Ice Dragon' entry, so the tactical battle screen falls back to the
   Goblin Brute portrait. Add the entry pointing at the existing 'ice-dragon' art.
2. Frostbound reward picker: iceRewardScreen builds the art class as kind.toLowerCase(),
   producing 'ice-weapon-cleric', which does not exist. gearItemArt maps Cleric -> 'mage';
   apply the same mapping in the picker so the Frostbound Aether Staff shows the staff art.
Each replacement must occur exactly once; fails closed otherwise."""
import sys
path = 'Aethervale-v0.246.html'
src = open(path, encoding='utf8').read()
fixes = [
  ("'Juvenile Ice Dragon':'ice-juvenile',",
   "'Juvenile Ice Dragon':'ice-juvenile','Adult Ice Dragon':'ice-dragon',"),
  ("(kind === 'PaladinShield' ? 'paladin-shield' : kind.toLowerCase())",
   "(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())"),
]
for old, new in fixes:
    n = src.count(old)
    if n != 1:
        print(f'FAIL: anchor occurs {n} times (expected 1): {old[:60]}'); sys.exit(1)
    src = src.replace(old, new)
open(path, 'w', encoding='utf8').write(src)
print('patched OK:', len(src.encode('utf8')), 'bytes')
