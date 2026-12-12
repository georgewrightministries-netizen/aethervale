#!/usr/bin/env python3
"""Top-band scale pilot (working-next, unversioned) — companion to the dock
scale pilot (patch-dock-scale.py), same Option B pattern.

Scope: presentation only, compact landscape battle top band. No combat
numbers, ability costs, enemy stats, or save code.

The tactical top band (heading, turn-order chips, cast strip) is wrapped in
.tactical-top-scale, drawn ONCE at a reference size (88px tall: 30px heading
+ 24px order row + 20px cast strip, 22px title, 14px chips) and scaled as a
single unit into the existing 66px band with one lever, --top-scale: .75.
The reference right padding (115px) preserves today's clearance for the
floating Menu button. Outside compact landscape the wrapper is
display:contents and changes nothing.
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

# --- 1. Wrap the top band's three rows in the scaler (tacticalScreen only) ---
rep(
    '<header class="tactical-top">',
    '<header class="tactical-top"><div class="tactical-top-scale">',
)
rep(
    "${castStrip}</header>",
    "${castStrip}</div></header>",
)

# --- 2. CSS: inert wrapper everywhere; the scale treatment only in compact --
css = """/* Top-band scale pilot (unversioned working-next change): the compact
   landscape battle top band is drawn once at a reference size inside
   .tactical-top-scale and scaled as a single unit into the 66px band.
   One lever: --top-scale. Outside compact landscape the wrapper is
   display:contents and changes nothing. */
.tactical-top-scale{display:contents}
@media(orientation:landscape) and (max-height:500px) and (max-width:1100px){
.tactical-home .tactical-top{position:relative;padding:0}
.tactical-home .tactical-top-scale{--top-scale:.75;position:absolute;left:0;top:0;width:calc(100%/var(--top-scale));height:88px;padding:4px 115px 4px 11px;display:flex;flex-direction:column;gap:3px;transform:scale(var(--top-scale));transform-origin:top left}
.tactical-home .tactical-top-scale .battle-heading{gap:10px;min-height:30px;align-items:center}
.tactical-home .tactical-top-scale .battle-heading .notice{font-size:13px;margin:0}
.tactical-home .tactical-top-scale .battle-heading h1{font-size:22px}
.tactical-home .tactical-top-scale .tactical-order{font-size:14px;padding:2px 0;gap:6px}
.tactical-home .tactical-top-scale .tactical-order span{padding:3px 8px}
.tactical-home .tactical-top-scale .tactical-cast-strip{font-size:14px;line-height:20px;max-height:20px;overflow:hidden}
.tactical-home .tactical-top-scale .tactical-cast-strip.has-cast{font-size:15px;line-height:20px;padding:0 8px}
}
/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock"""
rep("/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock", css)

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
