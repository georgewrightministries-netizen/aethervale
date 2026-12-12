#!/usr/bin/env python3
"""Adaptive shield pairing + Legendary Warrior forms (George, 2026-12-12).

George claimed the adaptive Legendary and handed it to his Warrior: it
resolved as a two-hander and the equip rules kicked his shield into his
personal bag. The adaptive took each class's canonical form and had no
shield-awareness; the Warrior is the one class with a second established
build (the Bulwark sword-and-shield pair). Two fixes:

1. Pairing: an adaptive weapon in a Warrior's hand turns one-handed
   while his Off Hand holds a shield (stats follow dynamically), and the
   equip/transfer rules stop ejecting either piece in either order. The
   Eternal pairs identically (same item family). Other classes and
   non-shield off hands are untouched.
2. The Elite choice gains the Warrior's blade and shield as claimable
   Legendary forms (mirroring the fixed Frostbound picker), so a Warrior
   can claim a dedicated Legendary Bulwark Blade or Bulwark Shield.
"""
import pathlib, sys
p = pathlib.Path(__file__).with_name('Aethervale-v0.246.html')
s = p.read_text(encoding='utf-8')

def swap(old, new, count=1):
    global s
    found = s.count(old)
    assert found == count, f'anchor found {found}x (expected {count}): {old[:90]!r}'
    s = s.replace(old, new)

# ---- 1a. the adaptive turns one-handed in a Warrior's shield hand ----
swap("""const scalableWeaponType = (item,hero) => isAdaptiveWeapon(item) ? (iceWeapons[hero?.kind]?.[1] ?? 'one-handed') : item?.type;""",
     """const scalableWeaponType = (item,hero) => { if (!isAdaptiveWeapon(item)) return item?.type; if (hero?.kind === 'Warrior' && hero.gear?.['Off Hand']?.type === 'shield') return 'one-handed'; return iceWeapons[hero?.kind]?.[1] ?? 'one-handed'; };""")

# ---- 1b. equipping a shield no longer ejects a Warrior's adaptive ----
swap("""    if (slot === 'Off Hand' && hero.gear['Main Hand'] && scalableWeaponType(hero.gear['Main Hand'],hero) === 'two-handed') return 'Main Hand';""",
     """    if (slot === 'Off Hand' && item?.type === 'shield' && hero?.kind === 'Warrior' && isAdaptiveWeapon(hero.gear['Main Hand'])) return '';
    if (slot === 'Off Hand' && hero.gear['Main Hand'] && scalableWeaponType(hero.gear['Main Hand'],hero) === 'two-handed') return 'Main Hand';""")

# ---- 1c. transfer guard judges the resulting gear, not the current ----
swap("""if (gear['Main Hand'] && scalableWeaponType(gear['Main Hand'],hero) === 'two-handed' && gear['Off Hand']) {""",
     """if (gear['Main Hand'] && scalableWeaponType(gear['Main Hand'],{...hero,gear}) === 'two-handed' && gear['Off Hand']) {""")

# ---- 2a. factory: Warrior shield + blade forms ----
swap("""    if(!Object.hasOwn(iceWeapons,kind)||shield&&kind!=='Paladin')return null;
    const [name,type]=iceWeapons[kind];
    return {name:'Legendary '+(shield?'Frostbound Oak Shield':name),slot:shield?'Off Hand':'Main Hand',type:shield?'shield':type,rarity:'Legendary',scalableEpic:zone,scalableClass:kind,scalableLegendary:true,stats:{},value:7};""",
     """    if(!Object.hasOwn(iceWeapons,kind)||shield&&kind!=='Paladin'&&kind!=='Warrior')return null;
    if(kind==='Warrior'&&form==='one-handed'&&!shield)return {name:'Legendary Frostbound Bulwark Blade',slot:'Main Hand',type:'one-handed',rarity:'Legendary',scalableEpic:zone,scalableClass:kind,scalableLegendary:true,stats:{},value:7};
    const [name,type]=iceWeapons[kind];
    return {name:'Legendary '+(shield?(kind==='Warrior'?'Frostbound Bulwark Shield':'Frostbound Oak Shield'):name),slot:shield?'Off Hand':'Main Hand',type:shield?'shield':type,rarity:'Legendary',scalableEpic:zone,scalableClass:kind,scalableLegendary:true,stats:{},value:7};""")
swap("""function scalableLegendary(mission,kind,shield=false){""",
     """function scalableLegendary(mission,kind,shield=false,form){""")

# ---- 2b. the validator reconstructs the blade from the item's type ----
swap("""const expected=item.scalableLegendary?scalableLegendary(item.scalableEpic,item.scalableClass,item.slot==='Off Hand'):scalableEpic(item.scalableEpic,item.scalableClass,item.slot==='Off Hand');""",
     """const expected=item.scalableLegendary?scalableLegendary(item.scalableEpic,item.scalableClass,item.slot==='Off Hand',item.type):scalableEpic(item.scalableEpic,item.scalableClass,item.slot==='Off Hand');""")

# ---- 2c. the choice list gains the Warrior's blade and shield ----
swap("""    const choices = kinds.map(kind => ({kind,item:scalableLegendary(iceMission,kind)}));
    if (kinds.includes('Paladin')) choices.push({kind:'PaladinShield',item:scalableLegendary(iceMission,'Paladin',true)});""",
     """    const choices = [];
    for (const kind of kinds) {
      choices.push({kind,item:scalableLegendary(iceMission,kind)});
      if (kind === 'Warrior') {
        choices.push({kind:'WarriorBlade',item:scalableLegendary(iceMission,'Warrior',false,'one-handed')});
        choices.push({kind:'WarriorShield',item:scalableLegendary(iceMission,'Warrior',true)});
      }
    }
    if (kinds.includes('Paladin')) choices.push({kind:'PaladinShield',item:scalableLegendary(iceMission,'Paladin',true)});""")

# ---- 2d. scalable art: the Warrior's own blade and shield art ----
swap("""const art=item.scalableClass ? 'ice-weapon-'+(item.type==='shield'?'paladin-shield':item.scalableClass==='Cleric'?'mage':item.scalableClass.toLowerCase()) : item.type==='adaptive'""",
     """const art=item.scalableClass ? 'ice-weapon-'+(item.type==='shield' ? (item.scalableClass==='Warrior'?'warrior-shield':'paladin-shield') : item.scalableClass==='Warrior'&&item.type==='one-handed' ? 'warrior-blade' : item.scalableClass==='Cleric'?'mage':item.scalableClass.toLowerCase()) : item.type==='adaptive'""")

# ---- 2e. the choice screen: art keys, button labels, honest intro ----
swap("""kind === 'PaladinShield' ? 'paladin-shield' : kind === 'Adaptive' ? 'warrior' : kind === 'Cleric' ? 'mage' : kind.toLowerCase()""",
     """kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'Adaptive' ? 'warrior' : kind === 'Cleric' ? 'mage' : kind.toLowerCase()""")
swap("""button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-ice-legendary',kind,{primary:true})""",
     """button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-ice-legendary',kind,{primary:true})""")
swap("""'<p>The guaranteed Legendary from the Elite dragon. Claim one form — it goes into the Bag and scales with its eligible wearer.</p>'+""",
     """'<p>The guaranteed Legendary from the Elite dragon. Claim one form — it goes into the Bag and scales with its eligible wearer. A Warrior may claim the greatsword, the blade, or the shield; the adaptive weapon turns one-handed while a Warrior holds a shield.</p>'+""")

p.write_text(s, encoding='utf-8')
print('patch-adaptive-shield-pairing: applied')
