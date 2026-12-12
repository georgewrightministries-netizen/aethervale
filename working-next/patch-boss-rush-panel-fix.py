#!/usr/bin/env python3
"""Boss Rush panel fix (George's live screenshot, Dec 12): with eleven
farm missions the panel grew past the bottom of the overworld shell and
distorted the footer layout. The panel becomes a flex column capped at
min(42vh, 470px); its header and pooled-loot notice stay fixed while
the mission rows scroll inside it."""
import pathlib, sys

p = pathlib.Path('Aethervale-v0.246.html')
s = p.read_text(encoding='utf-8')
edits = []

def add(name, old, new, count=1):
    found = s.count(old)
    if found != count:
        print(f'ANCHOR FAIL {name}: found {found}, expected {count}')
        sys.exit(1)
    edits.append((name, old, new))

add('panel css',
    '@media(max-width:650px){#auto-stop-button{width:100%}}',
    '@media(max-width:650px){#auto-stop-button{width:100%}}\n'
    ' .boss-rush-panel{display:flex;flex-direction:column;flex:1 1 340px;max-width:540px;'
    'max-height:min(42vh,470px);overflow:hidden}\n'
    ' .boss-rush-rows{overflow-y:auto;min-height:0;overscroll-behavior:contain}\n'
    ' .boss-rush-row{padding:.35rem 0;border-top:1px solid rgba(255,255,255,.08)}')

add('rows wrapper',
    "  return html+(rows || '<p class=\"muted\">Clear a boss mission to unlock its Boss Rush.</p>')+'</section>';",
    "  return html+'<div class=\"boss-rush-rows\">'+(rows || '<p class=\"muted\">Clear a boss mission to unlock its Boss Rush.</p>')+'</div></section>';")

for name, old, new in edits:
    s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
print('boss-rush panel fix applied:', len(edits), 'edits')
