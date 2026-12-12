#!/usr/bin/env python3
"""Stop-button clearance fix (working-next, unversioned) — George 2026-12-12,
from his phone in the live v0.253: 'The stop auto button is mashing into
the next button.' His screenshot shows the top-band Stop Auto Battle button
running UNDER the Menu button (label clipped). On his device the button
renders wider than in the desktop harness (font rendering/scaling), and
the top scaler's 115px reference right padding (86px painted) left only
~7px of clearance to Menu's left edge — not enough.

Fix (presentation only):
1. Label shortened to 'Stop Auto' — the same words as the dock's button.
2. The top scaler's right padding grows 115px -> 150px reference, so the
   rail's right edge sits ~112px (painted) from the screen edge, clear of
   the Menu button (~80px offset) with real margin at any font scale.
3. The button's min-width drops 150px -> 118px reference to suit the
   shorter label.
"""
import pathlib, sys

p = pathlib.Path(__file__).with_name("Aethervale-v0.246.html")
s = p.read_text(encoding="utf-8")
orig = s

def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f"ANCHOR FAIL ({n} != {count}): {old[:120]}...")
    s = s.replace(old, new)

rep(
    'id="top-stop-button" class="primary" data-command="auto">Stop Auto Battle</button>',
    'id="top-stop-button" class="primary" data-command="auto">Stop Auto</button>',
)
rep("padding:4px 115px 4px 11px", "padding:4px 150px 4px 11px")
rep(
    "#top-stop-button{grid-area:rail;display:block;height:48px;align-self:start;margin-top:4px;min-width:150px;",
    "#top-stop-button{grid-area:rail;display:block;height:48px;align-self:start;margin-top:4px;min-width:118px;",
)

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
