#!/usr/bin/env python3
"""Boss Rush UI: a panel on the Emberwood map (trial verdicts + run
buttons), a stepped batch runner with a progress view, and the pooled
loot results screen with Keep / Salvage per item, Keep All / Salvage
All, and banked Legendary claims."""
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

add('ui vars',
    'let confirmingAbandon = false;\nlet confirmingRunRest = false;',
    'let confirmingAbandon = false;\nlet confirmingRunRest = false;\n'
    'let bossRushOpen = false; let bossRushSession = null; let bossRushClaimView = false;\n'
    'let bossRushWiped = false; const bossRushTrialCache = new Map();')

add('render chain',
    "state.iceRewardPending ? iceRewardScreen : screen === 'party' ? partyView",
    "state.iceRewardPending ? iceRewardScreen : (bossRushSession || bossRushOpen) ? bossRushScreen : screen === 'party' ? partyView")

add('map panel',
    '${missionControls}${Game.canReplay(state,0)',
    '${missionControls}${bossRushMapSection()}${Game.canReplay(state,0)')

FUNCS = """ function bossRushTrialFor(mission) {
  const fingerprint = mission+'|'+state.heroes.map(h => h.kind+':'+h.level+':'+
    Object.values(h.gear).map(i => i?.name ?? '-').join(',')).join('|');
  if (!bossRushTrialCache.has(fingerprint)) bossRushTrialCache.set(fingerprint, Game.bossRushTrial(state,mission));
  return bossRushTrialCache.get(fingerprint);
 }
 function bossRushMapSection() {
  if (!state || state.battle || state.loot.length || Game.pendingReward(state)) return '';
  const poolCount = (state.bossRushPool ?? []).length, legendary = state.bossRushLegendary ?? 0;
  let html = '<section class="panel boss-rush-panel"><h2>Boss Rush</h2>';
  if (poolCount || legendary) html += `<p class="muted">${poolCount} pooled item${poolCount === 1 ? '' : 's'}${legendary ? ` · ${legendary} Legendary choice${legendary === 1 ? '' : 's'} waiting` : ''}</p><div class="actions">${button('Review Boss Rush loot','boss-rush-open','',{primary:true})}</div>`;
  if (state.mission) return html+'<p class="muted">Finish the current mission to run a Boss Rush.</p></section>';
  const hints = {'Frostbound Expedition':'Frost Breath downs heroes without Frost Resistance.','Elite Frostbound':'Frost Breath downs heroes without Frost Resistance.','Cyclops Warlord':'Heavy Swing must be weathered by its target.','Elite Cyclops':'Heavy Swing must be weathered by its target.','The Shattered Foundry':'Cores, valves and the Tender decide this fight.','Vortex Eye Beast':'The Vortex Pulse must be burned down before it fires.','Elite Vortex':'The Vortex Pulse must be burned down before it fires.'};
  const rows = Game.bossRushMissions.filter(m => Game.bossRushFarm(state,m)).map(mission => {
    const trial = bossRushTrialFor(mission), name = Game.missions[mission];
    const verdict = trial.ready ? `Trial: 20/20 · ${trial.avgHp}% health — Boss Rush ready`
      : `Trial: ${trial.wins}/20${trial.wins ? ` · ${trial.avgHp}% health` : ''} — not ready${hints[name] ? ' · '+hints[name] : ''}`;
    const buttons = [5,10,25].map(n => button('Run ×'+n,'boss-rush',mission+':'+n,{disabled:!trial.ready})).join('');
    return `<div class="boss-rush-row"><strong>${escapeText(name)}</strong><p class="muted">${escapeText(verdict)}</p><div class="actions">${buttons}</div></div>`;
  }).join('');
  return html+(rows || '<p class="muted">Clear a boss mission to unlock its Boss Rush.</p>')+'</section>';
 }
 function bossRushClaimScreen() {
  return '<p class="notice">BOSS RUSH · BANKED LEGENDARY</p><h1>Choose your Legendary weapon or shield</h1>'+
    '<p>Each banked choice comes from an Elite dragon kill during a Boss Rush. Claim one form — it goes into the Bag and scales with its eligible wearer.</p>'+
    '<div class="grid ice-rewards">'+Game.iceLegendaryChoices(state).map(({kind,item}) =>
      '<section class="card"><div class="ice-reward-art ice-weapon-'+(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'Adaptive' ? 'warrior' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())+' '+itemRarityClass(item)+'" data-element-frame aria-hidden="true">'+elementFrame(itemFrameEffect(item))+'</div>'+
      '<h2 class="'+itemRarityClass(item)+epicNameClass(item)+'">'+escapeText(itemName(item))+'</h2><p>'+gearModifiers(item)+'</p>'+
      button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-boss-rush-legendary',kind,{primary:true})+'</section>').join('')+
    '</div><div class="actions">'+button('Back to Boss Rush loot','boss-rush-back')+'</div>';
 }
 function bossRushScreen() {
  if (bossRushClaimView && (state.bossRushLegendary ?? 0) > 0) return bossRushClaimScreen();
  const summary = state.bossRushSummary ?? {runs:0,gold:0,xp:0,items:0};
  const pool = state.bossRushPool ?? [], legendary = state.bossRushLegendary ?? 0;
  if (bossRushSession) return `<section class="panel boss-rush-results"><p class="notice">BOSS RUSH · ${escapeText(Game.missions[bossRushSession.mission]).toUpperCase()}</p><h1>Running…</h1><p>${bossRushSession.done} of ${bossRushSession.total} runs complete · ${pool.length} items pooled${legendary ? ` · ${legendary} Legendary banked` : ''}</p><p class="muted">Gold +${summary.gold} · XP +${summary.xp}</p><div class="actions">${button('Stop after this run','boss-rush-stop','',{primary:true})}</div></section>`;
  const rows = pool.map((item,index) => `<section class="card boss-rush-item"><h2 class="${itemRarityClass(item)}${epicNameClass(item)}">${escapeText(itemName(item))}</h2><p>${gearModifiers(item)}</p><p class="muted">Salvage ${item.value ?? 1} gold</p><div class="actions">${button('Keep','boss-rush-keep',String(index),{primary:true})}${button('Salvage','boss-rush-salvage',String(index))}</div></section>`).join('');
  return `<section class="panel boss-rush-results"><p class="notice">BOSS RUSH</p><h1>${summary.runs} run${summary.runs === 1 ? '' : 's'} · Gold +${summary.gold} · XP +${summary.xp}</h1>`+
    (bossRushWiped ? '<p class="muted">The batch stopped on a defeat — the party was revived in Emberwood. Everything pooled before the fall is yours.</p>' : '')+
    (legendary ? `<p>You banked ${legendary} Legendary choice${legendary === 1 ? '' : 's'} from Elite dragon kills.</p><div class="actions">${button('Claim a Legendary','boss-rush-claim-view','',{primary:true})}</div>` : '')+
    (pool.length ? `<div class="actions">${button('Keep all','boss-rush-keep-all')}${button('Salvage all','boss-rush-salvage-all')}</div><div class="grid">${rows}</div>` : '<p class="muted">The loot pool is empty.</p>')+
    `<div class="actions">${button('Done','boss-rush-done','',{primary:true})}</div></section>`;
 }
 function stepBossRush() {
  if (!bossRushSession || bossRushSession.stateRef !== state) { bossRushSession = null; return; }
  const out = Game.bossRushStep(state,bossRushSession.mission);
  if (out.error === 'stuck') {
    bossRushSession = null; bossRushOpen = false;
    state.notice = 'Boss Rush stopped — that battle needs your hand.';
    save(); render(); return;
  }
  if (out.error) { bossRushSession = null; state.notice = 'Boss Rush could not start.'; save(); render(); return; }
  if (!out.victory) { bossRushSession = null; bossRushWiped = true; save(); render(); return; }
  bossRushSession.done++;
  save();
  if (bossRushSession.stop || bossRushSession.done >= bossRushSession.total) { bossRushSession = null; render(); return; }
  render();
  bossRushSession.timer = setTimeout(stepBossRush,500);
 }
"""

add('ui functions', 'function render(keepPartyPreview=false) {', FUNCS + ' function render(keepPartyPreview=false) {')

CASES = """    case 'boss-rush': {
      if (bossRushSession || !state || state.mission || state.battle || state.loot.length || Game.pendingReward(state)) return;
      const [rushMission,rushCount] = value.split(':');
      const trial = bossRushTrialFor(rushMission);
      if (!trial?.ready) return;
      bossRushWiped = false; bossRushClaimView = false; bossRushOpen = true;
      bossRushSession = {mission:rushMission,total:Number(rushCount) || 10,done:0,stop:false,stateRef:state,timer:null};
      render();
      bossRushSession.timer = setTimeout(stepBossRush,350);
      return;
    }
    case 'boss-rush-stop':
      if (bossRushSession) bossRushSession.stop = true;
      render();
      return;
    case 'boss-rush-open':
      bossRushOpen = true; bossRushClaimView = false;
      render();
      return;
    case 'boss-rush-done':
      bossRushOpen = false; bossRushClaimView = false;
      if (!(state.bossRushPool ?? []).length && !(state.bossRushLegendary > 0)) delete state.bossRushSummary;
      screen = 'map';
      save(); render();
      return;
    case 'boss-rush-keep':
      Game.bossRushKeep(state,Number(value)); save(); render(); return;
    case 'boss-rush-salvage':
      Game.bossRushSalvage(state,Number(value)); save(); render(); return;
    case 'boss-rush-keep-all':
      Game.bossRushKeepAll(state); save(); render(); return;
    case 'boss-rush-salvage-all':
      Game.bossRushSalvageAll(state); save(); render(); return;
    case 'boss-rush-claim-view':
      bossRushClaimView = true; render(); return;
    case 'boss-rush-back':
      bossRushClaimView = false; render(); return;
    case 'claim-boss-rush-legendary':
      if (Game.claimBossRushLegendary(state,value) && !(state.bossRushLegendary > 0)) bossRushClaimView = false;
      save(); render();
      return;
"""

add('command cases', "    case 'auto':\n      if (!state.battle) return;", CASES + "    case 'auto':\n      if (!state.battle) return;")

for name, old, new in edits:
    s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
print('boss-rush UI applied:', len(edits), 'edits')
