#!/usr/bin/env python3
"""Auto-stop relocation (working-next, unversioned) — George 2026-12-12:
'the stop autopilot button wrecks everything. Can you add it to the top
band or something?'

Scope: presentation only. No combat numbers or save code.

The wreck: since v0.245 a fixed full-width bar (#auto-stop-dock) appears at
the viewport bottom while auto battle runs, and main#game shrinks by 64px
to make room — the whole battle screen resizes when auto starts and stops,
and the dock's own Stop Auto button is hidden for the duration.

Fix:
1. The fixed bar never appears again (its display rule is removed) and the
   64px shrink rule is removed — the screen never resizes for auto battle.
2. The dock's own Stop Auto button is no longer hidden while auto runs;
   in the fixed-geometry dock (v0.251/v0.252) it is a stable target again.
3. George's ask: a Stop Auto Battle button in the TOP BAND — in compact
   landscape it rides the top scaler as a right rail spanning the band's
   full height (a ~112x60px painted target), rendered only while auto
   runs, carrying data-command="auto" so the existing delegated handler
   toggles auto battle. Outside compact it stays hidden; the dock's own
   Stop Auto serves there.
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

# --- 1. Template: Stop Auto Battle button in the top band while auto runs ---
rep(
    "${castStrip}</div></header>",
    "${castStrip}${autoBattle?'<button type=\"button\" id=\"top-stop-button\" class=\"primary\" data-command=\"auto\">Stop Auto Battle</button>':''}</div></header>",
)

# --- 2. Remove the wreck: fixed bar display rule, the 64px shrink, and the
#        rule hiding the dock's own Stop Auto button while auto runs --------
rep("body:has(.battle-home[data-auto-running]) #auto-stop-dock{display:flex}", "")
rep("body:has(.battle-home[data-auto-running])>main#game{height:calc(100dvh - 64px - env(safe-area-inset-bottom,0px))}", "")
rep('.battle-home[data-auto-running] .combat-buttons button[data-command="auto"]{visibility:hidden;pointer-events:none}', "")

# --- 3. Top scaler becomes a grid with a right rail for the stop button -----
rep(
    "display:flex;flex-direction:column;gap:3px;transform:scale(var(--top-scale))",
    'display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:30px 24px 20px;grid-template-areas:"heading rail" "order rail" "strip rail";column-gap:10px;row-gap:3px;transform:scale(var(--top-scale))',
)

# --- 4. New CSS: the button is compact-landscape only -----------------------
css = """/* Auto-stop relocation (unversioned working-next change, George 2026-12-12):
   the v0.245 fixed bottom bar and its 64px layout shrink are gone; while auto
   battle runs, a Stop Auto Battle button rides the top band as a right rail
   (compact landscape only — elsewhere the dock's own Stop Auto serves). */
#top-stop-button{display:none}
@media(orientation:landscape) and (max-height:500px) and (max-width:1100px){
.tactical-home .tactical-top-scale .battle-heading{grid-area:heading;min-width:0}
.tactical-home .tactical-top-scale .tactical-order{grid-area:order;min-width:0}
.tactical-home .tactical-top-scale .tactical-cast-strip{grid-area:strip;min-width:0}
.tactical-home .tactical-top-scale #top-stop-button{grid-area:rail;display:block;height:48px;align-self:start;margin-top:4px;min-width:150px;padding:0 16px;font-size:17px;font-weight:700;white-space:nowrap}
}
/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock"""
rep("/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock", css)

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
