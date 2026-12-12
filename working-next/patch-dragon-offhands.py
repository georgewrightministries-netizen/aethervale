#!/usr/bin/env python3
"""Frostbound off-hands for the Sorcerer and the Rogue (George, Dec 12):
the dragon's signature gear served every class a Main Hand and the
shield classes an Off Hand, but the two one-handed classes with an
open off hand — the Sorcerer's focus and the Rogue's knife — had no
Frostbound form. Both choice screens gain them, mirroring the Paladin
shield precedent: a fixed Epic on the normal dragon's picker and a
scalable Legendary on the elite picker (and its Boss Rush claim twin)."""
import pathlib, sys

p = pathlib.Path('Aethervale-v0.246.html')
s = p.read_text(encoding='utf-8')
edits = []

def add(name, old, new, count=1):
    found = s.count(old)
    if found != count:
        print(f'ANCHOR FAIL {name}: found {found}, expected {count}')
        sys.exit(1)
    edits.append((name, old, new, count))

add('scalableLegendary off-hand forms',
    "    if(!Object.hasOwn(iceWeapons,kind)||shield&&kind!=='Paladin'&&kind!=='Warrior')return null;",
    "    if((kind==='Sorcerer'&&form==='focus')||(kind==='Rogue'&&form==='light weapon'))return {name:'Legendary '+(kind==='Sorcerer'?'Frostbound Crystal Focus':'Frostbound Wind Knife'),slot:'Off Hand',type:form,rarity:'Legendary',scalableEpic:zone,scalableClass:kind,scalableLegendary:true,stats:{},value:7};\n"
    "    if(!Object.hasOwn(iceWeapons,kind)||shield&&kind!=='Paladin'&&kind!=='Warrior')return null;")

add('fixed picker choices',
    "      if (hero.kind === 'Warrior') choices.push({kind:'WarriorBlade'",
    "      if (hero.kind === 'Sorcerer') choices.push({kind:'SorcererFocus',item:make('Frostbound Crystal Focus','focus','Off Hand')});\n"
    "      if (hero.kind === 'Rogue') choices.push({kind:'RogueKnife',item:make('Frostbound Wind Knife','light weapon','Off Hand')});\n"
    "      if (hero.kind === 'Warrior') choices.push({kind:'WarriorBlade'")

add('legendary picker choices',
    "    if (kinds.includes('Paladin')) choices.push({kind:'PaladinShield',item:scalableLegendary(iceMission,'Paladin',true)});",
    "    if (kinds.includes('Sorcerer')) choices.push({kind:'SorcererFocus',item:scalableLegendary(iceMission,'Sorcerer',false,'focus')});\n"
    "    if (kinds.includes('Rogue')) choices.push({kind:'RogueKnife',item:scalableLegendary(iceMission,'Rogue',false,'light weapon')});\n"
    "    if (kinds.includes('Paladin')) choices.push({kind:'PaladinShield',item:scalableLegendary(iceMission,'Paladin',true)});")

add('save validator accepts the fixed forms',
    "item.iceClass === 'Warrior' && item.slot === 'Off Hand' && item.type === 'shield' && item.name === 'Frostbound Bulwark Shield'))",
    "item.iceClass === 'Warrior' && item.slot === 'Off Hand' && item.type === 'shield' && item.name === 'Frostbound Bulwark Shield' || item.iceClass === 'Sorcerer' && item.slot === 'Off Hand' && item.type === 'focus' && item.name === 'Frostbound Crystal Focus' || item.iceClass === 'Rogue' && item.slot === 'Off Hand' && item.type === 'light weapon' && item.name === 'Frostbound Wind Knife'))")

add('fixed screen art',
    "(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())",
    "(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'SorcererFocus' ? 'sorcerer' : kind === 'RogueKnife' ? 'rogue' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())")

add('fixed screen label',
    "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : 'Claim '+kind+' weapon','claim-ice-reward',kind,{primary:true})",
    "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'SorcererFocus' ? 'Claim Sorcerer focus' : kind === 'RogueKnife' ? 'Claim Rogue knife' : 'Claim '+kind+' weapon','claim-ice-reward',kind,{primary:true})")

add('legendary screens art',
    "(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'Adaptive' ? 'warrior' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())",
    "(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'SorcererFocus' ? 'sorcerer' : kind === 'RogueKnife' ? 'rogue' : kind === 'Adaptive' ? 'warrior' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())",
    count=2)

add('legendary screen label',
    "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-ice-legendary',kind,{primary:true})",
    "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'SorcererFocus' ? 'Claim Sorcerer focus' : kind === 'RogueKnife' ? 'Claim Rogue knife' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-ice-legendary',kind,{primary:true})")

add('rush claim screen label',
    "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-boss-rush-legendary',kind,{primary:true})",
    "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : kind === 'SorcererFocus' ? 'Claim Sorcerer focus' : kind === 'RogueKnife' ? 'Claim Rogue knife' : kind === 'Adaptive' ? 'Claim adaptive weapon' : 'Claim '+kind+' weapon','claim-boss-rush-legendary',kind,{primary:true})")

add('legendary screen intro',
    "A Warrior may claim the greatsword, the blade, or the shield; the adaptive weapon turns one-handed while a Warrior holds a shield.",
    "A Warrior may claim the greatsword, the blade, or the shield; a Sorcerer may claim a focus and a Rogue a knife for the off hand; the adaptive weapon turns one-handed while a Warrior holds a shield.")

for name, old, new, count in edits:
    s = s.replace(old, new, count)
p.write_text(s, encoding='utf-8')
print('dragon off-hands applied:', len(edits), 'edits')
