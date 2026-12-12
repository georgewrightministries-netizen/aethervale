#!/usr/bin/env python3
"""Auto-stop stability on desktop (George, 2026-12-12, on live v0.254 +
the pending tactical fix): "We need to address the cancel auto battle
feature on the PC as well. Those buttons float all over the place."

Measured before this patch (auto-float-check.mjs, 1600x900): in the
tactical battle screen at desktop size, the dock's Stop Auto button took
4 distinct positions in 10 samples (x 635 -> 969 -> 467, y 820 -> 786).
Outside the compact-landscape media query the dock scaler is
display:contents, so the buttons form a wrapping row of natural-width
buttons whose contents change with every acting hero — the Stop button
is re-laid-out on every turn and cannot be chased with a mouse. The
compact phone layout is stable (fixed 11-slot grid + the top-band rail
button from v0.253); only non-compact sizes float. The old-generation
battle screen has the same structural weakness in its command row
(natural-width ability buttons in a centered row).

Fix — the same medicine as the phone, applied to every size:
 1. #top-stop-button (tactical screen, rendered only while auto runs)
    is no longer display:none outside compact: it becomes a pinned
    button in the top band — position:absolute at top:6px, right:150px
    (clear of the Menu zone the band's padding already reserves),
    36px tall to match Menu. Its box cannot move between renders.
    The compact media-query rule gains position:static/top/right:auto
    so the phone's grid-rail placement is byte-for-byte the old
    behavior.
 2. While auto runs at non-compact sizes, the tactical dock's own auto
    button is visibility:hidden (box preserved) — one obvious, pinned
    stop target. Scoped by the complement of the compact query
    (portrait OR height>500 OR width>1100), so compact is untouched.
 3. The old-generation battle screen gets its own pinned stop:
    #battle-stop-button, rendered only while auto runs,
    position:fixed at the bottom-right (240x52 — the geometry of the
    v0.245 bar's button, without the bar), and its in-row auto buttons
    (both command rows) are visibility:hidden while auto runs.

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


# --- 1. The top-band stop button: pinned at every size -------------------------
rep(
    "#top-stop-button{display:none}",
    ".tactical-home .tactical-top{position:relative}"
    "#top-stop-button{position:absolute;top:6px;right:150px;height:36px;min-width:118px;padding:0 16px;font-size:12.8px;font-weight:700;white-space:nowrap;z-index:5}",
)
rep(
    ".tactical-home .tactical-top-scale #top-stop-button{grid-area:rail;display:block;height:48px;align-self:start;margin-top:4px;min-width:118px;padding:0 16px;font-size:17px;font-weight:700;white-space:nowrap}",
    ".tactical-home .tactical-top-scale #top-stop-button{grid-area:rail;position:static;top:auto;right:auto;display:block;height:48px;align-self:start;margin-top:4px;min-width:118px;padding:0 16px;font-size:17px;font-weight:700;white-space:nowrap}",
)

# --- 2+3. Pinned battle-screen stop + in-row hiding while auto runs ------------
rep(
    "#auto-stop-button{width:min(240px,100%);height:52px;min-height:52px;flex:none;touch-action:manipulation;white-space:nowrap;font-size:16px}",
    "#auto-stop-button{width:min(240px,100%);height:52px;min-height:52px;flex:none;touch-action:manipulation;white-space:nowrap;font-size:16px}"
    " /* Desktop auto-stop stability (2026-12-12): while auto runs, the stop"
    " control is pinned and the in-row auto buttons keep their boxes but hide. */"
    " #battle-stop-button{position:fixed;right:16px;bottom:16px;z-index:46;width:min(240px,60vw);height:52px;min-height:52px;font-size:16px;font-weight:700;white-space:nowrap}"
    " .battle-home:not(.tactical-home)[data-auto-running] .combat-buttons button[data-command=\"auto\"]{visibility:hidden}"
    " @media(orientation:portrait), (min-height:501px), (min-width:1101px){"
    " .battle-home[data-auto-running] .tactical-dock-scale button[data-command=\"auto\"]{visibility:hidden} }",
)
rep(
    'aria-label="Full-screen combat"${autoBattle?\' data-auto-running\':\'\'}><div class="battle-top">',
    'aria-label="Full-screen combat"${autoBattle?\' data-auto-running\':\'\'}>${autoBattle?\'<button type="button" id="battle-stop-button" class="primary" data-command="auto">Stop Auto Battle</button>\':\'\'}<div class="battle-top">',
)

p.write_text(s, encoding='utf-8')
print(f'patched OK, bytes: {orig} -> {len(s)}')
