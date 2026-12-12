#!/usr/bin/env python3
"""Legendary presentation + elite choice (George, 2026-12-12): the elite
dragon's Legendary dropped as the generic adaptive with a doubled name,
Epic-purple presentation, no ice frame, and no weapon-style choice.

1. itemName: skip the rarity prefix when the item name already starts
   with it (the Legendary factory bakes 'Legendary ' into its names;
   the Eternal does not bake 'Epic'). Repairs items already in saves.
2. Scalable presentation is rarity-aware: Legendary scalables get an
   orange name/border/art treatment (scalable-legendary-*) mirroring
   the Epic purple one, which previously overrode rarity-legendary.
3. itemFrameEffect: Frostbound scalables (scalableEpic === iceMission)
   get the blizzard frame the fixed ice weapons already had.
4. gearItemArt/framedGearItemArt take an optional hero: an adaptive
   Frostbound weapon shows that hero's class art in hero contexts
   (comparison, gear preview, loadout tiles); hero-less contexts keep
   the warrior sword as the neutral face.
5. Elite dragon kills no longer drop the Legendary into loot. The
   victory block sets state.iceLegendaryPending; a choice screen
   (mirroring the first-clear ice picker) offers one Legendary form
   per party class, the Paladin shield, or the adaptive form.
   claimIceLegendary mirrors claimIceReward; pendingReward and
   decodeCampaign learn the new flag.

Anchored, counted edits; fails closed on any mismatch.
"""
import pathlib, sys

P = pathlib.Path(__file__).with_name('Aethervale-v0.246.html')
s = P.read_text(encoding='utf-8')

EDITS = [
    # 1. Doubled rarity prefix.
    (
        "const itemName = item => item ? `${item.rarity ? item.rarity+' ' : ''}${item.eliteStoneback || item.eliteCyclops || item.eliteOgre || item.eliteVortex ? 'Elite ' : ''}${item.name}` : 'Empty';",
        "const itemName = item => item ? `${item.rarity && !item.name.startsWith(item.rarity+' ') ? item.rarity+' ' : ''}${item.eliteStoneback || item.eliteCyclops || item.eliteOgre || item.eliteVortex ? 'Elite ' : ''}${item.name}` : 'Empty';",
    ),
    # 2a. Rarity-aware presentation classes.
    (
        "const itemBorderClass = item => isScalableEpicPresentation(item) ? ' scalable-epic-border' : item && Game.validFourfoldGear(item) ? ' fourfold-border' : '';\nconst epicNameClass = item => isScalableEpicPresentation(item) ? ' scalable-epic-name' : '';",
        "const itemBorderClass = item => isScalableEpicPresentation(item) ? (item.rarity === 'Legendary' ? ' scalable-legendary-border' : ' scalable-epic-border') : item && Game.validFourfoldGear(item) ? ' fourfold-border' : '';\nconst epicNameClass = item => isScalableEpicPresentation(item) ? (item.rarity === 'Legendary' ? ' scalable-legendary-name' : ' scalable-epic-name') : '';",
    ),
    # 2b. Legendary presentation CSS, mirroring the Epic purple blocks.
    (
        ".scalable-epic-art{border:1px solid #d6a2ff;border-radius:8px;width:min(100%,9rem);aspect-ratio:1;background-color:#251931;background-position:center;background-size:contain;background-repeat:no-repeat;margin-block:.5rem;box-sizing:border-box}",
        ".scalable-epic-art{border:1px solid #d6a2ff;border-radius:8px;width:min(100%,9rem);aspect-ratio:1;background-color:#251931;background-position:center;background-size:contain;background-repeat:no-repeat;margin-block:.5rem;box-sizing:border-box}\n"
        ".scalable-legendary-name{color:#ffcf9e!important;text-shadow:0 0 7px #ff9a3cb0}\n"
        "@keyframes scalable-legendary-orange-breath{from{box-shadow:0 0 5px 1px #ff9a3cb0,inset 0 0 4px #ffad6899}to{box-shadow:0 0 8px 2px #ff9a3cd6,inset 0 0 6px #ffad68b5}}\n"
        ".scalable-legendary-border,.scalable-legendary-art{\n  border-color:#ffad68!important;\n  box-shadow:0 0 5px 1px #ff9a3cb0,inset 0 0 4px #ffad6899;\n  animation:scalable-legendary-orange-breath 2s ease-in-out infinite alternate;\n}\n"
        ".scalable-legendary-art{border:1px solid #ffad68;border-radius:8px;width:min(100%,9rem);aspect-ratio:1;background-color:#2b1d10;background-position:center;background-size:contain;background-repeat:no-repeat;margin-block:.5rem;box-sizing:border-box}\n"
        "@media(prefers-reduced-motion:reduce){.scalable-legendary-border,.scalable-legendary-art{animation:none!important}}",
    ),
    # 3. Blizzard frame for Frostbound scalables.
    (
        "function itemFrameEffect(item) {\n  if (item?.iceClass) return 'blizzard';",
        "function itemFrameEffect(item) {\n  if (item?.iceClass) return 'blizzard';\n  if (item?.scalableEpic === Game.iceMission) return 'blizzard';",
    ),
    # 4a-d. Hero-aware art.
    (
        "function gearItemArt(item,thumbnail=false) {",
        "function gearItemArt(item,thumbnail=false,hero=null) {",
    ),
    (
        "item.type==='adaptive' ? 'ice-weapon-warrior' : armorArt[item.slot];",
        "item.type==='adaptive' ? 'ice-weapon-'+(hero ? (hero.kind==='Cleric'?'mage':hero.kind.toLowerCase()) : 'warrior') : armorArt[item.slot];",
    ),
    (
        "'<div class=\"scalable-epic-art '+art+'\" aria-hidden=\"true\"></div>'",
        "'<div class=\"'+(item.rarity==='Legendary'?'scalable-legendary-art':'scalable-epic-art')+' '+art+'\" aria-hidden=\"true\"></div>'",
    ),
    (
        "function framedGearItemArt(item) {\n  const art = gearItemArt(item);",
        "function framedGearItemArt(item,hero=null) {\n  const art = gearItemArt(item,false,hero);",
    ),
    # 5. Hero-context call sites.
    (
        "const art = framedGearItemArt(item);\n  const bonus = (Game.scalableWeaponType(item,hero)",
        "const art = framedGearItemArt(item,hero);\n  const bonus = (Game.scalableWeaponType(item,hero)",
    ),
    (
        "const art = item ? gearItemArt(item) || '<p class=\"muted\">No artwork</p>' : '';",
        "const art = item ? gearItemArt(item,false,hero) || '<p class=\"muted\">No artwork</p>' : '';",
    ),
    (
        "${gearItemArt(item,true)}<strong>${slot}</strong>",
        "${gearItemArt(item,true,hero)}<strong>${slot}</strong>",
    ),
    # 6. The Legendary leaves campaignLoot; the choice flow delivers it.
    (
        "if(mission===eliteIceMission){const legendary=scalableLegendary(zone);if(legendary)result.push(legendary);}return result;",
        "return result;",
    ),
    (
        "state.iceRewardPending = true;\n      if (state.mission === foundryMission",
        "state.iceRewardPending = true;\n      if (state.mission === eliteIceMission && final) state.iceLegendaryPending = true;\n      if (state.mission === foundryMission",
    ),
    # 7. Choices + claim, mirroring the ice reward pair.
    (
        "state.notice = 'Claimed Epic '+choice.item.name+'.';\n    completeMission(state);\n\n    return true;\n  }",
        "state.notice = 'Claimed Epic '+choice.item.name+'.';\n    completeMission(state);\n\n    return true;\n  }\n\n"
        "  function iceLegendaryChoices(state) {\n"
        "    const kinds = [];\n"
        "    for (const hero of permanentHeroes(state)) if (!kinds.includes(hero.kind)) kinds.push(hero.kind);\n"
        "    const choices = kinds.map(kind => ({kind,item:scalableLegendary(iceMission,kind)}));\n"
        "    if (kinds.includes('Paladin')) choices.push({kind:'PaladinShield',item:scalableLegendary(iceMission,'Paladin',true)});\n"
        "    choices.push({kind:'Adaptive',item:scalableLegendary(iceMission)});\n"
        "    return choices;\n"
        "  }\n\n"
        "  function claimIceLegendary(state,kind) {\n"
        "    if (state.mission !== eliteIceMission || !state.iceLegendaryPending || state.battle || state.loot.length) return false;\n"
        "    const choice = iceLegendaryChoices(state).find(entry => entry.kind === kind);\n"
        "    if (!choice || !choice.item) return false;\n"
        "    state.bag.push(choice.item);\n"
        "    delete state.iceLegendaryPending;\n"
        "    state.notice = 'Claimed '+choice.item.name+'.';\n"
        "    completeMission(state);\n\n"
        "    return true;\n"
        "  }",
    ),
    (
        "const pendingReward = state => state.iceRewardPending || state.foundryRewardPending || state.fourfoldWeaponPending || state.fourfoldChoicePending;",
        "const pendingReward = state => state.iceRewardPending || state.iceLegendaryPending || state.foundryRewardPending || state.fourfoldWeaponPending || state.fourfoldChoicePending;",
    ),
    (
        "iceRewardChoices,claimIceReward,",
        "iceRewardChoices,claimIceReward,iceLegendaryChoices,claimIceLegendary,",
    ),
    # 8. Router + screen + claim wiring.
    (
        "state.foundryRewardPending ? foundryRewardScreen : state.iceRewardPending ? iceRewardScreen :",
        "state.foundryRewardPending ? foundryRewardScreen : state.iceLegendaryPending ? iceLegendaryScreen : state.iceRewardPending ? iceRewardScreen :",
    ),
    (
        "+'</div>';\n}\n\nfunction abandonMissionControls() {",
        "+'</div>';\n}\n\nfunction iceLegendaryScreen() {\n  return '<p class=\"notice\">ICE DRAGON LAIR · ELITE</p><h1>Choose your Legendary weapon or shield</h1>'+\n"
        "    '<p>The guaranteed Legendary from the Elite dragon. Claim one form — it goes into the Bag and scales with its eligible wearer.</p>'+\n"
        "    '<div class=\"grid ice-rewards\">'+Game.iceLegendaryChoices(state).map(({kind,item}) =>\n"
        "      '<section class=\"card\"><div class=\"ice-reward-art ice-weapon-'+(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'Adaptive' ? 'warrior' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())+' '+itemRarityClass(item)+'\" data-element-frame aria-hidden=\"true\">'+elementFrame(itemFrameEffect(item))+'</div>'+\n"
        "      '<h2 class=\"'+itemRarityClass(item)+epicNameClass(item)+'\">'+escapeText(itemName(item))+'</h2><p>'+gearModifiers(item)+'</p>'+\n"
        "      button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-ice-legendary',kind,{primary:true})+'</section>').join('')+'</div>';\n}\n\nfunction abandonMissionControls() {",
    ),
    (
        "case 'claim-ice-reward':\n      if (!Game.claimIceReward(state,value)) return;\n      screen = selectedZone ? 'zone' : 'map';\n      break;",
        "case 'claim-ice-reward':\n      if (!Game.claimIceReward(state,value)) return;\n      screen = selectedZone ? 'zone' : 'map';\n      break;\n    case 'claim-ice-legendary':\n      if (!Game.claimIceLegendary(state,value)) return;\n      screen = selectedZone ? 'zone' : 'map';\n      break;",
    ),
]

for old, new in EDITS:
    n = s.count(old)
    if n != 1:
        print(f'ANCHOR FAIL ({n}x): {old[:90]!r}')
        sys.exit(1)
    s = s.replace(old, new)

# 9. decodeCampaign learns the flag (condition derived from the ice one).
ice_cond_start = s.find('(campaign.iceRewardPending !== undefined')
ice_cond_end = s.find(')) ||', ice_cond_start)
if ice_cond_start < 0 or ice_cond_end < 0:
    print('DECODE ANCHOR FAIL')
    sys.exit(1)
ice_cond = s[ice_cond_start:ice_cond_end + 2]
leg_cond = (ice_cond
            .replace('iceRewardPending', 'iceLegendaryPending')
            .replace('campaign.mission !== Game.iceMission', 'campaign.mission !== Game.eliteIceMission'))
insert_at = ice_cond_end + len(')) ||')
s = s[:insert_at] + '\n      ' + leg_cond + ' ||' + s[insert_at:]

P.write_text(s, encoding='utf-8')
print('patch-legendary-presentation: applied', len(EDITS) + 1, 'edits')
