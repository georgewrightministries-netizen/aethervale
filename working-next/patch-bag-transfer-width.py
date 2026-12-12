#!/usr/bin/env python3
"""Bag transfer dropdown width (George, 2026-12-12, reviewing the
v0.257 pilot dialog: 'why is the choose a bag drop down as long as the
screen'). The bag dialog's destination select inherits the stylesheet's
full-width form-control rule, so it stretched the whole dialog (568px
in a 608px dialog) for options like 'Warrior · Warrior'. Scope it to a
content-proportionate width; the ID selector outranks the global rule.
Pre-existing presentation, not part of the Legendary changes; fixed in
the same pilot at George's flag.
"""
import pathlib, sys

P = pathlib.Path(__file__).with_name('Aethervale-v0.246.html')
s = P.read_text(encoding='utf-8')

OLD = ".loot-element-frame:has(>.scalable-epic-art,>.scalable-legendary-art){width:min(100%,9rem);margin-block:.5rem}"
NEW = OLD + "\n#bag-transfer-form select{width:min(100%,18rem)}"

n = s.count(OLD)
if n != 1:
    print(f'ANCHOR FAIL ({n}x)')
    sys.exit(1)
P.write_text(s.replace(OLD, NEW), encoding='utf-8')
print('patch-bag-transfer-width: applied')
