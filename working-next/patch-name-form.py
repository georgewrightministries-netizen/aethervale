#!/usr/bin/env python3
"""Name-form width fix (working-next, unversioned) — queued by George
2026-12-12: the 'Name your recruit' panel stretches across the screen.

Scope: presentation only. No game logic or save code.

#hero-name-form has no width cap of its own, so as a standalone view (the
recruit naming flow renders it as the whole screen) it stretches edge to
edge on wide screens. Fix: cap it at 420px and center it. The party
workbench usage is explicitly restored to full width — its existing
flex-basis:100% behaviour is not disturbed.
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

css = """/* Name-form width fix (unversioned working-next change, queued by George
   2026-12-12): the standalone Name your recruit / Rename Hero form is capped
   and centered instead of stretching across wide screens. The party
   workbench usage keeps its full-width behaviour. */
#hero-name-form{max-width:420px;margin-inline:auto}
.party-workbench #hero-name-form{max-width:none;margin-inline:0}
/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock"""
rep("/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock", css)

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
