#!/usr/bin/env python3
"""Frame fit for scalable art (George, 2026-12-12, on the v0.257 pilot):
the blizzard frame (.loot-element-frame, up to 12rem wide) wrapped the
9rem scalable art left-aligned, leaving a dead frost strip on the right.
The fixed ice weapons avoid this because .ice-gear-art is in the frame's
fill rule and the frame shrinks to 9rem around it via :has(). The
scalable art classes were never added to either rule — they only became
visible inside a frame when the Legendary fix gave scalables the
blizzard frame. Mirror the established pattern exactly.
"""
import pathlib, sys

P = pathlib.Path(__file__).with_name('Aethervale-v0.246.html')
s = P.read_text(encoding='utf-8')

OLD = ".loot-element-frame:has(>.ice-gear-art,>.foundry-accessory-art){width:min(100%,9rem);margin-block:.5rem}"
NEW = (OLD + "\n"
       ".loot-element-frame>.scalable-epic-art,.loot-element-frame>.scalable-legendary-art{width:100%;max-width:none;margin:0;border-radius:5px}\n"
       ".loot-element-frame:has(>.scalable-epic-art,>.scalable-legendary-art){width:min(100%,9rem);margin-block:.5rem}")

n = s.count(OLD)
if n != 1:
    print(f'ANCHOR FAIL ({n}x)')
    sys.exit(1)
P.write_text(s.replace(OLD, NEW), encoding='utf-8')
print('patch-legendary-frame-fit: applied')
