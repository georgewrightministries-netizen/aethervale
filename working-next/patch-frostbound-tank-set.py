#!/usr/bin/env python3
"""Aethervale working-copy patch: Frostbound Warrior tanking pair (2026-12-01, George's order).
The Frostbound Epic set had no Warrior tanking weapon and no Warrior shield: the Warrior's only
set weapon is the two-handed Frostforged Greatsword, and the only set shield is the Paladin's
Frostbound Oak Shield. Mirroring the Paladin's mace+shield picker choices, add:
  - Frostbound Bulwark Blade  (Warrior, one-handed, Main Hand) as picker choice 'WarriorBlade'
  - Frostbound Bulwark Shield (Warrior, shield, Off Hand)      as picker choice 'WarriorShield'
Plus: save-validator Off Hand shield exception for the Bulwark Shield (name-checked, same shape
as the Oak Shield exception), gearItemArt name mapping to the two new art classes, picker art
class + claim-button labels for the new kinds, and the two embedded art rules.
Every replacement must occur exactly once; fails closed otherwise."""
import re, sys
path = 'Aethervale-v0.246.html'
src = open(path, encoding='utf8').read()
blade_b64 = open('/tmp/embed-blade.b64').read().strip()
shield_b64 = open('/tmp/embed-shield.b64').read().strip()

def once(old, new, label):
    global src
    n = src.count(old)
    if n != 1:
        print(f'FAIL [{label}]: anchor occurs {n} times (expected 1)'); sys.exit(1)
    src = src.replace(old, new)

# 1. Picker choices: Warrior gains blade + shield choices, mirroring the Paladin line.
once("      if (hero.kind === 'Paladin') choices.push({kind:'PaladinShield',item:make('Frostbound Oak Shield','shield','Off Hand')});",
     "      if (hero.kind === 'Paladin') choices.push({kind:'PaladinShield',item:make('Frostbound Oak Shield','shield','Off Hand')});\n"
     "      if (hero.kind === 'Warrior') choices.push({kind:'WarriorBlade',item:make('Frostbound Bulwark Blade','one-handed','Main Hand')},{kind:'WarriorShield',item:make('Frostbound Bulwark Shield','shield','Off Hand')});",
     'picker choices')

# 2. Save validator: allow the Warrior Bulwark Shield in Off Hand, name-checked like the Oak Shield.
once("(item.iceClass === 'Paladin' && item.slot === 'Off Hand' && item.type === 'shield' && item.name === 'Frostbound Oak Shield')) &&",
     "(item.iceClass === 'Paladin' && item.slot === 'Off Hand' && item.type === 'shield' && item.name === 'Frostbound Oak Shield' || item.iceClass === 'Warrior' && item.slot === 'Off Hand' && item.type === 'shield' && item.name === 'Frostbound Bulwark Shield')) &&",
     'validator shield exception')

# 3. gearItemArt: the two new items resolve to their own art, ahead of the generic class mapping.
once("const art = 'ice-weapon-'+(item.type === 'shield' ? 'paladin-shield' : (item.iceClass==='Cleric'?'mage':item.iceClass.toLowerCase()));",
     "const art = 'ice-weapon-'+(item.name === 'Frostbound Bulwark Blade' ? 'warrior-blade' : item.name === 'Frostbound Bulwark Shield' ? 'warrior-shield' : item.type === 'shield' ? 'paladin-shield' : (item.iceClass==='Cleric'?'mage':item.iceClass.toLowerCase()));",
     'gearItemArt mapping')

# 4. Picker art class for the new kinds.
once("(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())",
     "(kind === 'PaladinShield' ? 'paladin-shield' : kind === 'WarriorBlade' ? 'warrior-blade' : kind === 'WarriorShield' ? 'warrior-shield' : kind === 'Cleric' ? 'mage' : kind.toLowerCase())",
     'picker art mapping')

# 5. Picker claim-button labels for the new kinds.
once("button(kind === 'PaladinShield' ? 'Claim Paladin shield' : 'Claim '+kind+' weapon','claim-ice-reward',kind,{primary:true})",
     "button(kind === 'PaladinShield' ? 'Claim Paladin shield' : kind === 'WarriorBlade' ? 'Claim Warrior blade' : kind === 'WarriorShield' ? 'Claim Warrior shield' : 'Claim '+kind+' weapon','claim-ice-reward',kind,{primary:true})",
     'picker button labels')

# 6. Embedded art rules, inserted immediately after the ice-weapon-sorcerer rule.
pat = re.compile(r'(\.ice-weapon-sorcerer\{background-image:url\("data:image/webp;base64,[A-Za-z0-9+/=]+"\)\})')
m = pat.findall(src)
if len(m) != 1:
    print(f'FAIL [css insert]: sorcerer rule found {len(m)} times (expected 1)'); sys.exit(1)
new_rules = (f'.ice-weapon-warrior-blade{{background-image:url("data:image/webp;base64,{blade_b64}")}}'
             f'.ice-weapon-warrior-shield{{background-image:url("data:image/webp;base64,{shield_b64}")}}')
src = pat.sub(lambda mm: mm.group(1) + new_rules, src, count=1)

open(path, 'w', encoding='utf8').write(src)
print('patched OK:', len(src.encode('utf8')), 'bytes')
