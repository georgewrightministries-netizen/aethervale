#!/usr/bin/env python3
"""Boss Rush core: farm gating, the mechanic-aware auto playbook, a headless
battle driver, single-run steps on the real state, a 20-fight trial, the
pooled-loot operations, banked Legendary claims, and save validation.

Design (George, Dec 12): once a boss mission is on farm status it can be
rushed — the boss fight only, party at full health, no potions. The batch
plays a playbook that answers each boss's mechanic (Heavy Swing target
defends, the Slag Brute's marked hero defends, Foundry target priority
Tender > Cores > Valves > Colossus, Vortex Pulse focus). Unlock is earned
by a trial: the same playbook must win the boss fight 20/20 in simulation
with at least 60% average party health. Loot pools across runs; Elite
dragon Legendaries bank as claimable choices instead of interrupting.
"""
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

CORE = """  const bossRushMissions = Object.keys(missions).filter(id => id !== fourfoldMission);
  function bossRushFarm(state,mission) {
    if (!bossRushMissions.includes(mission)) return false;
    return (state.campaignClears ?? []).includes(mission) || (state.regionalBossClears ?? []).includes(mission);
  }
  function bossRushPlaybook(state,index) {
    const battle = state.battle, hero = state.heroes[index];
    const foes = living(battle.enemies);
    const byHp = foes.slice().sort((a,b) => battle.enemies[a].hp-battle.enemies[b].hp);
    const weakest = byHp[0];
    if (battle.heavySwingTarget === index || battle.foundryMark === index) return ['Defend',[]];
    let target = weakest;
    const named = name => foes.find(i => battle.enemies[i].name === name);
    const tender = named('Furnace Tender'), core = named('Furnace Core'),
      valve = named('Pressure Valve'), colossusFoe = named('Forge Colossus');
    if (tender !== undefined || core !== undefined || valve !== undefined || colossusFoe !== undefined)
      target = tender ?? core ?? valve ?? colossusFoe ?? weakest;
    if (battle.vortexPulseRemaining > 0) { const beast = named('Vortex Eye Beast'); if (beast !== undefined) target = beast; }
    if (isCompanion(hero) || hero.dominated || !classes[hero.kind] || (battle.ready[index] ?? 0) > battle.round)
      return ['Attack',[target]];
    const ability = classes[hero.kind][4];
    if (ability === 'Heal') {
      const ally = living(state.heroes).slice()
        .sort((a,b) => state.heroes[a].hp/battleTotals(state,a).hp-state.heroes[b].hp/battleTotals(state,b).hp)[0];
      return state.heroes[ally].hp < battleTotals(state,ally).hp*.7 ? ['Heal',[ally]] : ['Attack',[target]];
    }
    if (ability === 'Oathshield') {
      const fraction = a => state.heroes[a].hp/battleTotals(state,a).hp;
      const ally = living(state.heroes).slice().sort((a,b) => fraction(a)-fraction(b))[0];
      return [fraction(ally) <= .5 ? 'Mending Touch' : 'Oathshield',[ally]];
    }
    if (ability === 'Twin Shot') return [ability,[target,byHp[1] ?? target]];
    return [ability, ability === 'Fireball' ? [] : [target]];
  }
  function driveBossBattle(state,rng) {
    let guard = 0;
    while (state.battle && guard++ < 8000) {
      const battle = state.battle;
      if (battle.tactical) { if (tacticalAuto(state)) return false; continue; }
      if (!battle.prepared) { advance(state,rng); continue; }
      const turn = battle.queue[battle.cursor];
      if (!turn) { advance(state,rng); continue; }
      if (turn.side === 'hero' && state.heroes[turn.index]?.hp > 0) {
        const [action,targets] = bossRushPlaybook(state,turn.index);
        try { act(state,action,targets,rng); } catch { advance(state,rng); }
      } else advance(state,rng);
    }
    return !state.battle;
  }
  const bossRushTotalXp = state => 10*(state.partyLevel ?? 1)*((state.partyLevel ?? 1)-1)+(state.partyXp ?? 0);
  function bossRushStep(state,mission,rng = Math.random) {
    if (!bossRushMissions.includes(mission) || state.mission || state.battle || state.loot.length || pendingReward(state))
      return {victory:false,error:'unavailable'};
    const noticeBefore = state.notice;
    if (!acceptMission(state,mission)) return {victory:false,error:'unavailable'};
    const goldBefore = state.gold, xpBefore = bossRushTotalXp(state);
    state.wins += (4-missionStep(state)+5) % 5;
    for (const hero of state.heroes) hero.hp = totals(hero).hp;
    start(state);
    if (!state.battle) { abandonMission(state); state.notice = noticeBefore; return {victory:false,error:'start'}; }
    if (!driveBossBattle(state,rng)) return {victory:false,error:'stuck'};
    const victory = Boolean(state.lastReport?.victory);
    let swept = 0, legendary = false;
    if (victory) {
      const pool = state.bossRushPool ??= [];
      swept = state.loot.length;
      pool.push(...state.loot); state.loot = [];
      if (state.iceLegendaryPending) {
        delete state.iceLegendaryPending;
        state.bossRushLegendary = (state.bossRushLegendary ?? 0)+1; legendary = true;
      }
      const summary = state.bossRushSummary ??= {runs:0,gold:0,xp:0,items:0};
      summary.runs++; summary.items += swept;
      summary.gold += state.gold-goldBefore; summary.xp += bossRushTotalXp(state)-xpBefore;
      completeMission(state);
    } else if (canAbandonMission(state)) abandonMission(state);
    state.notice = noticeBefore;
    const hpPct = Math.round(100*state.heroes.reduce((n,h) => n+h.hp,0)
      /Math.max(1,state.heroes.reduce((n,h) => n+totals(h).hp,0)));
    return {victory,loot:swept,legendary,hpPct};
  }
  function bossRushTrial(state,mission) {
    if (!bossRushFarm(state,mission)) return null;
    let seed = 987654321;
    const rng = () => { seed = seed+0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed>>>15,1 | seed);
      t = t+Math.imul(t ^ t>>>7,61 | t) ^ t; return ((t ^ t>>>14) >>> 0)/4294967296; };
    let wins = 0, hpSum = 0;
    for (let n = 0; n < 20; n++) {
      const out = bossRushStep(JSON.parse(JSON.stringify(state)),mission,rng);
      if (out.victory) { wins++; hpSum += out.hpPct; }
    }
    const avgHp = wins ? Math.round(hpSum/wins) : 0;
    return {wins,avgHp,ready:wins === 20 && avgHp >= 60};
  }
  function bossRushKeep(state,index) {
    const pool = state.bossRushPool ?? [];
    if (!Number.isInteger(index) || index < 0 || index >= pool.length) return false;
    state.bag.push(pool.splice(index,1)[0]); return true;
  }
  function bossRushSalvage(state,index) {
    const pool = state.bossRushPool ?? [];
    if (!Number.isInteger(index) || index < 0 || index >= pool.length) return false;
    state.gold += pool[index].value ?? 1; pool.splice(index,1); return true;
  }
  function bossRushKeepAll(state) {
    const pool = state.bossRushPool ?? [];
    state.bag.push(...pool); pool.length = 0;
  }
  function bossRushSalvageAll(state) {
    const pool = state.bossRushPool ?? [];
    for (const item of pool) state.gold += item.value ?? 1;
    pool.length = 0;
  }
  function claimBossRushLegendary(state,kind) {
    if (!(state.bossRushLegendary > 0) || state.battle) return false;
    const choice = iceLegendaryChoices(state).find(entry => entry.kind === kind);
    if (!choice || !choice.item) return false;
    state.bag.push(choice.item);
    state.bossRushLegendary--;
    state.notice = 'Claimed '+choice.item.name+'.';
    return true;
  }
"""

add('core functions',
    "const roleStatKeys=['threatBonus','tauntBonus','manaRegen','energyRegen'];",
    CORE + "  const roleStatKeys=['threatBonus','tauntBonus','manaRegen','energyRegen'];")

add('exports',
    'claimIceLegendary,itemStats',
    'claimIceLegendary,bossRushMissions,bossRushFarm,bossRushTrial,bossRushStep,bossRushPlaybook,'
    'bossRushKeep,bossRushSalvage,bossRushKeepAll,bossRushSalvageAll,claimBossRushLegendary,itemStats')

add('decode validation',
    '(campaign.regionalBossClears !== undefined',
    "(campaign.bossRushPool !== undefined && !items(campaign.bossRushPool)) ||\n"
    "      (campaign.bossRushLegendary !== undefined && !count(campaign.bossRushLegendary)) ||\n"
    "      (campaign.bossRushSummary !== undefined && !(record(campaign.bossRushSummary) && count(campaign.bossRushSummary.runs) && count(campaign.bossRushSummary.gold) && count(campaign.bossRushSummary.xp) && count(campaign.bossRushSummary.items))) ||\n"
    "      (campaign.regionalBossClears !== undefined")

for name, old, new in edits:
    s = s.replace(old, new, 1)
p.write_text(s, encoding='utf-8')
print('boss-rush core applied:', len(edits), 'edits')
