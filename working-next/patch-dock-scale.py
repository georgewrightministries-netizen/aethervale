#!/usr/bin/env python3
"""Dock scale pilot — Option B (working-next, unversioned).

Scope: presentation only, compact landscape battle dock. No combat numbers,
ability costs, enemy stats, or save code.

Idea (from the Ancient Beast study): stop hand-shrinking the dock part by part.
In compact landscape the dock's three rows (title, action grid, prompt) are
wrapped in .tactical-dock-scale, drawn ONCE at a reference size (100px tall:
18px title + 62px buttons + 16px prompt, 14px button labels, 11px sublabels)
and scaled as a single unit into the existing 78px band with one lever,
--dock-scale: .78. Slot placement (Attack 1, Potion 7, Defend 8, Wait 9,
Cancel 10, Auto 11) is untouched — the v0.251 grid-column rules still apply
inside the scaler. The title line, hidden in compact since v0.250, returns at
reference size. Outside compact landscape the wrapper is display:contents, so
desktop and portrait layouts are byte-for-byte the same behaviour as before.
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

# --- 1. Wrap the dock's three rows in the scaler (tacticalScreen only) ------
rep(
    '<section class="tactical-commands"><p class="tactical-command-title">',
    '<section class="tactical-commands"><div class="tactical-dock-scale"><p class="tactical-command-title">',
)
rep(
    "</p></section><details class=\"panel battle-log\">",
    "</p></div></section><details class=\"panel battle-log\">",
)

# --- 2. CSS: inert wrapper everywhere; the scale treatment only in compact --
css = """/* Dock scale pilot (unversioned working-next change, Option B): the compact
   landscape command dock is drawn once at a reference size inside
   .tactical-dock-scale and scaled as a single unit into the 78px band.
   One lever: --dock-scale. Outside compact landscape the wrapper is
   display:contents and changes nothing. */
.tactical-dock-scale{display:contents}
@media(orientation:landscape) and (max-height:500px) and (max-width:1100px){
.tactical-home .tactical-commands{display:block;position:relative;padding:0;overflow:hidden}
.tactical-home .tactical-dock-scale{--dock-scale:.78;position:absolute;left:0;top:0;width:calc(100%/var(--dock-scale));height:100px;padding:0 8px;display:grid;grid-template-rows:18px 62px 16px;gap:2px;transform:scale(var(--dock-scale));transform-origin:top left}
.tactical-home .tactical-dock-scale .tactical-command-title{display:block;font-size:14px;line-height:18px}
.tactical-home .tactical-dock-scale .tactical-buttons{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));grid-template-rows:minmax(0,1fr);gap:5px;width:100%;max-width:none;height:100%;overflow:hidden}
.tactical-home .tactical-dock-scale .tactical-buttons button{width:100%;height:100%;min-height:0;min-width:0;font-size:14px;padding:2px 3px}
.tactical-home .tactical-dock-scale .tactical-buttons button small{font-size:11px}
.tactical-home .tactical-dock-scale .tactical-prompt{font-size:12px;line-height:16px}
}
/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock"""
rep("/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock", css)

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
