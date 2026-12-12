#!/usr/bin/env python3
"""Compact LANDSCAPE phone battle view for the tactical screen (working-next, unversioned).

Scope: presentation only. No combat numbers, ability costs, enemy stats, or save code.
- CSS: one new block, gated to landscape + max-height:500px + max-width:1100px.
- JS (tacticalScreen only): threat badge data on hero cards, a 'casting' class on
  enemies with a prepared cast, an 'interrupt-ready' class on cast-interrupt action
  buttons while a cast is prepared, an incoming-cast banner text in the existing
  cast strip, and a 'has-prepared-cast' class on the battle section.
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

# --- 1. Hero threat badge + enemy 'casting' class in unit() -----------------
rep(
    "const warning=!isHero&&e.hp&&e.cast?",
    "const threatBadge=isHero?(()=>{const foes=t.enemies.filter(x=>x.hp);if(!foes.length)return '';const v=Math.max(0,...foes.map(x=>x.threat?.[e.id]||0));const aggro=foes.some(x=>Tactical.threat(t,x)?.id===e.id);return `<span class=\"tactical-threat-badge ${aggro?'aggro':''}\" title=\"Threat ${v}${aggro?' · holding aggro':''}\">${v}</span>`;})():'';\n  const warning=!isHero&&e.hp&&e.cast?",
)
rep(
    "const content=`<span class=\"tactical-card-top\">",
    "const content=`${threatBadge}<span class=\"tactical-card-top\">",
)
rep(
    "const cls=`unit ${isHero?'hero':'enemy'} ${e.hp?'':'down'} ${isHero&&h?.id===i?'current':''} ${valid?'targetable':''}`;",
    "const cls=`unit ${isHero?'hero':'enemy'} ${e.hp?'':'down'} ${isHero&&h?.id===i?'current':''} ${valid?'targetable':''} ${!isHero&&e.hp&&e.cast?'casting':''}`;",
)

# --- 2. Interrupt-ready highlight in actionButton() --------------------------
rep(
    "const actionButton=n=>{const a=Tactical.AB[n],cd=h?.cd[n]||0,cost=n==='Charm'?0:a?.cost||0,ready=active&&validAction(n),label=(cost?cost+' '+h.res:n==='Potion'?t.potions+' left':'Free')+(cd?' · CD '+cd:''),desc=n==='Charm'?'Attempt existing animal acquisition.':a?.desc||'';return `<button type=\"button\" data-command=\"action\" data-value=\"${escapeText(n)}\" title=\"${escapeText(desc+(ready?'':' · Not currently available'))}\" ${selection===n?'class=\"primary\" aria-pressed=\"true\"':'aria-pressed=\"false\"'} ${ready?'':'disabled'}><span>${escapeText(n)}</span><small>${escapeText(label)}</small></button>`;};",
    "const actionButton=n=>{const a=Tactical.AB[n],cd=h?.cd[n]||0,cost=n==='Charm'?0:a?.cost||0,ready=active&&validAction(n),label=(cost?cost+' '+h.res:n==='Potion'?t.potions+' left':'Free')+(cd?' · CD '+cd:''),desc=n==='Charm'?'Attempt existing animal acquisition.':a?.desc||'';const interruptReady=ready&&a?.target==='cast'&&t.enemies.some(x=>x.hp&&x.cast);const clsAttr=[selection===n?'primary':'',interruptReady?'interrupt-ready':''].filter(Boolean).join(' ');return `<button type=\"button\" data-command=\"action\" data-value=\"${escapeText(n)}\" title=\"${escapeText(desc+(ready?'':' · Not currently available'))}\" ${clsAttr?`class=\"${clsAttr}\" `:''}aria-pressed=\"${selection===n}\" ${ready?'':'disabled'}><span>${escapeText(n)}</span><small>${escapeText(label)}</small></button>`;};",
)

# --- 3. Cast strip becomes an incoming-cast banner ---------------------------
rep(
    "const casts=t.enemies.filter(e=>e.hp&&e.cast);const castStrip=`<div class=\"tactical-cast-strip ${casts.length?'has-cast':''}\" aria-label=\"Prepared enemy casts\">${casts.length?casts.map(e=>`<span>⚠ ${escapeText(e.name)}: ${escapeText(e.cast.name)}${e.control?' (paused)':''}</span>`).join(' · '):'<span>No prepared enemy casts</span>'}</div>`;",
    "const casts=t.enemies.filter(e=>e.hp&&e.cast);const interruptAction=actions.find(n=>Tactical.AB[n]?.target==='cast'&&validAction(n));const castStrip=`<div class=\"tactical-cast-strip ${casts.length?'has-cast':''}\" aria-label=\"Prepared enemy casts\">${casts.length?casts.map(e=>`<span>${e.cast.name==='Frost Breath'?'❄ ':''}⚠ ${escapeText(e.cast.name.toUpperCase())} INCOMING — ${escapeText(e.name)}${e.control?' (paused)':''} · ${interruptAction?`Interrupt with ${escapeText(interruptAction)}, or Guard`:'Guard / Defend'}</span>`).join(' · '):'<span>No prepared enemy casts</span>'}</div>`;",
)

# --- 4. Section flags: has-prepared-cast + per-side chip counts --------------
rep(
    "<section class=\"battle-home tactical-home\" aria-label=\"Tactical combat\"${autoBattle?' data-auto-running':''}>",
    "<section class=\"battle-home tactical-home${casts.length?' has-prepared-cast':''}\" aria-label=\"Tactical combat\"${autoBattle?' data-auto-running':''}>",
)
rep(
    "<section class=\"tactical-side\"><h2>Enemies · Threat</h2>",
    "<section class=\"tactical-side\" style=\"flex-grow:${t.enemies.filter(e=>e.hp).length||1}\"><h2>Enemies · Threat</h2>",
)
rep(
    "<section class=\"tactical-side\"><h2>Party · Resources</h2>",
    "<section class=\"tactical-side\" style=\"flex-grow:${t.heroes.filter(e=>e.hp).length||1}\"><h2>Party · Resources</h2>",
)

# --- 5. CSS block (inserted before the v0.245 auto-dock block) ---------------
css = """/* Compact landscape phone battle view (unversioned working-next change): one row of
   chips across the middle, threat as a badge, prepared casts as a banner. Only applies
   at landscape phone size; desktop and portrait keep the existing tactical layout. */
.tactical-threat-badge{display:none}
.tactical-home.has-prepared-cast .tactical-order .enemy-phase{background:#5a1d16;border-color:#ff7a5c;color:#ffd9cf;font-weight:700}
.tactical-home .tactical-buttons button.interrupt-ready{outline:3px solid #ff7a5c;outline-offset:-3px;box-shadow:inset 0 0 0 2px #ff7a5c66}
@media(orientation:landscape) and (max-height:500px) and (max-width:1100px){
.battle-home.tactical-home{grid-template-rows:66px minmax(0,1fr) 78px 20px}
.tactical-home .tactical-top{padding:3px 86px 2px 8px}
.tactical-home .battle-heading .notice{font-size:9px;margin:0}
.tactical-home .battle-heading h1{font-size:15px}
.tactical-home .tactical-order{font-size:10px;padding:1px 0}
.tactical-home .tactical-cast-strip{font-size:10px;line-height:14px}
.tactical-home .tactical-cast-strip.has-cast{background:#4a1616;border:1px solid #ff5a4a;border-radius:5px;color:#fff;padding:2px 6px;line-height:15px;font-size:11px;font-weight:700;white-space:normal;overflow:hidden}
.tactical-home .tactical-field{display:flex;flex-direction:row;gap:5px;padding:4px;overflow:hidden}
.tactical-home .tactical-side{display:block;flex-basis:0;min-width:0;padding:3px}
.tactical-home .tactical-side h2{display:none}
.tactical-home .tactical-field .combat{display:flex;flex-direction:row;flex-wrap:nowrap;gap:4px;overflow:hidden;padding:1px;height:100%;width:100%}
.tactical-home .tactical-field .unit{position:relative;flex:1 1 0;min-width:0;padding:4px;overflow:hidden}
.tactical-home .tactical-field .unit.targetable{padding:3px}
.tactical-home .tactical-field .unit.casting{border-color:#ff5a4a;box-shadow:0 0 0 2px #ff5a4a66,inset 0 0 0 1px #ff5a4a}
.tactical-home .tactical-card-top{display:flex;flex-direction:column;gap:2px;align-items:stretch;min-height:0}
.tactical-home .tactical-field .unit .portrait{width:100%;height:44px}
.tactical-home .unit-name{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tactical-home .unit-summary small{font-size:9px;line-height:1.15}
.tactical-home .unit-summary .hp{height:5px;margin:2px 0}
.tactical-home .tactical-resource{height:5px;margin:2px 0 1px}
.tactical-home .tactical-threat-badge{display:block;position:absolute;top:3px;right:3px;z-index:2;background:#3a3f35;color:#e8e4d2;border:1px solid #77806c;border-radius:999px;font-size:10px;font-weight:700;line-height:1;padding:2px 6px}
.tactical-home .tactical-threat-badge.aggro{background:#c9973f;color:#181207;border-color:#ffe1a0}
.tactical-home .tactical-aggro{font-size:10px;padding:2px 0;margin-top:2px}
.tactical-home .tactical-threat,.tactical-home .tactical-threat-caption,.tactical-home .tactical-status{display:none}
.tactical-home .tactical-cast{margin-top:3px;padding:3px 4px;font-size:10px}
.tactical-home .tactical-cast small{display:none}
.tactical-home .tactical-commands{grid-template-rows:minmax(0,1fr) 14px;padding:3px 6px;gap:2px}
.tactical-home .tactical-command-title{display:none}
.tactical-home .tactical-buttons{display:flex!important;flex-wrap:nowrap;gap:4px;overflow:hidden}
.tactical-home .tactical-buttons button{flex:1 1 0;min-width:0;min-height:44px;height:100%;font-size:11px;padding:2px}
.tactical-home .tactical-buttons button small{font-size:9px}
.tactical-home .tactical-prompt{line-height:14px;font-size:10px}
.tactical-home .battle-log summary{font-size:10px;line-height:18px}
}
"""
rep("/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock", css + "/* v0.245: reserve a dedicated, viewport-anchored Stop Auto Battle dock")

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
