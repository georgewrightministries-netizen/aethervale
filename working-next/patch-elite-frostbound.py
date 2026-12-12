#!/usr/bin/env python3
"""Elite Frostbound + Foundry charm rate (working-next, unversioned) —
George 2026-12-12: 'up the drop rate of the frost trinkets in the forge to
25%' (read as: the Foundry Eternal Charm — the trinket from the forge; the
other zones' scalable-epic rolls stay at 5%) and 'build an elite version
of the dragon that drops legendary weapons that are scalable'.

Design (approved by George with 'Proceed'):
- campaignLoot final-boss roll: 25% when the zone is the Foundry, else 5%.
- New mission 'elite-frostbound' ('Elite Frostbound'), following the game's
  own Elite pattern: a separate mission mapped to the Frostbound zone in
  eliteRegions, offered as the Elite mode on the Frostbound zone screen,
  unlocked once the Normal dragon is beaten (campaignClears holds the base
  mission; regionalBossClears can never hold Frostbound — its validator
  restricts it to the four regional boss ids — so regionalEligible gets an
  explicit campaignClears path for this one mission).
- Elite route: same five Frostbound stops; regular enemies HP x1.3,
  ATK +8, DEF +2; bosses (Juvenile and Adult Ice Dragon) HP x1.2,
  ATK x1.25, DEF unchanged — Adult Ice Dragon: 4920/108/24, keeping Frost
  Breath and Glacial Aegis (keyed by enemy name, unchanged). Frost
  Resistance from a Foundry charm applies, as in Normal Frostbound.
- Elite dragon drop: one scalable Legendary weapon, guaranteed per kill,
  on top of the usual guaranteed Rare and the 5% Eternal roll. The weapon
  is adaptive like the Eternal Frostbound Weapon (takes the class form of
  whoever equips it, stats scale to the wearer's level) at Legendary
  strength: weapon power/defense x1.25 over the Epic curve (the game's
  rarity ladder, 200 vs 160) and the Legendary role-stat row.
- No save-format change: the item rides the existing scalableEpic fields
  plus a scalableLegendary flag; validScalableEpic is extended to know the
  legendary factory so saves holding one validate and the item counts
  toward the scalable-unit gates like an Eternal.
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

# --- 1. Mission id + zone mapping ------------------------------------------
rep(
    "const eliteVortexMission = 'elite-vortex';",
    "const eliteVortexMission = 'elite-vortex';\n  const eliteIceMission = 'elite-frostbound';",
)
rep(
    "[eliteVortexMission]:'vortex-eye-beast'\n  };",
    "[eliteVortexMission]:'vortex-eye-beast',[eliteIceMission]:iceMission\n  };",
)

# --- 2. Eligibility: Elite Frostbound unlocks off the campaign clear --------
rep(
    "? Boolean(state.regionalBossClears?.includes(eliteRegions[id]))",
    "? Boolean(state.regionalBossClears?.includes(eliteRegions[id]) || (id===eliteIceMission && state.campaignClears?.includes(iceMission)))",
)

# --- 3. Mission name ---------------------------------------------------------
rep(
    "[iceMission]:'Frostbound Expedition',[foundryMission]:'The Shattered Foundry'",
    "[iceMission]:'Frostbound Expedition',[eliteIceMission]:'Elite Frostbound',[foundryMission]:'The Shattered Foundry'",
)

# --- 4. acceptMission gates --------------------------------------------------
rep(
    "if (mission === iceMission && !iceEligible(state)) return false;",
    "if ((mission === iceMission || mission === eliteIceMission) && !iceEligible(state)) return false;",
)
rep(
    "if (mission === foundryMission || mission === iceMission) recordFoundryUnlock(state);",
    "if (mission === foundryMission || mission === iceMission || mission === eliteIceMission) recordFoundryUnlock(state);",
)

# --- 5. Zone info (scene names / hints / formations) -------------------------
rep(
    "if(state.mission===iceMission&&iceRoute[step])",
    "if((state.mission===iceMission||state.mission===eliteIceMission)&&iceRoute[step])",
)

# --- 6. Encounter builder: elite scaling on the Frostbound route -------------
rep(
    """state.mission === iceMission ? iceRoute[step].map(name => {
      const [hp,attack,defense,speed] = name==='Goblin Shaman'?(step===0?[190,62,13,3]:[270,75,16,3]):iceEnemies[name];
      return {name,hp,maxHp:hp,attack,defense,speed,boss:name === iceDragon || name === 'Juvenile Ice Dragon'};
    })""",
    """(state.mission === iceMission || state.mission === eliteIceMission) ? iceRoute[step].map(name => {
      const [rawHp,rawAttack,rawDefense,speed] = name==='Goblin Shaman'?(step===0?[190,62,13,3]:[270,75,16,3]):iceEnemies[name];
      const bossEnemy = name === iceDragon || name === 'Juvenile Ice Dragon';
      const eliteBoost = state.mission === eliteIceMission;
      const hp = eliteBoost ? Math.round(rawHp*(bossEnemy?1.2:1.3)) : rawHp;
      const attack = eliteBoost ? (bossEnemy?Math.round(rawAttack*1.25):rawAttack+8) : rawAttack;
      const defense = eliteBoost && !bossEnemy ? rawDefense+2 : rawDefense;
      return {name,hp,maxHp:hp,attack,defense,speed,boss:bossEnemy};
    })""",
)

# --- 7. Frost Resistance applies in Elite Frostbound too ---------------------
rep(
    "if(s.mission===iceMission)h.frostResistance=Boolean(foundryAccessoryKey(a.gear.Charm));",
    "if(s.mission===iceMission||s.mission===eliteIceMission)h.frostResistance=Boolean(foundryAccessoryKey(a.gear.Charm));",
)

# --- 8. Scalable Legendary factory + validator -------------------------------
factory = """  function scalableLegendary(mission,kind,shield=false){
    const zone=eliteRegions[mission]??mission;
    if(zone!==iceMission)return null;
    if(kind===undefined&&!shield)return {name:'Legendary Frostbound Weapon',slot:'Main Hand',type:'adaptive',rarity:'Legendary',scalableEpic:zone,scalableLegendary:true,stats:{},value:7};
    if(!Object.hasOwn(iceWeapons,kind)||shield&&kind!=='Paladin')return null;
    const [name,type]=iceWeapons[kind];
    return {name:'Legendary '+(shield?'Frostbound Oak Shield':name),slot:shield?'Off Hand':'Main Hand',type:shield?'shield':type,rarity:'Legendary',scalableEpic:zone,scalableClass:kind,scalableLegendary:true,stats:{},value:7};
  }
  function validScalableEpic(item){"""
rep("  function validScalableEpic(item){", factory)
rep(
    "function validScalableEpic(item){const expected=scalableEpic(item.scalableEpic,item.scalableClass,item.slot==='Off Hand');",
    "function validScalableEpic(item){const expected=item.scalableLegendary?scalableLegendary(item.scalableEpic,item.scalableClass,item.slot==='Off Hand'):scalableEpic(item.scalableEpic,item.scalableClass,item.slot==='Off Hand');",
)

# --- 9. Legendary stats: x1.25 over the Epic scalable curve ------------------
rep(
    """  function itemStats(item,hero) {
    if (!item) return {};
    if (item.scalableEpic) {""",
    """  function itemStats(item,hero) {
    if (!item) return {};
    if (item.scalableEpic && item.scalableLegendary) {const level=itemLevel(item,hero);const base=item.scalableClass?weaponStats(level,item.type):weaponStats(level,scalableWeaponType(item,hero));if(base.power!==undefined)base.power=Math.round(base.power*5/4);if(base.defense!==undefined)base.defense=Math.round(base.defense*5/4);return base;}
    if (item.scalableEpic) {""",
)

# --- 10. Legendary role stats -------------------------------------------------
rep(
    "const r=roleBudget.Epic,type=scalableWeaponType(item,hero)",
    "const r=item.scalableLegendary?roleBudget.Legendary:roleBudget.Epic,type=scalableWeaponType(item,hero)",
)

# --- 11. campaignLoot: Foundry charm at 25%; elite dragon's Legendary --------
rep(
    "const result=[regionalDrop(2)];if(rng()<.05){if(zone===iceMission)rng();const epic=scalableEpic(zone);if(epic)result.push(epic);}return result;",
    "const result=[regionalDrop(2)];if(rng()<(zone===foundryMission?.25:.05)){if(zone===iceMission)rng();const epic=scalableEpic(zone);if(epic)result.push(epic);}if(mission===eliteIceMission){const legendary=scalableLegendary(zone);if(legendary)result.push(legendary);}return result;",
)

# --- 12. Engine exports --------------------------------------------------------
rep(
    "eliteVortexMission,campaignHelperKind",
    "eliteVortexMission,eliteIceMission,campaignHelperKind",
)
rep(
    "return {scalableEpic,validScalableEpic,",
    "return {scalableEpic,scalableLegendary,validScalableEpic,",
)

# --- 13. UI: zone Elite toggle + mission base mapping -------------------------
rep(
    "'vortex-eye-beast':Game.eliteVortexMission\n};",
    "'vortex-eye-beast':Game.eliteVortexMission,\n  [Game.iceMission]:Game.eliteIceMission\n};",
)
rep(
    "[Game.eliteVortexMission]:'vortex-eye-beast'})[id] ?? id;",
    "[Game.eliteVortexMission]:'vortex-eye-beast',[Game.eliteIceMission]:Game.iceMission})[id] ?? id;",
)

# --- 14. Tactical formation: the tactical battle layer builds its enemies ---
# from stonebackLesson's formation table, NOT from the old-gen encounter
# builder patched in step 6 — it needs the same elite scaling or the played
# battle would run at Normal stats (browser check caught exactly that).
rep(
    "formation:iceRoute[step].map(name=>{const [hp,atk,def]=name==='Goblin Shaman'?(step===0?[190,62,13]:[270,75,16]):iceEnemies[name];return [name==='Goblin Shaman'?'shaman':name===iceDragon||name==='Juvenile Ice Dragon'?'boss':name==='Frost Wolf'?'slinker':name==='Ice Elemental'||name==='Living Blizzard'?'caster':'brute',name,hp,atk,def,name===iceDragon?'ice-dragon':name==='Juvenile Ice Dragon'?'ice-juvenile':undefined];})",
    "formation:iceRoute[step].map(name=>{const [rawHp,rawAtk,rawDef]=name==='Goblin Shaman'?(step===0?[190,62,13]:[270,75,16]):iceEnemies[name];const bossFoe=name===iceDragon||name==='Juvenile Ice Dragon';const eliteFoe=state.mission===eliteIceMission;const hp=eliteFoe?Math.round(rawHp*(bossFoe?1.2:1.3)):rawHp;const atk=eliteFoe?(bossFoe?Math.round(rawAtk*1.25):rawAtk+8):rawAtk;const def=eliteFoe&&!bossFoe?rawDef+2:rawDef;return [name==='Goblin Shaman'?'shaman':bossFoe?'boss':name==='Frost Wolf'?'slinker':name==='Ice Elemental'||name==='Living Blizzard'?'caster':'brute',name,hp,atk,def,name===iceDragon?'ice-dragon':name==='Juvenile Ice Dragon'?'ice-juvenile':undefined];})",
)

# --- 15. Frostbound zone screen: it predates the difficulty toggle — it -----
# hardcodes 'Normal route' and never renders zoneModeMarkup, unlike every
# other zone screen. Give it the same header treatment and the toggle.
rep(
    "Frostbound Expedition</h1>${button('Back to Emberwood','map')}</div><p class=\"home-region-progress\">${activeMission ? 'Active mission' : 'Zone map'} · Normal route</p>",
    "Frostbound Expedition</h1>${button('Back to Emberwood','map')}</div><p class=\"home-region-progress\">${activeMission ? 'Active mission' : 'Zone map'} · ${missionIsElite(missionId) ? 'Elite' : 'Normal'} route</p>",
)
rep(
    '<div class="stoneback-mode"><p class="stoneback-hint">Dragon sighted near the lair · Select a stop to fight or replay.</p></div>',
    '<div class="stoneback-mode">${zoneModeMarkup(Game.iceMission)}<p class="stoneback-hint">Dragon sighted near the lair · Select a stop to fight or replay.</p></div>',
)

# --- 16. Zone action label: scene names for the elite run too ----------------
rep(
    "const sceneNames = missionId === Game.iceMission ? Game.iceScenes : missionId === Game.foundryMission ? Game.foundryScenes : null;",
    "const sceneNames = missionId === Game.iceMission || missionId === Game.eliteIceMission ? Game.iceScenes : missionId === Game.foundryMission ? Game.foundryScenes : null;",
)

p.write_text(s, encoding="utf-8")
print("patched OK, bytes:", len(orig.encode()), "->", len(s.encode()))
