'use strict';
const {existsSync,readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {join} = require('node:path');
const vm = require('node:vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');

const gameName = 'Aethervale-v0.246.html';
const bundledGamePath = join(__dirname,gameName);
const html = readFileSync(existsSync(bundledGamePath) ? bundledGamePath : join(__dirname,'..',gameName),'utf8');
const [engine,ui] = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const G = vm.runInNewContext(engine+'\nGame');
// Recreate an early duel already in progress in a pre-v0.153 save.
const plain = value => JSON.parse(JSON.stringify(value));
const heroes = (...kinds) => G.create(kinds.map(kind => ({name:kind,kind})));
const rolls = (...values) => () => {
  assert.ok(values.length,'Unexpected random roll');
  return values.shift();
};
const noCrit = () => .77;
function advance(state,rng=noCrit) {
  while (state.battle && !state.battle.prepared) G.advance(state,rng);
}
function resolveGuaranteedRare(state) {
  assert.equal(state.loot[0]?.rarity,'Rare');
  assert.equal(state.loot.length,1);
  const reward=state.loot[0];
  state.bag.push(state.loot.shift());
  G.completeMission(state);
  assert.ok(state.bag.includes(reward));
}
function scenario(kind,targets=3) {
  const state = heroes(kind);
  G.start(state);
  state.battle.enemies = Array.from({length:targets},() =>
    ({name:'Target',hp:50,maxHp:50,attack:8,defense:2,speed:1,boss:false}));
  state.battle.queue = G.order(state);
  advance(state);
  return state;
}
function hp(state) { return Array.from(state.battle.enemies,enemy => enemy.hp); }
function item(slot,type,stats) { return {slot,type,stats,name:type}; }

function home(page) {
  if (!page.root.innerHTML.includes('id="campaign-map-title"')) page.click('map');
  assert.match(page.root.innerHTML,/id="campaign-map-title"/);
}
function beginBattle(page) {
  page.click('battle');
  if (page.pendingTurns()) page.tick();
}

test('The game is a standalone document with inline scripts and styles',() => {
  assert.ok(engine && ui && html.includes('<style>'));
  assert.doesNotMatch(html.replace('xmlns="http://www.w3.org/2000/svg"',''),/<script[^>]+src=|<link[^>]+stylesheet|https?:\/\//);
});

const classes = {
  Warrior:[34,9,6,4],Paladin:[38,7,8,3],Ranger:[26,9,4,8],
  Rogue:[24,10,3,9],Mage:[20,11,2,5],Sorcerer:[22,10,2,6]
};
for (const [kind,expected] of Object.entries(classes)) {
  test(`${kind} starts with its approved stats and a single +2 weapon`,() => {
    const hero = heroes(kind).heroes[0];
    const stat = G.totals(hero);
    assert.deepEqual([stat.hp,stat.attack,stat.defense,stat.speed],expected);
    assert.deepEqual(Object.keys(hero.gear),['Main Hand']);
    assert.equal(stat.power,2);
    assert.equal(hero.xp,0);
  });
}

for (const [n,expected] of [[1,[2,2,2,3,2]],[2,[2,3,3,4,2]],[3,[3,4,5,6,3]],[4,[4,5,6,8,3]]]) {
  test(`Encounter progression and boss cadence for ${n} heroes`,() => {
    const state = heroes(...Array(n).fill('Warrior'));
    for (let wins=0;wins<10;wins++) {
      state.wins = wins;
      G.start(state);
      assert.equal(state.battle.enemies.length,expected[wins%5]);
      assert.equal(state.battle.enemies.filter(enemy => enemy.boss).length,wins%5 === 4 ? 1 : 0);
    }
  });
}

test('Enemy stats scale from average level with explicit boss bonuses',() => {
  const state = heroes('Warrior','Mage');
  state.heroes[1].level = 4;
  state.wins = 4;
  G.start(state);
  const [boss,regular] = state.battle.enemies;
  assert.deepEqual([boss.hp,boss.attack,boss.defense,boss.speed],[75,10,2,4]);
  assert.deepEqual([regular.hp,regular.attack,regular.defense],[25,8,2]);
});

test('Enemy names and speeds cycle in the approved order',() => {
  const state = heroes('Warrior','Paladin','Mage','Rogue');
  const expected = [['Thornwolf',7],['Goblin Slinker',6],['Goblin Brute',3],['Mire Slime',3],['Cinder Imp',5]];
  state.wins = 3;
  G.start(state);
  assert.deepEqual(Array.from(state.battle.enemies,({name,speed}) => [name,speed]),
    Array.from({length:8},(_,i) => expected[(3+i)%5]));
});

test('Speed ties favor heroes, then earlier slots',() => {
  const state = heroes('Warrior','Warrior');
  G.start(state);
  state.battle.enemies.forEach(enemy => {enemy.speed=4;});
  assert.deepEqual(Array.from(G.order(state),turn => turn.side+turn.index),['hero0','hero1','enemy0','enemy1']);
});

test('Damage floors at one and applies critical and guard multipliers',() => {
  assert.equal(G.damage(4,0,12),1);
  assert.equal(G.damage(9,2,2,1,true),13);
  assert.equal(G.damage(9,2,2,1,false,true),4);
});

test('Attack crit odds use a strict 10 percent boundary',() => {
  const critical = scenario('Warrior');
  const ordinary = scenario('Warrior');
  G.act(critical,'Attack',[0],rolls(0,.099));
  G.act(ordinary,'Attack',[0],rolls(0,.1));
  assert.equal(hp(critical)[0],37);
  assert.equal(hp(ordinary)[0],41);
});

test('Defend halves damage until the defender’s next turn',() => {
  const state = scenario('Warrior',1);
  G.act(state,'Defend');
  G.advance(state,noCrit);
  assert.equal(state.heroes[0].hp,33);
  advance(state);
  assert.equal(state.battle.round,2);
  assert.equal(state.battle.defend[0],undefined);
});

test('Enemy targeting uses the 3:2 weight on living front and rear slots',() => {
  const state = heroes('Warrior','Warrior','Warrior','Warrior');
  G.start(state);
  state.battle.queue = [{side:'enemy',index:0},{side:'enemy',index:1}];
  G.advance(state,rolls(.59,0));
  G.advance(state,rolls(.60,0));
  assert.deepEqual(Array.from(state.heroes,hero => hero.hp),[34,33,33,34]);
});

test('Cleave hits three adjacent slots and sets a round-four cooldown',() => {
  const state = scenario('Warrior',4);
  G.act(state,'Cleave',[1],noCrit);
  assert.deepEqual(hp(state),[41,41,41,50]);
  assert.equal(state.battle.ready[0],4);
});

test('Oathshield and Defend halve without stacking, then expire on the caster turn',() => {
  const state = heroes('Paladin','Warrior');
  G.start(state);
  state.battle.enemies = [{name:'Target',hp:50,attack:14,defense:2,speed:1}];
  state.battle.queue = G.order(state);
  advance(state);
  G.act(state,'Defend');
  advance(state);
  G.act(state,'Oathshield',[1]);
  G.advance(state,rolls(.99,0));
  assert.equal(state.heroes[1].hp,30);
  advance(state);
  G.act(state,'Defend');
  advance(state);
  assert.equal(state.battle.shields[1],undefined);
});

test('Mending Touch uses max HP and shares the Paladin cooldown',() => {
  const state = scenario('Paladin');
  state.heroes[0].hp = 10;
  G.act(state,'Mending Touch',[0]);
  assert.equal(state.heroes[0].hp,19);
  assert.equal(state.battle.ready[0],4);
});

test('Twin Shot can split targets or hit the same target twice',() => {
  const split = scenario('Ranger');
  const single = scenario('Ranger');
  G.act(split,'Twin Shot',[0,1],noCrit);
  G.act(single,'Twin Shot',[0,0],noCrit);
  assert.deepEqual(hp(split),[44,44,50]);
  assert.deepEqual(hp(single),[38,50,50]);
});

test('Shadowstrike applies 150 percent damage and 30 percent base crit',() => {
  const state = scenario('Rogue');
  G.act(state,'Shadowstrike',[0],rolls(0,.29));
  assert.equal(hp(state)[0],28);
});

test('Fireball hits every living enemy at 70 percent damage',() => {
  const state = scenario('Mage');
  state.battle.enemies[1].hp=0;
  G.act(state,'Fireball',[],noCrit);
  assert.deepEqual(hp(state),[43,0,43]);
});

test('Wild Surge single hit does double damage',() => {
  const state = scenario('Sorcerer');
  G.act(state,'Wild Surge',[0],rolls(.2,0,.99));
  assert.deepEqual(hp(state),[30,50,50]);
});

test('Wild Surge small hits roll fresh living targets',() => {
  const state = scenario('Sorcerer');
  state.battle.enemies[0].hp=1;
  G.act(state,'Wild Surge',[0],rolls(.5,0,0,.99,0,0,.99,.99,0,.99));
  assert.deepEqual(hp(state),[0,45,45]);
});

test('Wild Surge mending reaches living allies only',() => {
  const state = heroes('Sorcerer','Warrior','Mage');
  G.start(state);
  state.heroes.forEach((hero,i) => {hero.hp=i === 2 ? 0 : 10;});
  state.battle.enemies.forEach(enemy => {enemy.speed=1;});
  state.battle.queue = G.order(state);
  advance(state);
  G.act(state,'Wild Surge',[0],rolls(.9));
  assert.deepEqual(Array.from(state.heroes,hero => hero.hp),[14,16,0]);
});

test('Victory revives downed heroes before awarding XP and full level-up recovery',() => {
  const state = heroes('Warrior','Mage');
  G.start(state);
  state.heroes[0].xp = 15;
  state.heroes[0].hp = 0;
  state.heroes[1].hp = 2;
  state.battle.enemies.forEach(enemy => {enemy.hp=0;});
  G.advance(state,noCrit);
  assert.deepEqual(Array.from(state.heroes,hero => [hero.level,hero.xp,hero.hp]),[[2,5,38],[1,10,2]]);
  assert.equal(G.totals(state.heroes[0]).defense,7);
  assert.equal(state.gold,16);
  assert.equal(state.wins,1);
});

test('Defeat below the revival fee retains gold and gear and retries the same boss step',() => {
  const state = heroes('Warrior');
  state.wins=4;
  state.gold=9;
  G.start(state);
  state.heroes[0].hp=0;
  G.advance(state,noCrit);
  assert.equal(state.heroes[0].hp,1);
  assert.equal(state.gold,9);
  assert.equal(state.wins,4);
  assert.equal(state.heroes[0].gear['Main Hand'].stats.power,2);
  G.start(state);
  assert.equal(state.battle.enemies[0].boss,true);
});

test('Rest charges exactly five, restores max HP, and respects affordability',() => {
  const state = heroes('Warrior','Mage');
  state.heroes[0].hp=1;
  state.heroes[1].hp=2;
  state.gold=5;
  assert.equal(G.rest(state),true);
  assert.deepEqual(Array.from(state.heroes,hero => hero.hp),[34,20]);
  assert.equal(state.gold,0);
  assert.equal(G.rest(state),false);
});

test('A failed first loot roll never tries the second roll',() => {
  assert.equal(G.drops(1,rolls(.7)).length,0);
});

test('Second drop requires a successful first roll and a second roll below 15 percent',() => {
  assert.equal(G.drops(1,rolls(.69,.15,0,0,0,0)).length,1);
  assert.equal(G.drops(1,rolls(.69,.149,0,0,0,0,0,0,0,0)).length,2);
});

for (const [index,name] of ['Common','Fine','Rare','Epic','Legendary'].entries()) {
  test(`${name} threshold, half-up rounding, and salvage`,() => {
    const first = [0,.55,.82,.94,.99][index];
    const drop = G.drop(1,rolls(0,.75,first,0,0));
    assert.equal(drop.powerLevel,2);
    assert.equal(drop.rarity,name);
    assert.equal(drop.stats.power,[4,5,5,6,8][index]);
    assert.equal(drop.value,[2,3,4,6,9][index]);
    assert.equal(drop.stats.speed,index >= 3 ? 1 : undefined);
  });
}

for (const [slot,typeRoll,expected] of [
  [0,.7,{power:5}],[1,0,{defense:3}],[1,.4,{attack:2}],[1,.8,{attack:2}],
  [2,0,{defense:2,hp:2}],[3,0,{defense:3,hp:4}],[3,.6,{defense:4,hp:4}],
  [4,0,{defense:2,hp:2}],[5,0,{defense:2,hp:4}],[6,0,{defense:2,hp:2}],[7,0,{attack:2,hp:2}]
]) {
  test(`Gear template for ${G.slots[slot]} with type roll ${typeRoll}`,() => {
    const drop = G.drop(2,rolls((slot+.5)/8,.749,0,typeRoll));
    assert.equal(drop.slot,G.slots[slot]);
    assert.deepEqual(plain(drop.stats),expected);
  });
}

test('Epic or Legendary can roll +5 crit instead of Speed',() => {
  const result = G.drop(1,rolls(0,0,.99,.8,.5));
  assert.deepEqual(plain(result.stats),{power:8,crit:5});
});

test('Class restrictions prevent equipping prohibited gear',() => {
  const state = heroes('Mage','Sorcerer','Rogue','Paladin');
  const shield = item('Off Hand','shield',{defense:2});
  const armor = item('Body','heavy',{defense:2,hp:2});
  const weapon = item('Main Hand','two-handed',{power:4});
  for (const hero of state.heroes.slice(0,2)) {
    assert.equal(G.equip(state,hero,shield),false);
    assert.equal(G.equip(state,hero,armor),false);
  }
  assert.equal(G.equip(state,state.heroes[2],weapon),false);
  assert.equal(G.equip(state,state.heroes[3],shield),true);
});

test('Two-handed and Off Hand swaps deliver displaced gear to the bag in both directions',() => {
  const state = heroes('Warrior');
  const hero = state.heroes[0];
  const shield = item('Off Hand','shield',{defense:2});
  const weapon = item('Main Hand','two-handed',{power:4});
  G.equip(state,hero,shield);
  assert.equal(G.conflict(hero,weapon),'Off Hand');
  G.equip(state,hero,weapon);
  assert.equal(hero.gear['Off Hand'],undefined);
  assert.equal(hero.personalBag.length,2);
  assert.equal(G.conflict(hero,shield),'Main Hand');
  G.equip(state,hero,shield);
  assert.equal(hero.gear['Main Hand'],undefined);
  assert.equal(hero.personalBag.at(-1),weapon);
});

test('Equipped HP raises the cap without healing and removal clamps current HP',() => {
  const state = heroes('Warrior');
  const hero = state.heroes[0];
  G.equip(state,hero,item('Body','light',{hp:5}));
  assert.equal(hero.hp,34);
  assert.equal(G.totals(hero).hp,39);
  G.rest(state);
  G.equip(state,hero,item('Body','light',{hp:2}));
  assert.equal(hero.hp,36);
});

function browser(initial,withAudio=false,rng=() => .77,withMusic=false,fullscreenMode='available') {
  const listeners = {};
  let markup = '';
  let rows = [];
  let log = null;
  let turnList = null;
  let reportLog = null;
  let gearItemPreview = null;
  const scrollCalls = [];
  const root = {
    get innerHTML(){return markup;},
    set innerHTML(value){
      markup=value;
      rows=[...value.matchAll(/data-combat-row="(enemy|hero)"/g)].map(() => ({scrollLeft:0}));
      log=value.includes('<details class="panel battle-log">') ? {open:false} : null;
      turnList=value.includes('class="turn-order-list"') ? {scrollLeft:0} : null;
      reportLog=value.includes('class="report-log"') ? {scrollTop:0,scrollHeight:1200} : null;
      const previewStart = value.indexOf('id="gear-item-preview"');
      gearItemPreview = previewStart >= 0
        ? {innerHTML:value.slice(value.indexOf('>',previewStart)+1,value.indexOf('</div>\n      ',previewStart))}
        : null;
    },
    querySelectorAll:() => rows,
    querySelector(selector){
      if (selector === '.battle-log') return log;
      if (selector === '.turn-order-list') return turnList;
      if (selector === '.report-log') return reportLog;
      if (selector === '#gear-item-preview') return gearItemPreview;
      return null;
    },
    addEventListener:(name,fn) => {listeners[name]=fn;}
  };
  let saved = initial;
  const downloads = [];
  const blobs = new Map();
  let refuseDownload = false;
  const gameMenu = {addEventListener:(_,fn) => {listeners.openMenu=fn;}};
  const dialog = {
    innerHTML:'',open:false,
    addEventListener:(name,fn) => {listeners['dialog-'+name]=fn;},
    querySelector:() => ({click(){}}),
    showModal(){this.open=true;},
    close(){this.open=false;listeners['dialog-close']();}
  };
  const toolbarMenu = {open:false,contains:()=>false};
  const toolbarToggle = {focus(){}};
  const helpToggle = {addEventListener:(_,fn)=>{listeners.help=fn;}};
  const helpDialog = {open:false,addEventListener:(name,fn)=>{listeners['help-'+name]=fn;},
    showModal(){this.open=true;},close(){this.open=false;listeners['help-close']();}};
  const notes = [];
  const partyPreview = {hidden:true,innerHTML:'',contains:()=>false,querySelector:()=>null,
    addEventListener:(name,fn)=>{listeners['preview-'+name]=fn;}};
  const soundToggle = {
    textContent:'Sound On',
    addEventListener:(_,fn) => {listeners.sound=fn;},
    setAttribute(){}
  };
  const param = () => ({value:1,setValueAtTime(){},exponentialRampToValueAtTime(){}});
  const audioNode = () => ({connect(){},gain:param(),frequency:param(),Q:param(),start(){},stop(){}});
  class AudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    sampleRate = 100;
    createGain = audioNode;
    createOscillator = audioNode;
    createDynamicsCompressor = () => ({...audioNode(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});
    createConvolver = audioNode;
    createBufferSource = audioNode;
    createBiquadFilter = audioNode;
    createWaveShaper = audioNode;
    createBuffer = (_,length) => ({getChannelData:() => new Float32Array(length)});
  }
  const players = [];
  const musicToggle = {
    textContent:'Music Off',
    'aria-pressed':'false',
    addEventListener:(_,fn) => {listeners.music=fn;},
    setAttribute(name,value){this[name]=value;}
  };
  class Audio {
    paused = true;
    plays = 0;
    constructor(){players.push(this);}
    play(){this.paused=false;this.plays++;return Promise.resolve();}
    pause(){this.paused=true;}
  }
  const fullscreenToggle = {addEventListener:(_,fn)=>{listeners.fullscreen=fn;}};
  const fullscreenStatus = {hidden:true,textContent:''};
  let fullscreenElement = null;
  function leaveFullscreen(){
    fullscreenElement=null;
    listeners.fullscreenchange();
  }
  const documentElement = {
    async requestFullscreen(){
      if (fullscreenMode==='denied') throw Error('Browser denied full screen');
      fullscreenElement=documentElement;
      listeners.fullscreenchange();
    }
  };
  let nextId=0;
  const timers = new Map();
  const observedUi = ui.replace('audioEngine = createSfxEngine(audioContext,audioOutput);',
    'audioEngine = observeSfxEngine(createSfxEngine(audioContext,audioOutput),SFX);');
  vm.runInNewContext(engine+'\n'+observedUi,{
    document:{
      documentElement,
      fullscreenEnabled:fullscreenMode!=='unavailable',
      get fullscreenElement(){return fullscreenElement;},
      async exitFullscreen(){leaveFullscreen();},
      addEventListener:(name,fn)=>{listeners[name]=fn;},
      querySelector(selector) {
        if (selector === '#fullscreen-toggle') return fullscreenToggle;
        if (selector === '#fullscreen-status') return fullscreenStatus;
        if (selector === '#sound-toggle') return soundToggle;
        if (selector === '#music-toggle') return musicToggle;
        if (selector === '#game-menu') return gameMenu;
        if (selector === '#campaign-menu') return dialog;
        if (selector === '#toolbar-menu') return toolbarMenu;
        if (selector === '#toolbar-menu-toggle') return toolbarToggle;
        if (selector === '#help-toggle') return helpToggle;
        if (selector === '#help-menu') return helpDialog;
        if (selector === '#party-preview') return partyPreview;
        return root;
      },
      createElement:() => ({click(){downloads.push({name:this.download,payload:blobs.get(this.href).parts[0]});},remove(){}}),
      body:{append(){}}
    },
    Blob:class {constructor(parts){this.parts=parts;}},
    URL:{
      createObjectURL(blob) {
        if (refuseDownload) throw new Error('Download unavailable');
        const url='blob:test-'+downloads.length;
        blobs.set(url,blob);
        return url;
      },
      revokeObjectURL:url=>blobs.delete(url)
    },
    AudioContext:withAudio ? AudioContext : undefined,
    Audio:withMusic ? Audio : undefined,
    Math:Object.assign(Object.create(Math),{random:rng}),
    observeSfxEngine:(engine,recipes) => ({
      play(recipe,parameters,when){
        engine.play(recipe,parameters,when);
        notes.push(Object.keys(recipes).find(key => recipes[key] === recipe));
      }
    }),
    localStorage:{getItem:() => saved,setItem:(_,data) => {saved=data;},removeItem:() => {saved=undefined;}},
    setTimeout(fn,delay){if (delay===0) {fn();return 0;} timers.set(++nextId,fn);return nextId;},
    scrollTo:(left,top)=>scrollCalls.push([left,top]),
    clearTimeout(id){timers.delete(id);}
  });
  return {
    root, notes, gearItemPreview:()=>gearItemPreview, fullscreenToggle, fullscreenStatus, toggleFullscreen:()=>listeners.fullscreen(), escapeFullscreen:leaveFullscreen, soundToggle, scrollCalls, players, musicToggle, toggleMusic:()=>listeners.music(), reportLog:()=>reportLog, toggleSound:() => listeners.sound(),
    toolbarMenu, helpDialog, openHelp:()=>listeners.help(),
    dialog, downloads, openGame:() => listeners.openMenu(),
    refuseDownload:()=>{refuseDownload=true;},
    gameClick:command=>{
      assert.ok(dialog.open && dialog.innerHTML.includes(`data-command="${command}"`));
      listeners['dialog-click']({target:{closest:()=>({dataset:{command}})}});
    },
    chooseSave:payload=>listeners['dialog-change']({target:{id:'campaign-file',files:[{text:async()=>payload}]}}),
    pendingTurns:() => timers.size,
    partyPreview,
    previewCard(event,command,value) {
      const card={dataset:{command,value},matches:()=>true,contains:node=>node===card};
      card.closest=()=>card;
      listeners[event]({target:card,pointerType:'mouse'});
      return card;
    },
    leaveCard:(card,mode='pointerout')=>listeners[mode]({target:card,pointerType:'mouse',relatedTarget:null}),
    closePreview:()=>listeners['preview-click']({target:{closest:()=>({dataset:{command:'close-party-preview'}})}}),
    previewClick(value) {
      if(partyPreview.innerHTML.includes('loot-compare-shell')) {
        const choice=partyPreview.innerHTML.match(new RegExp(`<button[^>]+data-command="select-loot-recipient" data-value="${value}:[^"]+"[^>]*>`))?.[0];
        assert.ok(choice,'Expected a selectable loot recipient');
        if(choice.includes(' disabled')) return;
        const selected=choice.match(/data-value="([^"]+)"/)[1];
        listeners['preview-click']({target:{closest:()=>({dataset:{command:'select-loot-recipient',value:selected}})}});
        listeners['preview-click']({target:{closest:()=>({dataset:{command:'confirm-loot-recipient',value:''}})}});
        return;
      }
      const markup=partyPreview.innerHTML.match(new RegExp(`<button[^>]+data-command="apply-party-gear" data-value="${value}"[^>]*>`))?.[0];
      assert.ok(markup,'Expected a Compare Party action');
      listeners['preview-click']({target:{closest:()=>({dataset:{command:'apply-party-gear',value},disabled:markup.includes(' disabled')})}});
    },
    raw:() => saved, state:() => JSON.parse(saved),
    change:(id,value,dataset={}) => listeners.change({target:{id,value,dataset}}),
    submitBagTransfer:value=>listeners.submit({preventDefault(){},target:{id:"bag-transfer-form",elements:{destination:{value}}}}),
    submitPetName:value=>listeners.submit({preventDefault(){},target:{id:'pet-name-form',elements:{petName:{value}}}}),
    submitHeroName:value=>listeners.submit({preventDefault(){},target:{id:'hero-name-form',elements:{heroName:{value}}}}),
    input:(value,dataset,id) => listeners.input({target:{value,dataset,id}}),
    click:(command,value='',pointerType='') => {
      if(command==='accept-mission' && !root.innerHTML.includes(`data-command="${command}" data-value="${value}"`)) {
        const id=value||'stoneback-troll';
        const base=({'elite-stoneback':'stoneback-troll','elite-cyclops':'cyclops-warlord','elite-ogre':'two-headed-ogre','elite-vortex':'vortex-eye-beast'})[id]||id;
        assert.ok(root.innerHTML.includes(`data-command="open-zone" data-value="${base}"`),'Expected zone destination');
        listeners.click({target:{closest:()=>({dataset:{command:'open-zone',value:base},focus(){}})}});
        if(base!==id) listeners.click({target:{closest:()=>({dataset:{command:'zone-mode',value:base+':elite'},focus(){}})}});
      }
      assert.ok(root.innerHTML.includes(`data-command="${command}" data-value="${value}"`),
        `The rendered page must offer ${command} ${value}`);
      listeners.click({pointerType,target:{closest:() => ({dataset:{command,value},focus(){}})}});
    },
    tick:() => {
      const [id,action] = timers.entries().next().value;
      timers.delete(id);
      action();
    }
  };
}

test('Creation controls save a named Warrior in a four-hero party and escape player text',() => {
  const page = browser();
  page.input('<Rowan>',{},'warrior-name');
  page.click('create');
  assert.deepEqual(page.state().heroes.map(hero=>hero.kind),['Warrior','Paladin','Ranger','Mage']);
  assert.equal(page.state().heroes[0].name,'<Rowan>');
  assert.match(page.root.innerHTML,/&lt;Rowan&gt;/);
  assert.equal(page.state().mission,'stoneback-troll');
  assert.equal(G.missionStep(page.state()),0);
  assert.equal(page.state().battle,null);
  assert.equal(page.pendingTurns(),0);
  assert.match(page.root.innerHTML,/Active mission · Stoneback Troll/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="battle"[^>]* disabled/);
  beginBattle(page);
  assert.equal(page.state().battle.level,1);
});

test('Mid-battle reload preserves Twin Shot target selection and resumes the action',() => {
  const page = browser(JSON.stringify(heroes('Ranger','Warrior')));
  home(page);
  page.click('accept-mission');
  home(page);
  beginBattle(page);
  page.click('action','Twin Shot');
  page.click('target','0');
  const resumed = browser(page.raw());
  assert.match(resumed.root.innerHTML,/shot 2 of 2/);
  resumed.click('target','0');
  assert.equal(resumed.state().battle.ready[0],4);
  assert.equal(resumed.state().battle.selection,null);
});

test('Unresolved loot resumes and each decision updates the save',() => {
  const state = heroes('Warrior');
  state.loot = [item('Off Hand','shield',{defense:2}),item('Main Hand','two-handed',{power:4}),
    {...item('Charm','charm',{hp:2}),value:5}];
  const page = browser(JSON.stringify(state));
  page.click('equip');
  assert.equal(page.state().heroes[0].gear['Off Hand'].stats.defense,2);
  const resumed = browser(page.raw());
  assert.match(resumed.root.innerHTML,/Off Hand becomes empty/);
  resumed.click('keep');
  resumed.click('salvage');
  assert.equal(resumed.state().gold,15);
  assert.equal(resumed.state().bag.length,1);
  assert.equal(resumed.state().loot.length,0);
  resumed.click('party');
  resumed.click('bag','0');
  resumed.click('equip');
  assert.equal(resumed.state().heroes[0].gear['Main Hand'].stats.power,4);
  assert.equal(resumed.state().heroes[0].gear['Off Hand'],undefined);
  assert.equal(resumed.state().bag.length,0);
  assert.equal(resumed.state().heroes[0].personalBag.length,2);
});

test('An end-to-end four-hero run defeats the Troll and can start the next cycle',() => {
  const state = heroes('Warrior','Paladin','Ranger','Mage');
  for (let fight=0;fight<5;fight++) {
    G.start(state);
    for (let turn=0;state.battle && turn<200;turn++) {
      advance(state);
      if (!state.battle) break;
      const index = state.battle.queue[state.battle.cursor].index;
      const targets = G.living(state.battle.enemies);
      const weakest = targets.sort((a,b) => state.battle.enemies[a].hp-state.battle.enemies[b].hp)[0];
      const ready = (state.battle.ready[index] ?? 0) <= state.battle.round;
      if (ready && index === 0) G.act(state,'Cleave',[weakest],noCrit);
      else if (ready && index === 2) G.act(state,'Twin Shot',[weakest,targets[1] ?? weakest],noCrit);
      else if (ready && index === 3) G.act(state,'Fireball',[],noCrit);
      else G.act(state,'Attack',[weakest],noCrit);
    }
    assert.equal(state.wins,fight+1);
    if (fight < 4) assert.equal(G.rest(state),true);
  }
  assert.match(state.notice,/Emberwood milestone reached/);
  assert.equal(state.heroes[0].level,4);
  assert.equal(state.gold,75);
  G.start(state);
  assert.equal(state.battle.enemies.length,4);
  assert.ok(state.battle.enemies.every(enemy => !enemy.boss));
});

test('The offline game embeds the Emberwood, Frostbound, and Foundry illustrations as distinct WebP images',() => {
  const assets = [...html.matchAll(/url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)/g)];
  assert.equal(assets.length,166);
  assert.equal(new Set(assets.map(asset => asset[1])).size,166);
  for (const [,encoded] of assets) {
    const webp = Buffer.from(encoded,'base64');
    assert.equal(webp.toString('ascii',0,4),'RIFF');
    assert.equal(webp.toString('ascii',8,12),'WEBP');
    assert.equal(webp.readUInt32LE(4)+8,webp.length);
  }
  for (const portrait of [...Object.keys(classes).map(kind => kind.toLowerCase()),
    'thornwolf','slinker','brute','slime','imp','troll']) {
    assert.ok(html.includes(`.portrait-${portrait}{background-image:`));
  }
});

test('A v0.001 mid-battle save uses the original key and loads without rewriting its state',() => {
  const state = scenario('Ranger');
  state.battle.enemies[0].name = 'Thornwolf';
  state.battle.selection = {action:'Twin Shot',targets:[0]};
  const legacy = JSON.stringify(state);
  const resumed = browser(legacy);
  assert.equal(resumed.raw(),legacy);
  assert.match(ui,/const saveKey = 'aethervale-v0\.001'/);
  assert.match(resumed.root.innerHTML,/portrait-thornwolf/);
  assert.match(resumed.root.innerHTML,/portrait-ranger/);
  assert.match(resumed.root.innerHTML,/shot 2 of 2/);
});

test('Battle portraits expose the acting unit, selectable targets, damage, and downed state',() => {
  const state = scenario('Warrior',2);
  state.battle.enemies[0].name = 'Thornwolf';
  state.battle.enemies[0].hp = 1;
  state.battle.enemies[1].name = 'Mire Slime';
  const page = browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/Illustrated Emberwood battlefield/);
  assert.match(page.root.innerHTML,/aria-current="true"/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="target"/);
  page.click('action','Attack');
  assert.match(page.root.innerHTML,/<button[^>]+data-command="target" data-value="0"[^>]*>[\s\S]*?portrait-thornwolf/);
  page.click('target','0');
  assert.equal(page.state().battle.enemies[0].hp,0);
  assert.match(page.root.innerHTML,/1 damage taken/);
  assert.match(page.root.innerHTML,/Downed/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="target"/);
  page.tick();
  page.tick();
  assert.equal(page.state().battle.round,2);
});

test('An ally-targeting ability offers hero portraits only',() => {
  const state = scenario('Paladin',2);
  state.battle.enemies[0].name = 'Cinder Imp';
  const page = browser(JSON.stringify(state));
  page.click('action','Oathshield');
  assert.equal((page.root.innerHTML.match(/data-command="target"/g) ?? []).length,1);
  assert.match(page.root.innerHTML,/data-value="0"><span class="portrait portrait-paladin"/);
});

test('A full fight renders both sides before the full-width combat command dock',() => {
  const state = heroes('Warrior','Paladin','Ranger','Rogue');
  state.wins=3;
  G.start(state);
  advance(state);
  const page = browser(JSON.stringify(state));
  assert.deepEqual([...page.root.innerHTML.matchAll(/data-combat-row="([^"]+)"/g)].map(match => match[1]),['enemy','hero']);
  assert.equal((page.root.innerHTML.match(/portrait portrait-/g) ?? []).length,12);
  assert.match(html,/\.battlefield \.combat\{[^}]*grid-auto-flow:column[^}]*overflow-x:auto/);
  assert.match(page.root.innerHTML,/data-combat-row="enemy"[\s\S]*data-combat-row="hero"[\s\S]*<section class="battle-controls"[^>]+>[\s\S]*data-command="action"/);
  assert.doesNotMatch(html,/\.battle-controls\{[^}]*position:fixed/);
});

test('Selecting actions and the first Twin Shot target preserves both row positions',() => {
  const state = scenario('Ranger',8);
  state.battle.enemies.forEach(enemy => {enemy.name='Thornwolf';});
  const page = browser(JSON.stringify(state));
  page.root.querySelectorAll()[0].scrollLeft=238;
  page.root.querySelectorAll()[1].scrollLeft=14;
  page.click('action','Twin Shot');
  assert.deepEqual(page.root.querySelectorAll().map(row => row.scrollLeft),[238,14]);
  page.click('target','6');
  assert.match(page.root.innerHTML,/shot 2 of 2/);
  assert.deepEqual(page.root.querySelectorAll().map(row => row.scrollLeft),[238,14]);
});

test('Battle log starts collapsed, stays open once expanded, and reopens collapsed after a reload',() => {
  const state = scenario('Warrior');
  state.battle.log.push('A turn was resolved.');
  const page = browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/<details class="panel battle-log"><summary>Battle log<\/summary>/);
  assert.equal(page.root.querySelector('.battle-log').open,false);
  page.root.querySelector('.battle-log').open=true;
  page.click('action','Attack');
  assert.equal(page.root.querySelector('.battle-log').open,true);
  assert.equal(browser(page.raw()).root.querySelector('.battle-log').open,false);
});

test('Portrait frames contain the full image without tiling or stretching it',() => {
  const portraitRules = [...html.matchAll(/(?:^|\{)\.portrait\{([^}]+)\}/gm)].map(match => match[1]);
  assert.match(portraitRules[0],/aspect-ratio:5\/4/);
  assert.match(portraitRules[0],/background-size:contain/);
  assert.match(portraitRules[0],/background-repeat:no-repeat/);
  assert.ok(portraitRules.every(rule => !/background-size:(?!contain)/.test(rule)));
});

test('Party & Gear renders a full character portrait with all eight slots and current item names',() => {
  assert.ok(html.includes("block-size:clamp(15rem,30vw,18rem)"));
  assert.ok(html.includes(".hero-portrait{min-height:0;background-position:center;background-repeat:no-repeat;background-size:contain}"));
  assert.ok(html.includes("select.hero-picker{display:block;box-sizing:border-box;width:max-content;max-width:100%}"));
  const state = heroes('Warrior');
  const existing = {...item('Off Hand','shield',{defense:3}),name:'Bark Shield'};
  G.equip(state,state.heroes[0],existing);
  const page = browser(JSON.stringify(state));
  page.click('party');
  assert.ok(page.root.innerHTML.includes('<select id="hero" class="hero-picker">'));
  assert.match(page.root.innerHTML,/class="hero-portrait portrait-warrior"/);
  assert.deepEqual([...page.root.innerHTML.matchAll(/data-gear-slot="([^"]+)"/g)].map(match => match[1]),
    ['head','main-hand','hands','feet','charm','off-hand','body','legs']);
  for(const side of ["left","right"]){
    const stack=page.root.innerHTML.split("gear-stack gear-stack-"+side)[1].split(side==="left"?"gear-stack gear-stack-right":"<aside")[0];
    assert.equal((stack.match(/data-gear-slot=/g)??[]).length,4);
  }
  assert.ok(html.includes("width:var(--gear-tile);height:var(--gear-tile)"));
  assert.ok(html.includes(".gear-slot [data-slot-art]{display:block;width:2rem"));
  assert.match(page.root.innerHTML,/<strong>Main Hand<\/strong><small class="rarity-common">Iron Sword<\/small>/);
  assert.match(page.root.innerHTML,/<strong>Off Hand<\/strong><small class="rarity-common">Bark Shield<\/small>/);
  assert.equal((page.root.innerHTML.match(/<small class="muted">Empty<\/small>/g) ?? []).length,6);
});

test('Base stats include level growth and green equipped values show only positive gear bonuses',() => {
  const state = heroes('Mage');
  const hero = state.heroes[0];
  hero.level=2;
  hero.hp=25;
  G.equip(state,hero,item('Charm','charm',{attack:2,hp:2,crit:5}));
  G.equip(state,hero,item('Main Hand','one-handed',{power:5}));
  const page = browser(JSON.stringify(state));
  page.click('party');
  const markup = page.root.innerHTML;
  assert.match(markup,/aria-label="Base and equipped hero stats"/);
  assert.match(markup,/>Max HP<\/dt><dd><strong class="up">26<\/strong>\s*<small class="up">\+2<\/small>\s*<small class="muted">Base 24/);
  assert.match(markup,/>Attack<\/dt><dd><strong class="up">14<\/strong>\s*<small class="up">\+2<\/small>\s*<small class="muted">Base 12/);
  assert.match(markup,/>Weapon power<\/dt><dd><strong class="up">5<\/strong>\s*<small class="up">\+5<\/small>\s*<small class="muted">Base 0/);
  assert.match(markup,/>Defense<\/dt><dd><strong>3<\/strong>\s*<small class="muted">Base 3/);
  assert.match(markup,/>Speed<\/dt><dd><strong>5<\/strong>\s*<small class="muted">Base 5/);
  assert.match(markup,/>Crit chance<\/dt><dd><strong class="up">15%<\/strong>\s*<small class="up">\+5 pp<\/small>\s*<small class="muted">Base 10%/);
});

test('Changing the selected hero refreshes the portrait slots and stat comparison',() => {
  const page = browser(JSON.stringify(heroes('Warrior','Rogue')));
  page.click('party');
  page.change('hero','1');
  assert.match(page.root.innerHTML,/<strong>Main Hand<\/strong><small class="rarity-common">Dagger<\/small>/);
  assert.match(page.root.innerHTML,/>Speed<\/dt><dd><strong>9<\/strong>\s*<small class="muted">Base 9/);
  assert.doesNotMatch(page.root.innerHTML,/Iron Sword/);
});

test('The unresolved loot screen retains its existing comparison and actions',() => {
  const state = heroes('Warrior','Paladin');
  state.heroes[1].name='Soriynn of Emberwood';
  state.loot = [{...item('Off Hand','shield',{defense:2}),value:2}];
  const page = browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/<h1>Battle loot<\/h1>/);
  assert.doesNotMatch(page.root.innerHTML,/hero-profile|gear-figure|gear-stats/);
  assert.match(page.root.innerHTML,/data-command="equip"/);
  assert.match(page.root.innerHTML,/data-command="keep"/);
  assert.match(page.root.innerHTML,/data-command="salvage"/);
  assert.ok(page.root.innerHTML.includes('<select id="hero" class="hero-picker">'));
  page.change('hero','1');
  assert.match(page.root.innerHTML,/<option value="1" selected>Soriynn of Emberwood · Paladin/);
  assert.equal(page.state().view.heroIndex,1);
});

test('Salvaging a selected bag item pays its saved value and removes exactly that copy',() => {
  const state = heroes('Warrior');
  const drop = {...item('Off Hand','shield',{defense:4}),value:7};
  state.bag=[{...drop,value:2},drop,{...drop,value:9}];
  const page = browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','1');
  assert.match(page.root.innerHTML,/Salvage · 7 gold/);
  page.click('salvage');
  const saved = page.state();
  assert.equal(saved.gold,17);
  assert.deepEqual(saved.bag.map(entry => entry.value),[2,9]);
  assert.deepEqual(saved.heroes[0].gear,plain(state.heroes[0].gear));
  assert.equal(saved.view.selectedBag,null);
  assert.doesNotMatch(page.root.innerHTML,/data-command="salvage"/);
});

test('A starter weapon from an older save salvages for one gold without rewriting its item data',() => {
  const state = heroes('Warrior');
  G.equip(state,state.heroes[0],{...item('Main Hand','one-handed',{power:4}),value:3});
  state.bag=state.heroes[0].personalBag.splice(0);
  delete state.heroes[0].personalBag;
  assert.equal(state.bag[0].value,undefined);
  const page = browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  assert.equal(Object.hasOwn(page.state().bag[0],'value'),false);
  assert.match(page.root.innerHTML,/Salvage · 1 gold/);
  page.click('salvage');
  assert.equal(page.state().gold,11);
  assert.equal(page.state().heroes[0].gear['Main Hand'].stats.power,4);
  assert.equal(page.state().bag.length,0);
});

test('A bag salvage is saved once and the sold item stays gone after reload',() => {
  const state = heroes('Warrior');
  state.bag=[{...item('Charm','charm',{hp:2}),value:3}];
  const page = browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  page.click('salvage');
  const resumed = browser(page.raw());
  assert.equal(resumed.state().gold,13);
  assert.deepEqual(resumed.state().bag,[]);
  assert.match(resumed.root.innerHTML,/Bag is empty/);
  assert.doesNotMatch(resumed.root.innerHTML,/data-command="salvage"/);
});

test('An equipped item has no salvage control, even when the hero is switched',() => {
  const page = browser(JSON.stringify(heroes('Warrior','Rogue')));
  page.click('party');
  assert.doesNotMatch(page.root.innerHTML,/data-command="salvage"/);
  page.change('hero','1');
  assert.match(page.root.innerHTML,/<strong>Main Hand<\/strong><small class="rarity-common">Dagger<\/small>/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="salvage"/);
  assert.equal(page.state().gold,10);
});

test('Each battlefield role uses its approved portrait from the supplied artwork',() => {
  const expected = {
    warrior:'b92ef5152ac1fdd3d3f7ae7492b0ed2fddc064702b348334cb0177f57b09a860',
    paladin:'46162fc95a23198995c320b61354ec6e600773c6b179cbbe7c281d7f8d5a9548',
    ranger:'193c8f80ad7b6bf56d9c2eb2fecf2cad3dccf0cc5df402c9a1ac385ac86a7498',
    rogue:'1bbb69aa6fe721c616752d5b909d5cf9dd977cccb0d567eee2d5beb4c3f9ff7d',
    mage:'87a32b18bb8209d21a132350030c1e86bac953d7e39b11b002f0a4541af07a9c',
    sorcerer:'2f2167d5ec8cd42f40fd4d14a52688ac0980fb5515d2ce6e5351f2efb32b18db',
    thornwolf:'9f0a43955b1e2e7028877e08b8adef6084ea6f1670fdaa7719e5122777761d06',
    slinker:'a713ef057f4dd1cd722d7cc6d6b7c3fd609364d27a99ea28ea43e55119628ba9',
    brute:'c72f3e9ecd60b6b80a728cf25b32af51473719f71f58c0729f666d2259a6d3fb',
    slime:'7440469c21e80ba2cb485241fb056cd119256d3e8203572a76899d2e9366d7ef',
    imp:'43d6f2d36738bcb3359276122ba6756fe0d0277206c94d91b055a2bfa09c886e',
    troll:'c1e3d2adefb80a34f2b806aaabcf0ea0aa3f7bf12be50104f95d769f7c486064',
    cyclops:'f089672e3faba6d0681637c3cc45d7cb38858f37e7a9db31461c80c3e610dbb8',
    ogre:'80c33e0e2b1f908d99a560f5723d1530432ae41f360dc6863684d3d125623cd5',
    vortex:'0e8d5f0fce3ee5b30fb1e374fd6599e3e128f5ef3710a4ca57b0e0efaea3719c'
  };
  const portraits = [...html.matchAll(/\.portrait-([a-z]+)\{background-image:url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)\}/g)];
  assert.equal(portraits.length,15);
  const actual = Object.fromEntries(portraits.map(([,role,encoded]) =>
    [role,createHash('sha256').update(Buffer.from(encoded,'base64')).digest('hex')]));
  assert.deepEqual(actual,expected);
});

test('Each backdrop uses the approved scenery from the supplied ZIP',() => {
  const expected = {
    outpost:'c125e42df2df27f11e3d26f9eb38af41dd1aa775582eb9e7ca532386d785c925',
    ruins:'f57df6d3a9ad649b3d8ec42ffbede2ea63a3532143b6dfa258a5ab58edba317a',
    mill:'f01e08151962037a53dbdecb4e927c96a0fe17dada5d10bfc23a15cbfafb06b2',
    bridge:'f3d7a13b5dbeb858fcbfbfd3fd7478e6da7a38f52170a494d31dd919f8044f81'
  };
  const assets = [...html.matchAll(/--scenery-([a-z]+):url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)/g)];
  assert.equal(assets.length,4);
  for (const [role,encoded] of assets.map(match => match.slice(1))) {
    assert.equal(createHash('sha256').update(Buffer.from(encoded,'base64')).digest('hex'),expected[role]);
    delete expected[role];
  }
  assert.deepEqual(expected,{});
});

test('Forest Outpost appears at the Emberwood hub before and after resting',() => {
  const page = browser(JSON.stringify(heroes('Warrior')));
  assert.match(page.root.innerHTML,/class="emberwood-hub overworld-home" data-scene="outpost"/);
  page.click('inn');
  page.click('rest');
  home(page);
  assert.match(page.root.innerHTML,/class="emberwood-hub overworld-home" data-scene="outpost"/);
  assert.equal(page.state().gold,5);
});

test('The five-step loop selects Ruins, Mill, and Bridge at the approved battle steps',() => {
  const expected = ['ruins','ruins','mill','mill','bridge'];
  for (let wins=0;wins<10;wins++) {
    const state = heroes('Warrior','Rogue');
    state.wins = wins;
    const page = browser(JSON.stringify(state));
    if (wins % 5 === 0) {
      home(page);
      page.click('accept-mission');
      home(page);
    }
    beginBattle(page);
    assert.match(page.root.innerHTML,new RegExp(`class="battlefield" data-scene="${expected[wins % 5]}"`));
    assert.equal(page.state().battle.enemies.some(enemy => enemy.boss),wins % 5 === 4);
  }
});

test('Loading an old battle and retrying it after defeat loads its backdrop and restarts at the route beginning without adding save data',() => {
  const state = heroes('Warrior');
  state.wins = 3;
  G.start(state);
  const oldSave = JSON.stringify(state);
  const first = browser(oldSave);
  assert.match(first.root.innerHTML,/class="battlefield" data-scene="mill"/);
  assert.equal(first.raw(),oldSave);
  state.heroes[0].hp = 0;
  const retry = browser(JSON.stringify(state));
  retry.tick();
  assert.match(retry.root.innerHTML,/class="emberwood-hub overworld-home" data-scene="outpost"/);
  assert.equal(retry.state().wins,3);
  beginBattle(retry);
  assert.match(retry.root.innerHTML,/class="battlefield" data-scene="ruins"/);
  assert.equal(Object.hasOwn(retry.state().battle,'scene'),false);
});

test('Selecting a target is quiet until the basic attack lands',() => {
  const page = browser(JSON.stringify(scenario('Warrior')),true);
  page.click('action','Attack');
  assert.deepEqual(page.notes,[]);
  page.click('target','0');
  assert.deepEqual(page.notes,['swing','hit']);
});

test('Ability hits, guarding, and healing have separate cues',() => {
  const mage = browser(JSON.stringify(scenario('Mage')),true);
  mage.click('action','Fireball');
  assert.deepEqual(mage.notes,['fireball']);
  const warrior = browser(JSON.stringify(scenario('Warrior')),true);
  warrior.click('action','Defend');
  assert.deepEqual(warrior.notes,['block']);
  const paladinState = scenario('Paladin');
  paladinState.heroes[0].hp=10;
  const paladin = browser(JSON.stringify(paladinState),true);
  paladin.click('action','Mending Touch');
  paladin.click('target','0');
  assert.deepEqual(paladin.notes,['mend']);
  assert.equal(paladin.state().heroes[0].hp,19);
});

test('Victory and defeat play distinct cues when the battle resolves',() => {
  const winning = scenario('Rogue',1);
  winning.battle.enemies[0].hp=1;
  const winner = browser(JSON.stringify(winning),true);
  winner.click('action','Attack');
  winner.click('target','0');
  winner.tick();
  assert.equal(winner.notes.at(-1),'victory');
  const losing = scenario('Mage',1);
  losing.heroes[0].hp=1;
  const loser = browser(JSON.stringify(losing),true);
  loser.click('action','Defend');
  loser.tick();
  loser.tick();
  assert.equal(loser.notes.at(-1),'defeat');
});

test('The sound toggle is silent, leaves saves untouched, and allows sound again',() => {
  const state = JSON.stringify(scenario('Warrior'));
  const page = browser(state,true);
  page.toggleSound();
  assert.equal(page.soundToggle.textContent,'Sound Off');
  assert.equal(page.raw(),state);
  page.click('action','Defend');
  assert.deepEqual(page.notes,[]);
  const saved = page.raw();
  page.toggleSound();
  assert.equal(page.soundToggle.textContent,'Sound On');
  assert.equal(page.raw(),saved);
  page.tick();
  assert.deepEqual(page.notes,['hit']);
});

test('The Emberwood merchant displays the supplied portrait and an empty Bag state',() => {
  const portrait = html.match(/--merchant-art:url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)/);
  assert.ok(portrait);
  assert.equal(createHash('sha256').update(Buffer.from(portrait[1],'base64')).digest('hex'),
    'de5c086acf73e31bd1fe097f335c57421771da6c13aca558e76c1952dedd950e');
  const page = browser(JSON.stringify(heroes('Warrior')));
  page.click('merchant');
  assert.match(page.root.innerHTML,/class="merchant-portrait"/);
  assert.match(page.root.innerHTML,/Bag is empty/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="sell"|Iron Sword/);
  home(page);
  assert.match(page.root.innerHTML,/class="emberwood-hub overworld-home"/);
});

test('The merchant buys Bag gear in every slot for its existing salvage value',() => {
  const state = heroes('Warrior');
  state.bag = Array.from(G.slots,(slot,index) =>
    ({...item(slot,'light',{hp:1}),name:slot+' test item',value:index+2}));
  const page = browser(JSON.stringify(state));
  page.click('merchant');
  assert.equal((page.root.innerHTML.match(/data-command="bag"/g) ?? []).length,8);
  for (let index=0;index<8;index++) {
    page.click('bag','0');
    assert.match(page.root.innerHTML,new RegExp(`Sell · ${index+2} gold`));
    page.click('sell','0');
  }
  assert.equal(page.state().gold,54);
  assert.deepEqual(page.state().bag,[]);
  assert.deepEqual(page.state().heroes,plain(state.heroes));
});

test('Selling a starter weapon from a prior save pays one gold and survives reload',() => {
  const state = heroes('Rogue');
  G.equip(state,state.heroes[0],{...item('Main Hand','one-handed',{power:4}),value:4});
  const page = browser(JSON.stringify(state));
  page.click('merchant');
  page.click('personal-bag','0');
  assert.match(page.gearItemPreview().innerHTML,/Dagger[\s\S]*Sell · 1 gold/);
  page.click('sell-personal','0:0');
  const resumed = browser(page.raw());
  assert.equal(resumed.state().gold,11);
  assert.equal(resumed.state().heroes[0].gear['Main Hand'].stats.power,4);
  assert.match(resumed.root.innerHTML,/Sold Dagger for 1 gold/);
  assert.doesNotMatch(resumed.root.innerHTML,/data-command="sell"/);
});

test('Selling one Bag item leaves other items and their prices intact',() => {
  const state = heroes('Warrior');
  state.bag = [
    {...item('Body','heavy',{defense:3}),value:4},
    {...item('Charm','amber',{hp:2}),value:7},
    {...item('Off Hand','shield',{defense:2}),value:3}
  ];
  const page = browser(JSON.stringify(state));
  page.click('merchant');
  page.click('bag','1');
  page.click('sell','1');
  assert.equal(page.state().gold,17);
  assert.deepEqual(page.state().bag.map(entry => entry.value),[4,3]);
  page.click('bag','1');
  page.click('sell','1');
  assert.equal(page.state().gold,20);
  assert.deepEqual(page.state().bag.map(entry => entry.value),[4]);
});

test('An occupied slot previews both items, then swaps exactly those items and saves',() => {
  const state = heroes('Warrior','Rogue');
  const page = browser(JSON.stringify(state));
  page.click('party');
  const before = page.raw();
  assert.equal((page.root.innerHTML.match(/data-command="preview-transfer"/g)??[]).length,1);
  const details=page.gearItemPreview().innerHTML;
  assert.ok(page.root.innerHTML.includes('data-command="preview-transfer" data-value="Main Hand"'));
  page.click('inspect-gear','Head');
  assert.doesNotMatch(page.root.innerHTML,/data-command="preview-transfer"/);
  page.click('inspect-gear','Main Hand');
  page.click('preview-transfer','Main Hand');
  assert.match(page.root.innerHTML,/Swap preview · Main Hand/);
  assert.match(page.root.innerHTML,/Rogue receives Iron Sword/);
  assert.match(page.root.innerHTML,/Warrior receives Dagger/);
  assert.equal(page.raw(),before);
  page.click('confirm-transfer');
  const resumed = browser(page.raw());
  assert.equal(resumed.state().heroes[0].gear['Main Hand'].name,'Dagger');
  assert.equal(resumed.state().heroes[1].gear['Main Hand'].name,'Iron Sword');
  assert.deepEqual(resumed.state().bag,[]);
  assert.equal(resumed.state().gold,10);
});

test('Transfer into an empty slot clamps the sender’s HP and keeps the receiver’s current HP',() => {
  const state = heroes('Warrior','Rogue');
  G.equip(state,state.heroes[0],item('Charm','charm',{hp:8}));
  state.heroes[0].hp=42;
  const page = browser(JSON.stringify(state));
  page.click('party');
  page.click('inspect-gear','Charm');
  page.click('preview-transfer','Charm');
  assert.match(page.root.innerHTML,/Transfer preview · Charm/);
  assert.match(page.root.innerHTML,/Warrior has an empty Charm slot/);
  page.click('confirm-transfer');
  const [sender,recipient] = page.state().heroes;
  assert.equal(sender.gear.Charm,undefined);
  assert.equal(sender.hp,34);
  assert.equal(recipient.gear.Charm.stats.hp,8);
  assert.equal(recipient.hp,24);
});

test('Class restrictions block an illegal item on either side of a swap',() => {
  const state = heroes('Warrior','Mage');
  const shield = item('Off Hand','shield',{defense:2});
  const focus = item('Off Hand','focus',{attack:2});
  G.equip(state,state.heroes[0],shield);
  G.equip(state,state.heroes[1],focus);
  const before = JSON.stringify(state);
  assert.match(G.planGearTransfer(...state.heroes,'Off Hand').reason,/Mage cannot equip shields/);
  assert.match(G.planGearTransfer(...state.heroes.slice().reverse(),'Off Hand').reason,/Mage cannot equip shields/);
  assert.equal(G.transferGear(...state.heroes,'Off Hand'),false);
  assert.equal(JSON.stringify(state),before);
});

test('A two-handed conflict blocks the entire move in either direction',() => {
  const state = heroes('Warrior','Paladin');
  G.equip(state,state.heroes[0],item('Main Hand','two-handed',{power:5}));
  G.equip(state,state.heroes[1],item('Off Hand','shield',{defense:2}));
  const snapshot = JSON.stringify(state);
  assert.match(G.planGearTransfer(...state.heroes,'Main Hand').reason,/two-handed weapon/);
  assert.match(G.planGearTransfer(...state.heroes.slice().reverse(),'Main Hand').reason,/two-handed weapon/);
  assert.match(G.planGearTransfer(...state.heroes.slice().reverse(),'Off Hand').reason,/two-handed weapon/);
  assert.equal(G.transferGear(...state.heroes.slice().reverse(),'Off Hand'),false);
  assert.equal(JSON.stringify(state),snapshot);
});

test('Blocked previews disable confirmation and can be redirected or cancelled without moving gear',() => {
  const state = heroes('Warrior','Mage','Paladin');
  G.equip(state,state.heroes[0],item('Off Hand','shield',{defense:2}));
  const page = browser(JSON.stringify(state));
  page.click('party');
  const before = page.raw();
  page.click('inspect-gear','Off Hand');
  page.click('preview-transfer','Off Hand');
  assert.match(page.root.innerHTML,/Mage cannot equip shields/);
  assert.match(page.root.innerHTML,/data-command="confirm-transfer"[^>]+ disabled/);
  page.change('gear-recipient','2');
  assert.match(page.root.innerHTML,/Paladin receives shield/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="confirm-transfer"[^>]+ disabled/);
  page.click('cancel-transfer');
  assert.doesNotMatch(page.root.innerHTML,/Gear preview/);
  assert.equal(page.raw(),before);
});

test('A solo party has no hero transfer control',() => {
  const page = browser(JSON.stringify(heroes('Warrior')));
  page.click('party');
  assert.doesNotMatch(page.root.innerHTML,/data-command="preview-transfer"/);
});

test('The Outpost opens the inn and shows the supplied innkeeper portrait',() => {
  const portrait = html.match(/--innkeeper-art:url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)/);
  assert.ok(portrait);
  assert.equal(createHash('sha256').update(Buffer.from(portrait[1],'base64')).digest('hex'),
    '5b223f54f8dc25ae7b63a11a852bb495a51c78d22eb850793a4273238570644e');
  const page = browser(JSON.stringify(heroes('Warrior')));
  assert.doesNotMatch(page.root.innerHTML,/data-command="rest"/);
  page.click('inn');
  assert.match(page.root.innerHTML,/Emberwood Inn/);
  assert.match(page.root.innerHTML,/class="inn-portrait"/);
  assert.match(page.root.innerHTML,/Rest · 5 gold/);
});

test('Resting at the inn costs five gold, fully heals all heroes, and saves the result',() => {
  const state = heroes('Warrior','Mage');
  G.equip(state,state.heroes[0],item('Charm','charm',{hp:6}));
  state.heroes[0].hp=2;
  state.heroes[1].hp=1;
  state.gold=5;
  const page = browser(JSON.stringify(state));
  page.click('inn');
  page.click('rest');
  const resumed = browser(page.raw());
  assert.equal(resumed.state().gold,0);
  assert.deepEqual(resumed.state().heroes.map(hero => hero.hp),[40,20]);
  assert.match(resumed.root.innerHTML,/Emberwood Inn/);
  assert.match(resumed.root.innerHTML,/data-command="rest"[^>]+ disabled/);
});

test('A defeated party returns to the Outpost and can see why the Inn is locked',() => {
  const state = heroes('Warrior');
  state.gold=4;
  state.wins=3;
  state.heroes[0].hp=0;
  G.start(state);
  const page = browser(JSON.stringify(state));
  page.tick();
  assert.match(page.root.innerHTML,/class="emberwood-hub overworld-home"/);
  assert.equal(page.state().wins,3);
  assert.equal(page.state().gold,4);
  assert.equal(page.state().heroes[0].hp,1);
  page.click('inn');
  assert.match(page.root.innerHTML,/Finish or abandon your active mission before resting/);
  assert.match(page.root.innerHTML,/data-command="rest"[^>]+ disabled/);
});

const fullParty = () => heroes('Warrior','Paladin','Ranger','Mage');















test('A Ranger uses bow audio and a critical hit uses the critical recipe',() => {
  const page = browser(JSON.stringify(scenario('Ranger')),true,rolls(0,.01));
  page.click('action','Attack');
  page.click('target','0');
  assert.deepEqual(page.notes,['bow','crit']);
});

test('Victory, level-up, and rare loot play in sequence without spending extra combat rolls',() => {
  const state = scenario('Warrior',1);
  state.heroes[0].xp=15;
  state.mission='stoneback-troll';state.wins=4;state.regionalBossClears=['stoneback-troll'];
  state.battle.enemies[0].hp=1;
  const page = browser(JSON.stringify(state),true,rolls(0,.99,.9,.2,.95,.9));
  page.click('action','Attack');
  page.click('target','0');
  page.tick();
  assert.deepEqual(page.notes,['swing','hit','victory','levelup','rare']);
  assert.equal(page.state().loot[0].rarity,'Rare');
});

test('The Troll entrance, interface, and gold transactions use separate cues',() => {
  const state = heroes('Rogue');
  state.wins=4;
  const boss = browser(JSON.stringify(state),true);
  beginBattle(boss);
  assert.deepEqual(boss.notes,['roar']);
  const inn = browser(JSON.stringify(heroes('Warrior')),true);
  inn.click('inn');
  inn.click('rest');
  assert.deepEqual(inn.notes,['click','coin']);
});

test('The campaign map offers the Troll mission and accepting it unlocks Battle',() => {
  const page = browser(JSON.stringify(heroes('Warrior')));
  assert.doesNotMatch(page.root.innerHTML,/data-command="battle"/);
  assert.doesNotMatch(page.root.innerHTML,/aria-label="Trail progress"/);
  assert.equal(page.state().battle,null);
  home(page);
  assert.match(page.root.innerHTML,/<h2 id="campaign-map-title">Overworld map<\/h2>/);
  page.click('accept-mission');
  assert.equal(page.state().mission,'stoneback-troll');
  assert.equal(page.state().gold,10);
  assert.equal(page.state().heroes.length,1);
  assert.doesNotMatch(page.root.innerHTML,/data-command="accept-mission"/);
  home(page);
  beginBattle(page);
  assert.equal(page.state().battle.enemies.length,2);
});

test('A legacy save mid-campaign resumes the Troll mission at its current encounter',() => {
  const state = heroes('Rogue');
  state.wins=2;
  const oldSave=JSON.stringify(state);
  const page=browser(oldSave);
  assert.equal(page.raw(),oldSave);
  assert.match(page.root.innerHTML,/Active mission · Stoneback Troll/);
  beginBattle(page);
  assert.equal(page.state().mission,'stoneback-troll');
  assert.equal(page.state().wins,2);
  assert.match(page.root.innerHTML,/data-scene="mill"/);
});

test('Defeat on the first battle of a later cycle keeps its mission active',() => {
  const state = heroes('Rogue');
  state.wins=5;
  assert.equal(G.acceptMission(state),true);
  G.start(state);
  state.heroes[0].hp=0;
  G.advance(state,noCrit);
  assert.equal(state.mission,'stoneback-troll');
  assert.equal(state.wins,5);
  assert.equal(state.heroes[0].hp,G.totals(state.heroes[0]).hp);
});

test('Final loot keeps the mission active until the last drop is resolved',() => {
  const state = fullParty();
  G.acceptMission(state);
  state.regionalBossClears=['stoneback-troll'];

  state.wins=4;
  G.start(state);
  state.battle.enemies.forEach(enemy => {enemy.hp=0;});
  G.advance(state,() => .01);
  assert.deepEqual(Array.from(state.loot,x=>x.rarity),['Rare','Epic']);
  const page=browser(JSON.stringify(state));
  page.click('keep');
  assert.equal(page.state().mission,'stoneback-troll');
  assert.equal(page.state().heroes.length,4);
  const resumed=browser(page.raw());
  resumed.click('salvage');
  assert.equal(resumed.state().mission,undefined);
  assert.equal(resumed.state().heroes.length,4);
  assert.match(resumed.root.innerHTML,/Stoneback Troll mission complete/);
  home(resumed);
  resumed.click('accept-mission');
  assert.equal(resumed.state().mission,'stoneback-troll');
  assert.equal(resumed.state().wins,5);
});

test('A final victory guarantees Rare loot and completes the mission after resolution',() => {
  const state = heroes('Warrior');
  G.acceptMission(state);
  state.regionalBossClears=['stoneback-troll'];
  state.wins=4;
  G.start(state);
  state.battle.enemies.forEach(enemy => {enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.wins,5);
  assert.equal(state.mission,'stoneback-troll');
  assert.deepEqual(Array.from(state.loot,x=>x.rarity),['Rare']);
  const page=browser(JSON.stringify(state));
  page.click('keep');
  assert.equal(page.state().mission,undefined);
  assert.match(page.state().notice,/Stoneback Troll mission complete/);
});

test('The Cyclops is a separate selectable mission and appears in Forest Ruins',() => {
  const stateAtGate=heroes('Warrior');
  stateAtGate.heroes[0].level=6;
  const page=browser(JSON.stringify(stateAtGate));
  home(page);
  assert.match(page.root.innerHTML,/data-command="open-zone" data-value="stoneback-troll"/);
  page.click('accept-mission','cyclops-warlord');
  assert.equal(page.state().mission,'cyclops-warlord');
  assert.doesNotMatch(page.root.innerHTML,/data-command="accept-mission"/);
  const state=page.state();
  state.wins=4;
  const resumed=browser(JSON.stringify(state));
  home(resumed);
  assert.match(resumed.root.innerHTML,/Face Cyclops Warlord/);
  beginBattle(resumed);
  assert.match(resumed.root.innerHTML,/data-scene="ruins"/);
  assert.match(resumed.root.innerHTML,/portrait-cyclops/);
});

test('Cyclops regular enemies cycle in order across battles and final supports follow party size',() => {
  const regulars=['Goblin Brute','Goblin Slinker','Cinder Imp','Mire Slime','Thornwolf'];
  const sizes=[[2,2,2,3],[2,3,3,4],[3,4,5,6],[4,5,6,8],[5,6,7,8]];
  for (let n=1;n<=4;n++) {
    const state=heroes(...Array(Math.min(n,4)).fill('Warrior'));
    state.mission='cyclops-warlord';
    const names=[];
    for (let step=0;step<4;step++) {
      state.wins=step;
      G.start(state);
      assert.equal(state.battle.enemies.length,sizes[n-1][step]);
      names.push(...state.battle.enemies.map(enemy => enemy.name));
    }
    assert.deepEqual(names,names.map((_,index) => regulars[index%5]));
    state.wins=4;
    G.start(state);
    assert.deepEqual(Array.from(state.battle.enemies,enemy => enemy.name),
      ['Cyclops Warlord',...regulars.slice(0,[1,1,2,2,3][n-1])]);
    const boss=state.battle.enemies[0];
    assert.deepEqual([boss.hp,boss.attack,boss.defense,boss.speed],[282,27,7,5]);
  }
});

function cyclopsFight() {
  const state=heroes('Warrior','Mage');
  state.mission='cyclops-warlord';
  state.wins=4;
  G.start(state);
  state.battle.enemies[0].attack=8;
  return state;
}

function cyclopsTurn(state,round,rng) {
  Object.assign(state.battle,{round,cursor:0,queue:[{side:'enemy',index:0}]});
  G.advance(state,rng);
}

test('Heavy Swing marks on rounds two and five and uses guard without rolling a new target',() => {
  const state=cyclopsFight();
  cyclopsTurn(state,1,rolls(.99,0));
  assert.equal(state.heroes[1].hp,14);
  cyclopsTurn(state,2,rolls(.99));
  assert.equal(state.battle.heavySwingTarget,1);
  assert.equal(state.heroes[1].hp,14);
  state.battle.defend[1]=true;
  state.battle.shields[1]=0;
  cyclopsTurn(state,3,rolls(0));
  assert.equal(state.battle.heavySwingTarget,undefined);
  assert.equal(state.heroes[1].hp,9);
  cyclopsTurn(state,4,rolls(0,0));
  assert.equal(state.heroes[0].hp,32);
  cyclopsTurn(state,5,rolls(0));
  assert.equal(state.battle.heavySwingTarget,0);
});

test('A reloaded Heavy Swing warns about its original target and misses if that hero is downed',() => {
  const state=cyclopsFight();
  cyclopsTurn(state,2,rolls(.99));
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/Heavy Swing incoming · Mage is marked/);
  assert.equal(page.state().battle.heavySwingTarget,1);
  state.heroes[1].hp=0;
  cyclopsTurn(state,3,rolls());
  assert.match(state.battle.log.at(-1),/Heavy Swing misses/);
  assert.equal(state.heroes[0].hp,34);
  assert.equal(state.battle.heavySwingTarget,undefined);
});

test('Defeating the Cyclops during the windup clears its warning even with supporters alive',() => {
  const state=cyclopsFight();
  cyclopsTurn(state,2,rolls(.99));
  state.battle.enemies[0].hp=1;
  state.battle.cursor=0;
  state.battle.queue=[{side:'hero',index:0}];
  G.act(state,'Attack',[0],noCrit);
  assert.equal(state.battle.heavySwingTarget,undefined);
  assert.ok(state.battle.enemies[1].hp);
});

test('Cyclops victory pays twenty XP and fifteen gold plus the regular support reward',() => {
  const state=cyclopsFight();
  state.battle.enemies.forEach(enemy => {enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.gold,28);
  assert.deepEqual(Array.from(state.heroes,hero => [hero.level,hero.xp]),[[2,5],[2,5]]);
  assert.deepEqual(Array.from(state.loot,x=>x.rarity),['Rare']);
  const page=browser(JSON.stringify(state));
  page.click('keep');
  assert.match(page.state().notice,/Cyclops Warlord mission complete/);
});

test('The third mission opens the Ogre boss in Forest Ruins with the supplied portrait',() => {
  const stateAtGate=heroes('Warrior');
  stateAtGate.heroes[0].level=11;
  const page=browser(JSON.stringify(stateAtGate));
  home(page);
  assert.match(page.root.innerHTML,/data-command="open-zone" data-value="stoneback-troll"/);
  assert.match(page.root.innerHTML,/data-command="open-zone" data-value="cyclops-warlord"/);
  page.click('accept-mission','two-headed-ogre');
  assert.equal(page.state().mission,'two-headed-ogre');
  const state=page.state();
  state.wins=4;
  const resumed=browser(JSON.stringify(state));
  home(resumed);
  assert.match(resumed.root.innerHTML,/Face Two-Headed Ogre/);
  beginBattle(resumed);
  assert.match(resumed.root.innerHTML,/data-scene="ruins"/);
  assert.match(resumed.root.innerHTML,/portrait-ogre/);
});

test('The Ogre mission uses the approved enemy cycle, party-scaled support, and boss stats',() => {
  const regulars=['Goblin Brute','Cinder Imp','Goblin Slinker','Thornwolf','Mire Slime'];
  const sizes=[[2,2,2,3],[2,3,3,4],[3,4,5,6],[4,5,6,8],[5,6,7,8]];
  for (let n=1;n<=4;n++) {
    const state=heroes(...Array(Math.min(n,4)).fill('Warrior'));
    state.mission='two-headed-ogre';
    const names=[];
    for (let step=0;step<4;step++) {
      state.wins=step;
      G.start(state);
      assert.equal(state.battle.enemies.length,sizes[n-1][step]);
      names.push(...state.battle.enemies.map(enemy => enemy.name));
    }
    assert.deepEqual(names,names.map((_,index) => regulars[index%5]));
    state.wins=4;
    G.start(state);
    assert.deepEqual(Array.from(state.battle.enemies,enemy => enemy.name),
      ['Two-Headed Ogre',...regulars.slice(0,[1,1,2,2,3][n-1])]);
    const boss=state.battle.enemies[0];
    assert.deepEqual([boss.hp,boss.attack,boss.defense,boss.speed],[480,36,9,3]);
  }
  const mixed=fullParty();
  mixed.mission='two-headed-ogre';
  mixed.wins=4;
  mixed.heroes[0].level=2;
  G.start(mixed);
  assert.equal(mixed.battle.enemies[1].hp,84);
  assert.equal(mixed.battle.enemies[0].hp,480);
});

function ogreFight(...kinds) {
  const state=heroes(...kinds);
  state.mission='two-headed-ogre';
  state.wins=4;
  G.start(state);
  return state;
}

function ogreTurn(state,round,rng) {
  Object.assign(state.battle,{round,cursor:0,queue:[{side:'enemy',index:0}]});
  G.advance(state,rng);
}

test('The Ogre alternates one Crushing Blow with a distinct-target Storm Sweep and honors guards',() => {
  const state=ogreFight('Warrior','Mage');
  state.battle.enemies[0].attack=9;
  ogreTurn(state,1,rolls(.99,0));
  assert.deepEqual(Array.from(state.heroes,hero => hero.hp),[34,12]);
  state.battle.defend[0]=true;
  ogreTurn(state,2,rolls(0,0,0,0));
  assert.deepEqual(Array.from(state.heroes,hero => hero.hp),[33,7]);
  assert.match(state.battle.log.at(-2),/Storm Sweep: Two-Headed Ogre hits Warrior for 1/);
  assert.match(state.battle.log.at(-1),/Storm Sweep: Two-Headed Ogre hits Mage for 5/);
  ogreTurn(state,3,rolls(.99,0));
  assert.equal(state.heroes[1].hp,0);
  assert.match(state.battle.log.at(-1),/Crushing Blow/);
});

test('A solo survivor takes only one hit from Storm Sweep',() => {
  const state=ogreFight('Warrior','Mage');
  state.heroes[1].hp=0;
  state.battle.enemies[0].attack=9;
  ogreTurn(state,2,rolls(0,0));
  assert.equal(state.heroes[0].hp,32);
  assert.equal(state.battle.log.length,1);
});

test('The upcoming Ogre move follows the saved round and clears when the boss is downed',() => {
  const state=ogreFight('Warrior');
  const first=browser(JSON.stringify(state));
  assert.match(first.root.innerHTML,/Ogre move this round · Crushing Blow/);
  state.battle.round=2;
  const resumed=browser(JSON.stringify(state));
  assert.match(resumed.root.innerHTML,/Ogre move this round · Storm Sweep/);
  state.battle.enemies[0].hp=0;
  const finished=browser(JSON.stringify(state));
  assert.doesNotMatch(finished.root.innerHTML,/Ogre move this round/);
});

test('Ogre victory pays twenty-five XP and eighteen gold plus the supporting enemy reward',() => {
  const state=ogreFight('Warrior');
  state.battle.enemies.forEach(enemy => {enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.gold,31);
  assert.deepEqual([state.heroes[0].level,state.heroes[0].xp],[2,10]);
  assert.deepEqual(Array.from(state.loot,x=>x.rarity),['Rare']);
  const page=browser(JSON.stringify(state));
  page.click('keep');
  assert.match(page.state().notice,/Two-Headed Ogre mission complete/);
});

test('The fourth mission opens the Vortex Eye Beast at Riverside Mill with the supplied portrait',() => {
  const stateAtGate=heroes('Warrior');
  stateAtGate.heroes[0].level=16;
  const page=browser(JSON.stringify(stateAtGate));
  home(page);
  assert.equal((page.root.innerHTML.match(/data-command="open-zone"/g) ?? []).length,7);
  page.click('accept-mission','vortex-eye-beast');
  assert.equal(page.state().mission,'vortex-eye-beast');
  const state=page.state();
  state.wins=4;
  const resumed=browser(JSON.stringify(state));
  home(resumed);
  assert.match(resumed.root.innerHTML,/Face Vortex Eye Beast/);
  beginBattle(resumed);
  assert.match(resumed.root.innerHTML,/data-scene="mill"/);
  assert.match(resumed.root.innerHTML,/portrait-vortex/);
});

test('Vortex regular enemies cycle in order and final stats and support use the approved values',() => {
  const regulars=['Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker','Goblin Brute'];
  const sizes=[[2,2,2,3],[2,3,3,4],[3,4,5,6],[4,5,6,8],[5,6,7,8]];
  for (let n=1;n<=4;n++) {
    const state=heroes(...Array(Math.min(n,4)).fill('Warrior'));
    state.mission='vortex-eye-beast';
    const names=[];
    for (let step=0;step<4;step++) {
      state.wins=step;
      G.start(state);
      assert.equal(state.battle.enemies.length,sizes[n-1][step]);
      names.push(...state.battle.enemies.map(enemy => enemy.name));
    }
    assert.deepEqual(names,names.map((_,index) => regulars[index%5]));
    state.wins=4;
    G.start(state);
    assert.deepEqual(Array.from(state.battle.enemies,enemy => enemy.name),
      ['Vortex Eye Beast',...['Mire Slime','Cinder Imp','Goblin Slinker'].slice(0,[1,1,2,2,3][n-1])]);
    const boss=state.battle.enemies[0];
    assert.deepEqual([boss.hp,boss.attack,boss.defense,boss.speed],[1120,64,14,6]);
  }
});

function vortexFight(...kinds) {
  const state=heroes(...kinds);
  state.mission='vortex-eye-beast';
  state.wins=4;
  G.start(state);
  Object.assign(state.battle.enemies[0],{hp:56,maxHp:56,attack:8,defense:2});
  return state;
}

function vortexTurn(state,round,rng) {
  Object.assign(state.battle,{round,cursor:0,queue:[{side:'enemy',index:0}]});
  G.advance(state,rng);
}

test('Vortex Pulse charges on rounds two and five and hits each living hero with normal guards',() => {
  const state=vortexFight('Warrior','Mage','Paladin');
  state.heroes[2].hp=0;
  vortexTurn(state,1,rolls(.99,0));
  assert.equal(state.heroes[1].hp,14);
  vortexTurn(state,2,rolls());
  assert.equal(state.battle.vortexPulseRemaining,5);
  assert.equal(state.heroes[1].hp,14);
  state.battle.defend[0]=true;
  vortexTurn(state,3,rolls(0,0));
  assert.deepEqual(Array.from(state.heroes,hero => hero.hp),[33,8,0]);
  assert.equal(state.battle.vortexPulseRemaining,undefined);
  assert.equal(state.battle.log.filter(line => line.startsWith('Vortex Pulse:')).length,2);
  vortexTurn(state,4,rolls(0,0));
  vortexTurn(state,5,rolls());
  assert.equal(state.battle.vortexPulseRemaining,5);
});

test('Only Beast damage counts and each hit of a multi-hit ability can help interrupt',() => {
  const state=vortexFight('Ranger');
  state.battle.enemies[0].defense=7;
  vortexTurn(state,2,rolls());
  Object.assign(state.battle,{cursor:0,queue:[{side:'hero',index:0}]});
  G.act(state,'Twin Shot',[0,1],noCrit);
  assert.equal(state.battle.vortexPulseRemaining,2);
  const second=vortexFight('Ranger');
  second.battle.enemies[0].defense=7;
  vortexTurn(second,2,rolls());
  Object.assign(second.battle,{cursor:0,queue:[{side:'hero',index:0}]});
  G.act(second,'Twin Shot',[0,0],noCrit);
  assert.equal(second.battle.vortexPulseRemaining,0);
  assert.match(second.battle.log.join(' '),/Vortex Pulse interrupted/);
});

test('Reload preserves a partial charge or interruption, and the interrupted Beast misses its next attack',() => {
  const state=vortexFight('Warrior');
  vortexTurn(state,2,rolls());
  state.battle.vortexPulseRemaining=2;
  const charging=browser(JSON.stringify(state));
  assert.match(charging.root.innerHTML,/Deal 2 more damage to interrupt/);
  assert.equal(charging.state().battle.vortexPulseRemaining,2);
  state.battle.vortexPulseRemaining=0;
  const interrupted=browser(JSON.stringify(state));
  assert.match(interrupted.root.innerHTML,/The Beast will spend its next turn recovering/);
  const loaded=interrupted.state();
  vortexTurn(loaded,3,rolls());
  assert.equal(loaded.heroes[0].hp,34);
  assert.match(loaded.battle.log.at(-1),/recovers from the interruption/);
  assert.equal(loaded.battle.vortexPulseRemaining,undefined);
});

test('Downing the Beast cancels its pulse while its supporting enemy is still alive',() => {
  const state=vortexFight('Warrior');
  vortexTurn(state,2,rolls());
  state.battle.enemies[0].hp=1;
  Object.assign(state.battle,{cursor:0,queue:[{side:'hero',index:0}]});
  G.act(state,'Attack',[0],noCrit);
  assert.equal(state.battle.vortexPulseRemaining,undefined);
  assert.ok(state.battle.enemies[1].hp);
});

test('Vortex victory pays thirty XP and twenty gold plus the supporting enemy reward',() => {
  const state=vortexFight('Warrior');
  state.battle.enemies.forEach(enemy => {enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.gold,33);
  assert.deepEqual([state.heroes[0].level,state.heroes[0].xp],[2,15]);
  assert.deepEqual(Array.from(state.loot,x=>x.rarity),['Rare']);
  const page=browser(JSON.stringify(state));
  page.click('keep');
  assert.match(page.state().notice,/Vortex Eye Beast mission complete/);
});

function withArmor(state,hero,level,armorLevel,rarity=0) {
  hero.level=level;
  for (const slot of ['Head','Body','Hands','Legs','Feet']) {
    const roll=rolls((G.slots.indexOf(slot)+.5)/G.slots.length,0,rarity,0);
    G.equip(state,hero,G.drop(armorLevel,roll));
  }
  hero.hp=G.totals(hero).hp;
}

function regularHit(state,guard=false) {
  G.start(state);
  state.battle.queue=[{side:'enemy',index:0}];
  state.battle.defend[0]=guard;
  const before=state.heroes[0].hp;
  G.advance(state,rolls(0,0));
  return before-state.heroes[0].hp;
}

test('Level-11 ordinary hits match the measured Common and Rare armor progression',() => {
  const kinds=['Warrior','Paladin','Ranger','Mage'];
  const sets=[[5,0,[5,4,7,8]],[11,0,[4,3,5,6]],[11,.85,[4,3,4,5]]];
  for (const [level,rarity,expected] of sets) {
    assert.deepEqual(kinds.map(kind => {
      const state=heroes(kind);
      withArmor(state,state.heroes[0],11,level,rarity);
      return regularHit(state);
    }),expected);
  }
});

test('Without armor, level-one and level-eleven damage retains the base Defense calculation',() => {
  const early=heroes('Mage');
  assert.equal(regularHit(early),4);
  const state=heroes('Mage');
  state.heroes[0].level=11;
  assert.equal(regularHit(state),14);
});

test('Even very high gear Defense cannot mitigate more than 75 percent after base Defense',() => {
  const state=heroes('Mage');
  state.heroes[0].level=11;
  G.equip(state,state.heroes[0],item('Body','light',{defense:1_000_000_000}));
  assert.equal(regularHit(state),3);
});

test('Heavy Swing and guard multiply the mitigated amount before the final rounding',() => {
  const state=heroes('Mage');
  withArmor(state,state.heroes[0],11,11);
  state.mission='cyclops-warlord';
  state.wins=4;
  G.start(state);
  state.battle.enemies[0].attack=23;
  state.battle.heavySwingTarget=0;
  state.battle.defend[0]=true;
  state.battle.shields[0]=0;
  const before=state.heroes[0].hp;
  cyclopsTurn(state,3,rolls(0));
  assert.equal(before-state.heroes[0].hp,6);
});

test('A guarded level-11 Paladin can still reduce an ordinary hit to one',() => {
  const state=heroes('Paladin');
  withArmor(state,state.heroes[0],11,11);
  assert.equal(regularHit(state,true),1);
});

test('Hero attacks land below 95 percent and misses consume the turn without rolling crit',() => {
  const land=scenario('Warrior');
  G.act(land,'Attack',[0],rolls(.949,.89));
  assert.equal(land.battle.enemies[0].hp,41);
  const miss=scenario('Warrior');
  G.act(miss,'Attack',[0],rolls(.95));
  assert.equal(miss.battle.enemies[0].hp,50);
  assert.equal(miss.battle.cursor,1);
  assert.match(miss.battle.log.at(-1),/Warrior misses Target/);
});

test('Enemy attacks against equal Speed land below 90 percent and misses deal zero damage even against a guarded target',() => {
  const land=scenario('Mage',1);
  land.battle.enemies[0].speed=5;
  G.act(land,'Defend');
  G.advance(land,rolls(0,.899));
  assert.equal(land.heroes[0].hp,17);
  const miss=scenario('Mage',1);
  miss.battle.enemies[0].speed=5;
  G.act(miss,'Defend');
  G.advance(miss,rolls(0,.90));
  assert.equal(miss.heroes[0].hp,20);
  assert.equal(miss.battle.cursor,2);
  assert.match(miss.battle.log.at(-1),/Target misses Mage/);
});

test('Both Twin Shot strikes roll independently and take the cooldown even when both miss',() => {
  const mixed=scenario('Ranger');
  G.act(mixed,'Twin Shot',[0,0],rolls(.95,0,.89));
  assert.equal(mixed.battle.enemies[0].hp,44);
  assert.match(mixed.battle.log[1],/misses/);
  const misses=scenario('Ranger');
  G.act(misses,'Twin Shot',[0,1],rolls(.95,.98));
  assert.deepEqual(hp(misses),[50,50,50]);
  assert.equal(misses.battle.ready[0],4);
  assert.equal(misses.battle.cursor,1);
});

test('Fireball rolls per living target and misses do not consume crit rolls',() => {
  const state=scenario('Mage',4);
  state.battle.enemies[2].hp=0;
  G.act(state,'Fireball',[],rolls(0,.89,.99,0,.89));
  assert.deepEqual(hp(state),[43,50,0,43]);
  assert.equal(state.battle.log.filter(line=>line.includes(' misses ')).length,1);
});

test('Vortex Pulse rolls independently for each living hero',() => {
  const state=vortexFight('Warrior','Mage','Paladin');
  state.heroes[2].hp=0;
  vortexTurn(state,2,rolls());
  vortexTurn(state,3,rolls(.90,.80));
  assert.deepEqual(Array.from(state.heroes,hero=>hero.hp),[34,14,0]);
  assert.match(state.battle.log.at(-2),/Vortex Pulse: Vortex Eye Beast misses Warrior/);
  assert.equal(state.battle.vortexPulseRemaining,undefined);
});

test('Guarding and mending do not make hit rolls',() => {
  const state=scenario('Paladin');
  state.heroes[0].hp=10;
  G.act(state,'Mending Touch',[0],rolls());
  assert.equal(state.heroes[0].hp,19);
  const defender=scenario('Warrior');
  G.act(defender,'Defend',[],rolls());
  assert.equal(defender.battle.defend[0],true);
});

test('The target displays a Miss cue, while only the existing log persists it',() => {
  const initial=scenario('Warrior');
  const page=browser(JSON.stringify(initial),true,rolls(.95));
  page.click('action','Attack');
  page.click('target','0');
  assert.match(page.root.innerHTML,/aria-label="Miss">Miss<\/span>/);
  assert.deepEqual(page.notes,['swing']);
  assert.deepEqual(Object.keys(page.state().battle),Object.keys(initial.battle));
  const resumed=browser(page.raw());
  assert.match(resumed.root.innerHTML,/Warrior misses Target/);
  assert.doesNotMatch(resumed.root.innerHTML,/aria-label="Miss">Miss<\/span>/);
});

test('A first-turn enemy miss shows on the hero after the opening battlefield render',() => {
  const state=heroes('Paladin');
  G.acceptMission(state);
  const page=browser(JSON.stringify(state),false,rolls(0,.90));
  beginBattle(page);
  assert.match(page.root.innerHTML,/aria-label="Miss">Miss<\/span>/);
  assert.match(page.root.innerHTML,/Thornwolf misses Paladin/);
  assert.equal(page.state().heroes[0].hp,G.battleTotals(page.state(),0).hp);
});

function tookLevel11Hit(kind,enemySpeed,accuracyRoll,gearSpeed=0) {
  const state=heroes(kind);
  const hero=state.heroes[0];
  hero.level=11;
  if (gearSpeed) G.equip(state,hero,item('Charm','charm',{speed:gearSpeed}));
  hero.hp=G.totals(hero).hp;
  G.start(state);
  state.battle.enemies[0].speed=enemySpeed;
  state.battle.queue=[{side:'enemy',index:0}];
  const before=hero.hp;
  G.advance(state,rolls(0,accuracyRoll));
  return hero.hp < before;
}

test('A five-point Speed advantage lowers the enemy hit boundary to exactly 80 percent',() => {
  assert.equal(tookLevel11Hit('Ranger',3,.799),true);
  assert.equal(tookLevel11Hit('Ranger',3,.80),false);
});

test('Gear Speed counts toward the bonus and the maximum dodge bonus is twelve points',() => {
  assert.equal(tookLevel11Hit('Ranger',3,.79),true);
  assert.equal(tookLevel11Hit('Ranger',3,.79,2),false);
  assert.equal(tookLevel11Hit('Ranger',3,.779,2),true);
  assert.equal(tookLevel11Hit('Ranger',3,.78,25),false);
  assert.equal(tookLevel11Hit('Ranger',3,.779,25),true);
});

test('A hero slower than the attacker retains the 90 percent enemy hit boundary',() => {
  assert.equal(tookLevel11Hit('Paladin',7,.899),true);
  assert.equal(tookLevel11Hit('Paladin',7,.90),false);
});

test('Vortex Pulse applies the dodge threshold separately for heroes with different Speed',() => {
  const state=vortexFight('Rogue','Mage');
  for (const hero of state.heroes) {
    hero.level=11;
    hero.hp=G.totals(hero).hp;
  }
  G.start(state);
  state.battle.enemies[0].attack=23;
  vortexTurn(state,2,rolls());
  const before=state.heroes.map(hero=>hero.hp);
  vortexTurn(state,3,rolls(.84,.84));
  assert.equal(state.heroes[0].hp,before[0]);
  assert.equal(before[1]-state.heroes[1].hp,16);
});

test('Speed gear does not change a hero’s 95 percent hit boundary',() => {
  for (const [roll,expected] of [[rolls(.949,.89),41],[rolls(.95),50]]) {
    const state=scenario('Warrior');
    G.equip(state,state.heroes[0],item('Charm','charm',{speed:12}));
    G.act(state,'Attack',[0],roll);
    assert.equal(state.battle.enemies[0].hp,expected);
  }
});

function dodgeComparison() {
  const state=scenario('Ranger',2);
  Object.assign(state.battle.enemies[0],{name:'Goblin Brute',speed:3});
  Object.assign(state.battle.enemies[1],{name:'Vortex Eye Beast',speed:6});
  return state;
}

test('Dodge math still differs by enemy speed after comparison UI removal',()=>{
  const state=dodgeComparison(); const page=browser(JSON.stringify(state));
  assert.equal(G.dodgePercent(G.battleTotals(state,0).speed,3),20);
  assert.equal(G.dodgePercent(G.battleTotals(state,0).speed,6),14);
  assert.doesNotMatch(page.root.innerHTML,/data-command="combat-stats"|id="dodge-enemy"/);
});

test('Twin Shot target selection remains saved without the comparison control',()=>{
  const page=browser(JSON.stringify(dodgeComparison()));
  page.click('action','Twin Shot'); page.click('target','0');
  assert.deepEqual(page.state().battle.selection,{action:'Twin Shot',targets:[0]});
  assert.match(browser(page.raw()).root.innerHTML,/shot 2 of 2/);
});

test('Downed enemy leaves remaining targets available without comparison UI',()=>{
  const state=dodgeComparison(); state.battle.enemies[0].hp=1;
  const page=browser(JSON.stringify(state)); page.click('action','Attack'); page.click('target','0');
  assert.equal(page.state().battle.enemies[0].hp,0);
  assert.doesNotMatch(page.root.innerHTML,/id="dodge-enemy"/);
});

test('Dodge math includes gear Speed and downed heroes stay down',()=>{
  const state=dodgeComparison(); G.equip(state,state.heroes[0],item('Charm','charm',{speed:2}));
  const ally=heroes('Mage').heroes[0]; ally.hp=0; state.heroes.push(ally);
  assert.equal(G.dodgePercent(G.battleTotals(state,0).speed,3),22);
  const page=browser(JSON.stringify(state)); assert.equal(page.state().heroes[1].hp,0);
  assert.doesNotMatch(page.root.innerHTML,/class="combat-stats"/);
});

function orderPreview(page) {
  const list=page.root.innerHTML.match(/<ol class="turn-order-list"[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? '';
  return [...list.matchAll(/<li class="(?:hero|enemy)-turn"[^>]*>(.*?)<\/li>/g)]
    .map(match => match[1].replace('<strong>Now</strong> · ',''));
}

test('The compact strip shows the current queue in initiative order, including hero-first ties',() => {
  const state=heroes('Warrior','Rogue');
  G.start(state);
  state.battle.enemies[0].name='Brute';
  state.battle.enemies[0].speed=4;
  state.battle.enemies[1].name='Wolf';
  state.battle.enemies[1].speed=7;
  state.battle.queue=G.order(state);
  const page=browser(JSON.stringify(state));
  assert.deepEqual(orderPreview(page),['Rogue','Wolf','Warrior','Brute']);
  assert.match(page.root.innerHTML,/class="hero-turn" aria-current="step"><strong>Now<\/strong> · Rogue/);
  assert.match(page.root.innerHTML,/battle-heading[\s\S]*turn-order[\s\S]*class="battlefield"/);
  assert.match(html,/\.turn-order-list\{[^}]*overflow-x:scroll/);
});

test('A resolved hero turn and downed opponents disappear from the same round’s strip',() => {
  const state=scenario('Ranger',3);
  state.battle.enemies[0].name='First';
  state.battle.enemies[0].hp=1;
  state.battle.enemies[1].name='Second';
  state.battle.enemies[1].hp=0;
  state.battle.enemies[2].name='Third';
  const page=browser(JSON.stringify(state));
  assert.deepEqual(orderPreview(page),['Ranger','First','Third']);
  page.click('action','Attack');
  page.click('target','0');
  assert.deepEqual(orderPreview(page),['Third']);
  assert.match(page.root.innerHTML,/class="enemy-turn" aria-current="step"><strong>Now<\/strong> · Third/);
});

test('The strip refreshes from the engine queue when the next round begins',() => {
  const state=scenario('Ranger',1);
  state.battle.cursor=state.battle.queue.length;
  state.battle.prepared=false;
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/Next round pending/);
  assert.deepEqual(orderPreview(page),[]);
  page.tick();
  assert.equal(page.state().battle.round,2);
  assert.deepEqual(orderPreview(page),['Ranger','Target']);
});

test('Resuming a battle uses its saved cursor and skips downed queued allies without rewriting the save',() => {
  const state=heroes('Warrior','Rogue');
  G.start(state);
  state.heroes[0].hp=0;
  state.battle.cursor=1;
  state.battle.queue=[
    {side:'hero',index:1},{side:'hero',index:0},{side:'enemy',index:1},{side:'enemy',index:0}
  ];
  const before=JSON.stringify(state);
  const page=browser(before);
  assert.deepEqual(orderPreview(page),['Goblin Slinker','Thornwolf']);
  assert.equal(page.raw(),before);
});

test('Browsing the strip stays in place during target selection and resets when the turn advances',() => {
  const page=browser(JSON.stringify(scenario('Ranger',3)));
  page.root.querySelector('.turn-order-list').scrollLeft=100;
  page.click('action','Attack');
  assert.equal(page.root.querySelector('.turn-order-list').scrollLeft,100);
  page.click('target','0');
  assert.equal(page.root.querySelector('.turn-order-list').scrollLeft,0);
});

test('Auto uses an available ability on the weakest enemy, then attacks during cooldown',() => {
  const state=scenario('Rogue',2);
  state.battle.enemies[1].hp=20;
  const page=browser(JSON.stringify(state));
  page.click('auto');
  assert.match(page.root.innerHTML,/Stop Auto/);
  page.tick();
  assert.deepEqual(page.state().battle.enemies.map(enemy=>enemy.hp),[50,5]);
  assert.equal(page.state().battle.ready[0],4);
  let ticks=0;
  while (page.state().battle.enemies[1].hp===5 && ticks++<8) page.tick();
  const battle=page.state().battle;
  assert.equal(battle.enemies[1].hp,0);
  assert.equal(battle.round,2);
  assert.equal(battle.log.filter(line=>line.includes('uses Shadowstrike')).length,1);
  assert.equal(battle.ready[0],4);
});

test('Auto Twin Shot picks the two weakest enemies or hits a lone enemy twice',() => {
  const state=scenario('Ranger',3);
  state.battle.enemies[1].hp=18;
  state.battle.enemies[2].hp=32;
  const group=browser(JSON.stringify(state));
  group.click('auto');
  group.tick();
  assert.deepEqual(group.state().battle.enemies.map(enemy=>enemy.hp),[50,12,26]);
  const solo=browser(JSON.stringify(scenario('Ranger',1)));
  solo.click('auto');
  solo.tick();
  assert.equal(solo.state().battle.enemies[0].hp,38);
});

test('Auto Paladin mends at or below half HP and otherwise shields the lowest HP percentage',() => {
  for (const hp of [10,11]) {
    const state=scenario('Paladin');
    const ally=heroes('Mage').heroes[0];
    ally.hp=hp;
    state.heroes.push(ally);
    const page=browser(JSON.stringify(state));
    page.click('auto');
    page.tick();
    if (hp===10) {
      assert.equal(page.state().heroes[1].hp,15);
      assert.match(page.state().battle.log[0],/Mending Touch/);
    } else {
      assert.equal(page.state().heroes[1].hp,11);
      assert.equal(page.state().battle.shields[1],0);
    }
  }
});

test('Stopping Auto before its next action leaves the pending manual target and save untouched',() => {
  const page=browser(JSON.stringify(scenario('Ranger')));
  page.click('action','Twin Shot');
  page.click('target','0');
  const before=page.raw();
  page.click('auto');
  assert.equal(page.pendingTurns(),1);
  assert.doesNotMatch(page.root.innerHTML,/data-command="target"/);
  page.click('auto');
  assert.equal(page.pendingTurns(),0);
  assert.equal(page.raw(),before);
  assert.match(page.root.innerHTML,/shot 2 of 2/);
});

test('Stopping Auto during enemy resolution lets enemies finish and then waits for manual input',() => {
  const page=browser(JSON.stringify(scenario('Warrior',1)));
  page.click('auto');
  page.tick();
  page.click('auto');
  assert.equal(page.pendingTurns(),1);
  page.tick();
  page.tick();
  assert.equal(page.state().battle.round,2);
  assert.equal(page.state().battle.prepared,true);
  assert.equal(page.pendingTurns(),0);
  assert.match(page.root.innerHTML,/Auto Battle/);
});

test('Auto stops at victory with loot pending and starts the next fight switched off',() => {
  const state=scenario('Warrior',1);
  G.restoreMission(state);
  state.battle.enemies[0].hp=1;
  const page=browser(JSON.stringify(state),false,()=>.05);
  page.click('auto');
  page.tick();
  page.tick();
  assert.equal(page.state().wins,1);
  assert.equal(page.state().loot.length,1);
  assert.equal(page.pendingTurns(),0);
  page.click('keep');
  beginBattle(page);
  assert.match(page.root.innerHTML,/>Auto Battle<\/button>/);
  assert.doesNotMatch(page.root.innerHTML,/Stop Auto/);
});

test('Reloading an automatic battle starts with Auto off and keeps the same save fields',() => {
  const state=scenario('Mage',2);
  const page=browser(JSON.stringify(state));
  page.click('auto');
  page.tick();
  const saved=page.state();
  assert.deepEqual(Object.keys(saved.battle),Object.keys(state.battle));
  assert.equal(Object.hasOwn(saved,'autoBattle'),false);
  const resumed=browser(page.raw());
  assert.match(resumed.root.innerHTML,/>Auto Battle<\/button>/);
  assert.doesNotMatch(resumed.root.innerHTML,/Stop Auto/);
});

test('Auto stops after defeat and keeps the normal retry and recovery rules',() => {
  const state=scenario('Mage',1);
  state.heroes[0].hp=1;
  const page=browser(JSON.stringify(state));
  page.click('auto');
  page.tick();
  page.tick();
  page.tick();
  assert.equal(page.state().battle,null);
  assert.equal(page.state().wins,0);
  assert.equal(page.state().gold,0);
  assert.equal(page.state().heroes[0].hp,G.totals(page.state().heroes[0]).hp);
  assert.equal(page.pendingTurns(),0);
  beginBattle(page);
  assert.match(page.root.innerHTML,/>Auto Battle<\/button>/);
});

test('Combat command dock replaces Speed and Dodge details without saving',()=>{
  const initial=JSON.stringify(dodgeComparison()); const page=browser(initial);
  assert.match(page.root.innerHTML,/Combat commands/);
  assert.doesNotMatch(page.root.innerHTML,/Speed &amp; Dodge|id="dodge-enemy"|data-command="combat-stats"/);
  assert.equal(page.raw(),initial);
});

test('Auto Battle command dock does not duplicate scheduled turns',()=>{
  const page=browser(JSON.stringify(dodgeComparison())); page.click('auto');
  assert.equal(page.pendingTurns(),1); page.tick(); assert.equal(page.state().battle.ready[0],4);
  assert.equal(page.pendingTurns(),1); assert.match(page.root.innerHTML,/Auto battle running[\s\S]*Stop Auto/);
});

test('Speed and Dodge controls remain absent on reload and next fight',()=>{
  const state=dodgeComparison(); state.battle.enemies[0].hp=1; state.battle.enemies[1].hp=0;
  const page=browser(JSON.stringify(state));
  assert.doesNotMatch(browser(page.raw()).root.innerHTML,/Speed &amp; Dodge/);
  page.click('action','Attack'); page.click('target','0'); page.tick();
  assert.equal(page.state().battle,null); beginBattle(page);
  assert.doesNotMatch(page.root.innerHTML,/Speed &amp; Dodge|id="dodge-enemy"/);
});

function combatBand(page) {
  return page.root.innerHTML.match(/<section class="battle-controls"[\s\S]*?<\/section>/)[0];
}

function combatSlots(page) {
  const controls=combatBand(page).match(/<div class="combat-buttons">([\s\S]*?)<\/div>/)[1];
  return [...controls.matchAll(/<button[^>]+>|<span class="combat-placeholder"[^>]+>/g)].map(match=>match[0]);
}

test('Classes and enemy turns render the same six slots with the same Attack, Defend, Cancel, and Auto positions',() => {
  const warrior=browser(JSON.stringify(scenario('Warrior')));
  const paladin=browser(JSON.stringify(scenario('Paladin')));
  const state=scenario('Warrior');
  state.battle.prepared=false;
  state.battle.cursor=1;
  const enemy=browser(JSON.stringify(state));
  for (const page of [warrior,paladin,enemy]) {
    const slots=combatSlots(page);
    assert.equal(slots.length,6);
    assert.match(slots[0],/data-value="Attack"/);
    assert.match(slots[1],/data-value="Defend"/);
    assert.match(slots[4],/data-command="cancel"/);
    assert.match(slots[5],/data-command="auto"/);
  }
  assert.match(combatSlots(warrior)[3],/combat-placeholder/);
  assert.match(combatSlots(paladin)[3],/data-value="Mending Touch"/);
  assert.ok(combatSlots(enemy).slice(0,5).filter(slot=>slot.startsWith('<button')).every(slot=>slot.includes(' disabled')));
  assert.doesNotMatch(combatSlots(enemy)[5],/ disabled/);
});

test('Targeting and Auto update controls in place without inserting or removing slots',() => {
  const page=browser(JSON.stringify(scenario('Ranger')));
  assert.match(combatSlots(page)[4],/ disabled/);
  page.click('action','Twin Shot');
  assert.doesNotMatch(combatSlots(page)[4],/ disabled/);
  assert.match(combatBand(page),/data-combat-message="prompt"[^>]*>Twin Shot · Choose target/);
  page.click('auto');
  assert.equal(combatSlots(page).length,6);
  assert.match(combatSlots(page)[0],/ disabled/);
  assert.match(combatSlots(page)[4],/ disabled/);
  assert.match(combatBand(page),/Stop Auto/);
});

test('The boss warning and targeting prompt have separate reserved slots',() => {
  const state=cyclopsFight();
  state.battle.prepared=true;
  state.battle.queue=[{side:'hero',index:0}];
  state.battle.cursor=0;
  state.battle.heavySwingTarget=1;
  const page=browser(JSON.stringify(state));
  assert.match(combatBand(page),/data-combat-message="warning"[^>]*>Heavy Swing incoming · Mage is marked/);
  assert.match(combatBand(page),/data-combat-message="prompt"[^>]*><\/p>/);
  page.click('action','Attack');
  assert.match(combatBand(page),/data-combat-message="warning"[^>]*>Heavy Swing incoming · Mage is marked/);
  assert.match(combatBand(page),/data-combat-message="prompt"[^>]*>Attack · Choose an enemy/);
});

test('Command dock preserves fixed control and message heights at desktop and narrow breakpoints',() => {
  assert.match(html,/\.battle-controls \.combat-buttons\{[^}]*grid-auto-rows:2\.6rem/);
  assert.match(html,/\.battle-controls \.combat-messages\{[^}]*grid-template-rows:repeat\(2,1\.15rem\)/);
  assert.match(html,/\.battle-controls \.combat-buttons\.combat-phone-buttons\{[^}]*grid-auto-rows:2\.65rem/);
});

test('Turn order reserves a fixed block size and a horizontal scrollbar for queues of any length',() => {
  assert.match(html,/\.turn-order\{[^}]*block-size:2\.55rem/);
  assert.match(html,/\.turn-order-list\{[^}]*overflow-x:scroll;overflow-y:hidden;block-size:100%/);
  const state=scenario('Ranger',8);
  const full=browser(JSON.stringify(state));
  assert.equal(orderPreview(full).length,9);
  state.battle.cursor=state.battle.queue.length-1;
  state.battle.prepared=false;
  const short=browser(JSON.stringify(state));
  assert.equal(orderPreview(short).length,1);
  for (const page of [full,short]) assert.match(page.root.innerHTML,/<ol class="turn-order-list" tabindex="0"/);
});

test('Round-end and battle-end messages use the same scrollable turn strip as a live queue',() => {
  const state=scenario('Warrior',1);
  state.battle.cursor=state.battle.queue.length;
  state.battle.prepared=false;
  const between=browser(JSON.stringify(state));
  assert.match(between.root.innerHTML,/<ol class="turn-order-list"[^>]*><li class="turn-order-message">Next round pending…/);
  state.battle.enemies[0].hp=0;
  const finished=browser(JSON.stringify(state));
  assert.match(finished.root.innerHTML,/<ol class="turn-order-list"[^>]*><li class="turn-order-message">Resolving battle…/);
});

const challengeNames=['Stoneback Troll','Cyclops Warlord','Two-Headed Ogre','Vortex Eye Beast'];
function unlockedFourfold(state) {
  state.heroes.forEach(hero=>{hero.level=Math.max(20,hero.level);});
  state.regionalBossClears=Array.from(G.fourfoldBosses);
  return state;
}
function fourfoldParty() {
  const state=unlockedFourfold(fullParty());
  assert.ok(G.acceptMission(state,'fourfold-challenge'));
  return state;
}

test('Fourfold Challenge on the Guild board opens a single four-boss fight at Stone Bridge',() => {
  const page=browser(JSON.stringify(unlockedFourfold(fullParty())));
  home(page);
  assert.equal((page.root.innerHTML.match(/data-command="open-zone"/g) ?? []).length,7);
  page.click('accept-mission','fourfold-challenge');
  home(page);
  assert.match(page.root.innerHTML,/Face all four bosses/i);
  assert.doesNotMatch(page.root.innerHTML,/aria-label="Trail progress"/);
  beginBattle(page);
  assert.match(page.root.innerHTML,/data-scene="bridge"/);
  assert.deepEqual(page.state().battle.enemies.map(enemy=>enemy.name),challengeNames);
  assert.ok(page.state().battle.enemies.every(enemy=>enemy.boss));
});

test('Fourfold retains the scaled boss stats including its own Troll formula',() => {
  for (const hire of [false]) {
    const fourfold=fourfoldParty();
    fourfold.heroes.forEach((hero,index)=>{hero.level=index===0?4:1;});
    G.start(fourfold);
    const level=Math.max(12,G.average(fourfold.heroes)+8);
    for (const [index,boss] of fourfold.battle.enemies.entries()) {
      assert.deepEqual([boss.hp,boss.attack,boss.defense],[
        Math.floor(Math.floor(10+6*level)*(index>=2?3.5:3)),
        Math.floor(5+1.5*level)+(index===2?3:2),
        Math.floor(1+.5*level)+Number(index===3)
      ]);
    }
  }
});

test('The competing boss warnings can coexist in the reserved Fourfold warning row and survive reload',() => {
  const state=fourfoldParty();
  G.start(state);
  Object.assign(state.battle,{round:2,cursor:0,queue:[{side:'enemy',index:3},{side:'enemy',index:1}]});
  G.advance(state,rolls());
  G.advance(state,rolls(.99));
  const page=browser(JSON.stringify(state));
  const band=combatBand(page);
  assert.match(band,/data-fourfold/);
  assert.match(band,/data-combat-message="warning"[^>]*>Heavy Swing incoming · Mage is marked<br>Ogre move this round · Storm Sweep<br>Vortex Pulse charging · Deal 50 more damage to interrupt/);
  assert.match(html,/\.battle-controls\[data-fourfold\] \.combat-messages\{grid-template-rows:3\.45rem 1\.15rem\}/);
});

test('A Fourfold defeat preserves the mission for the same four-boss retry',() => {
  const state=fourfoldParty();
  state.gold=20;

  G.start(state);
  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,rolls());
  assert.equal(state.mission,'fourfold-challenge');
  assert.equal(state.wins,0);
  assert.equal(state.fourfoldWins,undefined);
  assert.equal(state.gold,10);
  assert.equal(state.heroes.length,4);
  assert.ok(state.heroes.every(hero=>hero.hp===G.totals(hero).hp));
  const page=browser(JSON.stringify(state));
  beginBattle(page);
  assert.deepEqual(page.state().battle.enemies.map(enemy=>enemy.name),challengeNames);
});

test('Fourfold victory awards ninety XP and sixty-three gold and guarantees one Rare before completion choice',() => {
  const state=fourfoldParty();
  state.heroes.forEach(hero=>{hero.level=11;});
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,rolls(.99,.8,.99,.99,...Array(10).fill(.99)));
  assert.deepEqual(Array.from(state.heroes,hero=>hero.xp),[90,90,90,90]);
  assert.equal(state.gold,73);
  assert.equal(state.wins,0);
  assert.equal(state.fourfoldWins,1);
  assert.equal(state.loot.length,1);
  assert.equal(state.loot[0].rarity,'Rare');
  assert.equal(G.claimFourfoldChoice(state,'Head'),false);
  state.bag.push(state.loot.shift());
  assert.ok(G.claimFourfoldChoice(state,'Head'));
  assert.equal(state.mission,undefined);
  assert.match(state.notice,/Fourfold Challenge mission complete/);
});



test('Finishing the Fourfold Challenge plays victory audio without incrementing normal battle wins',() => {
  const state=fourfoldParty();
  G.start(state);
  state.battle.enemies.forEach((enemy,index)=>{enemy.hp=index===0 ? 1 : 0;});
  state.battle.queue=[{side:'hero',index:0}];
  state.battle.prepared=true;
  const page=browser(JSON.stringify(state),true,rolls(0,.89,.99,.8,.99,.99,...Array(10).fill(.99)));
  page.click('action','Attack');
  page.click('target','0');
  page.tick();
  assert.ok(page.notes.includes('victory'));
  assert.ok(!page.notes.includes('defeat'));
  assert.equal(page.state().wins,0);
  assert.equal(page.state().fourfoldWins,1);
});

function downloadFrom(page) {
  page.openGame();
  page.gameClick('export');
  assert.match(page.dialog.innerHTML,/Save file download requested/);
  page.gameClick('close-menu');
  return page.downloads.at(-1);
}

test('A downloaded campaign resumes offline in a fresh profile with its mid-battle selection intact',async () => {
  const state=heroes('Ranger','Paladin');
  unlockedFourfold(state);
  assert.ok(G.acceptMission(state,'fourfold-challenge'));
  G.start(state);
  advance(state);
  const original=browser(JSON.stringify(state));
  original.click('action','Twin Shot');
  original.click('target','0');
  const file=downloadFrom(original);
  assert.match(file.name,/^Aethervale-Ranger-.*\.json$/);
  assert.deepEqual(JSON.parse(file.payload).campaign,original.state());
  const fresh=browser();
  fresh.openGame();
  fresh.gameClick('choose-file');
  await fresh.chooseSave(file.payload);
  assert.equal(fresh.dialog.open,false);
  assert.deepEqual(fresh.state(),original.state());
  assert.match(fresh.root.innerHTML,/shot 2 of 2/);
});

test('New Game can back up the current campaign and create a separate party',async () => {
  const old=heroes('Warrior');
  const page=browser(JSON.stringify(old));
  page.openGame();
  page.gameClick('new-campaign');
  assert.match(page.dialog.innerHTML,/Save your active campaign before switching/);
  assert.equal(page.state().heroes[0].kind,'Warrior');
  page.gameClick('backup-switch');
  assert.equal(page.raw(),undefined);
  assert.match(page.root.innerHTML,/Choose your starting party/);
  page.input('New Warrior',{},'warrior-name');
  page.click('create');
  assert.equal(page.state().heroes[0].name,'New Warrior');
  page.openGame();
  await page.chooseSave(page.downloads[0].payload);
  assert.equal(page.state().heroes[0].name,'New Warrior');
  page.gameClick('switch');
  assert.equal(page.state().heroes[0].kind,'Warrior');
});

test('Loading confirms the switch and can back up the displaced campaign',async () => {
  const spare=downloadFrom(browser(JSON.stringify(heroes('Paladin')))).payload;
  const page=browser(JSON.stringify(heroes('Rogue')));
  page.openGame();
  await page.chooseSave(spare);
  assert.match(page.dialog.innerHTML,/Save &amp; Load/);
  page.gameClick('cancel-switch');
  assert.equal(page.state().heroes[0].kind,'Rogue');
  await page.chooseSave(spare);
  page.gameClick('backup-switch');
  assert.equal(JSON.parse(page.downloads[0].payload).campaign.heroes[0].kind,'Rogue');
  assert.equal(page.state().heroes[0].kind,'Paladin');
});

test('Invalid, unsupported, and malformed battle files leave the current campaign intact',async () => {
  const state=heroes('Warrior');
  G.start(state);
  const malformed=plain(state);
  malformed.battle.queue[0].index=42;
  const page=browser(JSON.stringify(state));
  const before=page.raw();
  page.openGame();
  for (const payload of ['{',JSON.stringify({format:'aethervale-save',version:999,campaign:state}),
    JSON.stringify({format:'aethervale-save',version:1,campaign:malformed})]) {
    await page.chooseSave(payload);
    assert.match(page.dialog.innerHTML,/not a valid Aethervale save/);
    assert.equal(page.raw(),before);
    assert.equal(page.dialog.open,true);
  }
});

test('Pending Fourfold loot and the chosen reward survive download and import',async () => {
  const state=fourfoldParty();

  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,rolls(.99,.8,.99,.01,...Array(10).fill(.99)));
  const file=downloadFrom(browser(JSON.stringify(state)));
  const page=browser();
  page.openGame();
  await page.chooseSave(file.payload);
  assert.equal(page.state().loot.length,2);
  assert.deepEqual(page.state().loot.map(piece=>piece.rarity),['Rare','Epic']);
  assert.equal(page.state().heroes.length,4);
  page.click('keep');
  page.click('keep');
  page.click('select-fourfold-piece','Head');
  page.click('claim-fourfold-piece','Head');
  assert.equal(page.state().heroes.length,4);
  assert.match(page.state().notice,/Fourfold Challenge mission complete/);
});

test('Opening the Game menu pauses Auto Battle and closing it resumes the same pending turn',() => {
  const page=browser(JSON.stringify(scenario('Ranger')));
  page.click('auto');
  const before=page.raw();
  assert.equal(page.pendingTurns(),1);
  page.openGame();
  assert.equal(page.pendingTurns(),0);
  assert.equal(page.raw(),before);
  page.gameClick('close-menu');
  assert.equal(page.pendingTurns(),1);
  page.tick();
  assert.equal(page.state().battle.ready[0],4);
  assert.match(page.root.innerHTML,/Stop Auto/);
});

test('A failed backup download does not replace the active campaign',() => {
  const page=browser(JSON.stringify(heroes('Warrior')));
  const before=page.raw();
  page.refuseDownload();
  page.openGame();
  page.gameClick('new-campaign');
  page.gameClick('backup-switch');
  assert.equal(page.raw(),before);
  assert.equal(page.dialog.open,true);
  assert.match(page.dialog.innerHTML,/could not be downloaded/);
});

test('A legacy level-one Fourfold mission still scales bosses to level twelve',() => {
  const state=fourfoldParty();
  state.heroes.forEach(hero=>{hero.level=1;});
  G.start(state);
  assert.equal(state.battle.level,1);
  assert.deepEqual(Array.from(state.battle.enemies,enemy=>[enemy.hp,enemy.attack,enemy.defense]),
    [[246,25,7],[246,25,7],[287,26,7],[287,25,8]]);
});

test('Fourfold adds eight to the unrounded average party level',() => {
  const state=fourfoldParty();
  [10,10,11,12].forEach((level,index)=>{state.heroes[index].level=level;});
  G.start(state);
  assert.equal(state.battle.level,10.75);
  assert.equal(state.battle.enemies[0].hp,366);
  assert.equal(state.battle.enemies[0].attack,35);
});

test('A Fourfold victory still generates gear from party level even with the elevated boss level',() => {
  for (const level of [1,11]) {
    const state=fourfoldParty();
    state.heroes.forEach(hero=>{hero.level=level;});
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(.99,.8,.99,.99,...Array(10).fill(.99)));
    assert.equal(state.loot.length,1);
    assert.equal(state.loot[0].powerLevel,level+1);
    assert.equal(state.gold,73);
  }
});

test('Inspecting an equipped or empty slot shows live item details without saving or moving gear',() => {
  const state=heroes('Warrior');
  G.equip(state,state.heroes[0],{...item('Off Hand','shield',{defense:3,crit:5}),name:'Bark Shield'});
  const page=browser(JSON.stringify(state));
  page.click('party');
  const before=page.raw();
  page.click('inspect-gear','Off Hand');
  assert.match(page.root.innerHTML,/data-value="Off Hand" aria-pressed="true"/);
  assert.match(page.gearItemPreview().innerHTML,/Bark Shield/);
  page.previewCard('pointerover','inspect-gear','Off Hand');
  assert.match(page.gearItemPreview().innerHTML,/Bark Shield[\s\S]*?\+3 Defense · \+5 pp Crit chance/);
  page.click('inspect-gear','Head');
  assert.match(page.root.innerHTML,/data-gear-slot="off-hand"[\s\S]*?Empty|data-gear-slot="head"[\s\S]*?Empty/);
  assert.equal(page.raw(),before);
  assert.doesNotMatch(page.root.innerHTML,/data-command="unequip"/);
});

test('Existing Bag equip refreshes the inspected slot and its integrated stat card',() => {
  const state=heroes('Warrior');
  state.bag=[{...item('Off Hand','shield',{defense:3}),name:'Bark Shield',value:4}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('inspect-gear','Off Hand');
  page.click('bag','0');
  page.click('equip');
  const details=page.gearItemPreview().innerHTML;
  assert.match(page.root.innerHTML,/Equipped · Bark Shield[\s\S]*data-command="unequip" data-value="Off Hand"/);
  assert.match(details,/gear-preview-art rarity-common[\s\S]*gear-art-emberwood-shield/);
  assert.match(page.root.innerHTML,/>Defense<\/dt><dd><strong class="up">9<\/strong>\s*<small class="up">\+3/);
  assert.equal(page.state().bag.length,0);
});

test('All five Bag tiers show their rarity color and written tier before selection',() => {
  const state=heroes('Warrior');
  state.bag=['Common','Fine','Rare','Epic','Legendary'].map(rarity=>({
    ...item('Charm','charm',{hp:2}),name:'Amber',rarity,value:3
  }));
  const page=browser(JSON.stringify(state));
  page.click('party');
  for (const [index,rarity] of ['Common','Fine','Rare','Epic','Legendary'].entries()) {
    const tile=page.root.innerHTML.match(new RegExp('<button[^>]+data-command="bag" data-value="'+index+'"[^>]*>'))[0];
    assert.ok(tile.includes('rarity-'+rarity.toLowerCase()));
    assert.ok(!tile.includes('fourfold-border'));
    assert.ok(tile.includes('aria-label="'+rarity+' Amber · Charm"'));
  }
});

test('Bag cards show all rolled stat bonuses before opening the existing comparison',() => {
  const state=heroes('Rogue');
  state.bag=[{...item('Main Hand','one-handed',{power:5,attack:2,defense:1,hp:4,speed:2,crit:5}),
    name:'Ember Blade',rarity:'Epic',value:7}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  const tile=page.previewCard('pointerover','bag','0');
  assert.match(page.gearItemPreview().innerHTML,/\+5 Weapon power · \+2 Attack · \+1 Defense · \+4 Max HP · \+2 Speed · \+5 pp Crit chance/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="equip"/);
  page.leaveCard(tile);
  page.click('bag','0');
  assert.match(page.root.innerHTML,/data-command="equip"/);
  assert.match(page.root.innerHTML,/Salvage · 7 gold/);
  assert.match(page.root.innerHTML,/id="bag-item-dialog"/);
});

test('Selection keeps the rarity color independent of the neutral outline',() => {
  const state=heroes('Warrior');
  G.equip(state,state.heroes[0],{...item('Off Hand','shield',{defense:3}),name:'Sun Shield',rarity:'Legendary'});
  const page=browser(JSON.stringify(state));
  page.click('party');
  assert.match(page.root.innerHTML,/data-value="Main Hand" aria-pressed="true"[^>]*>\s*<strong>Main Hand<\/strong><small class="rarity-common">Iron Sword/);
  page.click('inspect-gear','Off Hand');
  assert.match(page.root.innerHTML,/data-value="Off Hand" aria-pressed="true"[^>]*>\s*<strong>Off Hand<\/strong><small class="rarity-legendary">Legendary Sun Shield/);
  assert.match(html,/\.gear-inspect\[aria-pressed="true"\]\{border-color:#b7c7bf;box-shadow:inset 0 0 0 1px #b7c7bf\}/);
});

test('Unequip empties the selected slot and puts exactly that item in the saved Bag',() => {
  const state=heroes('Warrior');
  G.equip(state,state.heroes[0],{...item('Off Hand','shield',{defense:3}),name:'Bark Shield',value:4});
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('inspect-gear','Off Hand');
  page.click('unequip','Off Hand');
  assert.match(page.root.innerHTML,/data-gear-slot="off-hand"[\s\S]*?Empty|data-gear-slot="head"[\s\S]*?Empty/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="unequip"/);
  const reloaded=browser(page.raw());
  assert.deepEqual(reloaded.state().heroes[0].personalBag,plain([state.heroes[0].gear['Off Hand']]));
  assert.equal(reloaded.state().heroes[0].gear['Off Hand'],undefined);
  assert.equal(reloaded.state().gold,10);
});

test('Unequipping max HP gear clamps excess HP and leaves already-lower HP alone',() => {
  for (const [before,after] of [[42,34],[17,17]]) {
    const state=heroes('Warrior');
    G.equip(state,state.heroes[0],item('Charm','charm',{hp:8}));
    state.heroes[0].hp=before;
    const page=browser(JSON.stringify(state));
    page.click('party');
    page.click('inspect-gear','Charm');
    page.click('unequip','Charm');
    assert.equal(page.state().heroes[0].hp,after);
    assert.match(page.root.innerHTML,/>Max HP<\/dt><dd><strong>34<\/strong>/);
  }
});

test('An empty Main Hand gives zero weapon power and the hero can still land an attack',() => {
  const state=scenario('Warrior',1);
  assert.equal(G.unequip(state,state.heroes[0],'Main Hand'),true);
  assert.equal(G.totals(state.heroes[0]).power,0);
  G.act(state,'Attack',[0],rolls(0,.89));
  assert.equal(state.battle.enemies[0].hp,43);
  assert.equal(state.heroes[0].personalBag[0].name,'Iron Sword');
});

test('The player can reequip a removed Main Hand weapon using the existing Bag action',() => {
  const page=browser(JSON.stringify(heroes('Rogue')));
  page.click('party');
  page.click('unequip','Main Hand');
  assert.doesNotMatch(page.root.innerHTML,/data-command="unequip"/);
  page.click('personal-bag','0');
  page.click('equip');
  assert.equal(page.state().heroes[0].gear['Main Hand'].name,'Dagger');
  assert.equal(page.state().heroes[0].personalBag.length,0);
});

test('The Community Bag keeps one item tile with the rarity and item label',() => {
  const state=heroes('Warrior');
  state.bag=[{...item('Charm','charm',{speed:1}),name:'Amber',rarity:'Epic',value:4}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  assert.match(page.root.innerHTML,/<h3>Community Bag<\/h3>/);
  assert.match(page.root.innerHTML,/Epic Amber · Charm/);
  assert.equal((page.root.innerHTML.match(/data-command="bag"/g) ?? []).length,1);
});

test('The split description shows equipped actions and bonuses when tapped',() => {
  const page=browser(JSON.stringify(heroes('Warrior')));
  page.click('party');
  assert.doesNotMatch(page.root.innerHTML,/gear-sidebar|Selected equipment/);
  const card=page.gearItemPreview().innerHTML;
  assert.match(card,/Iron Sword/);
  assert.match(card,/\+2 Weapon power/);
  page.click('inspect-gear','Main Hand','touch');
  assert.match(page.gearItemPreview().innerHTML,/<p class="up">\+2 Weapon power/);
  page.click('inspect-gear','Main Hand','touch');
  assert.match(page.gearItemPreview().innerHTML,/Iron Sword/);
  assert.match(page.root.innerHTML,/data-command="unequip" data-value="Main Hand"/);
});

test('The Bag popup opens once with the selected item and its actions',() => {
  const state=heroes('Warrior');
  state.bag=[
    {...item('Charm','charm',{hp:2}),name:'Amber',value:2},
    {...item('Main Hand','one-handed',{power:4}),name:'Ember Blade',value:5}
  ];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','1');
  assert.equal((page.root.innerHTML.match(/id="bag-item-dialog"/g)??[]).length,1);
  assert.match(page.root.innerHTML,/Compare Party[\s\S]*Salvage · 5 gold/);
  page.click('close-bag-item');
  page.click('bag','0');
  assert.match(page.root.innerHTML,/id="bag-item-title"[^>]*>Amber/);
});

test('Personal Bag sits above Community Bag beside the hero profile, and loot stays separate',() => {
  const party=browser(JSON.stringify(heroes('Warrior')));
  party.click('party');
  const profile=party.root.innerHTML;
  const layout=profile.indexOf('class="party-gear-layout"');
  const portrait=profile.indexOf('class="gear-portrait-frame"');
  const stats=profile.indexOf('class="gear-portrait-stats"');
  const selected=profile.indexOf('id="gear-item-preview"');
  const bags=profile.indexOf('class="party-gear-bags"');
  const personal=profile.indexOf('<h3>Personal Bag</h3>');
  const community=profile.indexOf('<h3>Community Bag</h3>');
  assert.ok(layout>=0 && layout<portrait && portrait<stats && stats<bags && bags<selected && selected<personal && personal<community);
  assert.ok(html.includes('@media(max-width:850px){.party-gear-layout{grid-template-columns:1fr}}'));
  const state=heroes('Warrior');
  state.loot=[{...item('Charm','charm',{hp:2}),value:2}];
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/<section class="panel">[\s\S]*data-command="keep"/);
  assert.doesNotMatch(page.root.innerHTML,/bag-selection|bag-comparison/);
});

test('Bag hover shows only item stats and the popup shows Off Hand cost and class restrictions',() => {
  const state=heroes('Warrior','Rogue','Mage');
  G.equip(state,state.heroes[0],{...item('Off Hand','shield',{defense:3}),name:'Bark Shield'});
  state.bag=[{...item('Main Hand','two-handed',{power:5}),name:'Greatblade',value:4}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  const before=page.raw();
  const card=page.previewCard('pointerover','bag','0');
  assert.equal(page.partyPreview.hidden,true);
  assert.match(page.gearItemPreview().innerHTML,/Two-handed · Uses both hand slots · \+10 Weapon power/);
  page.leaveCard(card);
  page.click('bag','0');
  assert.match(page.root.innerHTML,/Bark Shield[\s\S]*?Net change[\s\S]*?Off Hand becomes empty/);
  assert.doesNotMatch(page.root.innerHTML,/<h3>Compare Party|Rogue cannot equip/);
  page.leaveCard(card);
  assert.equal(page.partyPreview.hidden,true);
  assert.equal(page.raw(),before);
});

test('Compare Party previews an equipped swap and shows what the original hero receives',() => {
  const state=heroes('Warrior','Rogue');
  G.equip(state,state.heroes[0],{...item('Main Hand','one-handed',{power:5}),name:'Longsword'});
  const page=browser(JSON.stringify(state));
  page.click('party');
  const before=page.raw();
  page.previewCard('focusin','inspect-gear','Main Hand');
  page.click('compare-slot','Main Hand');
  assert.match(page.partyPreview.innerHTML,/Warrior · Warrior<\/strong><div>Currently equipped/);
  assert.match(page.partyPreview.innerHTML,/Rogue · Rogue[\s\S]*?\+3 Weapon power[\s\S]*?Warrior receives Dagger · <span class="loss">-3 Weapon power/);
  assert.equal(page.raw(),before);
});

test('Compare Party opens a pinned preview from equipment details while Bag comparison stays on the selected hero',() => {
  const state=heroes('Warrior','Mage');
  state.bag=[{...item('Body','heavy',{defense:4}),name:'Iron Cuirass',value:3}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  const before=page.raw();
  page.click('compare-slot','Main Hand');
  assert.match(page.partyPreview.innerHTML,/data-command="close-party-preview"/);
  page.closePreview();
  assert.equal(page.partyPreview.hidden,true);
  assert.equal(page.raw(),before);
  page.change('hero','1');
  page.click('bag','0');
  const selected=page.raw();
  assert.match(page.root.innerHTML,/Mage cannot equip heavy Body armor/);
  assert.match(page.root.innerHTML,/<th scope="row">Defense<\/th><td>0<\/td><td>4<\/td>\s*<td class="up">\+4<\/td>/);
  assert.equal(page.raw(),selected);
});

test('An equipped item preview blocks a clash with a two-handed weapon instead of offering a displacement',() => {
  const state=heroes('Warrior','Paladin');
  G.equip(state,state.heroes[0],item('Off Hand','shield',{defense:3}));
  G.equip(state,state.heroes[1],item('Main Hand','two-handed',{power:5}));
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.previewCard('pointerover','inspect-gear','Off Hand');
  page.click('inspect-gear','Off Hand');
  page.click('compare-slot','Off Hand');
  assert.match(page.partyPreview.innerHTML,/Paladin cannot equip an Off Hand item with a two-handed weapon/);
  assert.doesNotMatch(page.partyPreview.innerHTML,/To Bag/);
});

test('The Bag popup equips an item on the selected hero, saves, and returns both displaced items to the Bag',() => {
  const state=heroes('Warrior','Paladin');
  G.equip(state,state.heroes[1],{...item('Off Hand','shield',{defense:3}),name:'Bark Shield'});
  state.bag=[{...item('Main Hand','two-handed',{power:5}),name:'Greatblade',value:4}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.change('hero','1');
  page.click('bag','0');
  assert.match(page.root.innerHTML,/data-command="equip"[^>]*>Equip on Paladin/);
  page.click('equip');
  const reloaded=browser(page.raw());
  assert.equal(reloaded.state().heroes[1].gear['Main Hand'].name,'Greatblade');
  assert.equal(reloaded.state().heroes[1].gear['Off Hand'],undefined);
  assert.deepEqual(reloaded.state().heroes[1].personalBag.map(entry=>entry.name),['Iron Mace','Bark Shield']);
  assert.equal(reloaded.state().view.heroIndex,1);
  assert.equal(page.partyPreview.hidden,true);
});

test('Compare Party moves an equipped item to an empty slot and applies the existing HP clamp',() => {
  const state=heroes('Warrior','Rogue');
  G.equip(state,state.heroes[0],item('Charm','charm',{hp:8}));
  state.heroes[0].hp=42;
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('inspect-gear','Charm');
  page.click('compare-slot','Charm');
  assert.match(page.partyPreview.innerHTML,/data-value="1">Move/);
  page.previewClick('1');
  assert.equal(page.state().heroes[0].gear.Charm,undefined);
  assert.equal(page.state().heroes[0].hp,34);
  assert.equal(page.state().heroes[1].gear.Charm.stats.hp,8);
  assert.equal(page.state().heroes[1].hp,24);
  assert.deepEqual(page.state().bag,[]);
});

test('Compare Party swaps the two previewed items and keeps the selected hero',() => {
  const page=browser(JSON.stringify(heroes('Warrior','Rogue')));
  page.click('party');
  page.click('compare-slot','Main Hand');
  assert.match(page.partyPreview.innerHTML,/data-value="1">Swap/);
  page.previewClick('1');
  assert.equal(page.state().heroes[0].gear['Main Hand'].name,'Dagger');
  assert.equal(page.state().heroes[1].gear['Main Hand'].name,'Iron Sword');
  assert.equal(page.state().view.heroIndex,0);
});

test('Class-incompatible Bag equip is disabled in the item popup and leaves the save unchanged',() => {
  const state=heroes('Warrior','Mage');
  state.bag=[{...item('Body','heavy',{defense:4}),value:3}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.change('hero','1');
  page.click('bag','0');
  const before=page.raw();
  assert.match(page.root.innerHTML,/data-command="equip"[^>]*disabled>Equip/);
  page.click('equip');
  assert.equal(page.raw(),before);
});

test('A two-handed conflict disables the previewed Move and leaves the items in place',() => {
  const state=heroes('Warrior','Paladin');
  G.equip(state,state.heroes[0],item('Off Hand','shield',{defense:3}));
  G.equip(state,state.heroes[1],item('Main Hand','two-handed',{power:5}));
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('inspect-gear','Off Hand');
  page.click('compare-slot','Off Hand');
  const before=page.raw();
  assert.match(page.partyPreview.innerHTML,/data-value="1" disabled>Move/);
  page.previewClick('1');
  assert.equal(page.raw(),before);
});

test('Hover and keyboard focus stay read-only even when the item can be equipped or swapped',() => {
  const state=heroes('Warrior','Rogue');
  state.bag=[{...item('Charm','charm',{hp:3}),value:2}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  const before=page.raw();
  page.previewCard('pointerover','bag','0');
  assert.match(page.gearItemPreview().innerHTML,/\+3 Max HP/);
  assert.doesNotMatch(page.partyPreview.innerHTML,/data-command="apply-party-gear"/);
  page.click('bag','0');
  page.click('close-bag-item');
  page.previewCard('focusin','inspect-gear','Main Hand');
  assert.match(page.gearItemPreview().innerHTML,/Iron Sword/);
  assert.doesNotMatch(page.gearItemPreview().innerHTML,/Compare Party|receives Dagger/);
  assert.doesNotMatch(page.gearItemPreview().innerHTML,/data-command="apply-party-gear"/);
  assert.equal(page.raw(),before);
});

function recommendedHeroes(page) {
  if(page.partyPreview.innerHTML.includes('loot-compare-shell'))return [...page.partyPreview.innerHTML.matchAll(/<li class="compare-hero[^"]*best-upgrade[^"]*"[^>]*>[\s\S]*?<strong>([^<]+)<\/strong>/g)].map(m=>m[1]);
  return [...page.partyPreview.innerHTML.matchAll(/<li class="best-upgrade"><strong>([^<]+)<\/strong><span class="upgrade-badge">Best upgrade<\/span>/g)]
    .map(match=>match[1]);
}

test('Weighted Speed, HP, Attack and Crit costs rank net gains and share positive ties',() => {
  const state=heroes('Warrior','Rogue','Mage');
  G.equip(state,state.heroes[0],item('Charm','charm',{hp:12}));
  G.equip(state,state.heroes[1],item('Charm','charm',{attack:2}));
  G.equip(state,state.heroes[2],item('Charm','charm',{crit:4}));
  state.loot=[{...item('Charm','charm',{speed:2}),value:3}];
  const page=browser(JSON.stringify(state));
  const before=page.raw();
  page.click('compare-loot');
  assert.deepEqual(recommendedHeroes(page),['Rogue · Rogue','Mage · Mage']);
  assert.equal(page.raw(),before);
});

test('A two-handed recommendation subtracts Off Hand Defense and excludes incompatible heroes',() => {
  const state=heroes('Warrior','Paladin','Rogue');
  G.equip(state,state.heroes[0],item('Off Hand','shield',{defense:4}));
  state.loot=[{...item('Main Hand','two-handed',{power:5}),value:3}];
  const page=browser(JSON.stringify(state));
  page.click('compare-loot');
  assert.deepEqual(recommendedHeroes(page),['Paladin · Paladin']);
  assert.match(page.partyPreview.innerHTML,/Rogue cannot equip two-handed weapons/);
});

test('Equal or negative gains never receive a Best upgrade badge',() => {
  const state=heroes('Warrior','Mage');
  G.equip(state,state.heroes[0],item('Charm','charm',{hp:4}));
  G.equip(state,state.heroes[1],item('Charm','charm',{hp:8}));
  state.loot=[{...item('Charm','charm',{hp:4}),value:2}];
  const page=browser(JSON.stringify(state));
  page.click('compare-loot');
  assert.deepEqual(recommendedHeroes(page),[]);
});

test('An equipped swap ranks recipient gains and separately shows the original hero’s loss',() => {
  const state=heroes('Warrior','Rogue','Paladin');
  G.equip(state,state.heroes[0],item('Main Hand','one-handed',{power:5}));
  G.equip(state,state.heroes[2],item('Main Hand','one-handed',{power:4}));
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.previewCard('focusin','inspect-gear','Main Hand');
  page.click('compare-slot','Main Hand');
  assert.deepEqual(recommendedHeroes(page),['Rogue · Rogue']);
  assert.match(page.partyPreview.innerHTML,/Warrior receives Dagger · <span class="loss">-3 Weapon power/);
});

test('Each Bag card equips its own item on the selected hero',() => {
  const state=heroes('Warrior','Rogue');
  state.bag=[{...item('Charm','charm',{hp:4}),name:'Amber',value:2},
    {...item('Head','light',{defense:4}),name:'Hood',value:3}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.change('hero','1');
  assert.equal((page.root.innerHTML.match(/data-command="bag"/g) ?? []).length,2);
  page.previewCard('pointerover','bag','1');
  assert.doesNotMatch(page.root.innerHTML,/data-command="apply-party-gear"/);
  page.click('bag','1');
  page.click('equip');
  assert.equal(page.state().heroes[1].gear.Head.name,'Hood');
  assert.deepEqual(page.state().bag.map(piece=>piece.name),['Amber']);
});

test('Loot Compare Party highlights the best recipient and resolves only the current drop',() => {
  const state=heroes('Warrior','Rogue');
  G.equip(state,state.heroes[0],item('Head','light',{defense:8}));
  state.loot=[{...item('Head','light',{defense:4}),name:'Trail Hood',value:3},
    {...item('Charm','charm',{hp:4}),name:'Amber',value:2}];
  const page=browser(JSON.stringify(state));
  page.click('compare-loot');
  assert.deepEqual(recommendedHeroes(page),['Rogue · Rogue']);
  page.previewClick('1');
  assert.equal(page.state().heroes[1].gear.Head.name,'Trail Hood');
  assert.deepEqual(page.state().loot.map(piece=>piece.name),['Amber']);
  assert.match(page.root.innerHTML,/data-command="keep"/);
  page.click('compare-loot');
  assert.match(page.partyPreview.innerHTML,/Amber/);
});

test('Loot Compare Party blocks incompatible heroes without consuming the drop',() => {
  const state=heroes('Warrior','Mage');
  state.loot=[{...item('Body','heavy',{defense:4}),value:3}];
  const page=browser(JSON.stringify(state));
  const before=page.raw();
  page.click('compare-loot');
  assert.match(page.partyPreview.innerHTML,/Mage cannot equip heavy Body armor/);
  assert.match(page.partyPreview.innerHTML,/data-command="select-loot-recipient" data-value="1:Body"[^>]*disabled>Unavailable/);
  page.previewClick('1');
  assert.equal(page.raw(),before);
});

test('Equipping a legacy final drop through Compare Party completes the mission',() => {
  const state=fourfoldParty();
  state.fourfoldWins=1;
  state.loot=[{...item('Charm','charm',{hp:4}),name:'Amber',value:2}];
  const page=browser(JSON.stringify(state));
  page.click('compare-loot');
  page.previewClick('0');
  const saved=browser(page.raw()).state();
  assert.equal(saved.heroes.length,4);
  assert.equal(saved.loot.length,0);
  assert.equal(saved.mission,undefined);
  assert.equal(saved.heroes[0].gear.Charm.name,'Amber');
});

test('The loot screen recommends the same hero as Compare Party and equips the current drop directly',() => {
  const state=heroes('Warrior','Paladin','Rogue');
  G.equip(state,state.heroes[0],item('Off Hand','shield',{defense:5}));
  state.loot=[{...item('Main Hand','two-handed',{power:5}),name:'Greatblade',value:4},
    {...item('Charm','charm',{hp:4}),name:'Amber',value:2}];
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/<h2>Best upgrade<\/h2>[\s\S]*?data-command="equip-best-loot" data-value="1"[^>]*>Equip on Paladin/);
  page.click('compare-loot');
  assert.deepEqual(recommendedHeroes(page),['Paladin · Paladin']);
  page.closePreview();
  page.click('equip-best-loot','1');
  assert.equal(page.state().heroes[1].gear['Main Hand'].name,'Greatblade');
  assert.equal(page.state().heroes[0].gear['Off Hand'].type,'shield');
  assert.deepEqual(page.state().loot.map(drop=>drop.name),['Amber']);
  assert.equal(page.state().view.heroIndex,0);
});

test('Tied positive upgrades offer a shortcut for each hero in party order',() => {
  const state=heroes('Warrior','Mage');
  state.loot=[{...item('Charm','charm',{hp:4}),value:2}];
  const page=browser(JSON.stringify(state));
  assert.deepEqual([...page.root.innerHTML.matchAll(/data-command="equip-best-loot" data-value="(\d+)"/g)].map(match=>match[1]),['0','1']);
  page.click('equip-best-loot','1');
  assert.equal(page.state().heroes[1].gear.Charm.stats.hp,4);
});

test('Without a positive upgrade loot retains regular actions and displays no shortcut',() => {
  const state=heroes('Warrior','Mage');
  G.equip(state,state.heroes[0],item('Body','light',{defense:8}));
  state.loot=[{...item('Body','heavy',{defense:4}),value:2}];
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/No recommended upgrade/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="equip-best-loot"/);
  for (const command of ['equip','compare-loot','keep','salvage']) assert.match(page.root.innerHTML,new RegExp('data-command="'+command+'"'));
});

test('The last recommended equip autosaves and completes a legacy Fourfold victory',() => {
  const state=fourfoldParty();
  state.fourfoldWins=1;
  for (const hero of state.heroes.slice(0,3)) G.equip(state,hero,item('Charm','charm',{hp:60,attack:25}));
  state.loot=[{...item('Charm','charm',{hp:60,attack:25}),name:'Amber',value:2}];
  const page=browser(JSON.stringify(state));
  page.click('equip-best-loot','3');
  const resumed=browser(page.raw()).state();
  assert.equal(resumed.heroes.length,4);
  assert.equal(resumed.mission,undefined);
  assert.equal(resumed.loot.length,0);
  assert.equal(resumed.heroes[3].gear.Charm.name,'Amber');
});

test('The Bag icon opens selected hero comparison and item actions in a dialog',() => {
  const state=heroes('Warrior');
  state.bag=[{...item('Charm','charm',{hp:4}),value:2}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  assert.match(page.root.innerHTML,/aria-haspopup="dialog"[^>]*Charm/);
  page.click('bag','0');
  assert.doesNotMatch(page.root.innerHTML,/<h3>Compare Party<\/h3>/);
  assert.match(page.root.innerHTML,/data-command="equip"/);
  assert.match(page.root.innerHTML,/bag-transfer-form/);
  assert.match(page.root.innerHTML,/data-command="salvage"/);
});

function sortingFixture() {
  const state=heroes('Warrior','Rogue');
  state.bag=[
    {...item('Head','light',{defense:2}),name:'Common Hood',value:2},
    {...item('Main Hand','one-handed',{power:2}),name:'Starter Sword',value:1},
    {...item('Charm','charm',{hp:4}),name:'Bright Amber',rarity:'Legendary',value:8},
    {...item('Head','light',{defense:6}),name:'Rare Hood',rarity:'Rare',value:5},
    {...item('Main Hand','one-handed',{power:5}),name:'Steel Sword',rarity:'Fine',value:4},
    {...item('Head','light',{defense:2}),name:'Second Hood',rarity:'Common',value:2}
  ];
  return state;
}

const bagIndices = page => [...page.root.innerHTML.matchAll(/data-command="bag" data-value="(\d+)"/g)].map(match=>Number(match[1]));

test('Slot is the default and sorts by recognized slot then highest rarity with stable ties',() => {
  const page=browser(JSON.stringify(sortingFixture()));
  page.click('party');
  assert.match(page.root.innerHTML,/value="slot" selected>Slot/);
  assert.deepEqual(bagIndices(page),[4,1,3,0,5,2]);
});

test('Rarity sorts the entire Bag from highest to lowest while keeping Starter and Common together',() => {
  const page=browser(JSON.stringify(sortingFixture()));
  page.click('party');
  const before=page.raw();
  page.change('bag-sort','rarity');
  assert.match(page.root.innerHTML,/value="rarity" selected>Rarity/);
  assert.deepEqual(bagIndices(page),[2,3,4,0,1,5]);
  assert.equal(page.raw(),before);
  assert.deepEqual(bagIndices(browser(page.raw())),[4,1,3,0,5,2]);
});

test('The selected-item comparison follows its row across sort changes, and Salvage affects that item',() => {
  const page=browser(JSON.stringify(sortingFixture()));
  page.click('party');
  page.click('bag','3');
  page.change('bag-sort','rarity');
  assert.match(page.root.innerHTML,/id="bag-item-title"[^>]*>Rare Hood/);
  assert.doesNotMatch(page.root.innerHTML,/Rare Rare Hood/);
  assert.match(page.root.innerHTML,/Salvage · 5 gold/);
  page.click('salvage');
  assert.equal(page.state().gold,15);
  assert.ok(!page.state().bag.some(piece=>piece.name==='Rare Hood'));
});

test('The Bag popup stays on the same item after sorting and equips that item',() => {
  const page=browser(JSON.stringify(sortingFixture()));
  page.click('party');
  page.change('hero','1');
  page.click('bag','3');
  page.change('bag-sort','rarity');
  assert.match(page.root.innerHTML,/id="bag-item-dialog"/);
  assert.match(page.root.innerHTML,/Rare Hood/);
  page.click('equip');
  assert.equal(page.state().heroes[1].gear.Head.name,'Rare Hood');
});


function iceParty(five=false) {
  const state=heroes('Warrior','Paladin','Ranger','Mage');
  for (const hero of state.heroes) {
    hero.level=20;
    hero.hp=G.totals(hero).hp;
  }
  state.foundryUnlocked=true;
  assert.equal(G.acceptMission(state,G.iceMission),true);
  return state;
}

test('Frostbound and Foundry share the level-22 Fourfold unlock and Frostbound admits an unprotected party',()=>{
  const state=fullParty();
  state.heroes.forEach(hero=>{hero.level=22;});
  const [warrior,paladin,ranger,mage]=state.heroes;
  for(const [hero,kind] of [[warrior,'Warrior'],[ranger,'Ranger'],[mage,'Mage']]){
    assert.ok(G.equip(state,hero,G.fourfoldWeapon(kind,20)));
  }
  const gear=G.fourfoldDrops(20,()=>0).gear;
  assert.ok(G.equip(state,paladin,gear.find(item=>item.slot==='Head')));
  assert.equal(G.iceEligible(state),false);
  assert.equal(G.foundryEligible(state),false);
  assert.ok(G.equip(state,paladin,gear.find(item=>item.slot==='Body')));
  warrior.level=21;
  assert.equal(G.iceEligible(state),false);
  warrior.level=22;
  assert.equal(G.iceEligible(state),true);
  assert.equal(G.foundryEligible(state),true);
  assert.equal(G.acceptMission(state,G.iceMission),true);
  assert.equal(state.foundryUnlocked,true);
  state.gold=5;
  state.heroes[2].hp=0;
  assert.equal(G.rest(state),false);
  assert.equal(state.gold,5);
  assert.ok(G.abandonMission(state));
  assert.equal(G.rest(state),true);
  assert.equal(state.gold,0);
  assert.equal(state.heroes[2].hp,G.totals(state.heroes[2]).hp);
});

test('Frostbound keeps five formations, with the lighter fourth fight and fixed solo adult Dragon',()=>{
  const names=[
    ['Ice Imp','Goblin Shaman','Ice Dragon Hatchling','Ice Dragon Hatchling'],
    ['Frost Wolf','Frost Wolf','Frost Wolf','Ice Troll'],
    ['Glacier Golem','Glacier Golem','Ice Elemental','Goblin Shaman'],
    ['Juvenile Ice Dragon','Living Blizzard','Living Blizzard'],
    ['Adult Ice Dragon']
  ];
  for (const five of [false]) {
    const state=iceParty(five);
    for (let step=0; step<5; step++) {
      state.wins=step;
      G.start(state);
      assert.deepEqual(Array.from(state.battle.enemies,e=>e.name),names[step]);
      if(step===3)assert.deepEqual(Array.from(state.battle.enemies,e=>e.attack),[86,76,76]);
    }
    const {hp,attack,defense,speed}=state.battle.enemies[0];
    assert.deepEqual([hp,attack,defense,speed],[4100,86,24,7]);
  }
});

test('Frost Breath always hits, downs unprotected heroes, and halves protected damage when guarded',()=>{
  const state=iceParty();
  const [warrior,paladin,ranger,mage]=state.heroes;
  warrior.gear.Charm=G.foundryRewards.ward;
  paladin.gear.Charm=G.foundryRewards.seal;
  ranger.level=90;
  for(const hero of state.heroes)hero.hp=G.totals(hero).hp;
  state.wins=4;
  G.start(state);
  const b=state.battle;
  const dragonTurn=b.queue.findIndex(turn=>turn.side==='enemy');
  b.round=2;
  b.cursor=dragonTurn;
  G.advance(state,()=>assert.fail('Windup should not roll damage'));
  assert.equal(b.iceWindup,true);
  const before=state.heroes.map(hero=>hero.hp);
  b.round=3;
  b.cursor=dragonTurn;
  b.defend[0]=true;
  b.defend[2]=true;
  G.advance(state,()=>assert.fail('Frost Breath should not roll'));
  assert.equal(b.iceWindup,undefined);
  assert.equal(warrior.hp,before[0]-Math.ceil(before[0]*19/200));
  assert.equal(paladin.hp,before[1]-Math.ceil(before[1]*19/100));
  assert.equal(ranger.hp,0);
  assert.equal(mage.hp,0);
  assert.match(b.log.join(' '),/Ranger has no Frost Resistance. Downed/);
});

test('A saved windup uses the offensive art in a single wide target and a fight warning',()=>{
  const state=iceParty();
  state.wins=4;
  G.start(state);
  state.battle.iceWindup=true;
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/data-scene="ice-4"/);
  assert.match(page.root.innerHTML,/ice-dragon-unit/);
  assert.match(page.root.innerHTML,/portrait-ice-dragon-offense/);
  assert.match(page.root.innerHTML,/Frost Breath incoming/);
  assert.match(html,/\.ice-dragon-unit\{grid-column:span 4/);
});

test('An exported elite windup campaign imports cleanly',async()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');
  for (const hero of state.heroes) { hero.level=20; hero.hp=G.totals(hero).hp; }
  state.foundryUnlocked=true;
  state.campaignClears=[G.iceMission];
  assert.equal(G.acceptMission(state,G.eliteIceMission),true);
  state.wins=4;
  G.start(state);
  state.battle.iceWindup=true;
  const spare=downloadFrom(browser(JSON.stringify(state))).payload;
  const page=browser(JSON.stringify(heroes('Rogue')));
  page.openGame();
  await page.chooseSave(spare);
  assert.match(page.dialog.innerHTML,/Save &amp; Load/);
  page.gameClick('backup-switch');
  assert.equal(page.state().mission,G.eliteIceMission);
  assert.equal(page.state().battle.iceWindup,true);
});

test('An exported elite Legendary choice imports cleanly',async()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');
  state.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});
  state.foundryUnlocked=true;state.campaignClears=[G.iceMission];
  assert.ok(G.acceptMission(state,G.eliteIceMission));
  for(let step=0;step<5;step++){G.start(state);state.battle.enemies.forEach(e=>e.hp=0);G.advance(state,()=>.99);}
  assert.equal(state.iceLegendaryPending,true);
  state.bag.push(...state.loot.splice(0));
  const spare=downloadFrom(browser(JSON.stringify(state))).payload;
  const page=browser(JSON.stringify(heroes('Rogue')));
  page.openGame();
  await page.chooseSave(spare);
  assert.match(page.dialog.innerHTML,/Save &amp; Load/);
  page.gameClick('backup-switch');
  assert.equal(page.state().mission,G.eliteIceMission);
  assert.equal(page.state().iceLegendaryPending,true);
});

test('A Legendary choice filed under the wrong mission is not a valid save',async()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');
  state.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});
  state.foundryUnlocked=true;state.campaignClears=[G.iceMission];
  assert.ok(G.acceptMission(state,G.eliteIceMission));
  for(let step=0;step<5;step++){G.start(state);state.battle.enemies.forEach(e=>e.hp=0);G.advance(state,()=>.99);}
  assert.equal(state.iceLegendaryPending,true);
  state.bag.push(...state.loot.splice(0));
  const good=downloadFrom(browser(JSON.stringify(state))).payload;
  const tampered=JSON.parse(good);tampered.campaign.mission=G.iceMission;
  const page=browser(JSON.stringify(heroes('Rogue')));
  const before=page.raw();
  page.openGame();
  await page.chooseSave(JSON.stringify(tampered));
  assert.match(page.dialog.innerHTML,/not a valid Aethervale save/);
  assert.equal(page.raw(),before);
});

test('Frostbound finale loot saves one class weapon choice',async()=>{
  const state=iceParty();
  state.wins=4;
  G.start(state);
  state.battle.enemies[0].hp=0;
  G.advance(state,()=>.99);
  assert.equal(state.wins,5);
  assert.equal(state.iceRewardPending,true);
  assert.equal(state.heroes.length,4);
  assert.equal(G.claimIceReward(state,'Rogue'),false);
  const page=browser(JSON.stringify(state));
  assert.equal(page.state().loot[0].rarity,'Rare');
  assert.doesNotMatch(page.root.innerHTML,/Choose your Epic weapon/);
  page.click('keep');
  assert.match(page.root.innerHTML,/Choose your Epic weapon/);
  assert.doesNotMatch(page.root.innerHTML,/Claim Rogue weapon/);
  page.openGame();
  page.gameClick('export');
  const payload=page.downloads[0].payload;
  await page.chooseSave(payload);
  page.gameClick('switch');
  assert.match(page.root.innerHTML,/Choose your Epic weapon/);
  page.click('claim-ice-reward','Warrior');
  const claimed=page.state();
  assert.equal(claimed.iceRewardPending,undefined);
  assert.equal(claimed.mission,undefined);
  assert.equal(claimed.heroes.length,4);
  assert.equal(claimed.bag.filter(item=>item.iceClass==='Warrior').length,1);
  assert.equal(G.claimIceReward(claimed,'Warrior'),false);
});

test('A claimed Epic is class-locked and recalculates weapon power at the wearer’s current level',()=>{
  const state=iceParty();
  state.wins=5;
  state.iceRewardPending=true;
  assert.equal(G.claimIceReward(state,'Warrior'),true);
  const item=state.bag.pop(), [warrior,paladin]=state.heroes;
  assert.equal(G.equip(state,paladin,item),false);
  assert.equal(G.equip(state,warrior,item),true);
  assert.equal(G.totals(warrior).power,70);
  warrior.level=26;
  assert.equal(G.totals(warrior).power,90);
  assert.equal(item.powerLevel,20);
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.previewCard('focusin','inspect-gear','Main Hand');
  assert.match(page.gearItemPreview().innerHTML,/\+90 Weapon power/);
});




test('Guild abandonment can be canceled or confirmed after defeat without charging again',()=>{
  const state=iceParty();
  state.wins=2;
  state.heroes[0].xp=71;
  state.bag.push(item('Charm','light',{attack:4}));
  G.start(state);
  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,()=>.99);
  const page=browser(JSON.stringify(state));
  home(page);
  const before=page.raw();
  page.click('abandon-mission');
  assert.match(page.root.innerHTML,/start over at fight one/);

  page.click('cancel-abandon');
  assert.equal(page.raw(),before);
  page.click('abandon-mission');
  page.click('confirm-abandon');
  const after=page.state();
  assert.equal(after.mission,undefined);

  assert.equal(after.wins,2);
  assert.equal(after.gold,state.gold);
  assert.deepEqual(after.heroes,plain(state.heroes));
  assert.deepEqual(after.bag,plain(state.bag));
  assert.match(page.root.innerHTML,/Abandoned Frostbound Expedition/);
  const resumed=browser(page.raw());
  resumed.click('accept-mission','cyclops-warlord');
  home(resumed);
  resumed.click('open-zone','cyclops-warlord');
  assert.match(resumed.root.innerHTML,/data-status="active"/);
  beginBattle(resumed);
  assert.equal(G.missionStep(resumed.state()),0);
  assert.ok(resumed.state().battle.enemies.every(enemy=>!enemy.boss));
});

test('Abandonment blocks live battles, ordinary loot, and a pending Ice Epic',()=>{
  const active=iceParty();
  G.start(active);
  const loot=iceParty();
  loot.loot.push(item('Charm','light',{attack:1}));
  const reward=iceParty();
  reward.wins=5;
  reward.iceRewardPending=true;
  for(const state of [active,loot,reward]){
    const before=plain(state);
    assert.equal(G.canAbandonMission(state),false);
    assert.equal(G.abandonMission(state),false);
    assert.deepEqual(plain(state),before);
  }
});

test('Retaking Ice starts at its first fight and reproduces all five encounter formations and stats',()=>{
  for(const five of [false,true]){
    const state=iceParty(five);
    state.wins=3;
    assert.ok(G.abandonMission(state));
    state.gold=10;
    assert.ok(G.acceptMission(state,G.iceMission));
    const original=iceParty(five);
    for(let step=0;step<5;step++){
      original.wins=step;
      G.start(original);
      assert.equal(G.missionStep(state),step);
      G.start(state);
      assert.deepEqual(plain(state.battle.enemies),plain(original.battle.enemies));
      state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
      G.advance(state,()=>.99);
      assert.equal(state.iceRewardPending,step===4 ? true : undefined);
    }
    assert.equal(state.wins,8);
    assert.equal(G.claimIceReward(state,'Mage'),false);
    resolveGuaranteedRare(state);
    assert.ok(G.claimIceReward(state,'Mage'));
    assert.equal(state.mission,undefined);
    assert.equal(state.heroes.length,4);
    assert.equal(G.missionStep(state),0);
  }
});

test('Export and import preserve the fresh mission start after abandonment',async()=>{
  const state=iceParty();
  state.wins=3;
  state.regionalBossClears=Array.from(G.fourfoldBosses);
  assert.ok(G.abandonMission(state));
  const page=browser(JSON.stringify(state));
  page.openGame();
  page.gameClick('export');
  const payload=page.downloads[0].payload;
  await page.chooseSave(payload);
  page.gameClick('switch');
  assert.equal(page.state().wins,3);
  assert.equal(page.state().missionResetWins,3);
  assert.equal(page.state().mission,undefined);
  home(page);
  page.click('accept-mission','fourfold-challenge');
  assert.equal(page.state().mission,'fourfold-challenge');
});


test('The Ice Dragon uses the verified Regal portrait outside the Frost Breath windup',()=>{
  const state=iceParty();
  state.wins=4;
  G.start(state);
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/class="portrait portrait-ice-dragon"/);
  assert.doesNotMatch(page.root.innerHTML,/portrait-ice-dragon-offense/);
  const asset=html.match(/\.portrait-ice-dragon\{background-image:url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)/);
  assert.ok(asset);
  assert.equal(createHash('sha256').update(Buffer.from(asset[1],'base64')).digest('hex'),
    'fb5213d3789698bf381c2581ba8e69356465e55f2368f8ecacd3e55ed5325332');
});










function foundryParty(five=false,step=0) {
  const state=fullParty();
  state.heroes.forEach(hero=>{hero.level=25;hero.hp=G.totals(hero).hp;});
  state.mission=G.foundryMission;
  state.wins=step;
  return state;
}

test('The Guild checks level 22 and eight equipped permanent Fourfold slots before opening Foundry',()=>{
  const state=fullParty();
  state.heroes.forEach(hero=>{hero.level=22;});
  const gear=G.fourfoldDrops(20,()=>0).gear;
  const [warrior,paladin,ranger,mage]=state.heroes;
  for(const [hero,kind] of [[warrior,'Warrior'],[ranger,'Ranger'],[mage,'Mage']]){
    assert.ok(G.equip(state,hero,G.fourfoldWeapon(kind,20)));
  }
  assert.ok(G.equip(state,warrior,gear.find(item=>item.slot==='Body')));
  assert.equal(G.foundryFourfoldSlots(state),7);
  assert.equal(G.acceptMission(state,G.foundryMission),false);
  assert.ok(G.equip(state,paladin,gear.find(item=>item.slot==='Legs')));
  assert.equal(G.foundryFourfoldSlots(state),8);
  warrior.level=21;
  assert.equal(G.acceptMission(state,G.foundryMission),false);
  warrior.level=22;
  const page=browser(JSON.stringify(state));
  home(page);
  page.click('accept-mission','shattered-foundry');
  home(page);
  assert.match(page.root.innerHTML,/Enter The Cinder Gate/);
  beginBattle(page);
  assert.match(page.root.innerHTML,/data-scene="foundry-0"/);
  assert.match(page.root.innerHTML,/Furnace Tender repairs damaged sentries/);
});

test('All five Foundry fights have the tested formations',()=>{
  const expected=[
    [['Cinder Sentry',350,54],['Furnace Tender',410,44],['Cinder Sentry',350,54]],
    [['Slag Skirmisher',290,55],['Slag Brute',610,77],['Goblin Shaman',290,55]],
    [['Crucible A',550,70],['Crucible B',550,70]],
    [['Pressure Valve',350,0],['Pressure Engine',770,74],['Pressure Valve',350,0]],
    [['Furnace Core',300,0],['Forge Colossus',1750,81],['Furnace Core',300,0]]
  ];
  for(let step=0;step<expected.length;step++){
    const state=foundryParty(false,step);
    G.start(state);
    assert.deepEqual(plain(state.battle.enemies.map(enemy=>[enemy.name,enemy.hp,enemy.attack])),
      expected[step]);
  }
});

function foundryTurn(state,side,index,round,rng) {
  state.battle.round=round;
  state.battle.queue=[{side,index,speed:0}];
  state.battle.cursor=0;
  if(side==='enemy')G.advance(state,rng);
  else G.act(state,'Attack',[index],rng);
}

test('Tender repairs and Slag Brute marks without spending a hit roll',()=>{
  const gate=foundryParty();
  G.start(gate);
  gate.battle.enemies[0].hp=250;
  gate.battle.enemies[2].hp=340;
  foundryTurn(gate,'enemy',1,1,()=>assert.fail('Repairs use no roll'));
  assert.equal(gate.battle.enemies[0].hp,350);
  assert.equal(gate.battle.enemies[2].hp,340);
  const channel=foundryParty(false,1);
  G.start(channel);
  channel.battle.enemies[1].attack=169;
  foundryTurn(channel,'enemy',1,1,rolls(0));
  assert.equal(channel.battle.foundryMark,0);
  channel.heroes[0].hp=1000;
  const hp=channel.heroes[0].hp;
  channel.battle.defend[0]=true;
  foundryTurn(channel,'enemy',1,2,rolls(0));
  assert.equal(channel.battle.foundryMark,undefined);
  assert.equal(hp-channel.heroes[0].hp,143);
});

test('Crucibles alternate their exposed Defense and Pressure Hall scales with surviving valves',()=>{
  const twin=foundryParty(false,2);
  G.start(twin);
  foundryTurn(twin,'hero',0,1,noCrit);
  foundryTurn(twin,'hero',0,2,noCrit);
  assert.equal(twin.battle.enemies[0].hp,550-23-1);
  for(let valves=0;valves<=2;valves++){
    const state=foundryParty(false,3);
    G.start(state);
    for(const hero of state.heroes)hero.hp=1000;
    state.battle.enemies[1].attack=157;
    if(valves<2)state.battle.enemies[0].hp=0;
    if(!valves)state.battle.enemies[2].hp=0;
    foundryTurn(state,'enemy',1,3,rolls(...Array(valves?4:0).fill(0)));
    assert.equal(1000-state.heroes[0].hp,[0,118,257][valves]);
  }
});

test('Colossus armor depends on cores and a saved sweep is telegraphed',()=>{
  const state=foundryParty(false,4);
  G.start(state);
  const b=state.battle, boss=b.enemies[1];
  boss.attack=176;
  function hitBoss(){
    b.queue=[{side:'hero',index:0,speed:4}];
    b.cursor=0;
    G.act(state,'Attack',[1],noCrit);
  }
  hitBoss();
  assert.equal(boss.hp,1749);
  b.enemies[0].hp=b.enemies[2].hp=0;
  hitBoss();
  assert.equal(boss.hp,1738);
  boss.hp=850;
  foundryTurn(state,'enemy',1,2,()=>assert.fail('Windup uses no roll'));
  assert.equal(b.foundrySweep,true);
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/Forge sweep incoming · Weak point exposed/);
  hitBoss();
  assert.equal(boss.hp,825);
  for(const h of state.heroes)h.hp=1000;
  foundryTurn(state,'enemy',1,3,rolls(0,0,0,0));
  assert.equal(b.foundrySweep,undefined);
  assert.equal(state.heroes[0].hp,724);
});

test('Foundry reward survives a save round trip and grants one choice',async()=>{
  const state=foundryParty(false,4);
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,()=>.05);
  assert.ok(state.loot.length);
  assert.equal(state.foundryRewardPending,true);
  assert.equal(G.claimFoundryReward(state,'ward'),false);
  assert.equal(G.abandonMission(state),false);
  const page=browser(JSON.stringify(state));
  while(page.state().loot.length)page.click('keep');
  assert.match(page.root.innerHTML,/Choose one Epic accessory/);
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  page.click('claim-foundry-reward','seal');
  const saved=page.state();
  assert.equal(saved.heroes.length,4);
  assert.equal(saved.mission,undefined);
  assert.equal(saved.foundryRewardPending,undefined);
  assert.equal(saved.bag.filter(item=>item.name==='Quicksteel Seal').length,1);
  assert.equal(G.claimFoundryReward(saved,'ward'),false);
  assert.ok(G.acceptMission(saved,G.foundryMission));
  assert.equal(G.missionStep(saved),0);
});


test('Tempered Ward scales above level 25 while Quicksteel Seal and saved base stats stay fixed',()=>{
  const ward=plain(G.foundryRewards.ward);
  const seal=plain(G.foundryRewards.seal);
  for(const [level,defense,hp] of [[20,30,50],[25,30,50],[26,31,52],[35,40,70]]){
    const hero=heroes('Warrior').heroes[0];
    hero.level=level;
    assert.deepEqual(plain(G.itemStats(ward,hero)),{defense,hp});
    assert.deepEqual(plain(G.itemStats(seal,hero)),{speed:3,crit:12});
    assert.equal(G.itemLevel(seal,hero),25);
  }
  assert.deepEqual(ward.stats,{defense:30,hp:50});
  assert.equal(ward.powerLevel,25);
});

test('An existing Ward previews the selected wearer, grows on level-up, and preserves save data',()=>{
  const state=heroes('Warrior','Paladin');
  const [warrior,paladin]=state.heroes;
  warrior.level=25;
  warrior.xp=499;
  paladin.level=35;
  const ward={name:'Tempered Ward',slot:'Charm',type:'light',rarity:'Epic',powerLevel:25,
    stats:{defense:30,hp:50},value:29};
  state.bag.push(ward);
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  page.click('close-bag-item');
  page.change('hero','1');
  page.click('bag','0');
  assert.match(page.root.innerHTML,/<th scope="row">Defense<\/th><td>0<\/td><td>40<\/td>/);
  assert.match(page.root.innerHTML,/<th scope="row">Max HP<\/th><td>0<\/td><td>70<\/td>/);
  page.click('close-bag-item');
  page.change('hero','0');
  page.click('bag','0');
  page.click('equip');
  const equipped=page.state(), wearer=equipped.heroes[0];
  G.start(equipped);
  equipped.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(equipped,noCrit);
  assert.equal(wearer.level,26);
  assert.equal(wearer.hp,G.totals(wearer).hp);
  const base=G.totals({...wearer,gear:{}});
  assert.equal(wearer.hp-base.hp,52);
  assert.equal(G.totals(wearer).defense-base.defense,31);
  assert.deepEqual(wearer.gear.Charm,ward);
  assert.ok(G.unequip(equipped,wearer,'Charm'));
  assert.equal(wearer.hp,base.hp);
});

test('Every Foundry fight renders its dedicated scenery and named target portraits',()=>{
  const portraits=[
    ['sentry','tender','sentry'],['skirmisher','brute','shaman'],['crucible-a','crucible-b'],
    ['valve','engine','valve'],['core','colossus','core']
  ];
  portraits.forEach((expected,step)=>{
    const state=foundryParty(false,step);
    G.start(state);
    const page=browser(JSON.stringify(state));
    const battlefield='.battlefield[data-scene="foundry-'+step+'"]';
    const mapTile=step===4?',.campaign-illustration[data-scene="foundry-4"]':'';
    assert.ok(html.includes(battlefield+mapTile+'{--battle-scenery:url("data:image/webp;base64,'));
    assert.ok(page.root.innerHTML.includes('data-scene="foundry-'+step+'"'));
    const row=page.root.innerHTML.match(/data-combat-row="enemy"[\s\S]*?<\/section>/)[0];
    assert.deepEqual([...row.matchAll(/portrait-(?:foundry-([\w-]+)|(imp))"/g)].map(match=>match[1]??'shaman'),expected);
    for(const name of expected)assert.ok(html.includes((name==='shaman'?'.portrait-imp':'.portrait-foundry-'+name)+'{background-image:url("data:image/webp;base64,'));
  });
});

test('The Colossus switches only the portrait class during the existing sweep windup',()=>{
  const state=foundryParty(false,4);
  G.start(state);
  const b=state.battle;
  b.enemies[1].hp=850;
  foundryTurn(state,'enemy',1,2,()=>assert.fail('Windup uses no rolls'));
  const charged=browser(JSON.stringify(state)).root.innerHTML;
  delete b.foundrySweep;
  const standing=browser(JSON.stringify(state)).root.innerHTML;
  const frame=/<span class="portrait portrait-foundry-colossus(?:-windup)?" aria-hidden="true"><\/span>/;
  assert.match(charged,/portrait-foundry-colossus-windup"/);
  assert.match(standing,/portrait-foundry-colossus"/);
  assert.equal(charged.match(frame)[0].replace('-windup',''),standing.match(frame)[0]);
  assert.ok(html.includes('.portrait-foundry-colossus-windup{background-image:url("data:image/webp;base64,'));
});

test('Both Foundry accessories display art at claim time and in selected gear details',()=>{
  const state=foundryParty(false,5);
  state.foundryRewardPending=true;
  const page=browser(JSON.stringify(state));
  for(const key of ['ward','seal']){
    assert.match(page.root.innerHTML,new RegExp('foundry-accessory-'+key));
    assert.ok(html.includes('.foundry-accessory-'+key+'{background-image:url("data:image/webp;base64,'));
  }
  page.click('claim-foundry-reward','ward');
  page.click('party');
  assert.match(page.root.innerHTML,/data-slot-art class="foundry-accessory-ward"/);
  page.click('bag','0');
  assert.match(page.root.innerHTML,/foundry-accessory-ward/);
  page.click('equip');
  page.click('inspect-gear','Charm');
  assert.match(page.root.innerHTML,/foundry-accessory-ward/);
});


test('Damage accounting caps overkill and totals area attacks, multi-hit attacks, and misses',()=>{
  const group=scenario('Mage',3);
  group.battle.enemies[0].hp=2;
  G.act(group,'Fireball',[],rolls(.1,.9,.99,.1,.9));
  assert.deepEqual(Array.from(group.battle.damageByHero),[9]);
  assert.deepEqual(hp(group),[0,50,43]);
  const ranger=scenario('Ranger',1);
  ranger.battle.enemies[0].hp=8;
  G.act(ranger,'Twin Shot',[0,0],rolls(.1,.9,.1,.9));
  assert.deepEqual(Array.from(ranger.battle.damageByHero),[8]);
  G.advance(ranger,noCrit);
  assert.equal(ranger.lastReport.heroes[0].damage,8);
  assert.equal(ranger.lastReport.partial,false);
});

test('Auto victory offers the full scrollable report on demand until the next battle',()=>{
  const state=scenario('Warrior',1);
  state.mission='stoneback-troll';
  state.battle.enemies[0].hp=2;
  state.battle.log.push('Opening round',...Array.from({length:30},(_,i)=>'Recorded action '+i));
  const page=browser(JSON.stringify(state));
  page.click('auto');
  page.tick();
  page.tick();
  assert.equal(page.state().loot.length,0);
  assert.equal(page.reportLog(),null);
  assert.doesNotMatch(page.root.innerHTML,/Battle Report · Victory/);
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/Battle Report · Victory/);
  assert.match(page.root.innerHTML,/Opening round[\s\S]*?Recorded action 29[\s\S]*?Warrior hits Target/);
  assert.equal(page.reportLog().scrollTop,1200);
  assert.deepEqual(page.state().lastReport.heroes,[{name:'Warrior',kind:'Warrior',damage:2}]);
  page.click('close-report');
  assert.equal(page.reportLog(),null);
  page.openGame(); page.gameClick('open-report');
  assert.equal(page.reportLog().scrollTop,1200);
  beginBattle(page);
  assert.equal(page.state().lastReport,undefined);
  assert.doesNotMatch(page.root.innerHTML,/Last Battle Report/);
});



test('Older unfinished fights retain their full log and label newly tracked damage as partial',()=>{
  const state=scenario('Warrior',1);
  delete state.battle.damageByHero;
  state.battle.enemies[0].hp=2;
  state.battle.log.push('Earlier move from older save');
  G.act(state,'Attack',[0],noCrit);
  G.advance(state,noCrit);
  assert.equal(state.lastReport.partial,true);
  assert.equal(state.lastReport.heroes[0].damage,2);
  const page=browser(JSON.stringify(state));
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/Damage totals start when this older battle was resumed/);
  assert.match(page.root.innerHTML,/Earlier move from older save/);
});



test('An older roster gains level-one reserves for missing classes',()=>{
  const state=heroes('Warrior','Warrior','Ranger','Mage');
  const before=plain(state);
  const reserves=G.reserveRoster(state);
  assert.deepEqual(Array.from(reserves,hero=>hero.kind),['Paladin','Rogue','Sorcerer']);
  assert.ok(reserves.every(hero=>hero.level===1 && hero.xp===0 && hero.hp===G.totals(hero).hp));
  assert.deepEqual(plain(state),before);
  assert.equal(G.planRosterSwap(state,4,0),null);
});

test('Reserve Roster previews chosen heroes and exact party average without applying the swap',()=>{
  const state=fullParty();
  state.heroes.forEach(hero=>{hero.level=25;});
  state.heroes[1].xp=19;
  G.equip(state,state.heroes[1],item('Charm','light',{hp:17}));
  const benched=plain(state.heroes[1]);
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('roster');
  page.change('roster-active','1');
  page.change('roster-reserve','1');
  assert.match(page.root.innerHTML,/Sorcerer joins at level 1\. Paladin moves to reserve at level 25/);
  assert.match(page.root.innerHTML,/permanent party average <strong>25 → 19/);
  assert.equal(page.state().heroes[1].kind,'Paladin');
  page.click('party');
  assert.equal(page.state().reserves,undefined);
  page.click('roster');
  page.change('roster-active','1');
  page.change('roster-reserve','1');
  page.click('confirm-roster-swap');
  const swapped=page.state();
  assert.equal(swapped.heroes[1].kind,'Sorcerer');
  assert.deepEqual(swapped.reserves[1],benched);
  assert.equal(swapped.view.heroIndex,1);
  assert.equal(G.iceEligible(swapped),false);
  assert.equal(G.foundryEligible(swapped),false);
  assert.ok(G.swapRoster(swapped,1,1));
  assert.deepEqual(swapped.heroes[1],benched);
});

test('Only active heroes gain battle XP after a roster swap',()=>{
  const state=fullParty();
  const outgoing=state.heroes[3];
  assert.ok(G.swapRoster(state,3,1));
  const incoming=state.heroes[3];
  assert.equal(incoming.kind,'Sorcerer');
  G.start(state);
  assert.equal(G.swapRoster(state,0,0),false);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,()=>.05);
  assert.ok(state.loot.length);
  assert.equal(G.swapRoster(state,0,0),false);
  assert.equal(outgoing.xp,0);
  assert.ok(incoming.level>1);
});

test('Swapped reserves survive export and import with their level, equipment, and HP',async()=>{
  const state=fullParty();
  const hero=state.heroes[0];
  hero.level=9;
  hero.xp=34;
  hero.hp=7;
  G.equip(state,hero,item('Charm','light',{attack:5}));
  assert.ok(G.swapRoster(state,0,0));
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('roster');
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  assert.match(page.root.innerHTML,/<h1>Reserve Roster<\/h1>/);
  assert.deepEqual(page.state().reserves[0],plain(hero));
  page.click('confirm-roster-swap');
  assert.deepEqual(page.state().heroes[0],plain(hero));
});

test('Pending Ice and Foundry choices block roster changes',()=>{
  for(const flag of ['iceRewardPending','foundryRewardPending']){
    const state=fullParty();
    state[flag]=true;
    assert.equal(G.canSwapRoster(state),false);
    assert.equal(G.swapRoster(state,0,0),false);
    assert.equal(state.reserves,undefined);
  }
});


test('Party & Gear previews and equips a Bag item on a reserve while preserving the active party',()=>{
  const state=fullParty();
  const before=plain(state.heroes);
  state.bag=[{...item('Charm','light',{hp:17,attack:4}),name:'Spare Charm'}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  assert.match(page.root.innerHTML,/<optgroup label="Active Party">[\s\S]*<optgroup label="Reserves">/);
  page.change('hero','reserve:1');
  assert.match(page.root.innerHTML,/<option value="reserve:1" selected>Sorcerer<\/option>/);
  assert.match(page.root.innerHTML,/Level 1[\s\S]*22 \/ 22 HP[\s\S]*0 \/ 20 XP/);
  assert.match(page.root.innerHTML,/Base and equipped hero stats/);
  assert.equal((page.root.innerHTML.match(/data-gear-slot=/g)??[]).length,8);
  page.click('bag','0');
  assert.match(page.root.innerHTML,/Spare Charm[\s\S]*?Net change[\s\S]*?\+17/);
  assert.equal(page.state().reserves,undefined);
  page.click('equip');
  const equipped=page.state();
  assert.deepEqual(equipped.heroes,before);
  assert.equal(equipped.reserves[1].gear.Charm.name,'Spare Charm');
  assert.equal(equipped.bag.length,0);
  assert.match(page.root.innerHTML,/22 \/ 39 HP/);
  assert.match(page.root.innerHTML,/<option value="reserve:1" selected>/);
});

test('Reserve equips enforce class and off-hand restrictions and return displaced gear',()=>{
  const state=fullParty();
  const before=plain(state.heroes);
  const offHand={...item('Off Hand','focus',{attack:5}),name:'Spare Focus'};
  const twoHanded={...item('Main Hand','two-handed',{power:14}),name:'Spare Staff'};
  const heavy={...item('Body','heavy',{defense:8}),name:'Spare Heavy Armor'};
  state.bag=[offHand,twoHanded,heavy];
  assert.equal(G.equipReserveFromBag(state,0,1),false);
  assert.equal(G.equipReserveFromBag(state,1,2),false);
  assert.equal(state.reserves,undefined);
  assert.ok(G.equipReserveFromBag(state,1,0));
  assert.ok(G.equipReserveFromBag(state,1,0));
  const sorcerer=state.reserves[1];
  assert.equal(sorcerer.gear['Main Hand'],twoHanded);
  assert.equal(sorcerer.gear['Off Hand'],undefined);
  assert.deepEqual(Array.from(state.bag,piece=>piece.name),['Spare Heavy Armor']);
  assert.deepEqual(Array.from(sorcerer.personalBag,piece=>piece.name),['Storm Rod','Spare Focus']);
  assert.deepEqual(plain(state.heroes),before);
});

test('Equipment given to a reserve persists through save export and an eventual roster swap',async()=>{
  const state=fullParty();
  state.bag=[item('Charm','light',{attack:4})];
  assert.ok(G.equipReserveFromBag(state,0,0));
  const page=browser(JSON.stringify(state));
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  assert.equal(page.state().reserves[0].gear.Charm.stats.attack,4);
  page.click('party');
  page.click('roster');
  page.click('confirm-roster-swap');
  assert.equal(page.state().heroes[0].kind,'Rogue');
  assert.equal(page.state().heroes[0].gear.Charm.stats.attack,4);
});

test('Reserve gear actions are unavailable during battle, loot, or a pending reward',()=>{
  const state=fullParty();
  state.bag=[item('Charm','light',{attack:4})];
  G.start(state);
  assert.equal(G.equipReserveFromBag(state,0,0),false);
  state.battle=null;
  state.loot=[item('Charm','light',{hp:5})];
  const page=browser(JSON.stringify(state));
  assert.doesNotMatch(page.root.innerHTML,/label="Reserves"/);
  assert.equal(G.equipReserveFromBag(state,0,0),false);
  state.loot=[];
  state.iceRewardPending=true;
  assert.equal(G.equipReserveFromBag(state,0,0),false);
  assert.equal(state.bag.length,1);
  assert.equal(state.reserves,undefined);
});


const embeddedMusic = Object.fromEntries([...html.matchAll(/"(town|battle|boss)": "(data:audio\/wav;base64,[A-Za-z0-9+/=]+)"/g)]
  .map(([,track,url])=>[track,url]));

test('Three distinct offline WAV loops contain audible material and have smooth loop boundaries',()=>{
  assert.deepEqual(Object.keys(embeddedMusic),['town','battle','boss']);
  assert.equal(new Set(Object.values(embeddedMusic)).size,3);
  for(const [name,duration] of [['town',20.48],['battle',15.36],['boss',19.20]]){
    const wav=Buffer.from(embeddedMusic[name].split(',')[1],'base64');
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.toString('ascii',8,12),'WAVE');
    assert.equal(wav.readUInt32LE(4),wav.length-8);
    const samples=wav.readUInt32LE(40)/2;
    assert.equal(samples/wav.readUInt32LE(24),duration);
    assert.ok(Math.abs(wav.readInt16LE(44)-wav.readInt16LE(wav.length-2))<1500);
    let peak=0;
    for(let offset=44;offset<wav.length;offset+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(offset)));
    assert.ok(peak>10000 && peak<32767);
  }
});

test('Music begins after a click and switches among town, regular, and boss tracks without stacking players',()=>{
  for(const [wins,expected] of [[0,'battle'],[4,'boss']]){
    const state=fullParty();
    state.wins=wins;
    state.mission='stoneback-troll';
    const page=browser(JSON.stringify(state),false,noCrit,true);
    assert.equal(page.players.length,0);
    page.click('party');
    assert.equal(page.players.length,0);
    page.toggleMusic();
    const [player]=page.players;
    assert.equal(player.src,embeddedMusic.town);
    assert.equal(player.loop,true);
    home(page);
    assert.equal(player.plays,1);
    beginBattle(page);
    assert.equal(player.src,embeddedMusic[expected]);
    assert.equal(player.plays,2);
    assert.equal(page.players.length,1);
  }
});

test('The Music toggle is independent of sound effects and returns to the town track after battle',()=>{
  const state=scenario('Warrior',1);
  state.mission='stoneback-troll';
  state.battle.enemies[0].hp=1;
  const page=browser(JSON.stringify(state),true,noCrit,true);
  assert.equal(page.musicToggle.textContent,'Music Off');
  assert.equal(page.players.length,0);
  page.click('action','Attack');
  page.click('target','0');
  assert.ok(page.notes.includes('hit'));
  assert.equal(page.players.length,0);
  page.tick();
  page.toggleMusic();
  const [player]=page.players;
  assert.equal(player.src,embeddedMusic.town);
  assert.equal(player.paused,false);
  page.toggleSound();
  assert.equal(page.soundToggle.textContent,'Sound Off');
  assert.equal(player.paused,false);
  page.toggleMusic();
  assert.equal(player.paused,true);
  assert.equal(page.musicToggle['aria-pressed'],'false');
});


test('All six Epic Ice weapons show their artwork in selected Bag and Main Hand details',()=>{
  for(const kind of Object.keys(classes)){
    const state=heroes(kind);
    state.heroes[0].level=25;
    const weapon=G.iceRewardChoices(state)[0].item;
    state.bag.push(weapon);
    const page=browser(JSON.stringify(state));
    const classKey=kind.toLowerCase();
    const art='ice-reward-art ice-gear-art ice-weapon-'+classKey;
    assert.ok(html.includes('.ice-weapon-'+classKey+'{background-image:url("data:image/webp;base64,'));
    page.click('party');
    assert.ok(!page.root.innerHTML.includes(art));
    page.click('bag','0');
    assert.ok(page.root.innerHTML.match(/id="bag-item-dialog"[\s\S]*?<\/dialog>/)[0].includes(art));
    page.click('equip');
    page.click('inspect-gear','Main Hand');
    assert.ok(page.gearItemPreview().innerHTML.includes(art));
    assert.deepEqual(page.state().heroes[0].gear['Main Hand'],plain(weapon));
    page.click('inspect-gear','Head');
    assert.ok(!page.root.innerHTML.includes(art));
  }
});


test('Legacy two-Paladin parties start immediately with distinct defaults',()=>{
  const state=auraParty(true);
  state.heroes[1].lastAura='Attack';
  state.heroes[3].lastAura='Attack';
  G.acceptMission(state);
  const page=browser(JSON.stringify(state));
  page.click('battle');
  assert.deepEqual(page.state().battle.auraChoices,[{index:1,kind:'Attack'},{index:3,kind:'Defense'}]);
  assert.equal(page.state().heroes[3].lastAura,'Attack');
});

function auraParty(five=false) {
  const state=fullParty();
  state.heroes.forEach(hero=>{hero.level=25;hero.hp=G.totals(hero).hp;});
  if(five)state.heroes[3]={...state.heroes[1],name:'Second Paladin',gear:{...state.heroes[1].gear}};
  return state;
}

test('Solo Defense uses equipped HP, rounds down, and clamps temporary HP after battle',()=>{
  const state=auraParty();
  const hero=state.heroes[0];
  G.equip(state,hero,item('Charm','light',{hp:105}));
  const health=G.totals(hero).hp;
  hero.hp=health;
  assert.ok(G.start(state,['Defense']));
  assert.equal(hero.hp,health+23);
  assert.equal(G.battleTotals(state,0).hp,health+23);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(hero.hp,health);
});

test('A Paladin falling ends their aura immediately and the partner keeps the half-strength bonus',()=>{
  for(const [first,second] of [['Defense','Attack'],['Attack','Defense']]){
    const state=auraParty(true);
    assert.equal(G.start(state,['Attack','Attack']),false);
    assert.equal(state.battle,null);
    assert.ok(G.start(state,[first,second]));
    const b=state.battle;
    const warrior=state.heroes[0];
    G.equip(state,warrior,item('Charm','light',{attack:8}));
    const base=G.totals(warrior);
    warrior.hp=G.battleTotals(state,0).hp;
    state.heroes[1].hp=1;
    b.enemies[0].attack=500;
    b.queue=[{side:'enemy',index:0,speed:0}];
    b.cursor=0;
    G.advance(state,rolls(.3,0));
    assert.equal(state.heroes[1].hp,0);
    assert.match(b.log.at(-1),new RegExp(first+' Aura ends'));
    assert.equal(G.battleTotals(state,0).attack,base.attack+(second==='Attack'?Math.floor(base.attack/20):0));
    assert.equal(warrior.hp,base.hp+(second==='Defense'?Math.floor(base.hp/20):0));
  }
});

test('Healing uses base max HP at round start, does not revive, and stops after its caster falls',()=>{
  for(const five of [false,true]){
    const state=auraParty(five);
    G.equip(state,state.heroes[0],item('Charm','light',{hp:105}));
    state.heroes[0].hp=50;
    state.heroes[2].hp=0;
    assert.ok(G.start(state,five?['Healing','Attack']:['Healing']));
    assert.equal(state.heroes[0].hp,50);
    state.battle.enemies.forEach(enemy=>{enemy.speed=0;});
    state.battle.cursor=state.battle.queue.length;
    G.advance(state,noCrit);
    assert.equal(state.battle.round,2);
    const healed=50+(five?3:6);
    assert.equal(state.heroes[0].hp,healed);
    assert.equal(state.heroes[2].hp,0);
    state.heroes[1].hp=0;
    state.battle.prepared=false;
    state.battle.cursor=state.battle.queue.length;
    G.advance(state,noCrit);
    assert.equal(state.heroes[0].hp,healed);
  }
});

test('An exported battle keeps both aura choices and the active partner stays at half strength',async()=>{
  const state=auraParty(true);
  G.acceptMission(state,'stoneback-troll');
  assert.ok(G.start(state,['Healing','Attack']));
  state.heroes[1].hp=0;
  const page=browser(JSON.stringify(state));
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  assert.match(page.root.innerHTML,/Healing Aura ended/);
  assert.match(page.root.innerHTML,/Attack Aura \(half strength\)/);
  assert.deepEqual(page.state().battle.auraChoices,[{index:1,kind:'Healing'},{index:3,kind:'Attack'}]);
});


test('Healing Aura reports effective HP under the caster name and excludes Mending Touch',()=>{
  const state=auraParty(true);
  state.wins=4;
  G.start(state,['Attack','Healing']);
  const b=state.battle;
  const [warrior,,ranger,second]=state.heroes;
  warrior.hp-=10;
  b.queue=[{side:'hero',index:1,speed:3}];
  b.cursor=0;
  G.act(state,'Mending Touch',[0],noCrit);
  assert.ok(b.log.includes('Warrior recovers 10 HP.'));
  warrior.hp-=2;
  ranger.hp-=1;
  b.enemies.forEach(enemy=>{enemy.speed=0;});
  G.advance(state,noCrit);
  assert.equal(b.healingAura.hp,3);
  warrior.hp-=10;
  second.hp=0;
  b.prepared=false;
  b.cursor=b.queue.length;
  G.advance(state,noCrit);
  assert.equal(b.healingAura.hp,3);
  b.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.heroes.length,4);
  assert.deepEqual(plain(state.lastReport.healingAura),{name:'Second Paladin',hp:3,partial:false});
  const page=browser(JSON.stringify(state));
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/<h3>Healing Aura<\/h3><p>Second Paladin · <strong>3 HP restored/);
  assert.match(page.root.innerHTML,/Warrior recovers 10 HP/);
});

test('A saved running Healing Aura keeps its total after export and import',async()=>{
  const state=auraParty();
  G.acceptMission(state,'stoneback-troll');
  G.start(state,['Healing']);
  state.heroes[0].hp-=12;
  state.battle.enemies.forEach(enemy=>{enemy.speed=0;});
  state.battle.cursor=state.battle.queue.length;
  G.advance(state,noCrit);
  const page=browser(JSON.stringify(state));
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  const loaded=page.state();
  assert.deepEqual(loaded.battle.healingAura,{hp:6,partial:false});
  loaded.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(loaded,noCrit);
  assert.deepEqual(plain(loaded.lastReport.healingAura),{name:'Paladin',hp:6,partial:false});
});

test('Battle Reports distinguish zero Healing Aura, older partial totals, and no Healing Aura',()=>{
  for(const mode of ['zero','legacy','none']){
    const state=auraParty();
    G.start(state,[mode==='none'?'Defense':'Healing']);
    if(mode==='legacy'){
      delete state.battle.healingAura;
      state.heroes[0].hp-=2;
      state.battle.enemies.forEach(enemy=>{enemy.speed=0;});
      state.battle.cursor=state.battle.queue.length;
      G.advance(state,noCrit);
    }
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,noCrit);
    const page=browser(JSON.stringify(state));
    page.openGame(); page.gameClick('open-report');
    if(mode==='none')assert.doesNotMatch(page.root.innerHTML,/<h3>Healing Aura<\/h3>/);
    if(mode==='zero')assert.match(page.root.innerHTML,/0 HP restored/);
    if(mode==='legacy')assert.match(page.root.innerHTML,/2 HP restored[\s\S]*?older battle was resumed with healing tracking/);
  }
});


test('Mending Touch credits actual HP to each Paladin and keeps Healing Aura separate',()=>{
  const state=auraParty(true);
  state.wins=4;
  G.start(state,['Attack','Healing']);
  const b=state.battle;
  const [warrior,,ranger]=state.heroes;
  const cast=(index,target)=>{
    b.queue=[{side:'hero',index,speed:3}];
    b.cursor=0;
    G.act(state,'Mending Touch',[target],noCrit);
  };
  warrior.hp-=7;
  cast(1,0);
  ranger.hp-=11;
  cast(3,2);
  cast(1,0);
  assert.deepEqual(plain(b.mendingTouch),{hp:[null,7,null,11],partial:false});
  warrior.hp-=2;
  b.enemies.forEach(enemy=>{enemy.speed=0;});
  G.advance(state,noCrit);
  assert.equal(b.healingAura.hp,2);
  b.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,noCrit);
  const page=browser(JSON.stringify(state));
  page.openGame(); page.gameClick('open-report');
});

test('Auto Mending Touch totals survive an in-progress save export and import',async()=>{
  const state=scenario('Paladin',1);
  state.heroes[0].hp=12;
  const page=browser(JSON.stringify(state));
  page.click('auto');
  page.tick();
  assert.equal(page.state().battle.mendingTouch.hp[0],9);
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  assert.deepEqual(page.state().battle.mendingTouch,{hp:[9],partial:false});
});

test('Older battles label partial Mending Touch totals, including a cast that restored zero HP',()=>{
  const state=scenario('Paladin',1);
  delete state.battle.mendingTouch;
  G.act(state,'Mending Touch',[0],noCrit);
  state.battle.enemies[0].hp=0;
  G.advance(state,noCrit);
  const page=browser(JSON.stringify(state));
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/<h3>Mending Touch<\/h3>[\s\S]*?0 HP restored/);
  assert.match(page.root.innerHTML,/older battle was resumed with tracking/);
});


test('Party & Gear saves the default and free battle changes update the card without spending a turn',()=>{
  const state=heroes('Paladin');
  G.acceptMission(state);
  const page=browser(JSON.stringify(state));
  page.click('party');
  assert.match(page.root.innerHTML,/id="default-aura"/);
  page.change('default-aura','Healing');
  assert.equal(page.state().heroes[0].lastAura,'Healing');
  home(page);
  page.click('battle');
  assert.match(page.root.innerHTML,/data-paladin-aura="healing"/);
  const before=page.state().battle;
  page.change('battle-aura-0','Attack',{battleAura:'0'});
  const after=page.state().battle;
  assert.equal(after.auraChoices[0].kind,'Attack');
  assert.equal(after.cursor,before.cursor);
  assert.equal(after.round,before.round);
  assert.equal(page.state().heroes[0].lastAura,'Healing');
  assert.match(page.root.innerHTML,/data-paladin-aura="attack"/);
  assert.equal(after.healingAuraCaster,0);
  page.change('battle-aura-0','Defense',{battleAura:'0'});
  assert.match(page.root.innerHTML,/data-paladin-aura="defense"/);
  assert.equal(page.state().heroes[0].hp,state.heroes[0].hp);
});

test('Aura defaults follow the Paladin through a reserve swap and campaign export',async()=>{
  const state=auraParty();
  G.acceptMission(state,'stoneback-troll');
  state.heroes[1].lastAura='Defense';
  assert.ok(G.swapRoster(state,1,0));
  const page=browser(JSON.stringify(state));
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  assert.equal(page.state().reserves[0].lastAura,'Defense');
  page.click('party');
  page.click('roster');
  page.change('roster-active','1');
  page.click('confirm-roster-swap');
  home(page);
  page.click('battle');
  assert.match(page.root.innerHTML,/<option value="Defense" selected>/);
});








test('Existing campaigns keep their party and their generated reserve classes',()=>{
  const existing=fullParty();
  const page=browser(JSON.stringify(existing));
  home(page);
  assert.doesNotMatch(page.root.innerHTML,/Recruitment trials/);
  assert.deepEqual(plain(page.state().heroes),plain(existing.heroes));
  assert.deepEqual(Array.from(G.reserveRoster(existing),hero=>hero.kind),['Rogue','Sorcerer']);
});


function regionalParty(levels){
  const state=fullParty();
  state.gold=100;
  levels.forEach((level,idx)=>{
    state.heroes[idx].level=level;
    state.heroes[idx].hp=G.totals(state.heroes[idx]).hp;
  });
  return state;
}

test('The Guild uses floored active permanent levels at all regional unlock boundaries',()=>{
  for(const [id,threshold] of [['cyclops-warlord',6],['two-headed-ogre',11],['vortex-eye-beast',16]]){
    const state=regionalParty([threshold,threshold+2,2*threshold-4,1]);
    assert.equal(G.regionalLevel(state),threshold-1);
    assert.equal(G.acceptMission(state,id),false);
    const page=browser(JSON.stringify(state));
    home(page);
    page.click('open-zone',id);
    assert.match(page.root.innerHTML,new RegExp('data-value="'+id+'"[^>]+disabled'));
    state.heroes[0].level++;
    assert.equal(G.regionalLevel(state),threshold);
    assert.ok(G.acceptMission(state,id));
  }
});

test('Regional battles capture encounter level while drops omit gear levels',()=>{
  for(const id of Object.keys(G.regions)){
    const state=regionalParty([21,21,21,1]);
    assert.ok(G.acceptMission(state,id));
    G.start(state);
    const b=state.battle, foe=b.enemies[0];
    const level=id==='stoneback-troll' ? 1 : 16;
    assert.equal(b.level,level);
    assert.equal(b.enemies.length,4);
    assert.deepEqual([foe.hp,foe.attack,foe.defense],id==='stoneback-troll' ? [16,6,1] : id==='cyclops-warlord' ? [82,27,5] : id==='two-headed-ogre' ? [82,22,6] : [123,35,9]);
    state.heroes[0].level+=8;
    b.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(.2,.2,.28,.95,.2,.2));
    assert.equal(state.loot[0].region,id);
    assert.equal(state.loot[0].powerLevel,undefined);
    assert.equal(state.loot[0].minLevel,undefined);
  }
});

test('All regional names and bonuses preserve existing loot odds and rarity boundaries',()=>{
  const samples=[['Common',.549],['Fine',.55],['Rare',.82],['Epic',.94],['Legendary',.99]];
  const expected=[['Stoneback',1],['Cyclops',3],['Ogre',5],['Vortex',7]];
  for(const [index,id] of Object.keys(G.regions).entries()){
    const [prefix,base]=expected[index];
    const names=Array.from(G.slots,(slot,i)=>{
      const regional=G.drop(16,()=>((i+.5)/8),id);
      assert.equal(regional.slot,slot);
      return regional.name;
    });
    assert.equal(new Set(names).size,8);
    assert.ok(names.every(name=>name.startsWith(prefix+' ')));
    for(const [rank,[rarity,r]] of samples.entries()){
      const regional=G.drop(16,rolls(.9,.99,r,...(r>=.94?[.1]:[])),id);
      const original=G.drop(16,rolls(.9,0,r,...(r>=.94?[.1]:[])));
      assert.equal(regional.rarity,rarity);
      assert.equal(regional.powerLevel,undefined);
      assert.equal(regional.minLevel,undefined);
      assert.equal(regional.stats.attack,base+rank);
      assert.equal(regional.stats.hp,base+rank);
      assert.equal(regional.stats.crit,index===1 ? 3 : undefined);
      assert.equal(regional.stats.speed,index===3 || rank>=3 ? 1 : undefined);
      const early=G.drop(1,rolls(.9,.99,r,...(r>=.94?[.1]:[])),id);
      assert.deepEqual(plain(early.stats),plain(regional.stats));
      assert.equal(original.region,undefined);
      assert.equal(original.minLevel,undefined);
    }
    assert.equal(G.drops(16,rolls(.7),id).length,0);
    assert.equal(G.drops(16,rolls(.69,.15,.9,.95,.1),id).length,1);
    assert.equal(G.drops(16,rolls(.69,.149,.9,.95,.1,.9,.95,.1),id).length,2);
  }
});

test('Legacy regional gear migrates on import and equips on level-one active and reserve heroes',async()=>{
  const state=regionalParty([21,21,21,1]);
  const gear={name:'Cyclops Helm',slot:'Head',type:'light',powerLevel:16,minLevel:16,
    rarity:'Rare',region:'cyclops-warlord',value:18,stats:{defense:32,hp:32,crit:3}};
  state.bag=[gear];
  state.heroes[0].gear.Head={...gear,stats:{defense:32,hp:32,crit:3}};
  state.heroes[0].hp=G.totals(state.heroes[0]).hp;
  const page=browser();
  page.openGame();
  await page.chooseSave(JSON.stringify({version:1,format:'aethervale-save',campaign:state}));
  const loaded=page.state();
  assert.equal(loaded.bag[0].region,'cyclops-warlord');
  assert.equal(loaded.bag[0].minLevel,undefined);
  assert.equal(loaded.bag[0].powerLevel,undefined);
  assert.equal(loaded.bag[0].value,18);
  assert.deepEqual(loaded.bag[0].stats,{defense:5,hp:5,crit:3});
  assert.equal(loaded.heroes[0].hp,G.totals(loaded.heroes[0]).hp);
  assert.notEqual(loaded.heroes[0].hp,state.heroes[0].hp);
  const reserveCheck=plain(loaded);
  assert.ok(G.equipReserveFromBag(reserveCheck,0,0));
  assert.ok(G.transferGear(loaded.heroes[0],loaded.heroes[3],'Head'));
  const again=browser(page.raw()).state();
  assert.deepEqual(again.bag[0],page.state().bag[0]);
});


test('The next fight renders its turn order and untouched HP before the opening enemy hit',()=>{
  const state=heroes('Warrior');
  state.mission='stoneback-troll';
  state.heroes[0].hp=20;
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  const page=browser(JSON.stringify(state),false,noCrit);
  page.tick();
  assert.equal(page.pendingTurns(),0);
  assert.equal(page.state().heroes[0].hp,20);
  assert.equal(page.reportLog(),null);
  page.click('battle');
  const opening=page.state();
  assert.equal(opening.heroes[0].hp,20);
  assert.equal(opening.battle.round,1);
  assert.equal(opening.battle.cursor,0);
  assert.deepEqual(opening.battle.log,[]);
  assert.match(page.root.innerHTML,/<strong>Now<\/strong> · Goblin Slinker/);
  assert.doesNotMatch(page.root.innerHTML,/damage taken/);
  assert.equal(page.pendingTurns(),1);
  page.tick();
  assert.equal(page.state().heroes[0].hp,18);
  assert.equal(page.state().battle.log[0],'Goblin Slinker hits Warrior for 2.');
  assert.match(page.root.innerHTML,/aria-label="2 damage taken"/);
});

test('Default auras render before the first combat action',()=>{
  const withPaladin=heroes('Paladin');
  G.acceptMission(withPaladin);
  const campaign=browser(JSON.stringify(withPaladin));
  campaign.click('battle');
  assert.match(campaign.root.innerHTML,/<strong>Now<\/strong> · Thornwolf/);
  assert.deepEqual(campaign.state().battle.log,[]);
  assert.equal(campaign.pendingTurns(),1);
});


test('After combat the window stays at the top and the report only appears when opened',()=>{
  for(const [random,heading] of [[noCrit,'Stoneback Troll'],[()=>.2,'Battle loot']]){
    const state=heroes('Warrior');
    state.mission='stoneback-troll';
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    const page=browser(JSON.stringify(state),false,random);
    assert.deepEqual(page.scrollCalls,[]);
    page.tick();
    assert.deepEqual(page.scrollCalls,[[0,0]]);
    assert.ok(page.root.innerHTML.includes(heading==='Battle loot' ? '<h1>Battle loot</h1>' : '<h1 id="zone-map-title">'+heading+'</h1>'));
    assert.equal(page.reportLog(),null);
    if(heading==='Battle loot'){
      assert.doesNotMatch(page.root.innerHTML,/Last Battle Report/);
      page.click('keep');
    }
    const view=page.root.innerHTML.indexOf('<h1 id="zone-map-title">Stoneback Troll</h1>');
    assert.ok(view>=0); assert.doesNotMatch(page.root.innerHTML,/Last Battle Report/);
    page.openGame(); page.gameClick('open-report');
    const report=page.root.innerHTML.indexOf('Battle Report · Victory');
    assert.ok(view>=0 && report>view);
    assert.equal(page.reportLog().scrollTop,1200);
    page.click('close-report');
    assert.doesNotMatch(page.root.innerHTML,/Last Battle Report/);
    page.openGame(); page.gameClick('open-report');
    assert.ok(page.root.innerHTML.indexOf('Battle Report · Victory')>view);
    assert.deepEqual(page.scrollCalls,[[0,0]]);
  }
});


test('Full screen is in the toolbar menu and exits by button or browser Escape without touching the battle',async()=>{
  assert.match(html,/<summary id="toolbar-menu-toggle">Menu<\/summary>[\s\S]*?<button id="game-menu"[^>]*>Game<\/button>\s*<button id="fullscreen-toggle"/);
  const state=heroes('Warrior');
  G.start(state);
  const page=browser(JSON.stringify(state));
  const initial=page.raw(), turns=page.pendingTurns();
  assert.equal(page.fullscreenToggle.textContent,'Full Screen');
  await page.toggleFullscreen();
  assert.equal(page.fullscreenToggle.textContent,'Exit Full Screen');
  await page.toggleFullscreen();
  assert.equal(page.fullscreenToggle.textContent,'Full Screen');
  await page.toggleFullscreen();
  page.escapeFullscreen();
  assert.equal(page.fullscreenToggle.textContent,'Full Screen');
  assert.equal(page.raw(),initial);
  assert.equal(page.pendingTurns(),turns);
});

test('Unsupported or denied full screen leaves the game usable',async()=>{
  const state=JSON.stringify(heroes('Warrior'));
  const unavailable=browser(state,false,noCrit,false,'unavailable');
  assert.equal(unavailable.fullscreenToggle.disabled,true);
  const denied=browser(state,false,noCrit,false,'denied');
  await denied.toggleFullscreen();
  assert.equal(denied.fullscreenToggle.textContent,'Full Screen');
  assert.equal(denied.fullscreenStatus.hidden,false);
  assert.match(denied.fullscreenStatus.textContent,/could not change full screen mode/);
  denied.click('party');
  assert.match(denied.root.innerHTML,/Party & Gear/);
});



test('Fourfold stays locked until four distinct regional bosses are defeated individually',()=>{
  const state=regionalParty([21,21,21,21]);
  state.wins=20;
  state.fourfoldWins=2;
  const page=browser(JSON.stringify(state));
  home(page);
  page.click('open-zone','fourfold-challenge');
  assert.match(page.root.innerHTML,/data-value="fourfold-challenge"[^>]*disabled/);
  assert.match(page.root.innerHTML,/Defeat Stoneback Troll, Cyclops Warlord, Two-Headed Ogre, Vortex Eye Beast/);
  assert.equal(G.acceptMission(state,G.fourfoldMission),false);
  for(const [i,id] of G.fourfoldBosses.entries()){
    assert.ok(G.acceptMission(state,id));
    G.start(state);
    state.battle.enemies.forEach(foe=>{foe.hp=0;});
    G.advance(state,()=>.99);
    assert.equal(state.regionalBossClears?.length??0,i);
    state.wins+=3;
    G.start(state);
    state.battle.enemies.forEach(foe=>{foe.hp=0;});
    G.advance(state,()=>.99);
    assert.equal(state.regionalBossClears.length,i+1);
    assert.equal(G.fourfoldEligible(state),i===3);
    state.bag.push(...state.loot);
    state.loot=[];
    G.completeMission(state);
  }
  assert.ok(G.acceptMission(state,G.fourfoldMission));
});

test('Fourfold performs a separate 12 percent roll for every slot and allows duplicates',()=>{
  for(const [index,slot] of G.slots.entries()){
    const dice=Array(10).fill(.12);
    dice[index]=.119999;
    const reward=G.fourfoldDrops(20,rolls(...dice));
    assert.equal(reward.weapon,index===0);
    assert.deepEqual(Array.from(reward.gear,piece=>piece.slot),index===0?[]:[slot]);
  }
  const shieldDice=Array(10).fill(.12);
  shieldDice[8]=.119999;
  const shieldReward=G.fourfoldDrops(20,rolls(...shieldDice));
  assert.equal(shieldReward.weapon,false);
  assert.deepEqual(Array.from(shieldReward.gear,piece=>piece.name),['Fourfold Shield']);
  assert.ok(G.validFourfoldGear(shieldReward.gear[0]));
  assert.equal(G.fourfoldChoices().find(([key])=>key==='Shield')?.[1].name,'Fourfold Shield');
  const swordDice=Array(10).fill(.12);
  swordDice[9]=.119999;
  const swordReward=G.fourfoldDrops(20,rolls(...swordDice));
  assert.equal(swordReward.weapon,false);
  assert.deepEqual(Array.from(swordReward.gear,piece=>piece.name),['Fourfold Sword']);
  assert.ok(G.validFourfoldGear(swordReward.gear[0]));
  assert.equal(G.fourfoldChoices().find(([key])=>key==='Sword')?.[1].name,'Fourfold Sword');
  const state=fourfoldParty();
  for(let i=0;i<2;i++){
    if(i)assert.ok(G.acceptMission(state,G.fourfoldMission));
    G.start(state);
    state.battle.enemies.forEach(foe=>{foe.hp=0;});
    G.advance(state,rolls(.99,.8,.99,.99,.12,.12,.119,.12,.12,.12,.12,.12,.12,.12));
    assert.equal(state.loot[0].rarity,'Rare');
    state.bag.push(state.loot.shift());
    assert.equal(state.loot[0].name,'Fourfold Helm');
    state.bag.push(state.loot.shift());
    assert.ok(G.claimFourfoldChoice(state,'Charm'));
  }
  assert.equal(state.bag.filter(piece=>piece.name==='Fourfold Helm').length,2);
});

test('Fourfold Sword is a Warrior tanking sword: one-handed, shield-paired threat and taunt',()=>{
  const sword=G.fourfoldDrops(20,()=>0).gear.find(piece=>piece.name==='Fourfold Sword');
  assert.ok(sword);
  assert.equal(sword.slot,'Main Hand');
  assert.equal(sword.type,'one-handed');
  assert.equal(sword.fourfoldClass,'Warrior');
  assert.ok(G.validFourfoldGear(sword));
  assert.equal(G.xpUnits(sword),1);
  const state=G.newCampaign('Rowan',['Warrior','Paladin','Cleric','Rogue']);
  state.partyLevel=20; state.partyXp=0;
  [...state.heroes,...state.reserves].forEach(hero=>{hero.level=20;hero.xp=0;});
  const warrior=[...state.heroes,...state.reserves].find(hero=>hero.kind==='Warrior');
  const paladin=[...state.heroes,...state.reserves].find(hero=>hero.kind==='Paladin');
  // Class-locked: only the Warrior can equip it.
  assert.equal(G.equip(state,paladin,{...sword}),false);
  assert.ok(G.equip(state,warrior,{...sword}));
  // Same weapon-power chassis as the other one-handed Fourfold weapons.
  const mace=G.fourfoldWeapon('Paladin',20);
  assert.deepEqual(plain(G.itemStats(sword,warrior)),plain(G.itemStats(mace,paladin)));
  // Rare Main Hand role budget for a Warrior: threat 6, taunt 8.
  assert.deepEqual(plain(G.itemRoleStats(sword,warrior)),{threatBonus:6,tauntBonus:8,manaRegen:0,energyRegen:0});
  // With no shield in the Off Hand the Warrior doctrine zeroes threat and taunt...
  assert.ok(G.unequip(state,warrior,'Off Hand'));
  assert.equal(G.roleBonuses(warrior).threatBonus,0);
  // ...and with the Fourfold Shield equipped they come alive; sword + shield
  // count 2 gate units, the same as the two-handed Greatsword alone.
  const shield=G.fourfoldDrops(20,()=>0).gear.find(piece=>piece.name==='Fourfold Shield');
  assert.ok(G.equip(state,warrior,shield));
  assert.equal(G.roleBonuses(warrior).threatBonus,12);
  assert.equal(G.roleBonuses(warrior).tauntBonus,16);
  assert.equal(G.heroXpUnits(warrior),2);
});

test('A pending Fourfold weapon survives export and offers exactly one class-specific choice',async()=>{
  const state=fourfoldParty();

  G.start(state);
  state.battle.enemies.forEach(foe=>{foe.hp=0;});
  G.advance(state,rolls(.99,.8,.99,.99,0,...Array(9).fill(.99)));
  assert.ok(state.fourfoldWeaponPending);
  assert.equal(state.heroes.length,4);
  assert.equal(G.abandonMission(state),false);
  const page=browser(JSON.stringify(state));
  assert.equal(page.state().loot[0].rarity,'Rare');
  page.click('keep');
  assert.match(page.root.innerHTML,/Choose one Rare Fourfold weapon/);
  const file=downloadFrom(page);
  const restored=browser();
  restored.openGame();
  await restored.chooseSave(file.payload);
  restored.click('select-fourfold-weapon','Mage');
  restored.click('claim-fourfold-weapon','Mage');
  assert.match(restored.root.innerHTML,/Choose one Rare Fourfold piece/);
  restored.click('select-fourfold-piece','Head');
  restored.click('claim-fourfold-piece','Head');
  const saved=restored.state();
  const staff=saved.bag.find(piece=>piece.name==='Fourfold Staff');
  assert.equal(staff.fourfoldClass,'Mage');
  assert.equal(staff.type,'two-handed');
  assert.equal(saved.heroes.length,4);
  assert.equal(saved.fourfoldWeaponPending,undefined);
  assert.equal(saved.mission,undefined);
  assert.equal(G.claimFourfoldWeapon(saved,'Warrior'),false);
  assert.equal(G.equip(saved,saved.heroes[0],staff),false);
  assert.ok(G.equip(saved,saved.heroes[3],staff));
});

test('Fourfold gear scales at Rare strength and both weapon styles cap battle XP at 100 percent',()=>{
  const armor=G.fourfoldDrops(25,()=>0).gear;
  for(const kind of Object.keys(classes)){
    const hero=heroes(kind).heroes[0];
    const weapon=G.fourfoldWeapon(kind,25);
    assert.deepEqual(plain(G.itemStats(weapon,hero)),{power:weapon.type==='two-handed'?60:30});
    hero.level=25;
    assert.deepEqual(plain(G.itemStats(weapon,hero)),{power:weapon.type==='two-handed'?72:36});
    assert.equal(G.xpUnits(weapon),weapon.type==='two-handed'?2:1);
  }
  for(const [kind,pieces,expected] of [['Paladin',0,90],['Paladin',1,101],['Paladin',8,180],['Warrior',7,180]]){
    const state=unlockedFourfold(heroes(kind));
    const hero=state.heroes[0];
    hero.level=25;
    if(pieces===1)assert.ok(G.equip(state,hero,armor.find(piece=>piece.name==='Fourfold Shield')));
    if(pieces>1){
      const weapon=G.fourfoldWeapon(kind,25);
      assert.ok(G.equip(state,hero,weapon));
      for(const item of armor.filter(piece=>piece.slot!=='Main Hand'&&(weapon.type!=='two-handed'||piece.slot!=='Off Hand'))){
        assert.ok(G.equip(state,hero,item));
      }
      assert.equal(Object.keys(hero.gear).length,pieces);
      assert.equal(G.heroXpUnits(hero),8);
    }
    assert.ok(G.acceptMission(state,G.fourfoldMission));
    G.start(state);
    state.battle.enemies.forEach(foe=>{foe.hp=0;});
    G.advance(state,()=>.99);
    assert.equal(hero.xp,expected);
  }
});



test('Hero stats sit beside the portrait and the split item preview sits above both bags',()=>{
  const state=heroes('Warrior','Paladin');
  state.bag.push({...item('Charm','light',{hp:17}),name:'Bag Charm'});
  const page=browser(JSON.stringify(state));
  page.click('party');
  const initial=page.root.innerHTML;
  assert.match(initial,/class="gear-portrait-frame">\s*<div class="hero-portrait portrait-warrior"[^>]*><\/div>\s*<\/div>\s*<div class="gear-portrait-stats">\s*<dl class="gear-stats" aria-label="Base and equipped hero stats"/);
  assert.match(initial,/id="gear-item-preview"[\s\S]*<div class="bag-heading"/);
  assert.match(initial,/aria-describedby="gear-preview-description"/);
  assert.doesNotMatch(initial,/<h3>Hero stats<\/h3>/);
  assert.match(html,/\.party-gear-layout \.gear-portrait-stats\{[^}]*position:static;transform:none/);
  assert.doesNotMatch(html,/\.gear-portrait-stats\{[^}]*(background|border):/);
  assert.match(page.gearItemPreview().innerHTML,/Iron Sword/);
  assert.match(initial,/Bag Charm/);
  const bagTile=page.previewCard('focusin','bag','0');
  assert.match(page.gearItemPreview().innerHTML,/\+17 Max HP/);
  page.leaveCard(bagTile);
  const slot=page.previewCard('pointerover','inspect-gear','Main Hand');
  assert.match(page.gearItemPreview().innerHTML,/Iron Sword[\s\S]*?\+2 Weapon power/);
  assert.doesNotMatch(page.gearItemPreview().innerHTML,/Best upgrade|Currently equipped/);
  assert.equal(page.partyPreview.hidden,true);
  page.leaveCard(slot);
  assert.match(page.gearItemPreview().innerHTML,/Iron Sword/);
  page.click('compare-slot','Main Hand');
  assert.equal(page.partyPreview.hidden,false);
  assert.match(page.partyPreview.innerHTML,/data-command="apply-party-gear"/);
  assert.match(page.gearItemPreview().innerHTML,/Iron Sword/);
});


test('All fifteen Fourfold items show matching art in the Bag and equipped details',()=>{
  assert.ok(html.includes(".rarity-rare{color:#8ec7ff}"));
  const pieces=[...G.fourfoldDrops(25,()=>0).gear,
    ...G.legacyClasses.map(kind=>G.fourfoldWeapon(kind,25))];
  assert.equal(pieces.length,15);
  for(const piece of pieces){
    const state=heroes(piece.fourfoldClass??'Warrior');
    state.heroes[0].level=20;
    state.bag=[piece];
    const page=browser(JSON.stringify(state));
    const key='fourfold-art-'+piece.name.slice('Fourfold '.length).toLowerCase();
    assert.ok(html.includes('.'+key+'{background-image:url("data:image/webp;base64,'));
    page.click('party');
    assert.match(page.root.innerHTML,/class="bag-tile bag-item rarity-rare fourfold-border"/);
    page.click('bag','0');
    assert.ok(page.root.innerHTML.includes('fourfold-item-art '+key));
    page.click('equip');
    page.click('inspect-gear',piece.slot);
    assert.match(page.root.innerHTML,/class="gear-inspect rarity-rare fourfold-border"/);
    assert.ok(page.root.innerHTML.includes('data-slot-art class="'+key+'"'));
    assert.ok(page.gearItemPreview().innerHTML.includes(key));
    assert.match(page.gearItemPreview().innerHTML,/gear-preview-art[^"]*fourfold-border/);
    assert.doesNotMatch(page.gearItemPreview().innerHTML,/data-element-effect/);
  }
});

test('Fourfold choice pairs each class weapon with its own art and keeps the reward claim intact',()=>{
  const state=fourfoldParty();
  state.fourfoldWins=1;
  state.fourfoldWeaponPending=25;
  const page=browser(JSON.stringify(state));
  const cards=[...page.root.innerHTML.matchAll(/data-command="select-fourfold-weapon" data-value="(\w+)"[^>]*><div class="fourfold-item-art fourfold-art-(\w+)"/g)];
  assert.equal(cards.length,6);
  for(const [,kind,image] of cards)assert.equal(image,G.fourfoldWeapon(kind,25).name.split(' ')[1].toLowerCase());
  assert.doesNotMatch(page.root.innerHTML,/data-command="claim-fourfold-weapon"/);
  page.click('select-fourfold-weapon','Ranger');
  page.click('claim-fourfold-weapon','Ranger');
  assert.deepEqual(page.state().bag.at(-1),plain(G.fourfoldWeapon('Ranger',25)));
});


function charmFight(kind,hp=50){
  const state=heroes('Warrior','Ranger');
  state.heroes[1].level=7;
  G.start(state);
  const b=state.battle;
  b.level=9;
  b.enemies=[{name:kind,hp,maxHp:100,attack:14,defense:2,speed:7,boss:false}];
  b.queue=[{side:'hero',index:1,speed:8},{side:'enemy',index:0,speed:7}];
  b.prepared=true;
  return state;
}

test('Wolves charm at the exact health and RNG thresholds and non-animals are excluded',()=>{
  for(const species of ['Thornwolf','Frost Wolf']) for(const [hp,roll,caught] of [[51,.3,false],[51,.2999,true],[50,.6,false],[50,.5999,true]]){
    const state=charmFight(species,hp);
    G.act(state,'Charm',[0],rolls(roll));
    assert.equal(state.battle.cursor,1);
    assert.equal(state.battle.prepared,false);
    assert.equal(!!state.heroes[1].animals?.length,caught);
    if(caught){
      assert.equal(state.battle.enemies[0].hp,0);
      assert.equal(state.battle.enemies[0].charmed,true);
      assert.deepEqual(plain(state.heroes[1].animals[0]),{species,level:7,xp:0,hp:species==='Thornwolf' ? 97 : 81});
    }else{
      assert.equal(state.battle.enemies[0].focusRanger,1);
      const warriorHP=state.heroes[0].hp;
      const rangerHP=state.heroes[1].hp;
      G.advance(state,rolls(0));
      assert.equal(state.heroes[0].hp,warriorHP);
      assert.ok(state.heroes[1].hp<rangerHP);
      assert.equal(state.battle.enemies[0].focusRanger,undefined);
    }
  }
  const other=charmFight('Goblin Brute');
  G.act(other,'Charm',[0],()=>assert.fail('Ineligible target consumed a roll'));
  assert.equal(other.battle.cursor,0);
});

test('Manual Charm displays its chance, fills only the stall, and spends the turn without recording damage',()=>{
  const state=charmFight('Frost Wolf');
  state.mission='stoneback-troll';
  const page=browser(JSON.stringify(state),false,rolls(.59,.99));
  page.click('action','Charm');
  assert.match(page.root.innerHTML,/Charm · 60%/);
  page.click('target','0');
  assert.match(page.root.innerHTML,/<small>Charmed<\/small>/);
  assert.doesNotMatch(page.root.innerHTML,/damage taken/);
  assert.equal(page.state().heroes.length,2);
  assert.equal(page.state().heroes[1].animals.length,1);
  assert.equal(page.state().battle.damageByHero[1],0);
  assert.match(page.root.innerHTML,/Name your pet/);
  assert.equal(page.pendingTurns(),0);
  page.click('skip-pet-name');
  page.tick();
  assert.ok(page.state().lastReport.victory);
  assert.equal(page.state().heroes[1].animals[0].xp,0);
});

test('Stall capacity, single selection, and confirmed release preserve the remaining pets',()=>{
  const state=charmFight('Thornwolf');
  const ranger=state.heroes[1];
  const one={species:'Thornwolf',level:1,xp:0,hp:33};
  ranger.animals=[{...one},{...one,species:'Frost Wolf',xp:4},{...one,xp:9}];
  G.act(state,'Charm',[0],()=>assert.fail('Full stall consumed a roll'));
  assert.equal(state.battle.cursor,0);
  state.battle=null;
  const page=browser(JSON.stringify(state));
  page.click('stall');
  assert.match(page.root.innerHTML,/3 \/ 3 spaces used/);
  page.click('bring-animal','0:1');
  assert.equal(page.state().heroes[1].activeAnimal,1);
  page.click('release-animal','0:0');
  assert.equal(page.state().heroes[1].animals.length,3);
  page.click('confirm-release-animal','0:0');
  assert.equal(page.state().heroes[1].activeAnimal,0);
  assert.equal(page.state().heroes[1].animals[0].xp,4);
  page.click('house-animal','0:0');
  assert.equal(page.state().heroes[1].activeAnimal,undefined);
});

test('An active pet preserves four-hero encounter sizing, earns its own XP, and persists across export',async()=>{
  const state=fullParty();
  state.gold=20;
  G.acceptMission(state,'stoneback-troll');
  const ranger=state.heroes[2];
  ranger.animals=[{species:'Frost Wolf',level:1,xp:1,hp:33},{species:'Thornwolf',level:1,xp:5,hp:30}];
  assert.ok(G.manageAnimal(state,0,0,'bring'));
  G.start(state,['Attack']);
  assert.equal(state.battle.level,1);
  assert.equal(state.battle.enemies.length,4);
  assert.equal(state.heroes.length,5);
  assert.equal(G.permanentHeroes(state).length,4);
  const original=browser(JSON.stringify(state));
  const file=downloadFrom(original);
  const page=browser();
  page.openGame();
  await page.chooseSave(file.payload);
  const loaded=page.state();
  assert.equal(loaded.heroes[4].species,'Frost Wolf');
  loaded.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(loaded,noCrit);
  assert.equal(loaded.heroes.length,4);
  assert.equal(loaded.heroes[2].animals[0].level,2);
  assert.equal(loaded.heroes[2].animals[0].xp,1);
  assert.equal(loaded.heroes[2].animals[1].xp,5);
  assert.equal(loaded.lastReport.heroes[4].kind,'Companion');
});

test('A wolf takes its basic attack automatically in manual combat',()=>{
  const state=heroes('Ranger');
  state.mission='stoneback-troll';
  state.heroes[0].animals=[{species:'Frost Wolf',level:1,xp:0,hp:33}];
  state.heroes[0].activeAnimal=0;
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=16;});
  state.battle.prepared=true;
  const page=browser(JSON.stringify(state),false,noCrit);
  assert.equal(page.pendingTurns(),1);
  page.tick();
  assert.match(page.state().battle.log[0],/^Frost Wolf hits /);
});


test('Bench and Bring In preview party size and average without changing the lineup until confirmed',()=>{
  const state=fullParty();
  state.heroes.forEach((hero,index)=>{hero.level=[20,12,8,4][index];});
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('roster');
  page.change('roster-mode','bench');
  assert.match(page.root.innerHTML,/party size <strong>4 → 3/);
  assert.match(page.root.innerHTML,/party average <strong>11 → 8/);
  assert.equal(page.state().heroes.length,4);
  page.click('confirm-roster-change');
  assert.equal(page.state().heroes.length,3);
  page.click("roster");
  page.change('roster-mode','bring');
  const reserves=G.reserveRoster(page.state());
  const warriorIndex=reserves.findIndex(hero=>hero.kind==='Warrior');
  assert.ok(warriorIndex>=0);
  page.change('roster-reserve',String(warriorIndex));
  assert.match(page.root.innerHTML,/party size <strong>3 → 4/);
  assert.match(page.root.innerHTML,/party average <strong>8 → 11/);
  page.click('confirm-roster-change');
  assert.equal(JSON.stringify(page.state().heroes.at(-1)),JSON.stringify(state.heroes[0]));
});

test('A solo Ranger can fight with a selected pet and cannot bench the last permanent hero',()=>{
  const state=fullParty();
  assert.ok(G.changeRoster(state,'bench',3,0));
  assert.ok(G.changeRoster(state,'bench',0,0));
  assert.ok(G.changeRoster(state,'bench',0,0));
  assert.equal(G.changeRoster(state,'bench',0,0),false);
  const ranger=state.heroes[0];
  assert.equal(ranger.kind,'Ranger');
  ranger.animals=[{species:'Thornwolf',level:1,xp:0,hp:33}];
  ranger.activeAnimal=0;
  G.acceptMission(state,'stoneback-troll');
  G.start(state);
  assert.equal(G.permanentHeroes(state).length,1);
  assert.equal(state.heroes[1].species,'Thornwolf');
  assert.equal(state.battle.enemies.length,2);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,noCrit);
  assert.ok(ranger.animals[0].xp>0);
});





test('Emberwood and regional artwork maps all 60 pieces to equipped slots and Bag details',()=>{
  const pieces=[
    ['Blade','Main Hand','one-handed','Emberwood Blade'],
    ['Greatblade','Main Hand','two-handed','Emberwood Greatblade'],
    ['Shield','Off Hand','shield','Bark Shield'],
    ['Focus','Off Hand','focus','Ember Focus'],
    ['Knife','Off Hand','light weapon','Trail Knife'],
    ['Helm','Head','light','Trail Hood'],
    ['Coat','Body','light','Trail Coat'],
    ['Cuirass','Body','heavy','Iron Cuirass'],
    ['Gloves','Hands','light','Trail Gloves'],
    ['Leggings','Legs','light','Trail Leggings'],
    ['Boots','Feet','light','Trail Boots'],
    ['Charm','Charm','light','Ember Amber']
  ];
  for(const [piece,slot,type,emberwoodName] of pieces){
    for(const region of [undefined,...Object.keys(G.regions)]){
      const state=heroes('Warrior');
      const base={slot,type,name:emberwoodName,rarity:'Common',powerLevel:16,stats:{hp:3},value:16};
      const gear=region ? G.regionalItem(base,region) : base;
      const set=region ? G.regions[region].prefix.toLowerCase() : 'emberwood';
      if(region) assert.equal(gear.name,G.regions[region].prefix+" "+piece);
      state.heroes[0].gear[slot]=gear;
      state.bag=[gear];
      const page=browser(JSON.stringify(state));
      const key='gear-art-'+set+'-'+piece.toLowerCase();
      assert.ok(html.includes('.'+key+'{background-image:url("data:image/webp;base64,'));
      page.click('party');
      assert.ok(page.root.innerHTML.includes('data-slot-art class="'+key+'"'));
      page.click('bag','0');
      assert.ok(page.root.innerHTML.includes('regional-gear-art '+key));
    }
  }
});

test('Stoneback and Vortex gear displays artwork and keeps its portrait stat preview',()=>{
  const state=heroes('Warrior');
  state.heroes[0].gear.Head={slot:'Head',type:'light',region:'stoneback-troll',name:'Stoneback Helm',
    rarity:'Common',powerLevel:1,minLevel:1,stats:{hp:3},value:3};
  state.heroes[0].gear.Body={slot:'Body',type:'light',region:'vortex-eye-beast',name:'Vortex Coat',
    rarity:'Common',powerLevel:16,minLevel:16,stats:{defense:5},value:16};
  const page=browser(JSON.stringify(state));
  page.click('party');
  assert.match(page.root.innerHTML,/data-slot-art class="gear-art-stoneback-helm"/);
  assert.match(page.root.innerHTML,/data-slot-art class="gear-art-vortex-coat"/);
  for(const [slot,name,bonus] of [['Head','Stoneback Helm','+1 Max HP'],['Body','Vortex Coat','+7 Defense']]){
    const card=page.previewCard('pointerover','inspect-gear',slot);
    assert.ok(page.gearItemPreview().innerHTML.includes(name));
    assert.ok(page.gearItemPreview().innerHTML.includes(bonus));
    assert.doesNotMatch(page.gearItemPreview().innerHTML,/Requires level/);
    page.leaveCard(card);
  }
});

test('Defeat charges a fixed ten gold for full revival or preserves gold with a 1 HP recovery',()=>{
  for(const [gold, fee] of [[0,0],[9,0],[10,10],[10000,10]]){
    const state=fullParty();
    state.gold=gold;
    state.heroes[0].gear.Charm=item('Charm','light',{hp:17});
    G.acceptMission(state,'stoneback-troll');
    G.start(state);
    state.heroes.forEach(hero=>{hero.hp=0;});
    G.advance(state,noCrit);
    assert.equal(state.gold,gold-fee);
    assert.equal(state.lastReport.victory,false);
    assert.equal(state.battle,null);
    assert.equal(state.wins,0);
    assert.equal(state.mission,'stoneback-troll');
    for(const hero of state.heroes) assert.equal(hero.hp,fee ? G.totals(hero).hp : 1);
    assert.match(state.notice,fee ? /full HP.*10 gold/ : /1 HP.*keeps its gold/);
    if(gold===9) {
      assert.equal(G.rest(state),false);
      assert.ok(G.abandonMission(state));
      assert.ok(G.rest(state));
      assert.equal(state.gold,4);
      assert.ok(state.heroes.every(hero=>hero.hp===G.totals(hero).hp));
    }
  }
});

test('The Ranger profile shows only the selected animal directly below the portrait',()=>{
  const state=heroes('Ranger','Warrior');
  const ranger=state.heroes[0];
  ranger.animals=[{species:'Thornwolf',level:2,xp:0,hp:25},{species:'Frost Wolf',level:4,xp:0,hp:25}];
  for(const [index,name,art,level] of [[0,'Thornwolf','thornwolf',2],[1,'Frost Wolf','ice-wolf',4]]){
    ranger.activeAnimal=index;
    const page=browser(JSON.stringify(state));
    page.click('party');
    const markup=page.root.innerHTML;
    assert.match(markup,/<\/dl><\/div>\s*<div class="gear-companion-panel"><figure class="gear-companion">/);
    const figure=markup.match(/<figure class="gear-companion">[\s\S]*?<\/figure>/)[0];
    assert.ok(figure.includes('gear-companion-portrait portrait-'+art));
    assert.ok(figure.includes('<strong>'+name+'</strong><p>Level '+level+'</p>'));
    assert.equal((markup.match(/<figure class="gear-companion">/g)??[]).length,1);
    page.change('hero','1');
    assert.doesNotMatch(page.root.innerHTML,/class="gear-companion"/);
  }
  delete ranger.activeAnimal;
  const housed=browser(JSON.stringify(state));
  housed.click('party');
  assert.doesNotMatch(housed.root.innerHTML,/class="gear-companion"/);
});



test('Party & Gear can rename active and legacy reserve heroes and preserves names on reload',()=>{
  const page=browser(JSON.stringify(heroes('Warrior','Paladin')));
  page.click('party');
  page.click('rename-hero');
  page.submitHeroName('Heavieth');
  assert.equal(page.state().heroes[0].name,'Heavieth');
  const ranger=G.reserveRoster(page.state()).findIndex(hero=>hero.kind==='Ranger');
  page.change('hero','reserve:'+ranger);
  page.click('rename-hero');
  page.click('cancel-hero-name');
  assert.equal(page.state().reserves,undefined);
  page.click('rename-hero');
  page.submitHeroName('Ash');
  assert.equal(page.state().reserves[ranger].name,'Ash');
  assert.equal(page.state().heroes.length,2);
  const loaded=browser(page.raw());
  assert.match(loaded.root.innerHTML,/Heavieth/);
  loaded.change('hero','reserve:'+ranger);
  loaded.click('rename-hero');
  assert.match(loaded.root.innerHTML,/name="heroName" maxlength="24" value="Ash"/);
});

test('Bag Slot preserves matching comparisons, closes hidden ones, and equips the selected filtered item',()=>{
  const page=browser(JSON.stringify(sortingFixture()));
  page.click('party');
  page.change('hero','1');
  assert.match(page.root.innerHTML,/value="" selected>All slots/);
  page.change('bag-sort','rarity');
  page.click('bag','3');
  page.change('bag-slot','Head');
  assert.deepEqual(bagIndices(page),[3,0,5]);
  assert.match(page.root.innerHTML,/value="rarity" selected>Rarity/);
  assert.match(page.root.innerHTML,/id="bag-item-dialog"/);
  assert.match(page.root.innerHTML,/Rare Hood/);
  page.click('equip');
  assert.equal(page.state().heroes[1].gear.Head.name,'Rare Hood');
  assert.deepEqual(bagIndices(page),[0,4]);
  page.click('bag','0');
  page.change('bag-slot','Feet');
  assert.doesNotMatch(page.root.innerHTML,/id="bag-item-dialog"/);
  assert.match(page.root.innerHTML,/No items match this slot/);
  assert.deepEqual(bagIndices(page),[]);
  page.change('bag-slot','');
  assert.deepEqual(bagIndices(page),[2,3,0,1,4]);
  assert.match(browser(page.raw()).root.innerHTML,/value="" selected>All slots/);
});

test('Emberwood cards lead with each hero portrait, show the selected pet, and precede the spaced report button',()=>{
  const state=heroes('Ranger','Warrior','Paladin');
  state.heroes[0].animals=[{species:'Thornwolf',level:2,xp:0,hp:25},{species:'Frost Wolf',level:4,xp:0,hp:25}];
  state.heroes[0].activeAnimal=1;
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,()=>.99);
  const page=browser(JSON.stringify(state));
  const cards=page.root.innerHTML.split('class="emberwood-party-card"').slice(1);
  assert.equal(cards.length,3);
  for(const [i,kind] of ['Ranger','Warrior','Paladin'].entries()){
    assert.ok(cards[i].indexOf('emberwood-hero-portrait portrait-'+kind.toLowerCase())>=0);
    assert.ok(cards[i].indexOf('emberwood-hero-portrait')<cards[i].indexOf('emberwood-party-info'));
    assert.match(cards[i],new RegExp('Level 1 '+kind));
  }
  assert.match(cards[0],/emberwood-companion-portrait portrait-ice-wolf/);
  assert.match(cards[0],/Frost Wolf · Level 4/);
  assert.doesNotMatch(page.root.innerHTML,/Thornwolf|emberwood-companion-portrait portrait-thornwolf/);
  assert.doesNotMatch(page.root.innerHTML,/class="hub-activity"/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="open-report"/);
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/Battle Report · Victory/);
});

test('A successful Charm can be named after exporting the paused battle and resumes after saving the name',async()=>{
  const state=charmFight('Frost Wolf');
  state.mission='stoneback-troll';
  const page=browser(JSON.stringify(state),false,rolls(.59,.99));
  page.click('action','Charm');
  page.click('target','0');
  assert.match(page.root.innerHTML,/name="petName" maxlength="24" value="Frost Wolf"/);
  const file=downloadFrom(page);
  const loaded=browser();
  loaded.openGame();
  await loaded.chooseSave(file.payload);
  assert.equal(loaded.pendingTurns(),0);
  loaded.submitPetName('  Snow & Ash  ');
  assert.equal(loaded.state().heroes[1].animals[0].name,'Snow & Ash');
  assert.equal(loaded.state().petNamePending,undefined);
  assert.equal(loaded.pendingTurns(),1);
  loaded.tick();
  assert.ok(loaded.state().lastReport.victory);
});

test('Rename Pet preserves species and shows the custom name in the Stall, Emberwood, Party & Gear, and battle',()=>{
  const state=heroes('Ranger');
  state.mission='stoneback-troll';
  state.heroes[0].animals=[{species:'Thornwolf',level:1,xp:0,hp:33}];
  state.heroes[0].activeAnimal=0;
  const page=browser(JSON.stringify(state),false,noCrit);
  page.click('stall');
  page.click('rename-pet','0:0');
  page.submitPetName('Bramble');
  assert.match(page.root.innerHTML,/Bramble<\/h3>\s*<p class="muted">Thornwolf · Level 1/);
  home(page);
  assert.match(page.root.innerHTML,/portrait-thornwolf[\s\S]*?Bramble · Level 1/);
  page.click('party');
  assert.match(page.root.innerHTML,/gear-companion-portrait portrait-thornwolf[\s\S]*?Bramble<\/strong>/);
  home(page);
  beginBattle(page);
  assert.match(page.root.innerHTML,/Bramble/);
  assert.equal(page.state().heroes.at(-1).name,'Bramble');
  assert.equal(page.state().heroes.at(-1).species,'Thornwolf');
});

test('Animal Stall comparison cards show live combat stats and mark the pet chosen from its own card',()=>{
  assert.ok(html.includes(".stall-pets{display:grid;grid-template-columns:repeat(auto-fill,min(100%,18rem))"));
  const state=heroes('Ranger');
  const ranger=state.heroes[0];
  ranger.animals=[{name:'Bramble',species:'Thornwolf',level:2,xp:13,hp:25},{species:'Frost Wolf',level:4,xp:17,hp:30}];
  ranger.activeAnimal=0;
  const page=browser(JSON.stringify(state));
  page.click('stall');
  const cards=[...page.root.innerHTML.matchAll(/<article class="card stall-pet"([^>]*)>([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length,2);
  for(const [i,pet] of ranger.animals.entries()){
    const [,selection,markup]=cards[i];
    const stats=G.totals(G.animalCombatant(pet));
    assert.equal(selection.includes('data-selected-pet'),i===0);
    assert.ok(markup.includes(i===0 ? 'portrait-thornwolf' : 'portrait-ice-wolf'));
    assert.ok(markup.includes(pet.name??pet.species));
    for(const [label,value] of [['HP',pet.hp+' / '+stats.hp],['Attack',stats.attack],
      ['Defense',stats.defense],['Speed',stats.speed]]){
      assert.ok(markup.includes('<dt>'+label+'</dt><dd>'+value+'</dd>'));
    }
    const xpRow=markup.split('<dt>XP</dt><dd class="stall-pet-xp">')[1].split("</dd>")[0];
    assert.ok(xpRow.includes('class="emberwood-xp"'));
    assert.ok(xpRow.includes('value="'+pet.xp+'" max="'+20*pet.level+'"'));
    assert.ok(xpRow.includes("<span>"+pet.xp+" / "+20*pet.level+"</span>"));
  }
  page.click('bring-animal','0:1');
  assert.equal(page.state().heroes[0].activeAnimal,1);
  assert.match(page.root.innerHTML,/data-selected-pet>\s*<div class="stall-pet-portrait portrait-ice-wolf"/);
  assert.match(page.root.innerHTML,/Selected for battle/);
});

test('Same-level wolves match the approved Thornwolf durability and Frost Wolf speed',()=>{
  for(const [level,thornHP,thornDefense,frostHP,frostDefense] of [[1,39,7,33,6],[11,135,42,113,31],[21,231,77,193,56]]){
    const stats=species=>G.totals(G.animalCombatant({species,level}));
    const thorn=stats('Thornwolf'), frost=stats('Frost Wolf');
    assert.deepEqual([thorn.hp,thorn.defense,thorn.speed],[thornHP,thornDefense,7]);
    assert.deepEqual([frost.hp,frost.defense,frost.speed],[frostHP,frostDefense,10]);
    assert.equal(thorn.attack,frost.attack);
  }
});

test('Frost Bite adds level-based ice damage only on a landed basic attack, including reports and overkill',()=>{
  function bite(species, hp, random) {
    const state=heroes('Ranger');
    const ranger=state.heroes[0];
    ranger.animals=[{species,level:11,xp:0,hp:33}];
    ranger.activeAnimal=0;
    G.start(state);
    const battle=state.battle;
    battle.enemies=[{name:'Target',hp,maxHp:hp,defense:9,speed:1,attack:1,boss:false}];
    battle.queue=[{side:'hero',index:1,speed:10}];
    G.act(state,'Attack',[0],random);
    return state;
  }
  const hit=bite('Frost Wolf',100,rolls(0,.99)).battle;
  assert.equal(hit.enemies[0].hp,68);
  assert.equal(hit.damageByHero[1],32);
  assert.deepEqual(Array.from(hit.log),['Frost Wolf hits Target for 21.','Frost Bite adds 11 ice damage to Target.']);
  const miss=bite('Frost Wolf',100,rolls(.95)).battle;
  assert.equal(miss.enemies[0].hp,100);
  assert.equal(miss.damageByHero[1],0);
  assert.match(miss.log[0],/misses/);
  assert.equal(miss.log.length,1);
  const thorn=bite('Thornwolf',100,rolls(0,.99)).battle;
  assert.equal(thorn.damageByHero[1],21);
  const finishing=bite('Frost Wolf',25,rolls(0,.99));
  G.advance(finishing,noCrit);
  assert.equal(finishing.lastReport.heroes[1].damage,25);
  assert.ok(finishing.lastReport.victory);
});

test('An older Thornwolf save keeps current HP and uses the higher maximum after import',async()=>{
  const state=heroes('Ranger');
  const wolf={species:'Thornwolf',name:'Bramble',level:11,xp:7,hp:113};
  state.heroes[0].animals=[wolf];
  state.heroes[0].activeAnimal=0;
  const file=downloadFrom(browser(JSON.stringify(state)));
  const page=browser();
  page.openGame();
  await page.chooseSave(file.payload);
  assert.deepEqual(page.state().heroes[0].animals[0],wolf);
  page.click('stall');
  assert.match(page.root.innerHTML,/<dt>HP<\/dt><dd>113 \/ 135<\/dd>/);
});

test('Emberwood XP bars show each hero’s progress and carry remainder into the next level',()=>{
  const state=heroes('Warrior','Paladin');
  state.heroes[0].xp=19;
  state.heroes[1].level=3;
  state.heroes[1].xp=30;
  G.start(state);
  const enemy={...state.battle.enemies[0],boss:false,hp:0};
  state.battle.enemies=[enemy];
  G.advance(state,()=>.99);
  const page=browser(JSON.stringify(state));
  const cards=page.root.innerHTML.split('class="emberwood-party-card"').slice(1);
  assert.equal(cards.length,2);
  assert.match(cards[0],/Level 2 Warrior[\s\S]*?HP<\/small>\s*<progress[^>]+value="4" max="40"><\/progress>\s*<small>4 \/ 40 XP<\/small>/);
  assert.match(cards[1],/Level 3 Paladin[\s\S]*?value="35" max="60"[\s\S]*?35 \/ 60 XP/);
  assert.equal(page.state().heroes[0].xp,4);
});

test('The selected pet shows its own XP below its name, and housed pets do not show an XP bar',()=>{
  const state=heroes('Ranger');
  const ranger=state.heroes[0];
  ranger.level=3;
  ranger.xp=31;
  ranger.animals=[{name:'Bramble',species:'Thornwolf',level:2,xp:5,hp:30},
    {name:'Snow',species:'Frost Wolf',level:4,xp:17,hp:50}];
  ranger.activeAnimal=1;
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/aria-label="XP toward next level" value="31" max="60"/);
  assert.match(page.root.innerHTML,/Snow · Level 4<\/span>\s*<progress class="emberwood-xp" aria-label="Pet XP toward next level" value="17" max="80"><\/progress>\s*<small>17 \/ 80 XP/);
  assert.doesNotMatch(page.root.innerHTML,/Bramble/);
  page.click('stall');
  page.click('bring-animal','0:0');
  home(page);
  assert.match(page.root.innerHTML,/Bramble · Level 2<\/span>\s*<progress[^>]+value="5" max="40"/);
  page.click('stall');
  page.click('house-animal','0:0');
  home(page);
  assert.doesNotMatch(page.root.innerHTML,/aria-label="Pet XP toward next level"/);
});



function dominationFight(kind,hp){
  const state=fullParty();
  const sorcerer=heroes('Sorcerer').heroes[0];
  state.heroes[3]=sorcerer;
  const ranger=state.heroes[2];
  ranger.animals=[{species:'Frost Wolf',level:1,hp:33,xp:0}];
  ranger.activeAnimal=0;
  state.mission='stoneback-troll';
  state.gold=25;
  G.start(state);
  const battle=state.battle;
  battle.enemies=[{name:kind,hp,maxHp:100,attack:10,defense:2,speed:6,boss:false},
    {name:'Goblin Brute',hp:100,maxHp:100,attack:10,defense:2,speed:3,boss:false}];
  battle.queue=[{side:'hero',index:3,speed:5},{side:'enemy',index:0,speed:6}];
  battle.prepared=true;
  return state;
}

test('Dominate uses exact 30 and 60 percent thresholds and caps current HP without giving an immediate turn',()=>{
  for(const kind of ['Goblin Brute','Goblin Slinker']){
    for(const [hp,roll,caught] of [[51,.3,false],[51,.2999,true],[50,.6,false],[50,.5999,true]]){
      const state=dominationFight(kind,hp);
      G.act(state,'Dominate',[0],rolls(roll));
      assert.equal(state.battle.cursor,1);
      assert.equal(Boolean(state.battle.dominated),caught);
      if(caught){
        assert.equal(state.battle.enemies[0].hp,0);
        assert.equal(state.heroes.length,6);
        assert.equal(state.heroes[4].species,'Frost Wolf');
        assert.equal(state.heroes[5].hp,Math.min(hp,G.totals(state.heroes[5]).hp));
        assert.equal(G.partyHeroes(state).length,4);
        assert.equal(G.permanentHeroes(state).length,4);
        assert.ok(!state.battle.queue.some(turn=>turn.side==='hero' && turn.index===5));
        assert.ok(G.order(state).some(turn=>turn.side==='hero' && turn.index===5));
        assert.equal(G.dominateTargets(state,3).length,0);
      }else{
        const before=state.heroes.map(hero=>hero.hp);
        G.advance(state,rolls(0));
        assert.ok(state.heroes[3].hp<before[3]);
        assert.equal(state.battle.enemies[0].focusSorcerer,undefined);
      }
    }
  }
  const invalid=dominationFight('Goblin Brute',50);
  invalid.battle.enemies[0].boss=true;
  assert.deepEqual(Array.from(G.dominateTargets(invalid,3)),[1]);
});

test('Dominate selects a goblin in the UI, survives battle export with both companions, and can be released',async()=>{
  const state=dominationFight('Goblin Slinker',30);
  const page=browser(JSON.stringify(state),false,rolls(.59));
  page.click('action','Dominate');
  assert.match(page.root.innerHTML,/Dominate · 60%/);
  page.click('target','0');
  assert.match(page.root.innerHTML,/Goblin Slinker/);
  assert.equal(page.state().heroes[5].hp,30);
  const file=downloadFrom(page);
  const imported=browser();
  imported.openGame();
  await imported.chooseSave(file.payload);
  const loaded=imported.state();
  assert.equal(loaded.heroes.length,6);
  loaded.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(loaded,()=>.99);
  assert.equal(loaded.heroes.length,4);
  assert.equal(loaded.lastReport.heroes.length,6);
  assert.equal(loaded.lastReport.heroes[5].kind,'Companion');
  assert.ok(loaded.heroes[3].dominatedAlly.xp>0);
  const saved=plain(loaded);
  G.start(loaded,['Defense']);
  assert.equal(loaded.heroes.length,6);
  assert.equal(loaded.heroes[5].name,'Goblin Slinker');
  const carry=downloadFrom(browser(JSON.stringify(loaded)));
  const resumed=browser();
  resumed.openGame();
  await resumed.chooseSave(carry.payload);
  assert.equal(resumed.state().heroes.length,6);
  const roster=browser(JSON.stringify(saved));
  roster.click('party');
  roster.change('hero','3');
  roster.click('release-dominated');
  roster.click('cancel-dominated-release');
  assert.ok(roster.state().heroes[3].dominatedAlly);
  roster.click('release-dominated');
  roster.click('confirm-dominated-release');
  assert.equal(roster.state().heroes[3].dominatedAlly,undefined);
});

test('Party & Gear groups hero options and progress with the character and activity in the header',()=>{
  const state=heroes('Warrior','Paladin');
  state.notice='Victory! +5 XP per hero and +3 gold.';
  const page=browser(JSON.stringify(state));
  page.click('party');
  const markup=page.root.innerHTML;
  const header=markup.indexOf('class="party-gear-header"');
  const equipped=markup.indexOf('aria-label="Equipped gear and hero stats"');
  assert.ok(markup.indexOf(state.notice)>=0 && markup.indexOf(state.notice)<header);
  assert.doesNotMatch(markup,/class="hub-activity"/);
  assert.match(markup,/aria-label="Party shortcuts"/);
  assert.match(markup.slice(header,equipped),/<h1>Party & Gear<\/h1>[\s\S]*?GOLD[\s\S]*?Back to Emberwood[\s\S]*?Reserve Roster/);
  assert.doesNotMatch(markup,/<h2>Equipped gear<\/h2>/);
  const card=markup.slice(markup.indexOf('class="gear-center"'),markup.indexOf('class="gear-stack gear-stack-left"'));
  const controls=card.slice(0,card.indexOf('class="gear-portrait-frame"'));
  assert.match(controls,/<label for="hero">Hero<\/label>[\s\S]*id="hero"[\s\S]*Rename Hero/);
  const more=controls.split('id="party-more"')[1].split("</details>")[0];
  for(const command of ["map","roster","rename-hero"])assert.ok(more.includes('data-command="'+command+'"'));
  assert.match(card,/class="hero-portrait-footer">[\s\S]*Level 1[\s\S]*HP[\s\S]*XP[\s\S]*\/ 8 equipped/);
  page.change('hero','1');
  assert.match(page.root.innerHTML,/class="hero-portrait portrait-paladin"/);
  page.click('rename-hero');
  assert.match(page.root.innerHTML,/class="hero-portrait-controls"[\s\S]*id="hero-name-form"[\s\S]*class="gear-portrait-frame"/);
  page.submitHeroName('Soriynn');
  assert.match(page.root.innerHTML,/Soriynn · Paladin/);
});

test('Selected gear without artwork uses the split preview and retains Compare Party',()=>{
  const state=heroes('Warrior','Paladin');
  state.heroes[0].gear.Head={...item('Head','light',{defense:2}),name:'Trail Hood',rarity:'Fine'};
  const page=browser(JSON.stringify(state));
  page.click('party');
  const details=()=>page.gearItemPreview().innerHTML;
  assert.match(details(),/class="gear-preview-art rarity-common">\s*<p class="muted">No artwork/);
  assert.match(page.root.innerHTML,/data-command="compare-slot" data-value="Main Hand"/);
  page.click('inspect-gear','Head');
  assert.match(details(),/class="gear-preview-art rarity-fine">\s*<div class="regional-gear-art/);
  assert.match(page.root.innerHTML,/data-command="compare-slot" data-value="Head"/);
  assert.ok(html.includes('.gear-preview-art>div{margin:0;width:100%;max-width:7rem}'));
});

test('All approved humanoids can be dominated, while bosses, challengers, beasts, and constructs stay ineligible',()=>{
  const allowed=['Goblin Brute','Goblin Slinker','Cinder Imp','Ice Imp','Ice Troll','Cinder Sentry','Furnace Tender','Slag Skirmisher','Slag Brute'];
  assert.deepEqual(Array.from(G.dominateKinds),['Goblin Shaman',...allowed]);
  for(const kind of allowed){
    const state=dominationFight(kind,50);
    state.battle.foundryMark=1;
    assert.ok(G.dominateTargets(state,3).includes(0));
    G.act(state,'Dominate',[0],rolls(.59));
    assert.equal(state.heroes.at(-1).name,kind);
    assert.equal(state.heroes.at(-1).hp,33);
    assert.equal(state.battle.enemies[0].hp,0);
    assert.equal(G.dominateTargets(state,3).length,0);
    if(kind==='Slag Brute') assert.equal(state.battle.foundryMark,undefined);
  }
  for(const kind of ['Stoneback Troll','Two-Headed Ogre','Cyclops Warlord','Paladin Challenger','Frost Wolf','Glacier Golem','Pressure Engine','Ice Elemental']){
    assert.ok(!G.dominateTargets(dominationFight(kind,50),3).includes(0));
  }
  const invalid=dominationFight('Ice Troll',50);
  invalid.battle.enemies[0].boss=true;
  assert.ok(!G.dominateTargets(invalid,3).includes(0));
});

test('An Ice Troll enters at capped companion HP and reloads with its matching portrait',async()=>{
  const state=dominationFight('Ice Troll',200);
  state.battle.level=21;
  state.battle.enemies[0].maxHp=425;
  const page=browser(JSON.stringify(state),false,rolls(.59));
  page.click('action','Dominate');
  page.click('target','0');
  assert.equal(page.state().heroes.at(-1).hp,193);
  assert.equal(page.state().heroes[3].dominatedAlly.hp,193);
  assert.match(page.root.innerHTML,/portrait-ice-troll/);
  const file=downloadFrom(page);
  const loaded=browser();
  loaded.openGame();
  await loaded.chooseSave(file.payload);
  assert.equal(loaded.state().heroes.at(-1).hp,193);
  assert.match(loaded.root.innerHTML,/portrait-ice-troll/);
});

test('A failed Dominate redirects the next normal Foundry attack to the Sorcerer',()=>{
  const state=dominationFight('Cinder Sentry',50);
  state.mission=G.foundryMission;
  const before=state.heroes.map(hero=>hero.hp);
  G.act(state,'Dominate',[0],rolls(.6));
  assert.equal(state.battle.enemies[0].focusSorcerer,3);
  G.advance(state,rolls(0));
  assert.ok(state.heroes[3].hp<before[3]);
  assert.equal(state.heroes[0].hp,before[0]);
  assert.equal(state.battle.enemies[0].focusSorcerer,undefined);
});

test('Help is in the toolbar menu and documents every supported capture and the main stats',()=>{
  assert.match(html,/<button id="fullscreen-toggle"[^>]*>Full Screen<\/button>\s*<button id="help-toggle"[^>]*>Help<\/button>/);
  const help=html.split('<dialog id="help-menu"')[1].split('</dialog>')[0];
  for(const name of [...G.animalKinds,...G.dominateKinds.filter(n=>n!=='Goblin Shaman')]) assert.ok(help.includes(name),name);
  assert.doesNotMatch(help,/Goblin Shaman|Mending Chant/i);
  for(const label of [...G.labels,'Hit and dodge','Level and XP']) {
    assert.ok(help.toLowerCase().includes(label.toLowerCase()),label);
  }
  assert.match(help,/Frost Bite/);
  assert.match(help,/Furnace Tender repairs/);
  assert.match(help,/method="dialog"/);
});

test('Help pauses scheduled turns and resumes the same battle with no save changes',()=>{
  const state=heroes('Warrior');
  state.mission='stoneback-troll';
  const page=browser(JSON.stringify(state));
  page.click('battle');
  const before=page.raw();
  assert.equal(page.pendingTurns(),1);
  page.openHelp();
  assert.equal(page.helpDialog.open,true);
  assert.equal(page.pendingTurns(),0);
  assert.equal(page.raw(),before);
  page.helpDialog.close();
  assert.equal(page.helpDialog.open,false);
  assert.equal(page.pendingTurns(),1);
  assert.equal(page.raw(),before);
  for(let i=0;i<4 && !page.state().battle.prepared;i++) page.tick();
  assert.ok(page.state().battle);
  assert.equal(page.state().battle.prepared,true);
});

test('An old save keeps Community Bag items and transfers one exact copy through a reserve Personal Bag',async()=>{
  const state=fullParty();
  state.bag=[{...item('Head','light',{defense:3}),name:'Trail Hood',value:3},
    {...item('Head','light',{defense:9}),name:'Trail Hood',value:8}];
  const old=downloadFrom(browser(JSON.stringify(state)));
  const page=browser();
  page.openGame();
  await page.chooseSave(old.payload);
  page.click('party');
  assert.match(page.root.innerHTML,/<h3>Personal Bag<\/h3>[\s\S]*?<h3>Community Bag<\/h3>/);
  assert.ok(page.state().heroes.every(hero=>hero.personalBag===undefined));
  page.click('bag','1');
  page.submitBagTransfer('5');
  assert.deepEqual(page.state().bag.map(gear=>gear.value),[3]);
  assert.equal(page.state().reserves[1].personalBag[0].value,8);
  assert.equal(page.state().reserves[1].gear.Head,undefined);
  const newer=downloadFrom(page);
  const resumed=browser();
  resumed.openGame();
  await resumed.chooseSave(newer.payload);
  resumed.change('hero','reserve:1');
  assert.match(resumed.root.innerHTML,/data-command="personal-bag" data-value="0"/);
  resumed.click('personal-bag','0');
  resumed.submitBagTransfer('community');
  assert.deepEqual(resumed.state().bag.map(gear=>gear.value),[3,8]);
  assert.deepEqual(resumed.state().reserves[1].personalBag,[]);
  resumed.click('bag','1');
  resumed.click('equip');
  assert.equal(resumed.state().reserves[1].gear.Head.stats.defense,9);
  assert.deepEqual(resumed.state().bag.map(gear=>gear.value),[3]);
});

test('The Merchant can sell a reserve Personal Bag item without touching equipped or Community gear',()=>{
  const state=fullParty();
  state.bag=[{...item('Head','light',{defense:3}),value:3}];
  state.reserves=G.reserveRoster(state);
  state.reserves[0].personalBag=[{...item('Head','light',{defense:9}),value:8}];
  const page=browser(JSON.stringify(state));
  page.click('merchant');
  assert.match(page.root.innerHTML,/Rogue · Reserve/);
  page.change('merchant-hero','4');
  page.click('personal-bag','0');
  page.click('sell-personal','4:0');
  assert.equal(page.state().gold,18);
  assert.equal(page.state().bag[0].value,3);
  assert.deepEqual(page.state().reserves[0].personalBag,[]);
  assert.equal(page.state().reserves[0].gear['Main Hand'].name,'Dagger');
});

test('Rogue can equip two Fourfold Daggers through the popup and reload both hands',async()=>{
  const state=heroes('Rogue','Warrior');
  const rogue=state.heroes[0];
  rogue.level=25;
  const dagger=G.fourfoldWeapon('Rogue',25);
  state.bag=[dagger,{...dagger}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  assert.match(page.root.innerHTML,/Equip in Main Hand/);
  assert.match(page.root.innerHTML,/data-command="equip" data-value="Off Hand"[^>]*>Equip in Off Hand/);
  page.click('equip');
  page.click('bag','0');
  page.click('equip','Off Hand');
  assert.equal(page.state().bag.length,0);
  const equipped=page.state().heroes[0];
  assert.equal(equipped.gear['Main Hand'].name,'Fourfold Dagger');
  assert.equal(equipped.gear['Off Hand'].name,'Fourfold Dagger');
  assert.equal(equipped.gear['Off Hand'].slot,'Main Hand');
  assert.equal(G.totals(equipped).power,2*G.itemStats(dagger,equipped).power);
  assert.equal(G.heroXpUnits(equipped),2);
  const file=downloadFrom(page);
  const loaded=browser();
  loaded.openGame();
  await loaded.chooseSave(file.payload);
  assert.equal(loaded.state().heroes[0].gear['Off Hand'].name,'Fourfold Dagger');
  loaded.click('inspect-gear','Off Hand');
  assert.match(loaded.root.innerHTML,/id="gear-item-preview"/);
  loaded.click('unequip','Off Hand');
  assert.equal(loaded.state().heroes[0].personalBag.at(-1).slot,'Main Hand');
  assert.equal(loaded.state().heroes[0].gear['Main Hand'].name,'Fourfold Dagger');
});

test('Dual-wielded daggers grant 12.5 percent XP each and finish a Fourfold set at 100 percent',()=>{
  const state=heroes('Rogue');
  const rogue=state.heroes[0];
  rogue.level=25;
  const dagger=G.fourfoldWeapon('Rogue',25);
  assert.ok(G.equip(state,rogue,dagger));
  assert.equal(G.heroXpUnits(rogue),1);
  assert.ok(G.equip(state,rogue,{...dagger},'Off Hand'));
  assert.equal(G.heroXpUnits(rogue),2);
  const armor=G.fourfoldDrops(25,()=>0).gear.filter(piece=>piece.slot!=='Off Hand'&&piece.slot!=='Main Hand');
  for(const piece of armor) assert.ok(G.equip(state,rogue,piece));
  assert.equal(G.heroXpUnits(rogue),8);
  G.start(state);
  state.battle.enemies=[{...state.battle.enemies[0],boss:false,hp:0}];
  G.advance(state,()=>.99);
  assert.equal(rogue.xp,10);
});

test('Rogue hand choices include compatible weapons and keep restrictions on transfers and loot',()=>{
  const state=heroes('Rogue','Warrior');
  const [rogue,warrior]=state.heroes;
  const blade={...item('Main Hand','one-handed',{power:12}),name:'Emberwood Blade'};
  const knife={...item('Off Hand','light weapon',{attack:5}),name:'Trail Knife'};
  assert.ok(G.equip(state,rogue,knife,'Main Hand'));
  assert.ok(G.equip(state,rogue,blade,'Off Hand'));
  assert.equal(G.totals(rogue).power,12);
  assert.equal(G.totals(rogue).attack,G.classes.Rogue[1]+5);
  assert.equal(G.equip(state,warrior,blade,'Off Hand'),false);
  assert.equal(G.transferGear(rogue,warrior,'Off Hand'),false);
  assert.equal(G.equip(state,rogue,item('Off Hand','shield',{defense:2}),'Main Hand'),false);
  assert.equal(G.equip(state,rogue,item('Main Hand','two-handed',{power:3}),'Off Hand'),false);
  state.loot=[{...blade,stats:{power:19}}];
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/data-command="equip" data-value="Off Hand"[^>]*>Equip in Off Hand/);
  page.click('equip','Off Hand');
  assert.equal(page.state().loot.length,0);
  assert.equal(page.state().heroes[0].gear['Off Hand'].stats.power,19);
  assert.equal(page.state().heroes[0].personalBag.at(-1).stats.power,12);
});

test('Bag Compare Party starts closed, toggles beside Equip, and sends an incompatible item without equipping it',()=>{
  const state=heroes('Warrior','Mage');
  const armor={...item('Body','heavy',{defense:8}),name:'Iron Cuirass',value:7};
  state.bag=[armor];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  const before=page.raw();
  assert.match(page.root.innerHTML,/Equip on Warrior<\/button>\s*<button[^>]+data-command="toggle-bag-compare" data-value="" aria-expanded="false">Compare Party/);
  assert.doesNotMatch(page.root.innerHTML,/id="bag-party-compare"/);
  page.click('toggle-bag-compare');
  assert.equal(page.raw(),before);
  assert.match(page.root.innerHTML,/aria-expanded="true">Compare Party/);
  assert.match(page.root.innerHTML,/Mage cannot equip heavy Body armor[\s\S]*?data-command="send-to-personal-bag" data-value="1"/);
  page.click('toggle-bag-compare');
  assert.doesNotMatch(page.root.innerHTML,/id="bag-party-compare"/);
  page.click('toggle-bag-compare');
  page.click('send-to-personal-bag','1');
  const saved=browser(page.raw()).state();
  assert.deepEqual(saved.bag,[]);
  assert.deepEqual(saved.heroes[1].personalBag,[armor]);
  assert.equal(saved.heroes[1].gear.Body,undefined);
  assert.equal(saved.gold,state.gold);
});

test('A Personal Bag comparison can send to a reserve and identifies the current bag',()=>{
  const state=fullParty();
  state.heroes[0].personalBag=[{...item('Charm','light',{hp:7}),value:4}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('personal-bag','0');
  page.click('toggle-bag-compare');
  assert.match(page.root.innerHTML,/Already in this bag/);
  assert.match(page.root.innerHTML,/Rogue · Rogue<\/strong>\s*<small>Reserve<\/small>/);
  page.click('send-to-personal-bag','4');
  assert.equal(page.state().reserves[0].personalBag[0].stats.hp,7);
  assert.deepEqual(page.state().heroes[0].personalBag,[]);
  assert.equal(page.state().reserves[0].gear.Charm,undefined);
});





test('Emberwood town icons open their destinations and the Animal Stall is conditional',()=>{
  const state=G.legacyCampaign('Rowan');
  const warrior=browser(JSON.stringify(state));
  const markup=warrior.root.innerHTML;
  assert.match(markup,/data-command="battle"[^>]*>Battle<\/button>[\s\S]*?<nav class="town-shortcuts"/);
  assert.doesNotMatch(markup,/id="town-menu"|data-command="stall"/);
  const town=markup.split('<nav class="town-shortcuts"')[1].split('</nav>')[0];
  for(const [command,heading,art] of [['party','Party & Gear','party-and-gear'],['merchant','Merchant','merchant'],
    ['inn','Emberwood Inn','inn']]){
    assert.match(town,new RegExp('data-command="'+command+'"[^>]*>[\\s\\S]*?town-art-'+art));
    assert.ok(html.includes('.town-art-'+art+'{background-image:url("data:image/webp;base64,'));
    warrior.click(command);
    assert.ok(warrior.root.innerHTML.includes('>'+heading+'</h1>'));
    home(warrior);
  }
  const ranger=browser(JSON.stringify(heroes('Ranger')));
  assert.match(ranger.root.innerHTML,/data-command="stall"[^>]*>[\s\S]*?portrait-thornwolf[\s\S]*?<span>Animal Stall/);
  ranger.click('stall');
  assert.match(ranger.root.innerHTML,/<h1>Animal Stall<\/h1>/);
});

test('Phone battle layout puts only Attack, the main ability, and Auto Battle outside More',()=>{
  for(const [kind,ability,extra] of [['Paladin','Oathshield','Mending Touch'],['Ranger','Twin Shot','Charm'],['Sorcerer','Wild Surge','Dominate']]){
    const page=browser(JSON.stringify(scenario(kind)));
    const band=combatBand(page);
    const mobile=band.split('class="combat-buttons combat-phone-buttons"')[1];
    const [visible,menu]=mobile.split('id="battle-more"');
    assert.match(visible,new RegExp('Attack[\\s\\S]*?'+ability+'[\\s\\S]*?Auto Battle'));
    assert.doesNotMatch(visible,/Defend|Cancel target|Mending Touch|Charm|Dominate/);
    assert.match(menu,new RegExp('Defend[\\s\\S]*?'+extra+'[\\s\\S]*?Cancel target'));
    assert.match(combatSlots(page)[1],/data-value="Defend"/);
  }
});

test('Battle loot places both Rogue hand actions and Keep in Bag outside More',()=>{
  const state=heroes('Rogue');
  state.loot=[G.fourfoldWeapon('Rogue',10)];
  const page=browser(JSON.stringify(state));
  const markup=page.root.innerHTML;
  assert.match(markup,/class="hero-picker"/);
  const [before,more]=markup.split('id="loot-more"');
  assert.match(before,/Equip in Main Hand[\s\S]*?Equip in Off Hand[\s\S]*?Keep in bag/);
  assert.match(more,/<summary>More<\/summary>[\s\S]*?data-command="compare-loot"[\s\S]*?data-command="salvage"/);
  assert.doesNotMatch(more,/data-command="equip"|data-command="keep"/);
  page.click('compare-loot');
  assert.match(page.partyPreview.innerHTML,/Compare Party/);
  page.closePreview();
  page.click('keep');
  assert.equal(page.state().bag[0].name,'Fourfold Dagger');
});

test('Phone Bag More contains Compare Party and Salvage while equip and transfer stay visible',()=>{
  const state=heroes('Rogue','Warrior');
  state.bag=[G.fourfoldWeapon('Rogue',10)];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  const dialog=page.root.innerHTML.match(/id="bag-item-dialog"[\s\S]*?<\/dialog>/)[0];
  const [primary,more]=dialog.split('id="bag-more"');
  assert.match(primary,/Equip in Main Hand/);
  assert.match(primary,/Equip in Off Hand/);
  assert.match(primary,/id="bag-destination"/);
  assert.match(primary,/>Transfer<\/button>/);
  assert.match(more,/Compare Party/);
  assert.match(more,/Salvage/);
  page.click('toggle-bag-compare');
  page.click('send-to-personal-bag','1');
  assert.equal(page.state().bag.length,0);
  assert.equal(page.state().heroes[1].personalBag.length,1);
});

test('Repeat Battle reloads, pays out, and leaves the next Stoneback encounter in place',()=>{
  const state=G.legacyCampaign('Rowan');
  assert.equal(state.mission,'stoneback-troll');
  assert.equal(G.start(state,undefined,0),false);
  state.wins=2;
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/>Repeat Battle<\/summary>/);
  page.click('repeat-battle','0');
  const reloaded=browser(page.raw()).state();
  assert.equal(reloaded.battle.replayStep,0);
  assert.equal(G.missionStep(reloaded),2);
  const normal=G.legacyCampaign('Rowan');
  G.start(normal);
  assert.deepEqual(reloaded.battle.enemies,plain(normal.battle.enemies));
  reloaded.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(reloaded,()=>.01);
  assert.equal(reloaded.wins,2);
  assert.equal(G.missionStep(reloaded),2);
  assert.equal(reloaded.gold,16);
  assert.equal(reloaded.heroes[0].xp,10);
  assert.equal(reloaded.loot.length,1);
  assert.equal(G.start(reloaded,undefined,0),false);
});

test('Regular gear drops once below 40 percent and guarantee finale Rare with independent Epic',()=>{
  for(const [step,roll,expected] of [[0,.399,1],[0,.4,0],[4,.69,2],[4,.7,2]]){
    const state=G.legacyCampaign('Rowan');
    G.acceptMission(state);
  state.regionalBossClears=['stoneback-troll'];state.wins=step;
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    let first=true;
    G.advance(state,()=>{if(first){first=false;return roll;}return .01;});
    assert.equal(state.loot.length,expected);
    if(step===4){assert.equal(state.loot[0].rarity,'Rare');assert.equal(state.loot[1].rarity,'Epic');}
  }
});

test('Merchant sells potions only before an active mission and allows use between battles',()=>{
  const state=G.legacyCampaign('Rowan');
  delete state.mission;
  state.gold=30;
  state.heroes[0].hp=1;
  const page=browser(JSON.stringify(state));
  page.click('merchant');
  page.click('buy-potion');
  const saved=browser(page.raw()).state();
  assert.equal(saved.potions,1);
  assert.equal(saved.gold,15);
  assert.ok(G.acceptMission(saved));
  assert.equal(G.buyPotion(saved),false);
  const active=browser(JSON.stringify(saved));
  if (!active.root.innerHTML.includes('Buy potions before accepting a mission.')) active.click('merchant');
  assert.match(active.root.innerHTML,/Buy potions before accepting a mission/);
  assert.match(active.root.innerHTML,/data-command="buy-potion"[^>]+ disabled/);
  active.click('buy-potion');
  assert.equal(active.state().potions,1);
  assert.equal(active.state().gold,15);
  active.click('use-potion','0');
  assert.equal(active.state().heroes[0].hp,1+Math.floor(G.totals(state.heroes[0]).hp*.4));
  assert.equal(active.state().potions,0);
  assert.equal(active.state().mission,'stoneback-troll');
  const abandoned=active.state();
  assert.ok(G.abandonMission(abandoned));
  assert.ok(G.buyPotion(abandoned));
  saved.heroes[0].hp=0;
  assert.equal(G.usePotion(saved,0),false);
});

test('Stoneback uses levels 1–5 with one elite in fight 3 and tuned finale stats',()=>{
  for(const level of [1,20]) for(let step=0;step<5;step++){
    const state=G.legacyCampaign('Rowan');
    state.partyLevel=state.heroes[0].level=level;
    G.acceptMission(state);state.wins=step;
    assert.ok(G.start(state));
    const b=state.battle;
    assert.equal(b.level,step+1);
    const elites=b.enemies.filter(enemy=>enemy.elite);
    assert.equal(elites.length,step===2 ? 1 : 0);
    if(step===2){
      assert.deepEqual([elites[0].hp,elites[0].attack],[42,10]);
      const page=browser(JSON.stringify(state));
      assert.match(page.root.innerHTML,/class="unit [^"]*elite/);
      assert.match(page.root.innerHTML,/class="elite-label">Elite/);
    }
    if(step===3)assert.ok(b.enemies.every(enemy=>enemy.hp===25&&enemy.attack===8));
    if(step===4)assert.deepEqual(plain(b.enemies.map(enemy=>[enemy.hp,enemy.attack])),[[155,18],[30,10]]);
  }
});

test('Stoneback elite replays retain level and restrict regular loot to Common and Fine',()=>{
  for(const [gate,rarity,expected] of [[.39,.469,'Common'],[.39,.47,'Common'],[.39,55/82-.00001,'Common'],[.39,55/82,'Fine'],[.4,.5,null]]){
    const state=G.legacyCampaign('Rowan');
    state.heroes[0].level=8;
    G.acceptMission(state);state.wins=3;
    assert.ok(G.start(state,undefined,2));
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(...(expected?[gate,rarity,0,0,0,0]:[gate])));
    assert.equal(state.wins,3);
    assert.equal(state.loot[0]?.rarity??null,expected);
    if(expected)assert.equal(state.loot[0].minLevel,undefined);
  }
});

test('The first Stoneback clear guarantees one immediately wearable class weapon',()=>{
  for(const [roll,rarity] of [[0,'Rare'],[.799,'Rare'],[.8,'Epic'],[.979,'Epic'],[.98,'Legendary']]){
    const state=G.legacyCampaign('Rowan');
    G.acceptMission(state);state.wins=4;
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(...(rarity==='Rare'?[.9,0,0,.99,roll]:[.9,0,0,.99,roll,.9])));
    assert.equal(state.loot.length,2);
    assert.equal(state.loot[0].rarity,'Rare');
    const weapon=state.loot[1];
    assert.equal(weapon.rarity,rarity);
    assert.equal(weapon.powerLevel,7);
    assert.equal(weapon.minLevel,undefined);
    assert.equal(G.restriction(G.legacyCampaign('Rowan').heroes[0],weapon),'');
    assert.match(G.restriction(heroes('Mage').heroes[0],weapon),/Only Warrior/);
    const page=browser(JSON.stringify(state));
    assert.equal(page.state().loot[1].stonebackClass,'Warrior');
    page.click('skip-recruit-name');
    page.click('salvage');
    page.click('equip');
    assert.equal(page.state().heroes[0].gear['Main Hand'].stonebackClass,'Warrior');
    assert.equal(page.state().mission,undefined);
    const again=browser(page.raw()).state();
    assert.ok(G.acceptMission(again));again.wins=9;
    G.start(again);again.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(again,rolls(.9,0,0,.99));
    assert.equal(again.loot.length,1);
    assert.equal(again.loot[0].rarity,'Rare');
    assert.equal(again.loot[0].stonebackClass,undefined);
  }
});

test('A finale defeat resets the campaign to its first fight and the party can retry',()=>{
  const state=fullParty();
  state.gold=30;
  assert.ok(G.acceptMission(state));

  state.wins=4;
  G.start(state);
  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.gold,20);
  assert.equal(state.wins,4);
  assert.equal(G.missionStep(state),0);

  assert.ok(state.heroes.every(hero=>hero.hp===G.totals(hero).hp));
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/Campaign progress reset to the first encounter/);
  const resumed=page.state();
  for(let k=0;k<4;k++){G.start(resumed);assert.equal(resumed.battle.level,k+1);resumed.battle.enemies.forEach(enemy=>{enemy.hp=0;});G.advance(resumed,()=>.99);resumed.loot=[];}
  assert.equal(G.missionStep(resumed),4);
  assert.equal(resumed.heroes.length,4);
  G.start(resumed);
  resumed.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(resumed,()=>.01);
  assert.equal(resumed.heroes.length,4);
  resumed.loot=[];
  G.completeMission(resumed);

  assert.equal(resumed.mission,undefined);
  assert.equal(resumed.heroes.length,4);
});

test('A replay loss resets route progress even on replay',()=>{
  for(const [wins,replay,gold] of [[4,0,15],[0,undefined,4],[1,undefined,4]]){
    const state=G.legacyCampaign('Rowan');
    G.acceptMission(state);
    state.wins=wins;
    state.gold=gold;
    assert.ok(G.start(state,undefined,replay));
    state.heroes[0].hp=0;
    G.advance(state,noCrit);
    assert.equal(state.wins,wins);
    assert.equal(G.missionStep(state),0);
    assert.equal(state.gold,gold>=10?gold-10:gold);
    assert.equal(state.heroes[0].hp,gold>=10?G.totals(state.heroes[0]).hp:1);
    if(replay!==undefined)assert.equal(G.canReplay(state,replay),false);
  }
});

test('Loading earlier saves keeps both inactive and non-Stoneback missions as saved',()=>{
  const old=heroes('Warrior');
  const idle=browser(JSON.stringify(old)).state();
  assert.equal(idle.mission,undefined);
  assert.equal(idle.wins,0);
  old.heroes[0].level=6;
  assert.ok(G.acceptMission(old,'cyclops-warlord'));
  old.wins=2;
  const active=browser(JSON.stringify(old)).state();
  assert.equal(active.mission,'cyclops-warlord');
  assert.equal(G.missionStep(active),2);
  assert.equal(active.battle,null);
});

test('Emberwood offers the shared Abandon Mission confirmation beside Battle and Town',()=>{
  const state=G.legacyCampaign('Rowan');
  state.wins=4;
  state.partyXp=state.heroes[0].xp=13;
  state.gold=37;
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/data-command="battle"[^>]*>Face Stoneback Troll<\/button>[\s\S]*?<button[^>]*data-command="abandon-mission"[^>]*>Abandon Mission<\/button>[\s\S]*?<nav class="town-shortcuts"/);
  const before=page.raw();
  page.click('abandon-mission');
  assert.match(page.root.innerHTML,/aria-label="Confirm mission abandonment"/);
  assert.match(page.root.innerHTML,/start over at fight one/);
  page.click('cancel-abandon');
  assert.equal(page.raw(),before);
  page.click('abandon-mission');
  page.click('confirm-abandon');
  const after=page.state();
  assert.equal(after.mission,undefined);
  assert.equal(after.gold,37);
  assert.equal(after.heroes[0].xp,13);
  assert.equal(G.missionStep(after),0);
  assert.match(page.root.innerHTML,/Abandoned Stoneback Troll/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="abandon-mission"/);
  home(page);
  page.click('accept-mission');
  assert.match(page.root.innerHTML,/data-command="abandon-mission"/);
  home(page);
  page.click('open-zone','stoneback-troll');
  assert.match(page.root.innerHTML,/data-stop="0" aria-current="step"/);
});

test('Battle Loot shows embedded artwork for standard weapons and regional armor',()=>{
  const state=G.legacyCampaign('Rowan');
  const sword={...item('Main Hand','one-handed',{power:5}),name:'Emberwood Blade',rarity:'Common'};
  const armor=G.regionalItem({...item('Body','heavy',{defense:3}),powerLevel:2,rarity:'Common'},'stoneback-troll');
  for(const [drop,art] of [[sword,'gear-art-emberwood-blade'],[armor,'gear-art-stoneback-cuirass']]){
    state.loot=[drop];
    const page=browser(JSON.stringify(state));
    assert.match(page.root.innerHTML,/<h1>Battle loot<\/h1>/);
    assert.ok(page.root.innerHTML.includes('regional-gear-art '+art));
    assert.ok(html.includes('.'+art+'{background-image:url'));
  }
});

test('Mission-prefixed Emberwood loot shows the base Emberwood artwork',()=>{
  const cases=[['Fourfold Trial Emberwood Blade','gear-art-emberwood-blade'],
    ['Foundry Emberwood Greatblade','gear-art-emberwood-greatblade'],
    ['Frostbound Bark Shield','gear-art-emberwood-shield'],
    ['Fourfold Trial Trail Coat','gear-art-emberwood-coat'],
    ['Foundry Ember Amber','gear-art-emberwood-charm']];
  for(const [name,art] of cases){
    const state=G.legacyCampaign('Rowan');
    const drop={...item('Main Hand','one-handed',{power:5}),name,rarity:'Rare'};
    state.loot=[drop];
    const page=browser(JSON.stringify(state));
    assert.match(page.root.innerHTML,/<h1>Battle loot<\/h1>/);
    assert.ok(page.root.innerHTML.includes('regional-gear-art '+art),name);
    assert.ok(html.includes('.'+art+'{background-image:url'),art);
  }
  const state=heroes('Sorcerer');
  state.heroes[0].level=25;
  const blade={...item('Main Hand','one-handed',{power:31}),name:'Fourfold Trial Emberwood Blade',rarity:'Rare'};
  state.bag=[blade];
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  assert.ok(page.root.innerHTML.includes('gear-art-emberwood-blade'));
  assert.doesNotMatch(page.gearItemPreview().innerHTML,/No artwork/);
});

test('Every first-clear Stoneback class weapon shows art on loot, in the Bag, and when equipped',()=>{
  for(const kind of G.legacyClasses){
    const state=heroes(kind);
    assert.ok(G.acceptMission(state));
    state.wins=4;G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(.9,0,0,.99,.2));
    const piece=({Warrior:'blade',Paladin:'mace',Ranger:'bow',Mage:'staff',Sorcerer:'scepter',Rogue:'knife'})[kind];
    const art='gear-art-stoneback-'+piece;
    assert.ok(html.includes('.'+art+'{background-image:url'));
    const page=browser(JSON.stringify(state));
    if(page.state().recruitNamePending)page.click('skip-recruit-name');
    page.click('salvage');
    assert.ok(page.root.innerHTML.includes('regional-gear-art '+art));
    page.click('keep');
    page.click('party');
    assert.ok(page.root.innerHTML.includes('data-slot-art class="'+art+'"'));
    page.click('bag','0');
    assert.ok(page.root.innerHTML.includes('regional-gear-art '+art));
    page.click('equip');
    assert.equal(page.state().heroes[0].gear['Main Hand'].stonebackClass,kind);
    const tile=page.root.innerHTML.match(/data-command="inspect-gear" data-value="Main Hand"[\s\S]*?<\/button>/)[0];
    assert.ok(tile.includes('data-slot-art class="'+art+'"'));
    assert.ok(page.root.innerHTML.includes('regional-gear-art '+art));
  }
});

test('The split preview restores the selected item after hover or keyboard focus and keeps Bag selection after closing',()=>{
  const state=heroes('Warrior');
  const hero=state.heroes[0];
  hero.gear.Head={...item('Head','light',{defense:2}),name:'Trail Hood',rarity:'Fine'};
  hero.personalBag=[{...item('Off Hand','shield',{defense:4}),name:'Bark Shield'}];
  state.bag=[{...item('Charm','light',{hp:5}),name:'Ember Amber'}];
  const page=browser(JSON.stringify(state));
  page.click('party');
  const before=page.raw();
  const preview=()=>page.gearItemPreview().innerHTML;
  page.click('inspect-gear','Head','touch');
  assert.match(preview(),/gear-preview-copy[\s\S]*Trail Hood[\s\S]*gear-preview-art[\s\S]*gear-art-emberwood-helm/);
  const bag=page.previewCard('pointerover','bag','0');
  assert.match(preview(),/Ember Amber[\s\S]*\+5 Max HP[\s\S]*gear-art-emberwood-charm/);
  page.leaveCard(bag);
  assert.match(preview(),/Trail Hood[\s\S]*gear-art-emberwood-helm/);
  const personal=page.previewCard('focusin','personal-bag','0');
  assert.match(preview(),/Bark Shield[\s\S]*gear-art-emberwood-shield/);
  page.leaveCard(personal,'focusout');
  assert.match(preview(),/Trail Hood/);
  page.click('personal-bag','0');
  assert.match(page.root.innerHTML,/id="bag-item-dialog"/);
  page.click('close-bag-item');
  assert.match(preview(),/Bark Shield[\s\S]*gear-art-emberwood-shield/);
  assert.equal(page.raw(),before);
});

test('Temporary gear preview leaves the selected item controls in place',()=>{
  const state=heroes('Warrior','Rogue');
  state.heroes[0].gear.Head={...item('Head','light',{defense:3}),name:'Trail Hood',rarity:'Rare'};
  state.bag=[{...item('Charm','light',{hp:8}),name:'Ember Amber',rarity:'Epic'}];
  state.lastReport={victory:true,heroes:[{name:'Warrior',kind:'Warrior',damage:10}],log:[],partial:false};
  const page=browser(JSON.stringify(state));
  page.openGame(); assert.match(page.dialog.innerHTML,/Last Battle Report/); page.gameClick('close-menu');
  page.click('party');
  assert.doesNotMatch(page.root.innerHTML,/Last Battle Report|gear-sidebar|Selected equipment/);
  page.click('inspect-gear','Head');
  const preview=()=>page.gearItemPreview().innerHTML;
  assert.match(preview(),/gear-preview-copy rarity-rare[\s\S]*gear-preview-art rarity-rare/);
  const actions=page.root.innerHTML.match(/<div class="gear-selected-actions"[\s\S]*?<\/div><\/div>/)[0];
  assert.match(actions,/Equipped · Rare Trail Hood[\s\S]*data-command="unequip" data-value="Head"[\s\S]*data-command="preview-transfer" data-value="Head"[\s\S]*data-command="compare-slot" data-value="Head"/);
  const other=page.previewCard('pointerover','bag','0');
  assert.ok(page.root.innerHTML.includes(actions));
  assert.match(preview(),/gear-preview-copy rarity-epic[\s\S]*gear-preview-art rarity-epic/);
  assert.doesNotMatch(preview(),/data-command="(?:unequip|preview-transfer|compare-slot)"/);
  page.leaveCard(other);
  assert.match(preview(),/Rare Trail Hood/);
  assert.ok(page.root.innerHTML.includes(actions));
  home(page);
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/Battle Report · Victory/);
});

test('The portrait card shares the hero HP and XP bars from Emberwood',()=>{
  const state=G.legacyCampaign('Rowan'),hero=state.heroes[0];
  state.partyLevel=hero.level=3;state.partyXp=hero.xp=55;hero.hp=17;
  const page=browser(JSON.stringify(state));
  const progress=markup=>[markup.match(/<span class="hp"[^>]*><span style="width:[^"]+"/)[0],
    markup.match(/<progress class="emberwood-xp" aria-label="Party XP toward next level" value="55" max="60"><\/progress>/)[0]];
  const town=progress(page.root.innerHTML);
  page.click('party');
  const footer=page.root.innerHTML.split('class="hero-portrait-footer"')[1].split('class="gear-stack gear-stack-left"')[0];
  assert.match(footer,/<p>Party level 3<\/p>/);
  assert.match(footer,/17 \/ \d+ HP[\s\S]*55 \/ 60 Party XP/);
  assert.deepEqual(progress(footer),town);
});



test('An existing first-clear Stoneback weapon gets lightning across loot, bags, gear, and preview without save changes',()=>{
  const state=G.legacyCampaign('Rowan');
  state.wins=4;
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,rolls(.9,0,0,.99,.2));
  const reward=plain(state.loot[1]);
  const lightning=/data-element-effect="lightning"/;
  const page=browser(JSON.stringify(state));
  page.click('skip-recruit-name');
  page.click('salvage');
  assert.match(page.root.innerHTML,/class="loot-element-frame rarity-rare" data-element-frame/);
  assert.match(page.root.innerHTML,lightning);
  page.click('keep');
  page.click('party');
  assert.match(page.root.innerHTML,/bag-tile bag-item rarity-rare[^>]*[\s\S]*?data-element-effect="lightning"/);
  const before=page.raw();
  const hovered=page.previewCard('pointerover','bag','0');
  assert.match(page.gearItemPreview().innerHTML,/gear-preview-art rarity-rare" data-element-frame[\s\S]*?data-element-effect="lightning"/);
  page.leaveCard(hovered);
  assert.equal(page.raw(),before);
  page.click('bag','0');
  page.click('equip');
  const equipped=page.state().heroes[0].gear['Main Hand'];
  assert.deepEqual(equipped,reward);
  assert.match(page.root.innerHTML,/data-command="inspect-gear" data-value="Main Hand"[^>]*data-element-frame[\s\S]*?data-element-effect="lightning"/);
  page.click('unequip','Main Hand');
  assert.deepEqual(page.state().heroes[0].personalBag.at(-1),reward);
  assert.match(page.root.innerHTML,/data-command="personal-bag"[\s\S]*?data-element-effect="lightning"/);
  const ordinary=G.legacyCampaign('Rowan');
  ordinary.loot=[G.regionalItem({...item('Main Hand','one-handed',{power:3}),rarity:'Rare',powerLevel:1},'stoneback-troll')];
  assert.doesNotMatch(browser(JSON.stringify(ordinary)).root.innerHTML,lightning);
  assert.match(html,/\.element-frame-canvas\{[^}]*pointer-events:none/);
});

test('Each Emberwood hero card opens Party & Gear with its own hero selected',()=>{
  const state=heroes('Warrior','Ranger','Paladin','Mage');
  state.heroes[1].animals=[{species:'Thornwolf',name:'Jynx',level:2,xp:3,hp:20}];
  state.heroes[1].activeAnimal=0;
  const page=browser(JSON.stringify(state));
  const markup=page.root.innerHTML;
  assert.match(markup,/<button type="button" class="emberwood-party-card" data-command="party" data-value="1"[^>]*aria-label="Open Party &amp; Gear for Ranger"/);
  assert.match(markup,/<nav class="town-shortcuts"[\s\S]*?data-command="party" data-value="">[\s\S]*?<span>Party &amp; Gear/);
  for(const [index,kind] of ['Warrior','Ranger','Paladin','Mage'].entries()){
    page.click('party',String(index));
    assert.equal(page.state().view.heroIndex,index);
    assert.equal(page.state().view.screen,'party');
    assert.match(page.root.innerHTML,new RegExp('class="hero-portrait portrait-'+kind.toLowerCase()+'"'));
    assert.match(page.root.innerHTML,new RegExp('<option value="'+index+'" selected>'));
    home(page);
  }
  page.click('party');
  assert.equal(page.state().view.heroIndex,3);
  assert.deepEqual(page.state().heroes,plain(state.heroes));
});

test('All six existing Epic Ice weapons show blizzards on loot, in bags, and in equipped previews',()=>{
  for(const kind of G.legacyClasses){
    const state=heroes(kind);
    state.heroes[0].level=25;
    const weapon=plain(G.iceRewardChoices(state)[0].item);
    state.loot=[weapon];
    const page=browser(JSON.stringify(state));
    assert.match(page.root.innerHTML,/loot-element-frame rarity-epic" data-element-frame[\s\S]*?data-element-effect="blizzard"/);
    page.click('keep');
    page.click('party');
    assert.match(page.root.innerHTML,/bag-tile bag-item rarity-epic[^>]*data-element-frame[\s\S]*?data-element-effect="blizzard"/);
    const before=page.raw();
    const hover=page.previewCard('pointerover','bag','0');
    assert.match(page.gearItemPreview().innerHTML,/gear-preview-art rarity-epic" data-element-frame[\s\S]*?data-element-effect="blizzard"/);
    page.leaveCard(hover);
    assert.equal(page.raw(),before);
    page.click('bag','0');
    page.click('equip');
    assert.deepEqual(page.state().heroes[0].gear['Main Hand'],weapon);
    assert.match(page.root.innerHTML,/data-command="inspect-gear" data-value="Main Hand"[^>]*data-element-frame[\s\S]*?data-element-effect="blizzard"/);
    page.click('unequip','Main Hand');
    const reload=browser(page.raw());
    assert.deepEqual(reload.state().heroes[0].personalBag.at(-1),weapon);
    assert.match(reload.root.innerHTML,/data-command="personal-bag"[^>]*data-element-frame[\s\S]*?data-element-effect="blizzard"/);
  }
  const other=G.legacyCampaign('Rowan');
  other.loot=[{...item('Main Hand','one-handed',{power:12}),rarity:'Epic',name:'Emberwood Blade'}];
  assert.doesNotMatch(browser(JSON.stringify(other)).root.innerHTML,/data-element-effect="blizzard"/);
});

test('Both existing Foundry accessories receive fire without adding save data',()=>{
  for(const item of Object.values(G.foundryRewards)){
    const state=heroes('Warrior');
    state.heroes[0].level=29;
    state.bag=[item];
    const page=browser(JSON.stringify(state));
    page.click('party');
    assert.match(page.root.innerHTML,/bag-tile bag-item rarity-epic[^>]*data-element-frame[\s\S]*?data-element-effect="fire"/);
    const before=page.raw();
    const hovered=page.previewCard('pointerover','bag','0');
    assert.match(page.gearItemPreview().innerHTML,/gear-preview-art rarity-epic" data-element-frame[\s\S]*?data-element-effect="fire"/);
    page.leaveCard(hovered);
    assert.equal(page.raw(),before);
    page.click('bag','0');
    assert.match(page.root.innerHTML,/loot-element-frame rarity-epic" data-element-frame[\s\S]*?data-element-effect="fire"/);
    page.click('equip');
    assert.deepEqual(page.state().heroes[0].gear.Charm,plain(item));
    assert.match(page.root.innerHTML,/data-command="inspect-gear" data-value="Charm"[^>]*data-element-frame[\s\S]*?data-element-effect="fire"/);
    page.click('unequip','Charm');
    const resumed=browser(page.raw());
    assert.deepEqual(resumed.state().heroes[0].personalBag.at(-1),plain(item));
    assert.match(resumed.root.innerHTML,/data-command="personal-bag"[^>]*data-element-frame[\s\S]*?data-element-effect="fire"/);
  }
  const reward=foundryParty(false,5);
  reward.foundryRewardPending=true;
  const choice=browser(JSON.stringify(reward));
  assert.equal((choice.root.innerHTML.match(/data-element-effect="fire"/g)??[]).length,2);
  const ordinary=G.legacyCampaign('Rowan');
  ordinary.loot=[{...item('Charm','light',{hp:5}),rarity:'Epic',name:'Ember Amber'}];
  assert.doesNotMatch(browser(JSON.stringify(ordinary)).root.innerHTML,/data-element-effect="fire"/);
});

test('Merchant split previews restore the selected item and selling honors both bag filters',()=>{
  const state=heroes('Warrior','Paladin');
  state.bag=[{...item('Charm','light',{hp:5}),name:'Ember Amber',rarity:'Rare',value:9}];
  state.heroes[1].personalBag=[
    {...item('Head','light',{defense:3}),name:'Trail Hood',rarity:'Common',value:4},
    {...item('Head','light',{defense:8}),name:'Stoneback Helm',rarity:'Epic',value:12}
  ];
  const page=browser(JSON.stringify(state));
  page.click('merchant');
  const before=page.state();
  const markup=page.root.innerHTML;
  assert.match(markup,/merchant-layout[\s\S]*merchant-portrait[\s\S]*Healing Potions[\s\S]*gear-item-preview[\s\S]*merchant-hero[\s\S]*Personal Bag[\s\S]*Community Bag/);
  page.click('bag','0');
  assert.match(page.gearItemPreview().innerHTML,/Ember Amber[\s\S]*Sell · 9 gold[\s\S]*gear-art-emberwood-charm/);
  page.change('merchant-hero','1');
  const hover=page.previewCard('pointerover','personal-bag','1');
  assert.match(page.gearItemPreview().innerHTML,/Stoneback Helm/);
  assert.doesNotMatch(page.gearItemPreview().innerHTML,/data-command="sell/);
  page.leaveCard(hover);
  assert.match(page.gearItemPreview().innerHTML,/Ember Amber[\s\S]*Sell · 9 gold/);
  assert.equal(page.state().gold,before.gold);
  assert.deepEqual(page.state().heroes,before.heroes);
  page.change('bag-slot','Head');
  page.change('bag-sort','rarity');
  const sorted=page.root.innerHTML;
  assert.deepEqual([...sorted.matchAll(/data-command="personal-bag" data-value="(\d+)"/g)].map(match=>match[1]),["1","0"]);
  assert.doesNotMatch(sorted,/data-command="bag" data-value="0"/);
  page.click('personal-bag','1');
  page.click('sell-personal','1:1');
  assert.equal(page.state().gold,before.gold+12);
  assert.deepEqual(page.state().heroes[1].personalBag,plain(state.heroes[1].personalBag.slice(0,1)));
  assert.deepEqual(page.state().bag,plain(state.bag));
  assert.equal(page.state().view.heroIndex,before.view.heroIndex);
});

test('The saved battle report is only offered on the main Emberwood view',()=>{
  const state=heroes('Warrior','Paladin','Ranger');
  G.acceptMission(state);
  state.lastReport={victory:true,heroes:[{name:'Warrior',kind:'Warrior',damage:68}],log:['Warrior hits a Goblin Brute for 12.'],partial:false};
  const page=browser(JSON.stringify(state));
  for(const command of ['party','merchant','inn','stall']){
    page.openGame(); assert.match(page.dialog.innerHTML,/Last Battle Report/); page.gameClick('close-menu');
    page.click(command);
    assert.doesNotMatch(page.root.innerHTML,/Last Battle Report|id="battle-report-heading"/);
    home(page);
  }
  page.click('party');
  page.click('roster');
  assert.doesNotMatch(page.root.innerHTML,/Last Battle Report|id="battle-report-heading"/);
  page.click('party');
  home(page);
  page.openGame(); page.gameClick('open-report');
  assert.match(page.root.innerHTML,/Battle Report · Victory/);
  assert.match(page.root.innerHTML,/Damage by hero[\s\S]*68/);
  assert.match(page.root.innerHTML,/Warrior hits a Goblin Brute for 12/);
  assert.ok(page.reportLog());
  assert.deepEqual(page.state().lastReport,plain(state.lastReport));
});

test('Stoneback finale deploys a temporary Paladin, resumes from export, and recruits once on victory',async()=>{
  const state=G.legacyCampaign('Rowan');
  state.wins=4;
  state.partyLevel=state.heroes[0].level=3;
  const page=browser(JSON.stringify(state));
  page.click('battle');
  const entered=page.state();
  assert.deepEqual(entered.battle.helper,{kind:'Paladin',index:1});
  assert.deepEqual(entered.battle.enemies.map(({hp,attack,defense})=>[hp,attack,defense]),[[155,18,3],[30,10,3]]);
  assert.equal(G.permanentHeroes(entered).length,1);
  assert.deepEqual(plain(G.paladinCasters(entered)),[]);
  assert.equal(entered.heroes[1].gear.Body.powerLevel,1);
  const backup=downloadFrom(page);
  const imported=browser();
  imported.openGame();
  await imported.chooseSave(backup.payload);
  assert.deepEqual(imported.state().battle.helper,entered.battle.helper);
  const won=imported.state();
  won.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(won,rolls(.9,0,0,.99,.2));
  assert.equal(won.battle,null);
  assert.equal(won.recruitment,1);
  assert.equal(won.recruitNamePending,'Paladin');
  assert.equal(won.heroes[1].level,won.heroes[0].level);
  assert.equal(won.heroes[1].xp,won.partyXp);
  assert.ok(G.regionalEligible(won,G.eliteTrollMission));
  assert.ok(won.loot[1].stonebackClass);
  delete won.recruitNamePending;
  won.loot=[];
  G.completeMission(won);
  assert.ok(G.acceptMission(won));
  won.wins+=4;
  G.start(won);
  assert.equal(won.battle.helper,undefined);
  assert.equal(won.heroes.length,2);
});

test('Losing the helper finale removes the temporary hero and resets the route and the revive fee',()=>{
  const state=G.legacyCampaign('Rowan');
  state.wins=4;
  G.start(state);
  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.gold,0);
  assert.equal(state.heroes.length,1);
  assert.equal(state.recruitment,0);
  assert.equal(G.missionStep(state),0);
  assert.equal(G.regionalEligible(state,G.eliteTrollMission),false);
});

test('Elite Stoneback uses fixed fights and its own level-free rarity tiers',()=>{
  const locked=heroes('Warrior','Paladin');
  assert.equal(G.acceptMission(locked,G.eliteTrollMission),false);
  const guild=browser(JSON.stringify(locked));
  home(guild);
  guild.click('open-zone','stoneback-troll');
  assert.match(guild.root.innerHTML,/data-value="stoneback-troll:elite"[^>]+disabled/);
  const expected=[[42,16,4],[51,17,4],[60,19,5],[71,20,5],[135,19,5]];
  for(const [step,level] of [5,5,5,6,6].entries()){
    const state=heroes('Warrior','Paladin');
    state.heroes.forEach(hero=>{hero.level=21;});
    state.regionalBossClears=['stoneback-troll'];
    assert.ok(G.acceptMission(state,G.eliteTrollMission));
    state.wins=step;
    G.start(state);
    assert.equal(state.battle.level,level);
    assert.equal(state.battle.enemies.filter(enemy=>enemy.elite).length,step===4 ? 0 : 1);
    const {hp,attack,defense}=state.battle.enemies[0];
    assert.deepEqual([hp,attack,defense],expected[step]);
    assert.equal(state.battle.helper,undefined);
    if (step!==4) {
      state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
      G.advance(state,rolls(.2,.2,.2,.2,.5,.2));
      const base=G.drop(level,rolls(.2,.2,.2,.2),'stoneback-troll',true);
      const [item]=state.loot;
      assert.equal(item.eliteStoneback,true);
      assert.equal(item.minLevel,undefined);
      assert.equal(item.rarity,base.rarity);
      for(const stat of Object.keys(base.stats)) assert.equal(item.stats[stat],base.stats[stat]+1);
    }
  }
  const regular=G.legacyCampaign('Rowan');
  G.start(regular);
  regular.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(regular,rolls(.2,.2,.2,.2,.5,.2));
  const normal=G.drop(1,rolls(.2,.2,.5,.2),'stoneback-troll');
  for(const stat of Object.keys(normal.stats)) assert.equal(regular.loot[0].stats[stat],normal.stats[stat]);
});

test('Cyclops has the tested level-6 route and scaling and recruits the Ranger after the Paladin',()=>{
  for(const level of [6,8,10]) {
    const offset=level-8;
    for(const [step,[hp,attack,defense]] of [[58,19,5],[66,20,5],[71,21,6],[76,22,6],[300,29,7]].entries()){
      const state=heroes('Warrior','Paladin');
      state.recruitment=1;
      state.reserves=[];
      state.heroes.forEach(hero=>{hero.level=level;});
      assert.ok(G.acceptMission(state,'cyclops-warlord'));
      state.wins=step;
      G.start(state,['Attack']);
      const boss=step===4;
      const foe=state.battle.enemies[0];
      assert.deepEqual([foe.hp,foe.attack,foe.defense],[hp+offset*(boss?9:3),attack+offset,defense]);
      assert.equal(state.battle.helper?.kind,boss?'Ranger':undefined);
      if (!boss) continue;
      assert.equal(state.battle.enemies.length,3);
      assert.ok(state.battle.enemies.slice(1).every(enemy=>enemy.hp===60+3*offset && enemy.attack===20+offset && enemy.defense===5));
      assert.equal(state.heroes[2].gear.Body.powerLevel,1);
      const page=browser(JSON.stringify(state));
      assert.equal(page.state().battle.helper.kind,'Ranger');
      state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
      G.advance(state,rolls(.9,0,0,.99));
      assert.equal(state.recruitment,2);
      assert.equal(state.recruitNamePending,'Ranger');
      assert.equal(state.heroes[2].gear.Body.powerLevel,state.heroes[0].level);
      assert.deepEqual(plain(state.regionalBossClears),['cyclops-warlord']);
    }
  }
});

test('The hub shows the shared potion count while healing remains available in the Merchant',()=>{
  const state=heroes('Warrior','Ranger','Mage');
  state.mission='stoneback-troll';
  state.potions=2;
  state.heroes[1].hp=5;
  state.heroes[2].hp=0;
  const page=browser(JSON.stringify(state));
  const markup=()=>page.root.innerHTML;
  assert.match(markup(),/Healing Potions · 2 available/);
  assert.doesNotMatch(markup(),/data-command="use-potion"/);
  assert.doesNotMatch(markup(),/data-command="buy-potion"/);
  page.click('merchant');
  assert.match(markup(),/2 available\. Restores 40% of one living hero’s max HP between battles\./);
  assert.match(markup(),/data-command="buy-potion"[^>]*disabled/);
  assert.match(markup(),/data-command="use-potion" data-value="0"[^>]*disabled/);
  assert.doesNotMatch(markup(),/data-command="use-potion" data-value="1"[^>]*disabled/);
  assert.match(markup(),/data-command="use-potion" data-value="2"[^>]*disabled/);
  const healing=G.potionHealing(state.heroes[1]);
  page.click('use-potion','1');
  assert.equal(page.state().heroes[1].hp,5+healing);
  assert.equal(page.state().heroes[0].hp,state.heroes[0].hp);
  assert.equal(page.state().heroes[2].hp,0);
  assert.equal(page.state().view.screen,'merchant');
  assert.match(markup(),/1 available\. Restores 40% of one living hero’s max HP between battles\./);
  page.click('use-potion','1');
  assert.match(markup(),/0 available\. Restores 40% of one living hero’s max HP between battles\./);
  assert.doesNotMatch(markup(),/data-command="use-potion"/);
  assert.equal(browser(page.raw()).state().potions,0);
});

test('Elite Cyclops unlocks on the first Warlord win and reuses the tested fixed route at different party levels',()=>{
  const fresh=heroes('Warrior','Paladin','Ranger');
  fresh.heroes.forEach(hero=>{hero.level=8;});
  assert.equal(G.acceptMission(fresh,G.eliteCyclopsMission),false);
  const locked=browser(JSON.stringify(fresh));
  home(locked);
  locked.click('open-zone','cyclops-warlord');
  assert.match(locked.root.innerHTML,/data-value="cyclops-warlord:elite"[^>]+disabled/);
  assert.ok(G.acceptMission(fresh,'cyclops-warlord'));
  fresh.wins=4;
  G.start(fresh);
  fresh.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(fresh,noCrit);
  assert.deepEqual(plain(fresh.regionalBossClears),['cyclops-warlord']);
  assert.equal(G.acceptMission(fresh,G.eliteCyclopsMission),false);
  resolveGuaranteedRare(fresh);
  assert.ok(G.acceptMission(fresh,G.eliteCyclopsMission));
  const names=[
    ['Goblin Brute','Goblin Slinker','Cinder Imp'],
    ['Mire Slime','Thornwolf','Goblin Brute','Goblin Slinker'],
    ['Cinder Imp','Mire Slime','Thornwolf','Goblin Brute','Goblin Slinker'],
    ['Cinder Imp','Mire Slime','Thornwolf','Goblin Brute','Goblin Slinker','Cinder Imp'],
    ['Cyclops Warlord','Goblin Brute','Goblin Slinker']
  ];
  const first=[[88,22,5],[97,23,5],[104,24,6],[122,26,6],[385,34,8]];
  const others=[[63,20,5],[69,21,5],[74,22,6],[87,24,6],[68,23,6]];
  for(const level of [8,10,24]){
    for(const [step,formation] of names.entries()){
      const state=plain(fresh);
      state.heroes.forEach(hero=>{hero.level=level;});
      state.wins+=step;
      assert.ok(G.start(state));
      const battle=state.battle;
      assert.deepEqual(plain(battle.enemies.map(enemy=>enemy.name)),formation);
      assert.deepEqual(plain(battle.enemies.map(({hp,attack,defense})=>[hp,attack,defense])),
        [first[step],...formation.slice(1).map(()=>others[step])]);
      assert.equal(battle.enemies.filter(enemy=>enemy.elite).length,step===4 ? 0 : 1);
      assert.equal(battle.helper,undefined);
      if(step===4){
        cyclopsTurn(state,2,rolls(0));
        assert.equal(battle.heavySwingTarget,0);
        cyclopsTurn(state,3,rolls(0));
        assert.match(battle.log.join(' '),/Heavy Swing/);
      }
    }
  }
});

test('Elite Cyclops drops use +4 Common tiers in regular fights and guaranteed Rare in the finale and survive a save round trip',async()=>{
  for(const [step,rarityRoll,rarity,bonus] of [[0,.2,'Common',4],[0,.8,'Fine',5],[4,.2,'Rare',6]]){
    const state=heroes('Warrior','Paladin','Ranger');
    state.regionalBossClears=['cyclops-warlord'];
    assert.ok(G.acceptMission(state,G.eliteCyclopsMission));
    state.wins=step;
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(...(step===4?[.9,.2,0,.99]:[.2,rarityRoll,.9,.2,0])));
    const [item]=state.loot;
    assert.equal(item.eliteCyclops,true);
    assert.equal(item.rarity,rarity);
    assert.equal(item.powerLevel,undefined);
    assert.equal(item.minLevel,undefined);
    assert.deepEqual(plain(item.stats),{attack:bonus,hp:bonus,crit:3});
    assert.deepEqual(plain(state.regionalBossClears),['cyclops-warlord']);
    const page=browser(JSON.stringify(state));
    assert.match(page.root.innerHTML,new RegExp(rarity+' Elite Cyclops Charm'));
    const backup=downloadFrom(page);
    const imported=browser();
    imported.openGame();
    await imported.chooseSave(backup.payload);
    assert.deepEqual(imported.state().loot[0],plain(item));
  }
});

test('Ogre has the fixed five-fight profile and only deploys the Mage for an eligible finale',()=>{
  const expected=[[82,22,6],[88,23,7],[94,24,7],[98,24,7],[480,36,9]];
  for(const level of [11,18]){
    for(const [step,stats] of expected.entries()){
      const state=heroes('Warrior','Paladin','Ranger');
      state.recruitment=2;
      state.reserves=[];
      state.heroes.forEach(hero=>{hero.level=level;});
      assert.ok(G.acceptMission(state,'two-headed-ogre'));
      state.wins=step;
      assert.ok(G.start(state,['Attack']));
      assert.deepEqual(plain(state.battle.enemies.map(({hp,attack,defense})=>[hp,attack,defense])),
        [stats,...Array(state.battle.enemies.length-1).fill(step===4?[84,25,7]:stats)]);
      assert.equal(state.battle.helper?.kind,step===4?'Mage':undefined);
      if(step===4){
        assert.deepEqual(plain(state.battle.enemies.map(enemy=>enemy.name)),['Two-Headed Ogre','Goblin Brute','Cinder Imp']);
        assert.equal(G.permanentHeroes(state).length,3);
        assert.equal(state.heroes[3].level,level);
        assert.ok(Object.values(state.heroes[3].gear).every(item=>item.powerLevel===1));
      }
    }
  }
});

test('An imported Ogre finale recruits the Mage on victory and defeat leaves the Mage unrecruited',async()=>{
  const state=heroes('Warrior','Paladin','Ranger');
  state.recruitment=2;
  state.reserves=[];
  state.heroes.forEach(hero=>{hero.level=11;});
  assert.ok(G.acceptMission(state,'two-headed-ogre'));
  state.wins=4;
  assert.ok(G.start(state,['Attack']));
  const page=browser(JSON.stringify(state));
  const imported=browser();
  imported.openGame();
  await imported.chooseSave(downloadFrom(page).payload);
  const won=imported.state();
  assert.deepEqual(won.battle.helper,{kind:'Mage',index:3});
  won.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(won,noCrit);
  assert.equal(won.recruitment,3);
  assert.equal(won.recruitNamePending,'Mage');
  assert.ok(Object.values(won.heroes[3].gear).every(item=>item.powerLevel===won.heroes[0].level));
  assert.equal(G.acceptMission(won,'two-headed-ogre'),false);
  resolveGuaranteedRare(won);
  assert.ok(G.acceptMission(won,'two-headed-ogre'));
  won.wins+=4;
  G.start(won);
  assert.equal(won.battle.helper,undefined);

  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.heroes.length,3);
  assert.equal(state.recruitment,2);
  assert.equal(G.missionStep(state),0);
});

test('Elite Ogre unlocks after a regular Ogre clear and uses the fixed five-fight route',()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');
  state.heroes.forEach(hero=>{hero.level=11;});
  assert.equal(G.acceptMission(state,G.eliteOgreMission),false);
  const guild=browser(JSON.stringify(state));
  home(guild);
  guild.click('open-zone','two-headed-ogre');
  assert.match(guild.root.innerHTML,/data-value="two-headed-ogre:elite"[^>]+disabled/);
  assert.ok(G.acceptMission(state,'two-headed-ogre'));
  state.wins=4;
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(G.acceptMission(state,G.eliteOgreMission),false);
  resolveGuaranteedRare(state);
  assert.ok(G.acceptMission(state,G.eliteOgreMission));
  const formations=[
    ['Goblin Brute','Cinder Imp','Goblin Slinker','Thornwolf'],
    ['Mire Slime','Goblin Brute','Cinder Imp','Goblin Slinker','Thornwolf'],
    ['Mire Slime','Goblin Brute','Cinder Imp','Goblin Slinker','Thornwolf','Mire Slime'],
    ['Goblin Brute','Cinder Imp','Goblin Slinker','Thornwolf','Mire Slime','Goblin Brute','Cinder Imp','Goblin Slinker'],
    ['Two-Headed Ogre','Goblin Brute','Cinder Imp']
  ];
  const elite=[[122,26,6],[132,27,7],[143,28,7],[153,29,8],[620,42,11]];
  const ordinary=[[87,24,6],[94,25,7],[102,26,7],[109,27,8],[100,29,8]];
  for(const level of [11,18]){
    for(const [step,names] of formations.entries()){
      const run=plain(state);
      run.heroes.forEach(hero=>{hero.level=level;hero.hp=G.totals(hero).hp;});
      run.wins+=step;
      assert.ok(G.start(run));
      const b=run.battle;
      assert.equal(b.helper,undefined);
      assert.deepEqual(plain(b.enemies.map(enemy=>enemy.name)),names);
      assert.deepEqual(plain(b.enemies.map(({hp,attack,defense})=>[hp,attack,defense])),
        [elite[step],...names.slice(1).map(()=>ordinary[step])]);
      assert.equal(b.enemies.filter(enemy=>enemy.elite).length,step===4?0:1);
      if(step===4){
        ogreTurn(run,1,rolls(0,0));
        ogreTurn(run,2,rolls(0,0,0,0));
        assert.match(b.log.join(' '),/Crushing Blow[\s\S]*Storm Sweep/);
      }
    }
  }
});

test('Elite Ogre regular and boss drops keep their own level-free tiers through export and import',async()=>{
  for(const [step,roll,rarity,bonus] of [[0,.2,'Common',6],[0,.8,'Fine',7],[4,.2,'Rare',8]]){
    const state=heroes('Warrior','Paladin','Ranger','Mage');
    state.regionalBossClears=['two-headed-ogre'];
    assert.ok(G.acceptMission(state,G.eliteOgreMission));
    state.wins=step;
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(...(step===4?[.9,.2,0,.99]:[.2,roll,.9,.2,0])));
    const [item]=state.loot;
    assert.equal(item.eliteOgre,true);
    assert.equal(item.rarity,rarity);
    assert.equal(item.minLevel,undefined);
    assert.equal(item.powerLevel,undefined);
    assert.deepEqual(plain(item.stats),{hp:bonus,attack:bonus});
    assert.deepEqual(plain(state.regionalBossClears),['two-headed-ogre']);
    const page=browser(JSON.stringify(state));
    assert.match(page.root.innerHTML,new RegExp(rarity+' Elite Ogre Charm'));
    const imported=browser();
    imported.openGame();
    await imported.chooseSave(downloadFrom(page).payload);
    assert.deepEqual(imported.state().loot[0],plain(item));
  }
});

test('Vortex uses the five fixed formations and stats and keeps the 8% Pulse interrupt',()=>{
  const formations=[
    ['Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker'],
    ['Goblin Brute','Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker'],
    ['Goblin Brute','Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker','Goblin Brute'],
    ['Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker','Goblin Brute','Mire Slime','Cinder Imp','Thornwolf'],
    ['Vortex Eye Beast','Mire Slime','Cinder Imp','Goblin Slinker']
  ];
  const stats=[[123,35,9],[136,38,10],[148,41,10],[160,44,11],[1120,64,14]];
  for(const level of [16,21]){
    for(const [step,names] of formations.entries()){
      const state=heroes('Warrior','Paladin','Ranger','Mage');
      state.recruitment=3;
      state.reserves=[];
      state.heroes.forEach(hero=>{hero.level=level;});
      assert.ok(G.acceptMission(state,'vortex-eye-beast'));
      state.wins=step;
      assert.ok(G.start(state,['Attack']));
      const b=state.battle;
      assert.deepEqual(plain(b.enemies.map(enemy=>enemy.name)),names);
      assert.deepEqual(plain(b.enemies.map(({hp,attack,defense})=>[hp,attack,defense])),
        [stats[step],...names.slice(1).map(()=>step===4?[145,42,11]:stats[step])]);
      assert.equal(b.helper?.kind,step===4?'Sorcerer':undefined);
      if(step===4){
        assert.equal(state.heroes[4].level,level);
        assert.ok(Object.values(state.heroes[4].gear).every(item=>item.powerLevel===1));
        vortexTurn(state,2,rolls());
        assert.equal(b.vortexPulseRemaining,90);
      }
    }
  }
});

test('A resumed Vortex finale recruits the Sorcerer into reserves only on victory',async()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');
  state.recruitment=3;
  state.reserves=[];
  state.heroes.forEach(hero=>{hero.level=16;});
  assert.ok(G.acceptMission(state,'vortex-eye-beast'));
  state.wins=4;
  assert.ok(G.start(state,['Attack']));
  const page=browser(JSON.stringify(state));
  const imported=browser();
  imported.openGame();
  await imported.chooseSave(downloadFrom(page).payload);
  const won=imported.state();
  assert.deepEqual(won.battle.helper,{kind:'Sorcerer',index:4});
  won.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(won,noCrit);
  assert.equal(won.recruitment,4);
  assert.equal(won.recruitNamePending,'Sorcerer');
  assert.equal(won.heroes.length,4);
  assert.equal(won.reserves[0].kind,'Sorcerer');
  assert.equal(won.reserves[0].level,won.heroes[0].level);
  assert.ok(Object.values(won.reserves[0].gear).every(item=>item.powerLevel===won.heroes[0].level));
  assert.equal(G.acceptMission(won,'vortex-eye-beast'),false);
  resolveGuaranteedRare(won);
  assert.ok(G.acceptMission(won,'vortex-eye-beast'));
  won.wins+=4;
  G.start(won);
  assert.equal(won.battle.helper,undefined);

  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.heroes.length,4);
  assert.equal(state.recruitment,3);
  assert.equal(state.reserves.length,0);
  assert.equal(G.missionStep(state),0);
});

test('Elite Vortex requires a regular clear and uses fixed stats with one elite per opening fight',()=>{
  const state=heroes('Warrior','Paladin','Ranger','Sorcerer');
  state.heroes.forEach(hero=>{hero.level=16;});
  assert.equal(G.acceptMission(state,G.eliteVortexMission),false);
  const guild=browser(JSON.stringify(state));
  home(guild);
  guild.click('open-zone','vortex-eye-beast');
  assert.match(guild.root.innerHTML,/data-value="vortex-eye-beast:elite"[^>]+disabled/);
  assert.ok(G.acceptMission(state,'vortex-eye-beast'));
  state.wins=4;
  G.start(state);
  state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(state,noCrit);
  assert.equal(G.acceptMission(state,G.eliteVortexMission),false);
  resolveGuaranteedRare(state);
  assert.ok(G.acceptMission(state,G.eliteVortexMission));
  const formations=[
    ['Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker'],
    ['Goblin Brute','Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker'],
    ['Goblin Brute','Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker','Goblin Brute'],
    ['Mire Slime','Cinder Imp','Thornwolf','Goblin Slinker','Goblin Brute','Mire Slime','Cinder Imp','Thornwolf'],
    ['Vortex Eye Beast','Mire Slime','Cinder Imp']
  ];
  const first=[[182,39,10],[199,42,11],[216,44,11],[231,46,12],[1320,68,16]];
  const rest=[[130,37,10],[142,40,11],[154,42,11],[165,44,12],[157,45,12]];
  for(const level of [16,22]){
    for(const [step,names] of formations.entries()){
      const run=plain(state);
      run.heroes.forEach(hero=>{hero.level=level;hero.hp=G.totals(hero).hp;});
      run.wins+=step;
      assert.ok(G.start(run));
      const b=run.battle;
      assert.equal(b.helper,undefined);
      assert.deepEqual(plain(b.enemies.map(enemy=>enemy.name)),names);
      assert.deepEqual(plain(b.enemies.map(({hp,attack,defense})=>[hp,attack,defense])),
        [first[step],...names.slice(1).map(()=>rest[step])]);
      assert.equal(b.enemies.filter(enemy=>enemy.elite).length,step===4?0:1);
      if(step===4){
        vortexTurn(run,2,rolls());
        assert.equal(b.vortexPulseRemaining,106);
      }
    }
  }
});

test('Elite Vortex drops are level-free, keep the Elite tier and Speed, and load from export',async()=>{
  for(const [step,roll,rarity,bonus] of [[0,.2,'Common',8],[0,.8,'Fine',9],[4,.2,'Rare',10]]){
    const state=heroes('Warrior','Paladin','Ranger','Sorcerer');
    state.regionalBossClears=['vortex-eye-beast'];
    assert.ok(G.acceptMission(state,G.eliteVortexMission));
    state.wins=step;
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(...(step===4?[.9,.2,0,.99]:[.2,roll,.9,.2,0])));
    const [item]=state.loot;
    assert.equal(item.eliteVortex,true);
    assert.equal(item.rarity,rarity);
    assert.equal(item.minLevel,undefined);
    assert.equal(item.powerLevel,undefined);
    assert.deepEqual(plain(item.stats),{attack:bonus,hp:bonus,speed:1});
    assert.deepEqual(plain(state.regionalBossClears),['vortex-eye-beast']);
    const page=browser(JSON.stringify(state));
    assert.match(page.root.innerHTML,new RegExp(rarity+' Elite Vortex Charm'));
    const imported=browser();
    imported.openGame();
    await imported.chooseSave(downloadFrom(page).payload);
    assert.deepEqual(imported.state().loot[0],plain(item));
  }
});

test('Fourfold requires a level-20 permanent party and individual boss clears',()=>{
  const state=unlockedFourfold(fullParty());
  state.heroes[0].level=19;
  assert.equal(G.acceptMission(state,G.fourfoldMission),false);
  state.heroes[0].level=20;
  state.regionalBossClears.pop();
  assert.equal(G.acceptMission(state,G.fourfoldMission),false);
  state.regionalBossClears=Array.from(G.fourfoldBosses);
  assert.ok(G.acceptMission(state,G.fourfoldMission));
});

test('Every Fourfold clear offers one saved choice in addition to loot and a random weapon when rolled',async()=>{
  let state=fourfoldParty();
  for(const randomWeapon of [true,false]){
    G.start(state);
    state.battle.enemies.forEach(enemy=>{enemy.hp=0;});
    G.advance(state,rolls(.99,.8,.99,.99,randomWeapon?0:.99,.99,0,...Array(7).fill(.99)));
    assert.equal(G.claimFourfoldChoice(state,'Feet'),false);
    assert.equal(state.loot[0].rarity,'Rare');
    state.bag.push(state.loot.shift());
    assert.equal(state.loot[0].name,'Fourfold Helm');
    state.bag.push(state.loot.shift());
    if(randomWeapon){
      assert.equal(G.claimFourfoldChoice(state,'Feet'),false);
      assert.ok(G.claimFourfoldWeapon(state,'Warrior'));
    }
    const imported=browser();
    imported.openGame();
    await imported.chooseSave(downloadFrom(browser(JSON.stringify(state))).payload);
    assert.match(imported.root.innerHTML,/Choose one Rare Fourfold piece/);
    assert.equal((imported.root.innerHTML.match(/data-command="select-fourfold-piece"/g)??[]).length,15);
    assert.equal(G.claimFourfoldChoice(imported.state(),'invalid'),false);
    imported.click('select-fourfold-piece',randomWeapon?'Feet':'Mage');
    imported.click('claim-fourfold-piece',randomWeapon?'Feet':'Mage');
    const saved=imported.state();
    assert.equal(saved.fourfoldChoicePending,undefined);
    assert.equal(saved.mission,undefined);
    assert.equal(saved.bag.at(-1).name,randomWeapon?'Fourfold Boots':'Fourfold Staff');
    assert.equal(G.claimFourfoldChoice(saved,'Head'),false);
    if(randomWeapon)assert.ok(G.acceptMission(state=plain(saved),G.fourfoldMission));
  }
});

test('Fourfold gear requires level 20, scales above it, and preserves legacy equipped copies',()=>{
  const state=heroes('Rogue');
  const hero=state.heroes[0],dagger=G.fourfoldWeapon('Rogue',20);
  hero.level=19;
  assert.equal(G.restriction(hero,dagger),'Requires level 20');
  assert.equal(G.itemLevel(dagger,hero),20);
  hero.level=20;
  assert.ok(G.equip(state,hero,dagger,'Off Hand'));
  const at20=G.itemStats(dagger,hero).power;
  hero.level=21;
  assert.ok(G.itemStats(dagger,hero).power>at20);
  hero.level=19;
  const legacy=browser(JSON.stringify(state)).state();
  assert.equal(legacy.heroes[0].gear['Off Hand'].name,'Fourfold Dagger');
  assert.ok(G.itemStats(legacy.heroes[0].gear['Off Hand'],legacy.heroes[0]).power<at20);
});

test('Foundry unlock persists after the qualifying gear is removed and survives export',async()=>{
  const state=unlockedFourfold(fullParty());
  state.heroes.forEach(hero=>{hero.level=22;});
  const [warrior,paladin,ranger,mage]=state.heroes;
  for(const [hero,kind] of [[warrior,'Warrior'],[ranger,'Ranger'],[mage,'Mage']]){
    assert.ok(G.equip(state,hero,G.fourfoldWeapon(kind,20)));
  }
  const gear=G.fourfoldDrops(20,()=>0).gear;
  assert.ok(G.equip(state,paladin,gear.find(item=>item.slot==='Body')));
  assert.ok(G.equip(state,paladin,gear.find(item=>item.slot==='Head')));
  const page=browser(JSON.stringify(state));
  home(page);
  assert.equal(page.state().foundryUnlocked,true);
  const saved=page.state();
  assert.ok(G.unequip(saved,saved.heroes[1],'Head'));
  const imported=browser();
  imported.openGame();
  await imported.chooseSave(downloadFrom(browser(JSON.stringify(saved))).payload);
  assert.equal(G.foundryFourfoldSlots(imported.state()),7);
  assert.ok(G.acceptMission(imported.state(),G.foundryMission));
});

test('A resumed Forge Colossus finale recruits the Rogue on victory and still grants one accessory',async()=>{
  const state=foundryParty(false,4);
  state.recruitment=4;
  state.reserves=heroes('Sorcerer').heroes;
  state.heroes.forEach(hero=>{hero.level=22;});
  G.start(state,['Attack']);
  assert.equal(state.battle.enemies[1].hp,1750);
  const page=browser(JSON.stringify(state));
  const restored=browser();
  restored.openGame();
  await restored.chooseSave(downloadFrom(page).payload);
  const won=restored.state();
  assert.deepEqual(won.battle.helper,{kind:'Rogue',index:4});
  assert.ok(Object.values(won.heroes[4].gear).every(item=>item.powerLevel===1));
  won.battle.enemies.forEach(enemy=>{enemy.hp=0;});
  G.advance(won,noCrit);
  assert.equal(won.reserves.at(-1).kind,'Rogue');
  assert.equal(won.reserves.at(-1).level,won.heroes[0].level);
  assert.equal(won.recruitNamePending,'Rogue');
  assert.equal(won.foundryRewardPending,true);
  assert.equal(G.claimFoundryReward(won,'ward'),false);
  resolveGuaranteedRare(won);
  assert.ok(G.claimFoundryReward(won,'ward'));
  assert.equal(G.claimFoundryReward(won,'seal'),false);

  state.heroes.forEach(hero=>{hero.hp=0;});
  G.advance(state,noCrit);
  assert.equal(state.recruitment,4);
  assert.equal(state.reserves.length,1);
  assert.equal(G.missionStep(state),0);
});

test('Overworld contains seven main destinations and Elite is a route inside its zone',()=>{
  const state=heroes('Warrior'); state.wins=5; state.regionalBossClears=['stoneback-troll'];
  const page=browser(JSON.stringify(state)); home(page);
  assert.deepEqual([...page.root.innerHTML.matchAll(/data-mission="([^"]+)"/g)].map(m=>m[1]),['stoneback-troll','cyclops-warlord','two-headed-ogre','vortex-eye-beast','fourfold-challenge','shattered-foundry','frostbound-expedition']);
  assert.match(page.root.innerHTML,/data-mission="stoneback-troll" data-status="cleared"/);
  assert.match(page.root.innerHTML,/campaign-fork[\s\S]*shattered-foundry[\s\S]*frostbound-expedition/);
  assert.doesNotMatch(page.root.innerHTML,/mission-preview|Recruitment trials|Hire a mercenary/);
  page.click('open-zone','stoneback-troll'); page.click('zone-mode','stoneback-troll:elite');
  assert.match(page.root.innerHTML,/data-command="accept-mission" data-value="elite-stoneback"/);
  page.click('accept-mission','elite-stoneback'); assert.equal(page.state().mission,'elite-stoneback');
  assert.match(page.root.innerHTML,/data-stop="0" aria-current="step"/);
});

test('Legacy active and benched contracts return player gear once and keep campaign progress',async()=>{
  for(const mode of ['town','battle','benched']){
    const state=fullParty();
    state.mission='stoneback-troll';
    state.wins=2;
    state.mercenaryUntil=5;
    const hire=heroes('Rogue').heroes[0];
    const gift={...item('Head','light',{defense:4}),name:'Saved Helm'};
    const bagged={...item('Feet','light',{defense:2}),name:'Saved Boots'};
    hire.gear.Head=gift;
    hire.gear['Main Hand'].guildLoaner=true;
    hire.personalBag=[bagged];
    if(mode==='benched'){
      state.reserves=[state.heroes.pop(),...G.reserveRoster(fullParty())];
      state.benchedMercenary=hire;
    }else state.heroes.push(hire);
    if(mode==='battle')G.start(state);
    const envelope=JSON.stringify({format:'aethervale-save',version:1,campaign:state});
    const imported=browser();
    imported.openGame();
    await imported.chooseSave(envelope);
    const restored=imported.state();
    assert.equal(restored.battle,null);
    assert.equal(restored.wins,2);
    assert.equal(restored.mission,'stoneback-troll');
    assert.equal(restored.heroes.length,mode==='benched'?3:4);
    assert.equal(restored.mercenaryUntil,undefined);
    assert.equal(restored.benchedMercenary,undefined);
    assert.deepEqual(restored.bag,[plain(gift),plain(bagged)]);
    assert.deepEqual(browser(imported.raw()).state().bag,restored.bag);
  }
});

test('A legacy in-progress duel returns to Emberwood at entry HP with gold and recruits intact',async()=>{
  const state=G.legacyCampaign('Rowan');
  delete state.partyLevel;delete state.partyXp; // genuine pre-shared-XP fixture
  state.heroes[0].level=5;
  state.heroes[0].hp=2;
  state.battle={trial:{kind:'Paladin',heroIndex:0,entryHp:29}};
  const old=JSON.stringify({format:'aethervale-save',version:1,campaign:state});
  const page=browser();
  page.openGame();
  await page.chooseSave(old);
  const restored=page.state();
  assert.equal(restored.battle,null);
  assert.equal(restored.gold,state.gold);
  assert.equal(restored.recruitment,0);
  assert.equal(restored.heroes[0].hp,29);
  assert.equal(restored.view.screen,'map');
  assert.doesNotMatch(page.root.innerHTML,/GUILD RECRUITMENT TRIAL/);
});

test('Overworld tiles preserve boss artwork, fork, and zone unlocks',()=>{
  const page=browser(JSON.stringify(heroes('Warrior'))); home(page); const markup=page.root.innerHTML;
  const stop=id=>markup.match(new RegExp('data-mission="'+id+'"[\\s\\S]*?</button>'))[0];
  for(const [id,scene,boss] of [['stoneback-troll','bridge','troll'],['cyclops-warlord','ruins','cyclops'],['two-headed-ogre','ruins','ogre'],['vortex-eye-beast','mill','vortex']]){
    assert.match(stop(id),new RegExp('campaign-illustration" data-scene="'+scene+'"[\\s\\S]*?portrait-'+boss+'"'));
    assert.ok(html.includes('.campaign-illustration[data-scene="'+scene+'"]{--battle-scenery:'));
  }
  for(const [id,art] of [['shattered-foundry','foundry'],['frostbound-expedition','frostbound']]){
    assert.match(stop(id),new RegExp('campaign-illustration campaign-'+art+'-art'));
    assert.match(stop(id),/data-status="locked"/); page.click('open-zone',id);
    assert.match(page.root.innerHTML,new RegExp('data-command="accept-mission" data-value="'+id+'"[^>]*disabled')); home(page);
  }
  assert.equal((stop('fourfold-challenge').match(/class="portrait portrait-/g)??[]).length,4);
  assert.match(markup,/fourfold-challenge[\s\S]*?<section class="campaign-fork"[\s\S]*?shattered-foundry[\s\S]*?frostbound-expedition/);
});

test('Fourfold artwork and tiles use a uniform silver glow with reduced-motion support',()=>{
  assert.match(html,/\.bag-tile\.fourfold-border,\s*\.gear-item-preview \.gear-preview-art\.fourfold-border,\s*\.fourfold-item-art \{[^}]*animation:fourfold-silver-breath/);
  assert.match(html,/@keyframes fourfold-silver-breath[^@]*0 0 5px 1px[^@]*0 0 8px 2px/);
  assert.match(html,/\.gear-preview-art\.fourfold-border > \.fourfold-item-art \{[^}]*animation:none;box-shadow:none/);
  assert.match(html,/@media \(prefers-reduced-motion:reduce\) \{[^}]*\.fourfold-item-art \{animation:none/);
});

test('The finished offline HTML meets the Cloudflare byte budget',()=>{
  assert.ok(Buffer.byteLength(html,'utf8') <= 25000000);
});

test('Healing Aura keeps its actual total after switching and reloading mid-battle',async()=>{
  const state=auraParty();
  G.acceptMission(state);
  assert.ok(G.start(state,['Healing']));
  state.battle.healingAura.hp=7;
  assert.ok(G.switchAura(state,1,'Attack'));
  const page=browser(JSON.stringify(state));
  page.openGame();
  page.gameClick('export');
  await page.chooseSave(page.downloads[0].payload);
  page.gameClick('switch');
  const loaded=page.state();
  assert.deepEqual(loaded.battle.healingAura,{hp:7,partial:false});
  assert.equal(loaded.battle.healingAuraCaster,1);
  assert.equal(loaded.battle.auraChoices[0].kind,'Attack');
  for (const enemy of loaded.battle.enemies) enemy.hp=0;
  G.advance(loaded,noCrit);
  assert.deepEqual(plain(loaded.lastReport.healingAura),{name:'Paladin',hp:7,partial:false});
});


test('World map is the immediate home hub, with no Guild shortcut and all existing town services',()=>{
  const page=browser(JSON.stringify(G.legacyCampaign('Rowan')));
  assert.match(page.root.innerHTML,/class="world-atlas"/);
  assert.match(page.root.innerHTML,/viewBox="0 0 1000 650"/);
  assert.doesNotMatch(page.root.innerHTML,/data-command="guild"|<h1>Mercenary Guild/);
  assert.equal((page.root.innerHTML.match(/data-mission="/g)||[]).length,7);
  for(const command of ['party','merchant','inn','battle','abandon-mission']) assert.match(page.root.innerHTML,new RegExp('data-command="'+command+'"'));
});

test('A legacy Guild screen save migrates to the world map without losing mission progress',()=>{
  const state=G.legacyCampaign('Rowan');state.wins=2;state.gold=23;
  state.view={screen:'guild',heroIndex:0,selectedBag:null};
  const page=browser(JSON.stringify(state));
  assert.match(page.root.innerHTML,/class="world-atlas"/);
  assert.equal(page.state().view.screen,'map');
  assert.equal(page.state().mission,state.mission);
  assert.equal(page.state().wins,2);assert.equal(page.state().gold,23);
});


test('Character sheet reuses map portrait shortcuts for direct active-hero selection',()=>{
  const state=heroes('Warrior','Paladin','Ranger');
  state.notice='Campaign completed';
  const page=browser(JSON.stringify(state));
  page.click('party','0');
  assert.match(page.root.innerHTML,/class="party-portrait-bar"/);
  assert.match(page.root.innerHTML,/data-command="party" data-value="0" aria-pressed="true"/);
  page.click('party','1');
  assert.equal(page.state().view.heroIndex,1);
  assert.match(page.root.innerHTML,/data-command="party" data-value="1" aria-pressed="true"/);
  assert.match(page.root.innerHTML,/class="hero-portrait portrait-paladin"/);
  assert.match(page.root.innerHTML,/id="default-aura"/);
  page.click('party','2');
  assert.equal(page.state().view.heroIndex,2);
  assert.deepEqual(page.state().heroes,plain(state.heroes));
});

test('Fourfold picker inspects without spending reward and exposes one claim for selected item',()=>{
  const state=fourfoldParty();state.fourfoldWins=1;state.fourfoldWeaponPending=25;
  const page=browser(JSON.stringify(state));const before=page.raw();
  assert.doesNotMatch(page.root.innerHTML,/data-command="claim-fourfold-weapon" data-value="Mage"/);assert.equal(page.raw(),before);
  page.click('select-fourfold-weapon','Mage');assert.equal(page.raw(),before);
  assert.match(page.root.innerHTML,/data-command="claim-fourfold-weapon" data-value="Mage"/);
  page.click('select-fourfold-weapon','Ranger');assert.equal(page.raw(),before);
  assert.equal((page.root.innerHTML.match(/data-command="claim-fourfold-weapon"/g)||[]).length,1);
  assert.doesNotMatch(page.root.innerHTML,/data-command="claim-fourfold-weapon" data-value="Mage"/);assert.equal(page.raw(),before);
  page.click('claim-fourfold-weapon','Ranger');assert.equal(page.state().bag.at(-1).name,'Fourfold Bow');
});

test('Stoneback map shows five stops and supports replay, current battle, and safe reload',()=>{
  const state=G.legacyCampaign('Rowan'); state.wins=2;
  const page=browser(JSON.stringify(state)); page.click('open-zone','stoneback-troll');
  assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5);
  assert.match(page.root.innerHTML,/data-stop="2" aria-current="step"/);
  assert.match(page.root.innerHTML,/data-command="repeat-battle" data-value="0"/);
  assert.match(page.root.innerHTML,/data-scene="mill"/);
  assert.equal(page.state().view.screen,'map');
  page.click('repeat-battle','0'); assert.equal(page.state().battle.replayStep,0);
});

 test('Cyclops map uses five stops, correct finale art, and preserves normal and elite gating and replay',()=>{
 const state=G.legacyCampaign('Rowan'); state.partyLevel=state.heroes[0].level=7; delete state.mission; state.missionResetWins=state.wins;
 const page=browser(JSON.stringify(state)); page.click('open-zone','cyclops-warlord');
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5);
 assert.match(page.root.innerHTML,/cyclops-atlas/); assert.match(page.root.innerHTML,/portrait-cyclops/);
 assert.match(page.root.innerHTML,/data-command="zone-mode" data-value="cyclops-warlord:elite"[^>]*disabled/);
 page.click('accept-mission','cyclops-warlord'); assert.equal(page.state().mission,'cyclops-warlord');
 assert.match(page.root.innerHTML,/data-stop="0" aria-current="step"/);
 const active=page.state(); active.wins+=2; const resumed=browser(JSON.stringify(active)); resumed.click('open-zone','cyclops-warlord');
 assert.match(resumed.root.innerHTML,/data-stop="2" aria-current="step"/); resumed.click('repeat-battle','0'); assert.equal(resumed.state().battle.replayStep,0);
 const unlocked=G.legacyCampaign('Rowan'); delete unlocked.mission; unlocked.partyLevel=unlocked.heroes[0].level=7; unlocked.regionalBossClears=['cyclops-warlord'];
 const elite=browser(JSON.stringify(unlocked)); elite.click('open-zone','cyclops-warlord'); elite.click('zone-mode','cyclops-warlord:elite'); elite.click('accept-mission',G.eliteCyclopsMission); assert.equal(elite.state().mission,G.eliteCyclopsMission); assert.match(elite.root.innerHTML,/cyclops-atlas elite-terrain/);
 });

 test('Ogre map uses five stops, correct finale art, and preserves normal and elite gating and replay',()=>{
 const state=G.legacyCampaign('Rowan'); state.partyLevel=state.heroes[0].level=12; delete state.mission; state.missionResetWins=state.wins;
 const page=browser(JSON.stringify(state)); page.click('open-zone','two-headed-ogre');
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5);
 assert.match(page.root.innerHTML,/ogre-atlas/); assert.match(page.root.innerHTML,/portrait-ogre/);
 assert.match(page.root.innerHTML,/data-command="zone-mode" data-value="two-headed-ogre:elite"[^>]*disabled/);
 page.click('accept-mission','two-headed-ogre'); assert.equal(page.state().mission,'two-headed-ogre');
 assert.match(page.root.innerHTML,/data-stop="0" aria-current="step"/);
 const active=page.state(); active.wins+=2; const resumed=browser(JSON.stringify(active)); resumed.click('open-zone','two-headed-ogre');
 assert.match(resumed.root.innerHTML,/data-stop="2" aria-current="step"/); resumed.click('repeat-battle','0'); assert.equal(resumed.state().battle.replayStep,0);
 const unlocked=G.legacyCampaign('Rowan'); delete unlocked.mission; unlocked.partyLevel=unlocked.heroes[0].level=12; unlocked.regionalBossClears=['two-headed-ogre'];
 const elite=browser(JSON.stringify(unlocked)); elite.click('open-zone','two-headed-ogre'); elite.click('zone-mode','two-headed-ogre:elite'); elite.click('accept-mission',G.eliteOgreMission); assert.equal(elite.state().mission,G.eliteOgreMission); assert.match(elite.root.innerHTML,/ogre-atlas elite-terrain/);
 });

 test('Vortex map uses five stops, correct finale art, and preserves normal and elite gating and replay',()=>{
 const state=G.legacyCampaign('Rowan'); state.partyLevel=state.heroes[0].level=17; delete state.mission; state.missionResetWins=state.wins;
 const page=browser(JSON.stringify(state)); page.click('open-zone','vortex-eye-beast');
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5);
 assert.match(page.root.innerHTML,/vortex-atlas/); assert.match(page.root.innerHTML,/portrait-vortex/);
 assert.match(page.root.innerHTML,/data-command="zone-mode" data-value="vortex-eye-beast:elite"[^>]*disabled/);
 page.click('accept-mission','vortex-eye-beast'); assert.equal(page.state().mission,'vortex-eye-beast');
 assert.match(page.root.innerHTML,/data-stop="0" aria-current="step"/);
 const active=page.state(); active.wins+=2; const resumed=browser(JSON.stringify(active)); resumed.click('open-zone','vortex-eye-beast');
 assert.match(resumed.root.innerHTML,/data-stop="2" aria-current="step"/); resumed.click('repeat-battle','0'); assert.equal(resumed.state().battle.replayStep,0);
 const unlocked=G.legacyCampaign('Rowan'); delete unlocked.mission; unlocked.partyLevel=unlocked.heroes[0].level=17; unlocked.regionalBossClears=['vortex-eye-beast'];
 const elite=browser(JSON.stringify(unlocked)); elite.click('open-zone','vortex-eye-beast'); elite.click('zone-mode','vortex-eye-beast:elite'); elite.click('accept-mission',G.eliteVortexMission); assert.equal(elite.state().mission,G.eliteVortexMission); assert.match(elite.root.innerHTML,/vortex-atlas elite-terrain/);
 });

test('Fourfold arena presents one battle stop with four bosses and preserves unlock and acceptance',()=>{
 const locked=browser(JSON.stringify(G.legacyCampaign('Rowan'))); locked.click('open-zone',G.fourfoldMission);
 assert.match(locked.root.innerHTML,/fourfold-atlas/); assert.equal((locked.root.innerHTML.match(/data-stop="/g)||[]).length,1);
 assert.equal((locked.root.innerHTML.match(/class="arena-boss"/g)||[]).length,4);
 assert.doesNotMatch(locked.root.innerHTML,/class="campaign-stop campaign-zone-stop arena-node"[^>]*>[\s]*<button/);
 const state=unlockedFourfold(fullParty()); delete state.mission; state.missionResetWins=state.wins;
 const page=browser(JSON.stringify(state)); page.click('open-zone',G.fourfoldMission); page.click('accept-mission',G.fourfoldMission);
 assert.equal(page.state().mission,G.fourfoldMission); assert.match(page.root.innerHTML,/data-stop="0" data-status="active"/);
 page.click('battle'); assert.equal(page.state().battle.enemies.filter(e=>e.boss).length,4);
});

 test('Foundry atlas retains five encounters, locked entry, active step and replay',()=>{
 const locked=browser(JSON.stringify(G.legacyCampaign('Rowan'))); locked.click('open-zone',G.foundryMission);
 assert.match(locked.root.innerHTML,/foundry-atlas/); assert.equal((locked.root.innerHTML.match(/data-stop="/g)||[]).length,5);
 assert.match(locked.root.innerHTML,/The Twin Crucibles/);
 const state=fullParty(); delete state.mission; state.foundryUnlocked=true; state.missionResetWins=state.wins;
 const page=browser(JSON.stringify(state)); page.click('open-zone',G.foundryMission); page.click('accept-mission',G.foundryMission);
 assert.equal(page.state().mission,G.foundryMission); assert.match(page.root.innerHTML,/data-stop="0" aria-current="step"/);
 const active=page.state(); active.wins+=2; const resumed=browser(JSON.stringify(active)); resumed.click('open-zone',G.foundryMission);
 assert.match(resumed.root.innerHTML,/data-stop="2" aria-current="step"/); resumed.click('repeat-battle','0'); assert.equal(resumed.state().battle.replayStep,0);
 });

test('Frostbound dragon uses nine embedded animation frames and a reduced-motion still',()=>{
 const rule=html.match(/\.frostbound-dragon\{[^\n]+/)[0];
 const b=Buffer.from(rule.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)[1],'base64');
 let frames=0; for(let i=12;i+8<=b.length;){const n=b.readUInt32LE(i+4); if(b.toString('ascii',i,i+4)==='ANMF') frames++; i+=8+n+(n%2);}
 assert.equal(frames,9); assert.doesNotMatch(rule,/animation:frostDragonWatch/); assert.match(html,/prefers-reduced-motion:reduce\)\{\.frostbound-dragon\{background-image:/);
});

test('Frostbound uses full-map artwork and a bottom-right dragon perch',()=>{
 assert.match(html,/\.frostbound-map-backdrop\{position:absolute;inset:0;width:100%;height:100%;[^\n]+background:url\("data:image\/webp;base64,/);
 assert.match(html,/\.frostbound-dragon-perch\{position:absolute;right:15%;bottom:1rem/);
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone',G.iceMission);
 assert.match(page.root.innerHTML,/class="frostbound-map-backdrop"/); assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5);
});

test('Overworld viewport shell is scoped to the home view and menu displays current release',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan')));
 assert.match(page.root.innerHTML,/class="emberwood-hub overworld-home"/);
 assert.match(html,/body:has\(\.overworld-home\)\{height:100dvh/);
 assert.match(html,/<div class="muted">v0\.246<\/div>/);
 assert.doesNotMatch(html,/<div class="muted">v0\.172<\/div>/);
 page.click('open-zone','stoneback-troll');
 assert.doesNotMatch(page.root.innerHTML,/overworld-home/);
 page.click('map'); assert.match(page.root.innerHTML,/overworld-home/);
});

 test('Immersive overworld keeps stable menu and all existing map controls',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan')));
 assert.match(html,/body:has\(\.overworld-home\)>\.game-header\{position:fixed/);
 assert.match(html,/\.overworld-home \.world-scroll\{grid-area:map;position:relative/);
 assert.match(page.root.innerHTML,/aria-label="Town shortcuts"/);
 assert.match(page.root.innerHTML,/aria-label="Party shortcuts"/);
 assert.equal((page.root.innerHTML.match(/class="campaign-stop campaign-zone-stop/g)||[]).length,7);
 page.click('open-zone','stoneback-troll'); page.click('map');
 assert.match(page.root.innerHTML,/overworld-home/);
 });

 test('Home layout groups portrait and resource controls and reserves dedicated map, town and footer grid areas',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan')));
 assert.match(page.root.innerHTML,/class="home-party-status">[\s\S]*?class="hub-party-shortcuts"[\s\S]*?class="home-resource-ribbon"/);
 assert.match(page.root.innerHTML,/class="home-footer"/);
 assert.match(page.root.innerHTML,/class="home-map-backdrop"/);
 assert.match(html,/grid-template-areas:'brand brand status' 'town map map' 'footer footer footer'/);
 assert.doesNotMatch(html,/\.overworld-home \.home-resource-ribbon\{position:absolute/);
 });

 test('Stoneback alone uses the full-viewport zone shell with five stops, existing controls and route mode',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone','stoneback-troll');
 assert.match(page.root.innerHTML,/stoneback-home/); assert.match(page.root.innerHTML,/stoneback-backdrop/); assert.match(page.root.innerHTML,/stoneback-footer/); assert.match(page.root.innerHTML,/home-party-status/); assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5); assert.match(page.root.innerHTML,/data-command="zone-mode"/);
 page.click('map'); assert.doesNotMatch(page.root.innerHTML,/stoneback-home/); page.click('open-zone','cyclops-warlord'); assert.doesNotMatch(page.root.innerHTML,/stoneback-home/);
 });

 test('Stoneback omits formation text but retains five encounter portraits and labels; Frostbound also omits formations',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone','stoneback-troll');
 assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5);
 assert.equal((page.root.innerHTML.match(/class="campaign-stop-label"/g)||[]).length,5);
 assert.match(page.root.innerHTML,/Forest Ruins I/);
 assert.match(page.root.innerHTML,/portrait-/);
 page.click('map'); page.click('open-zone',G.iceMission); assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/);
 });

 test('Cyclops shares the viewport shell with Stoneback and omits enemy lists while retaining all route controls',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone','cyclops-warlord');
 assert.match(page.root.innerHTML,/cyclops-home/); assert.match(page.root.innerHTML,/cyclops-zone-backdrop/); assert.match(page.root.innerHTML,/home-party-status/); assert.match(page.root.innerHTML,/stoneback-footer/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5); assert.equal((page.root.innerHTML.match(/class="campaign-stop-label"/g)||[]).length,5);
 assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/); assert.match(page.root.innerHTML,/Broken Causeway/); assert.match(page.root.innerHTML,/portrait-cyclops/); assert.match(page.root.innerHTML,/data-command="zone-mode"/);
 page.click('map'); assert.doesNotMatch(page.root.innerHTML,/cyclops-home/); page.click('open-zone','two-headed-ogre'); assert.doesNotMatch(page.root.innerHTML,/cyclops-home/);
 });

 test('Ogre shares the approved viewport shell and retains five encounter markers without formation labels',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone','two-headed-ogre');
 assert.match(page.root.innerHTML,/ogre-home/); assert.match(page.root.innerHTML,/ogre-zone-backdrop/); assert.match(page.root.innerHTML,/home-party-status/); assert.match(page.root.innerHTML,/stoneback-footer/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5); assert.equal((page.root.innerHTML.match(/class="campaign-stop-label"/g)||[]).length,5);
 assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/); assert.match(page.root.innerHTML,/Bone Pile/); assert.match(page.root.innerHTML,/portrait-ogre/); assert.match(page.root.innerHTML,/data-command="zone-mode"/);
 page.click('map'); assert.doesNotMatch(page.root.innerHTML,/ogre-home/); page.click('open-zone',G.iceMission); assert.doesNotMatch(page.root.innerHTML,/ogre-home/); assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/);
 });

 test('Vortex shares the approved viewport shell and retains five encounter markers without formation labels',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone','vortex-eye-beast');
 assert.match(page.root.innerHTML,/vortex-home/); assert.match(page.root.innerHTML,/vortex-zone-backdrop/); assert.match(page.root.innerHTML,/home-party-status/); assert.match(page.root.innerHTML,/stoneback-footer/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5); assert.equal((page.root.innerHTML.match(/class="campaign-stop-label"/g)||[]).length,5);
 assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/); assert.match(page.root.innerHTML,/Windmill Trail/); assert.match(page.root.innerHTML,/portrait-vortex/); assert.match(page.root.innerHTML,/data-command="zone-mode"/);
 page.click('map'); assert.doesNotMatch(page.root.innerHTML,/vortex-home/); page.click('open-zone',G.iceMission); assert.doesNotMatch(page.root.innerHTML,/vortex-home/); assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/);
 });

 test('Fourfold shares the viewport shell with exactly one arena stop and four informational bosses',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone',G.fourfoldMission);
 assert.match(page.root.innerHTML,/fourfold-home/); assert.match(page.root.innerHTML,/fourfold-zone-backdrop/); assert.match(page.root.innerHTML,/home-party-status/); assert.match(page.root.innerHTML,/stoneback-footer/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,1); assert.equal((page.root.innerHTML.match(/class="arena-boss"/g)||[]).length,4); assert.doesNotMatch(page.root.innerHTML,/data-command="zone-mode"|class="stoneback-formation"/);
 page.click('map'); assert.doesNotMatch(page.root.innerHTML,/fourfold-home/); page.click('open-zone',G.foundryMission); assert.doesNotMatch(page.root.innerHTML,/fourfold-home/);
 });
 test('Music defaults off on initial load, stays off on normal interaction, and remains manually available',()=>{
 assert.match(html,/<button id="music-toggle" type="button" aria-pressed="false">Music Off<\/button>/);
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan')),false,noCrit,true);
 assert.equal(page.musicToggle.textContent,'Music Off'); assert.equal(page.musicToggle['aria-pressed'],'false'); page.click('party'); assert.equal(page.players.length,0); page.toggleMusic(); assert.equal(page.players.length,1); assert.equal(page.musicToggle.textContent,'Music On'); page.toggleMusic(); assert.equal(page.players[0].paused,true);
 });

 test('Foundry shares the viewport shell with five clean encounter markers and its original single route',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone',G.foundryMission);
 assert.match(page.root.innerHTML,/foundry-home/); assert.match(page.root.innerHTML,/foundry-zone-backdrop/); assert.match(page.root.innerHTML,/home-party-status/); assert.match(page.root.innerHTML,/stoneback-footer/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5); assert.equal((page.root.innerHTML.match(/class="campaign-stop-label"/g)||[]).length,5);
 assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"|data-command="zone-mode"/); assert.match(page.root.innerHTML,/The Twin Crucibles/);
 page.click('map'); assert.doesNotMatch(page.root.innerHTML,/foundry-home/); page.click('open-zone',G.iceMission); assert.doesNotMatch(page.root.innerHTML,/foundry-home/); assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/);
 });

 test('Frostbound shares the viewport shell with five clean stops, full-bleed scenery and the original animated dragon',()=>{
 const page=browser(JSON.stringify(G.legacyCampaign('Rowan'))); page.click('open-zone',G.iceMission);
 assert.match(page.root.innerHTML,/frostbound-home/); assert.match(page.root.innerHTML,/class="frostbound-map-backdrop"/); assert.match(page.root.innerHTML,/class="frostbound-dragon-perch"/); assert.match(page.root.innerHTML,/home-party-status/); assert.match(page.root.innerHTML,/stoneback-footer/);
 assert.equal((page.root.innerHTML.match(/data-stop="/g)||[]).length,5); assert.equal((page.root.innerHTML.match(/class="campaign-stop-label"/g)||[]).length,5); assert.doesNotMatch(page.root.innerHTML,/class="stoneback-formation"/); assert.match(page.root.innerHTML,/data-command="zone-mode" data-value="frostbound-expedition:elite" aria-pressed="false" disabled/);
 assert.match(page.root.innerHTML,/Ice Dragon Lair/); page.click('map'); assert.doesNotMatch(page.root.innerHTML,/frostbound-home/);
 });

 test('Frostbound ambient dragon scales up behind the trail and markers without intercepting clicks',()=>{
 assert.match(html,/\.frostbound-home \.frostbound-dragon-perch\{position:absolute;left:47%;top:50%;right:auto;bottom:auto;width:min\(47cqw,125cqh\);min-width:0;max-width:none;aspect-ratio:478\/358;transform:translate\(-50%,-50%\);z-index:-1;pointer-events:none\}/);
 assert.match(html,/\.frostbound-atlas svg\{[^}]*z-index:0/); assert.match(html,/\.frostbound-atlas \.campaign-stop\{z-index:2\}/);
 assert.match(html,/\.frostbound-home \.frostbound-dragon-perch\{left:50%;width:min\(86cqw,125cqh\)\}/);
 });


test('Full-screen combat shell is scoped to battle and keeps controls, targets and log',()=>{
 const st=scenario('Warrior',4); st.battle.log.push('Battle begins'); const page=browser(JSON.stringify(st));
 assert.match(page.root.innerHTML,/class="battle-home"/); assert.match(html,/body:has\(\.battle-home\)\{height:100dvh/);
 assert.match(page.root.innerHTML,/class="battle-top"[\s\S]*turn-order[\s\S]*class="battlefield"/);
 assert.match(page.root.innerHTML,/data-combat-row="enemy"[\s\S]*data-combat-row="hero"[\s\S]*class="battle-controls"/);
 page.click('action','Attack'); assert.equal((page.root.innerHTML.match(/data-command="target"/g)||[]).length,4);
 assert.doesNotMatch(browser(JSON.stringify(G.legacyCampaign('Rowan'))).root.innerHTML,/class="battle-home"/);
});


test('Stable combat command center reserves all rows, slots and an empty log before any action',()=>{
 const st=scenario('Warrior',4); st.battle.log=[]; st.notice=''; const page=browser(JSON.stringify(st));
 assert.match(page.root.innerHTML,/<p class="battle-notice" role="status"><\/p>/);
 assert.match(page.root.innerHTML,/No actions recorded yet/);
 assert.equal(combatSlots(page).length,6);
 assert.match(html,/grid-template-rows:var\(--combat-top\) minmax\(0,1fr\) var\(--combat-log\)/);
 assert.match(html,/grid-template-rows:minmax\(0,1fr\) var\(--combat-dock\)/);
 assert.match(html,/\.battle-home \.combat-message:empty\{visibility:hidden\}/);
 page.click('action','Attack'); assert.equal(combatSlots(page).length,6);
 page.click('cancel'); assert.equal(combatSlots(page).length,6);
});


test('Enemy battle tiles have bounded artwork-first geometry, fixed HP footer and independent status badges',()=>{
 const page=browser(JSON.stringify(scenario('Ranger',4)));
 assert.match(page.root.innerHTML,/data-combat-row="enemy"/);
 assert.match(html,/--enemy-w:min\(260px,/);
 assert.match(html,/grid-template-rows:minmax\(0,1fr\) var\(--enemy-footer\)/);
 assert.match(html,/\[data-combat-row="enemy"\]>\.unit \.portrait\{background-size:cover/);
 assert.match(html,/class="enemy-chance">Charm · /);
 assert.match(html,/\.unit-summary \.enemy-chance\{position:absolute/);
 page.click('action','Attack'); assert.match(page.root.innerHTML,/data-command="target"/);
});

test('Battle started from Emberwood shortcuts returns to its actual campaign, including replay',()=>{
  for(const replay of [false,true]) {
    const st=G.legacyCampaign('Rowan'); st.wins=2;
    const page=browser(JSON.stringify(st));
    if(replay) {page.click('open-zone','stoneback-troll');page.click('repeat-battle','0');} else page.click('battle');
    const battle=page.state(); battle.battle.enemies.forEach(e=>e.hp=0); battle.battle.prepared=false;
    const loaded=browser(JSON.stringify(battle),false,noCrit); loaded.tick();
    assert.match(loaded.root.innerHTML,/stoneback-home/);assert.equal(loaded.state().wins,replay?2:3);
    loaded.click('map');assert.match(loaded.root.innerHTML,/overworld-home/);
  }
});

test('Victory resumes the correct zone after midbattle or loot reload for every normal and elite route',()=>{
  const routes=[['stoneback-troll','stoneback'],['cyclops-warlord','cyclops'],['two-headed-ogre','ogre'],['vortex-eye-beast','vortex'],[G.eliteTrollMission,'stoneback'],[G.eliteCyclopsMission,'cyclops'],[G.eliteOgreMission,'ogre'],[G.eliteVortexMission,'vortex'],[G.foundryMission,'foundry'],[G.iceMission,'frostbound']];
  for(const [mission,zone] of routes) for(const random of [noCrit,()=>.2]) {
    const st=fullParty();st.heroes.forEach(h=>{h.level=30;h.hp=G.totals(h).hp});st.mission=mission;st.wins=0;st.missionResetWins=0;
    assert.ok(G.start(st));st.battle.enemies.forEach(e=>e.hp=0);
    let page=browser(JSON.stringify(st),false,random);page.tick();
    assert.equal(page.state().lastReport.victory,true);assert.equal(page.state().wins,1);
    if(page.state().loot.length){page=browser(page.raw());while(page.state().loot.length)page.click('keep');}
    assert.match(page.root.innerHTML,new RegExp(zone+'-home'),mission);
    if(mission.startsWith('elite-'))assert.match(page.root.innerHTML,/Elite route/);
  }
});

test('Final reward claims and pending loot reload return to the completed campaign map',()=>{
  for(const [st,zone] of [[fourfoldParty(),'fourfold'],[foundryParty(false,4),'foundry'],[iceParty(),'frostbound']]){
    if(zone==='frostbound')st.wins=4;
    assert.ok(G.start(st));st.battle.enemies.forEach(e=>e.hp=0);
    let page=browser(JSON.stringify(st),false,()=>.05);page.tick();
    while(page.state().loot.length)page.click('keep');
    page=browser(page.raw());
    if(zone==='fourfold') {
      if(page.state().fourfoldWeaponPending){page.click('select-fourfold-weapon','Warrior');page.click('claim-fourfold-weapon','Warrior');}
      page.click('select-fourfold-piece','Head');page.click('claim-fourfold-piece','Head');
    } else if(zone==='foundry')page.click('claim-foundry-reward','seal');
    else page.click('claim-ice-reward','Warrior');
    assert.equal(page.state().mission,undefined);assert.match(page.root.innerHTML,new RegExp(zone+'-home'));
  }
});


test('Battle Loot has a viewport shell and independent stat details without removing decisions',()=>{
 const state=heroes('Rogue','Warrior');state.loot=[G.fourfoldWeapon('Rogue',10),G.fourfoldWeapon('Warrior',10)];
 const page=browser(JSON.stringify(state));
 assert.match(html,/body:has\(\.loot-hub\)\{height:100dvh/);
 assert.match(page.root.innerHTML,/class="loot-stat-detail"[\s\S]*?<table>/);
 assert.match(page.root.innerHTML,/2 drops to resolve/);
 page.click('keep');assert.match(page.root.innerHTML,/1 drop to resolve/);
 page.click('keep');assert.doesNotMatch(page.root.innerHTML,/class="loot-hub"/);
});


test('Loot equipment comparison selection is read-only and confirms exactly one Rogue hand',()=>{
 const st=heroes('Warrior','Rogue');st.heroes.forEach(h=>h.level=30);st.loot=[G.fourfoldWeapon('Rogue',30),item('Charm','charm',{hp:4})];
 const page=browser(JSON.stringify(st));const before=page.raw();page.click('compare-loot');
 assert.match(page.partyPreview.innerHTML,/loot-compare-shell/);assert.match(page.partyPreview.innerHTML,/aria-modal="true"/);
 assert.equal((page.partyPreview.innerHTML.match(/data-command="confirm-loot-recipient"/g)||[]).length,1);
 assert.match(page.partyPreview.innerHTML,/data-value="1:Off Hand"/);assert.doesNotMatch(page.partyPreview.innerHTML,/data-command="apply-party-gear"/);
 assert.equal(page.raw(),before);page.closePreview();assert.equal(page.raw(),before);
});


test('Party & Gear workbench preserves eight slots, visible bag stats, and read-only tab navigation',()=>{
 const st=heroes('Warrior','Paladin');st.bag=[item('Charm','charm',{hp:4})];const page=browser(JSON.stringify(st));page.click('party');
 assert.match(page.root.innerHTML,/class="party-workbench" data-party-tab="equipment"/);assert.equal((page.root.innerHTML.match(/data-gear-slot=/g)||[]).length,8);
 assert.match(page.root.innerHTML,/class="bag-item-caption"[\s\S]*?\+4 Max HP/);const before=page.raw();page.click('party-gear-tab','bags');assert.match(page.root.innerHTML,/data-party-tab="bags"/);assert.equal(page.raw(),before);page.click('party-gear-tab','equipment');assert.equal(page.raw(),before);
});


test('Seven Frostbound weapon and shield WebP assets retain their approved bytes and square contain layout',()=>{
 const expected={"warrior": "64060619dac5d83329504b1cb387c4e40bcd1f2bf86f9e8daaae99228b4be7a6", "paladin": "52cd470c4aaca0d93dc915f3d42fff0278ae9a0cd99c24e8ec780fc33be96937", "ranger": "e865cb1328c92fa869e9ec26321a0ffcd0d4a39d39fce1d7eb5d1625ed5b0192", "rogue": "7db0e23529168b3d50d9702e4e090362eac720e40a6e48c8e4042989390465f3", "mage": "83ca58c57b7654296be2f02ea38760265a4fc0aa82696355c5a51f6b71b44d07", "paladin-shield": "762ab8eb49e585e798b34c2dce36dc399f028d82688ebcfb229cb6d84d80fdf1", "sorcerer": "5001918b399b06735a81968cfa31dab8a8b2317a64160d5d9d24d63e4e62d9c4"};
 for(const [kind,hash] of Object.entries(expected)){const match=html.match(new RegExp('\\.ice-weapon-'+kind+'\\{background-image:url\\("data:image/webp;base64,([^" ]+)"\\)\\}'));assert.ok(match,kind);assert.equal(createHash('sha256').update(Buffer.from(match[1],'base64')).digest('hex'),hash);}
 assert.match(html,/\.ice-reward-art\{aspect-ratio:1;background:#222 center\/contain no-repeat/);
 assert.match(html,/\.gear-preview-art>\.ice-gear-art\{[^}]*background-size:contain/);
});


test('Item card hover retains dark surface and does not override rarity or selected outlines',()=>{
 assert.match(html,/button\.bag-tile:hover:not\(:disabled\)\{background:#1d2820\}/);
 assert.match(html,/\.gear-slot button\.gear-inspect:hover:not\(:disabled\)\{background:transparent\}/);
 assert.match(html,/\.party-workbench button\.bag-tile:hover:not\(:disabled\)\{background:#14221c\}/);
 assert.match(html,/\.party-workbench button\.gear-inspect:hover:not\(:disabled\)\{background:#1a2a21d9\}/);
 assert.match(html,/button:is\(\.bag-tile,\.gear-inspect\):hover:not\(:disabled\):not\(:focus-visible\):not\(\[aria-pressed="true"\]\)\{outline:1px solid #a9b9ac/);
});


test('Merchant viewport workbench retains provisions, visible bag stats, prices and read-only tab selection',()=>{
 const st=heroes('Warrior','Paladin');st.bag=[item('Charm','charm',{hp:4})];const page=browser(JSON.stringify(st));page.click('merchant');
 assert.match(page.root.innerHTML,/class="merchant-workbench" data-merchant-tab="provisions"/);assert.match(page.root.innerHTML,/data-command="buy-potion"/);assert.match(page.root.innerHTML,/class="bag-item-caption"[\s\S]*?\+4 Max HP/);assert.match(page.root.innerHTML,/class="merchant-price"/);const before=page.raw();page.click('merchant-tab','gear');assert.match(page.root.innerHTML,/data-merchant-tab="gear"/);assert.equal(page.raw(),before);page.click('merchant-tab','provisions');assert.equal(page.raw(),before);
});


test('Inn recovery hall shows active hero HP, fixed rest service and unchanged cost',()=>{
 const st=heroes('Warrior','Mage');st.gold=10;st.heroes[0].hp=0;st.heroes[1].hp=1;const page=browser(JSON.stringify(st));page.click('inn');
 assert.match(page.root.innerHTML,/class="inn-workbench"/);assert.match(page.root.innerHTML,/2 active heroes · 2 need healing/);assert.match(page.root.innerHTML,/Downed · recover/);assert.equal((page.root.innerHTML.match(/class="inn-hero"/g)||[]).length,2);
 page.click('rest');assert.equal(page.state().gold,5);assert.match(page.root.innerHTML,/2 active heroes · 0 need healing/);assert.equal((page.root.innerHTML.match(/Fully rested/g)||[]).length,2);assert.match(page.root.innerHTML,/The party rests and recovers all HP/);
});


test('Animal Stall full-viewport hall retains assignment, capacity and all existing pet actions',()=>{
 const st=heroes('Ranger');st.heroes[0].animals=[{species:'Thornwolf',level:2,xp:3,hp:25},{species:'Frost Wolf',level:3,xp:5,hp:30}];st.heroes[0].activeAnimal=0;const page=browser(JSON.stringify(st));page.click('stall');
 assert.match(page.root.innerHTML,/class="stall-workbench"/);assert.match(page.root.innerHTML,/1 handler · 2 animals housed/);assert.match(page.root.innerHTML,/2 \/ 3 spaces used · Active Ranger/);assert.match(page.root.innerHTML,/Ready to accompany the active party/);assert.match(page.root.innerHTML,/data-selected-pet/);page.click('bring-animal','0:1');assert.equal(page.state().heroes[0].activeAnimal,1);page.click('house-animal','0:1');assert.equal(page.state().heroes[0].activeAnimal,undefined);assert.match(page.root.innerHTML,/No deployable battle pet/);
});


test('Reserve Roster full-screen selection previews changes without mutating the party',()=>{
 const st=fullParty();const page=browser(JSON.stringify(st));page.click('party');page.click('roster');
 assert.match(page.root.innerHTML,/class="roster-workbench"/);assert.match(page.root.innerHTML,/class="panel roster-dock"/);
 page.click('roster-pick-active','1');page.click('roster-pick-reserve','1');assert.match(page.root.innerHTML,/Sorcerer joins at level 1/);assert.equal(page.state().heroes[1].kind,'Paladin');
 page.click('confirm-roster-swap');assert.equal(page.state().heroes[1].kind,'Sorcerer');assert.match(page.root.innerHTML,/Party & Gear/);
});

test('Frostbound two-handed rewards equal two Frostwind daggers at every representative level',()=>{
 for(const level of [1,20,28,50,100]){
  const state=heroes('Warrior','Ranger','Mage','Rogue');state.heroes.forEach(h=>h.level=level);
  const choices=G.iceRewardChoices(state), dagger=choices.find(c=>c.kind==='Rogue').item;
  assert.equal(dagger.name,'Frostwind Dagger');assert.equal(dagger.type,'one-handed');
  const rogue=state.heroes[3];assert.ok(G.equip(state,rogue,dagger));assert.ok(G.equip(state,rogue,plain(dagger),'Off Hand'));
  for(const [i,kind] of ['Warrior','Ranger','Mage'].entries()){
   const h=state.heroes[i], weapon=choices.find(c=>c.kind===kind).item;
   assert.equal(weapon.type,'two-handed');assert.deepEqual(plain(weapon.stats),{power:2*dagger.stats.power,crit:2*dagger.stats.crit});
   assert.ok(G.equip(state,h,weapon));assert.equal(h.gear['Off Hand'],undefined);assert.equal(G.totals(h).power,G.totals(rogue).power);assert.equal(G.totals(h).crit,G.totals(rogue).crit);
   h.level++;rogue.level++;assert.equal(G.totals(h).power,G.totals(rogue).power);rogue.level--;
  }
 }
});

test('Two complete Frostbound runs award one completion dagger and repeatable boss loot',()=>{
 const state=heroes('Rogue','Paladin','Warrior','Mage');state.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});state.foundryUnlocked=true;
 for(let run=0;run<2;run++){
  assert.ok(G.acceptMission(state,G.iceMission));
  for(let step=0;step<5;step++){
   G.start(state);assert.ok(state.battle);state.battle.enemies.forEach(e=>e.hp=0);G.advance(state,step===4&&run===1?rolls(.9,.2,0,.01,0):()=>.99);
   assert.equal(state.iceRewardPending,step===4&&run===0?true:undefined);
   if(step===4){assert.equal(G.claimIceReward(state,'Rogue'),false);if(run===0)resolveGuaranteedRare(state);else{assert.deepEqual(plain(state.loot.map(i=>i.rarity)),['Rare','Epic']);assert.equal(state.loot[1].scalableClass,undefined);assert.equal(state.loot[1].name,'Eternal Frostbound Weapon');assert.equal(state.loot[1].type,'adaptive');assert.ok(G.validScalableEpic(state.loot[1]));state.bag.push(...state.loot.splice(0));G.completeMission(state);}}
  }
  assert.equal(G.claimIceReward(state,'Rogue'),run===0);assert.equal(G.claimIceReward(state,'Rogue'),false);
  assert.equal(state.bag.filter(i=>i.name==='Frostwind Dagger').length,1);
 }
 const rogue=state.heroes[0], daggers=state.bag.filter(i=>i.name==='Frostwind Dagger');
 assert.ok(G.equip(state,rogue,daggers[0],'Main Hand'));const repeat=state.bag.find(i=>i.scalableEpic===G.iceMission);assert.ok(repeat);assert.ok(G.equip(state,rogue,repeat,'Off Hand'));assert.notEqual(rogue.gear['Main Hand'],rogue.gear['Off Hand']);
});

test('Frostbound Oak Shield is a separate class-locked off-hand reward, scales and survives save import',async()=>{
 const st=iceParty();st.wins=5;st.iceRewardPending=true;const paladin=st.heroes[1];
 const mace=G.iceRewardChoices(st).find(c=>c.kind==='Paladin').item;const shield=G.iceRewardChoices(st).find(c=>c.kind==='PaladinShield').item;
 assert.equal(shield.name,'Frostbound Oak Shield');assert.equal(shield.slot,'Off Hand');assert.equal(shield.type,'shield');assert.equal(shield.rarity,'Epic');assert.deepEqual(plain(shield.stats),{defense:34});
 assert.ok(G.restriction(st.heroes[0],shield));assert.ok(G.restriction(paladin,shield,'Main Hand'));
 const page=browser(JSON.stringify(st));assert.match(page.root.innerHTML,/ice-weapon-paladin-shield/);assert.match(page.root.innerHTML,/Claim Paladin shield/);
 page.click('claim-ice-reward','PaladinShield');const after=page.state();assert.equal(after.mission,undefined);assert.equal(after.bag.filter(i=>i.iceClass==='Paladin').length,1);assert.deepEqual(after.bag.at(-1),plain(shield));
 assert.ok(G.equip(after,after.heroes[1],mace));assert.ok(G.equip(after,after.heroes[1],after.bag.pop()));assert.equal(after.heroes[1].gear['Main Hand'].name,mace.name);
 after.heroes[1].level=28;assert.deepEqual(plain(G.itemStats(shield,after.heroes[1])),{defense:46});
 const saved=browser(JSON.stringify(after));saved.openGame();saved.gameClick('export');await saved.chooseSave(saved.downloads[0].payload);saved.gameClick('switch');assert.equal(saved.state().heroes[1].gear['Off Hand'].name,shield.name);
 saved.click('party','1');saved.click('inspect-gear','Off Hand');assert.match(saved.gearItemPreview().innerHTML,/ice-weapon-paladin-shield/);
});

test('Frostbound Bulwark Blade and Shield give the Warrior a tanking pair: class-locked, threat and taunt baked, scales and survives save import',async()=>{
 const st=iceParty();st.wins=5;st.iceRewardPending=true;const warrior=st.heroes[0];
 const blade=G.iceRewardChoices(st).find(c=>c.kind==='WarriorBlade').item;const shield=G.iceRewardChoices(st).find(c=>c.kind==='WarriorShield').item;
 assert.equal(blade.name,'Frostbound Bulwark Blade');assert.equal(blade.slot,'Main Hand');assert.equal(blade.type,'one-handed');assert.equal(blade.rarity,'Epic');assert.deepEqual(plain(blade.stats),{power:35,crit:5});assert.deepEqual(plain(blade.roleStats),{threatBonus:9,tauntBonus:16});
 assert.equal(shield.name,'Frostbound Bulwark Shield');assert.equal(shield.slot,'Off Hand');assert.equal(shield.type,'shield');assert.equal(shield.rarity,'Epic');assert.deepEqual(plain(shield.stats),{defense:34});assert.deepEqual(plain(shield.roleStats),{threatBonus:9,tauntBonus:16});
 assert.ok(G.restriction(st.heroes[1],blade));assert.ok(G.restriction(st.heroes[1],shield));assert.ok(G.restriction(warrior,shield,'Main Hand'));
 const page=browser(JSON.stringify(st));assert.match(page.root.innerHTML,/ice-weapon-warrior-blade/);assert.match(page.root.innerHTML,/ice-weapon-warrior-shield/);assert.match(page.root.innerHTML,/Claim Warrior blade/);assert.match(page.root.innerHTML,/Claim Warrior shield/);
 page.click('claim-ice-reward','WarriorBlade');const after=page.state();assert.equal(after.bag.filter(i=>i.name==='Frostbound Bulwark Blade').length,1);
 assert.ok(G.equip(after,after.heroes[0],after.bag.pop()));assert.ok(G.equip(after,after.heroes[0],plain(shield)));
 after.heroes[0].level=28;assert.deepEqual(plain(G.itemStats(blade,after.heroes[0])),{power:48,crit:5});assert.deepEqual(plain(G.itemStats(shield,after.heroes[0])),{defense:46});
 const saved=browser(JSON.stringify(after));saved.openGame();saved.gameClick('export');await saved.chooseSave(saved.downloads[0].payload);saved.gameClick('switch');assert.equal(saved.state().heroes[0].gear['Main Hand'].name,blade.name);assert.equal(saved.state().heroes[0].gear['Off Hand'].name,shield.name);
 saved.click('party','0');saved.click('inspect-gear','Main Hand');assert.match(saved.gearItemPreview().innerHTML,/ice-weapon-warrior-blade/);
 saved.click('inspect-gear','Off Hand');assert.match(saved.gearItemPreview().innerHTML,/ice-weapon-warrior-shield/);
});

test('Frostbound reward picker shows the Cleric staff art and the Adult Ice Dragon has a portrait entry',()=>{
 const st=heroes('Warrior','Cleric','Rogue','Sorcerer');for(const h of st.heroes){h.level=20;h.hp=G.totals(h).hp;}st.foundryUnlocked=true;assert.equal(G.acceptMission(st,G.iceMission),true);st.iceRewardPending=true;
 const page=browser(JSON.stringify(st));assert.match(page.root.innerHTML,/ice-weapon-mage/);assert.ok(!page.root.innerHTML.includes('ice-weapon-cleric'));
 assert.ok(html.includes("'Adult Ice Dragon':'ice-dragon'"));
});

test('Legacy Frostwind names and Frostbound two-hand stats migrate across equipped hands, bags, reserve and pending loot without duplication',()=>{
 const st=heroes('Rogue','Warrior');st.heroes.forEach(h=>h.level=28);const choices=G.iceRewardChoices(st);const dagger=plain(choices.find(c=>c.kind==='Rogue').item), sword=plain(choices.find(c=>c.kind==='Warrior').item);
 const oldD=()=>({...plain(dagger),name:'Twin Frostwind Daggers'});const oldS=()=>({...plain(sword),stats:{power:50,crit:5}});
 st.heroes[0].gear={'Main Hand':oldD(),'Off Hand':oldD()};st.heroes[0].personalBag=[oldD()];st.heroes[1].gear={'Main Hand':oldS()};st.bag=[oldD(),oldS()];st.loot=[oldD(),oldS()];st.reserves=[heroes('Rogue').heroes[0]];st.reserves[0].gear={'Main Hand':oldD()};st.reserves[0].personalBag=[oldD()];
 const before=plain(st);G.cleanLegacyCampaign(st);const once=plain(st);assert.equal(JSON.stringify(once).includes('Twin Frostwind Daggers'),false);assert.equal(st.bag.length,before.bag.length);assert.equal(st.loot.length,before.loot.length);assert.deepEqual(plain(st.heroes[0].gear['Off Hand'].stats),dagger.stats);assert.deepEqual(plain(st.heroes[1].gear['Main Hand'].stats),{power:96,crit:10});assert.deepEqual(plain(st.loot[1].stats),{power:96,crit:10});assert.equal(st.reserves[0].personalBag[0].name,'Frostwind Dagger');G.cleanLegacyCampaign(st);assert.deepEqual(plain(st),once);
 const page=browser(JSON.stringify(before));assert.match(page.root.innerHTML,/Frostwind Dagger/);page.click('keep');assert.equal(page.state().heroes[0].gear['Off Hand'].name,'Frostwind Dagger');assert.equal(page.state().bag[1].stats.power,96);
});

test('Ordinary and Foundry generic weapons equal two matching one-handed rolls at every rarity and representative level',()=>{
 for(const level of [1,2,7,15,25,28,50,100]) for(const rarityRoll of [0,.55,.82,.94,.99]) for(const affix of [0,.9]) {
  const make=type=>G.drop(level,rolls(0,0,rarityRoll,type,...(rarityRoll>=.94?[affix]:[])));
  const one=make(0),two=make(.9),raw=plain(two.stats);
  const expected=Object.fromEntries(Object.entries(G.itemStats(one)).map(([k,v])=>[k,v*2]));
  assert.deepEqual(plain(G.itemStats(two)),expected);
  assert.deepEqual(plain(two.stats),raw);assert.deepEqual(plain(G.itemStats(two)),expected);
  assert.equal(two.value,one.value);
 }
});

test('All regional Normal and Elite greatblades double every matching one-slot stat including regional and rarity affixes',()=>{
 const eliteIds=[G.eliteTrollMission,G.eliteCyclopsMission,G.eliteOgreMission,G.eliteVortexMission];
 for(const [index,region] of Object.keys(G.regions).entries()) for(const elite of [undefined,eliteIds[index]]) for(const rarityRoll of [0,.55,.82,.94,.99]) for(const affix of [0,.9]) {
  const make=type=>G.drop(20,rolls(0,0,rarityRoll,type,...(rarityRoll>=.94?[affix]:[])),region,false,elite);
  const one=make(0),two=make(.9);
  assert.deepEqual(plain(G.itemStats(two)),Object.fromEntries(Object.entries(G.itemStats(one)).map(([k,v])=>[k,v*2])));
  assert.equal(two.powerLevel,undefined);assert.equal(two.value,one.value);
 }
});

test('First clear Stoneback class bows and staffs double matched dagger stats at Rare, Epic and Legendary',()=>{
 for(const rarity of [.2,.9,.99]) for(const affix of [0,.9]) {
  const get=kind=>{const state=heroes(kind);assert.ok(G.acceptMission(state));state.wins=4;G.start(state);state.battle.enemies.forEach(e=>e.hp=0);G.advance(state,rolls(.99,.8,.99,.99,rarity,...(rarity>=.8?[affix]:[])));assert.equal(state.loot[0].rarity,'Rare');return state.loot[1];};
  const dagger=get('Rogue');const expected=Object.fromEntries(Object.entries(G.itemStats(dagger)).map(([k,v])=>[k,v*2]));
  for(const kind of ['Mage','Ranger']) {const weapon=get(kind);assert.equal(weapon.type,'two-handed');assert.deepEqual(plain(G.itemStats(weapon)),expected);assert.equal(weapon.value,dagger.value);}
  for(const kind of ['Warrior','Paladin','Sorcerer']){const expectedOne=plain(G.itemStats(dagger));if(kind==='Warrior'&&rarity>=.8&&rarity<.98){delete expectedOne.speed;delete expectedOne.crit;expectedOne.defense=1;}assert.deepEqual(plain(G.itemStats(get(kind))),expectedOne);}
 }
});

test('Fourfold two-handed weapons match two daggers at the same wearer level and preserve XP units',()=>{
 for(const level of [20,21,25,28,50,100]){
  const rogue=heroes('Rogue').heroes[0];rogue.level=level;const dagger=G.fourfoldWeapon('Rogue',20);const expected=2*G.itemStats(dagger,rogue).power;
  for(const kind of ['Warrior','Mage','Ranger']){const hero=heroes(kind).heroes[0];hero.level=level;const weapon=G.fourfoldWeapon(kind,20);assert.equal(G.itemStats(weapon,hero).power,expected);assert.equal(G.xpUnits(weapon),2);assert.ok(G.equip({bag:[]},hero,weapon));assert.equal(G.totals(hero).power,expected);}
 }
});

test('Legacy non-Frostbound weapons keep their saved rolls and receive slot-balanced stats on reload, export and import',async()=>{
 const state=heroes('Warrior','Mage');state.heroes.forEach(h=>h.level=28);
 const old={name:'Emberwood Greatblade',slot:'Main Hand',type:'two-handed',rarity:'Epic',powerLevel:10,value:14,stats:{power:21,crit:5}};
 const oldRegion={name:'Cyclops Greatblade',slot:'Main Hand',type:'two-handed',rarity:'Rare',region:'cyclops-warlord',value:18,stats:{power:5,crit:3}};
 state.heroes[0].gear={'Main Hand':plain(old)};state.heroes[0].personalBag=[plain(oldRegion)];state.bag=[plain(old),plain(oldRegion)];state.loot=[plain(old)];
 state.reserves=['Ranger','Paladin','Rogue','Sorcerer'].map(kind=>heroes(kind).heroes[0]);state.reserves[0].gear={'Main Hand':plain(oldRegion)};state.reserves[0].personalBag=[plain(old)];
 const page=browser(JSON.stringify(state));const loaded=page.state();assert.deepEqual(loaded.heroes[0].gear['Main Hand'].stats,old.stats);assert.equal(G.totals(loaded.heroes[0]).power,38);assert.equal(G.totals(loaded.reserves[0]).power,10);
 for(const entry of [loaded.bag[0],loaded.loot[0],loaded.reserves[0].personalBag[0]])assert.deepEqual(plain(G.itemStats(entry)),{power:38,crit:10});
 assert.deepEqual(plain(G.itemStats(loaded.heroes[0].personalBag[0])),{power:10,crit:6});
 assert.match(page.root.innerHTML,/Weapon power<\/th><td>38<\/td><td>38<\/td>/);const file=downloadFrom(page);const restored=browser();restored.openGame();await restored.chooseSave(file.payload);const again=restored.state();assert.deepEqual(again.bag,loaded.bag);assert.deepEqual(plain(G.itemStats(again.bag[0])),{power:38,crit:10});
});

// v0.219 shared party progression; original create() remains a legacy fixture constructor.
function sharedFixture(active=['Warrior','Paladin'],reserve=['Ranger'],level=1,xp=0){
 const s=heroes(...active);s.partyLevel=level;s.partyXp=xp;
 s.reserves=reserve.map(kind=>heroes(kind).heroes[0]);
 // Use a legitimate recruited roster, preserving the previous recruitment rules.
 s.recruitment=active.length+reserve.length-1;
 for(const h of [...s.heroes,...s.reserves]){h.level=level;h.xp=xp;h.hp=G.totals(h).hp;}
 return s;
}
function sharedWin(s){G.start(s);s.battle.enemies.forEach(e=>e.hp=0);G.advance(s,()=>.99);}
test('New Game starts at one authoritative shared level and zero XP, with a full starting roster',()=>{
 const page=browser();page.click('create');const s=page.state();assert.equal(s.partyLevel,1);assert.equal(s.partyXp,0);assert.ok(G.validPartyProgress(s));assert.equal(s.heroes.length,4);assert.equal(s.reserves.length,3);assert.match(page.root.innerHTML,/PARTY LV 1 · 0\/20 XP/);
});
test('Shared victory credits the same single XP award regardless of active party size',()=>{
 for(const kinds of [['Warrior'],['Warrior','Paladin'],['Warrior','Paladin','Ranger','Mage']]){
  const s=sharedFixture(kinds,[]);G.start(s);s.battle.enemies=[{name:'Target',hp:0,maxHp:10,attack:1,defense:0,speed:1,boss:false}];G.advance(s,()=>.99);
  assert.equal(s.partyXp,5);assert.equal(s.partyLevel,1);assert.ok(s.heroes.every(h=>h.xp===5));assert.match(s.notice,/\+5 XP for the party/);
 }
});
test('Shared XP carries across multiple levels and all permanent heroes keep class stats and gear',()=>{
 const s=sharedFixture();s.heroes[0].hp=5;s.reserves[0].hp=7;const gear=plain(s.reserves[0].gear);const before=G.totals(s.reserves[0]).hp;
 assert.ok(G.awardPartyXp(s,67));assert.equal(s.partyLevel,3);assert.equal(s.partyXp,7);assert.ok(G.validPartyProgress(s));assert.equal(s.heroes[0].hp,G.totals(s.heroes[0]).hp);assert.equal(s.reserves[0].hp,7+G.totals(s.reserves[0]).hp-before);assert.deepEqual(plain(s.reserves[0].gear),gear);
});
test('Shared reserve swaps, benches and brings do not change party XP, level, gear or HP',()=>{
 const s=sharedFixture(['Warrior','Paladin'],['Ranger'],7,11);const h=s.reserves[0];h.hp=3;const before=plain(h);const plan=G.planRosterChange(s,'swap',1,0);assert.equal(plan.before,7);assert.equal(plan.after,7);assert.ok(G.swapRoster(s,1,0));assert.deepEqual(plain(s.heroes[1]),before);assert.ok(G.changeRoster(s,'bench',1,0));assert.ok(G.changeRoster(s,'bring',0,1));assert.equal(s.partyLevel,7);assert.equal(s.partyXp,11);assert.ok(G.validPartyProgress(s));
});
test('Shared downed reserve remains downed while active victory recovery is retained',()=>{
 const s=sharedFixture();s.reserves[0].hp=0;s.heroes[1].hp=0;G.awardPartyXp(s,5);assert.equal(s.heroes[1].hp,1);G.awardPartyXp(s,15);assert.equal(s.reserves[0].hp,0);assert.equal(s.heroes[1].hp,G.totals(s.heroes[1]).hp);
});
test('Shared party XP excludes independent pet XP from the party pool',()=>{
 const s=sharedFixture(['Warrior','Paladin','Ranger'],[],3,17);const ranger=s.heroes[2];ranger.animals=[{species:'Thornwolf',level:1,xp:2,hp:30}];ranger.activeAnimal=0;
 G.start(s);assert.ok(s.battle.companion);s.battle.enemies=[{name:'Target',hp:0,maxHp:10,attack:1,defense:0,speed:1,boss:false}];G.advance(s,()=>.99);assert.equal(s.partyLevel,3);assert.equal(s.partyXp,22);assert.equal(ranger.animals[0].level,1);assert.equal(ranger.animals[0].xp,7);assert.ok(G.validPartyProgress(s));
});
test('Shared defeat does not award experience',()=>{
 const s=sharedFixture();G.start(s);s.heroes.forEach(h=>h.hp=0);G.advance(s,()=>.99);assert.equal(s.partyLevel,1);assert.equal(s.partyXp,0);assert.ok(G.validPartyProgress(s));
});
test('Shared progression unlocks gear and regional eligibility at the same level for active and reserve',()=>{
 const s=sharedFixture(['Warrior','Paladin'],['Ranger'],6,119);G.awardPartyXp(s,1);assert.equal(G.regionalLevel(s),7);assert.ok(G.regionalEligible(s,'cyclops-warlord'));const item={name:'Test',slot:'Body',type:'armor',minLevel:7,stats:{hp:1}};assert.equal(G.restriction(s.reserves[0],item),'');assert.equal(G.restriction(s.heroes[0],item),'');
});
test('Shared progression survives current-version autosave and explicit export/import; invalid mirrors rejected',async()=>{
 const s=sharedFixture(['Warrior','Paladin'],['Ranger'],4,12);const p=browser(JSON.stringify(s));assert.equal(p.state().partyXp,12);assert.match(p.root.innerHTML,/PARTY LV 4 · 12\/80 XP/);p.click('party');assert.match(p.root.innerHTML,/Party level 4/);assert.match(p.root.innerHTML,/Party XP toward next level/);p.click('roster');assert.match(p.root.innerHTML,/Shared party level <strong>4<\/strong> · No level penalty/);
 const backup=downloadFrom(p);const q=browser();q.openGame();await q.chooseSave(backup.payload);assert.equal(q.state().partyLevel,4);assert.ok(G.validPartyProgress(q.state()));const broken=plain(s);broken.reserves[0].xp=0;assert.equal(G.validPartyProgress(broken),false);assert.match(browser(JSON.stringify(broken)).root.innerHTML,/could not read the local save/);
});
test('Fourfold XP is deferred only in shared campaigns; standard party reward is not multiplied',()=>{
 const s=sharedFixture(['Warrior'],[],20,0);s.heroes[0].gear['Main Hand']=G.fourfoldWeapon('Warrior',20);G.start(s);s.battle.enemies=[{name:'Target',hp:0,maxHp:10,attack:1,defense:0,speed:1,boss:false}];G.advance(s,()=>.99);assert.equal(s.partyXp,5);assert.equal(s.heroes[0].xp,5);
});
test('Shared victory updates reserve XP once and a dominated ally retains its independent progression',()=>{
 const s=sharedFixture(['Warrior','Paladin','Ranger','Sorcerer'],['Mage','Rogue'],3,57);
 const sorcerer=s.heroes[3];sorcerer.dominatedAlly={name:'Goblin Brute',level:1,xp:18,hp:30};
 G.start(s);assert.ok(s.battle.dominated);s.battle.enemies=[{name:'Target',hp:0,maxHp:10,attack:1,defense:0,speed:1,boss:false}];G.advance(s,()=>.99);
 assert.equal(s.partyLevel,4);assert.equal(s.partyXp,2);assert.ok(G.validPartyProgress(s));assert.ok(s.reserves.every(h=>h.level===4&&h.xp===2));assert.equal(sorcerer.dominatedAlly.level,2);assert.equal(sorcerer.dominatedAlly.xp,3);
});

 test('All 35 four-of-seven lineups',()=>{let kinds=Object.keys(G.classes),n=0;for(let i=0;i<7;i++)for(let j=i+1;j<7;j++)for(let k=j+1;k<7;k++){let s=G.newCampaign('Rowan',kinds.filter((_,a)=>![i,j,k].includes(a)));assert.equal(s.heroes.length,4);assert.equal(s.reserves.length,3);assert.equal(new Set([...s.heroes,...s.reserves].map(h=>h.kind)).size,7);assert.ok(G.validPartyProgress(s));n++;}assert.equal(n,35);for(let bad of [[],['Warrior','Warrior','Mage','Rogue'],['Warrior','Mage','Rogue','Unknown']])assert.throws(()=>G.newCampaign('Rowan',bad));});
 test('New full roster has no recruitment helpers in any original finale and remains four active',()=>{const s=G.newCampaign('Rowan');for(const id of ['stoneback-troll','cyclops-warlord','two-headed-ogre','vortex-eye-beast',G.foundryMission]){s.mission=id;assert.equal(G.campaignHelperKind(s),undefined);}assert.equal(G.planRosterChange(s,'bench',0,0),null);assert.equal(G.planRosterChange(s,'bring',0,0),null);assert.ok(G.swapRoster(s,0,0));assert.equal(s.heroes.length,4);assert.ok(G.validPartyProgress(s));});
 test('Starting class UI selects alternate party and requires four',()=>{const p=browser();p.click('pick-starting-class','Warrior');p.click('create');assert.equal(p.raw(),undefined);p.click('pick-starting-class','Rogue');p.click('create');const s=p.state();assert.ok(s.fullRoster);assert.deepEqual(s.heroes.map(h=>h.kind),['Paladin','Ranger','Mage','Rogue']);assert.ok(s.reserves.some(h=>h.kind==='Warrior'));});
 test('Full roster levels reserves, wins first encounter without recruitment, and imports current save',async()=>{const s=G.newCampaign('Rowan');G.start(s);s.battle.enemies.forEach(e=>e.hp=0);G.advance(s,()=>.99);assert.ok(G.validPartyProgress(s));assert.equal(s.heroes.length,4);assert.equal(s.reserves.length,3);assert.ok(s.partyLevel>1 || s.partyXp>0);const p=browser(JSON.stringify(s));const file=downloadFrom(p);const q=browser();q.openGame();await q.chooseSave(file.payload);assert.ok(q.state().fullRoster);assert.deepEqual(q.state().reserves,plain(s.reserves));});

 test('Class profile matches starter budgets and level growth',()=>{let s=G.newCampaign('Rowan');for(let h of [...s.heroes,...s.reserves])for(let l=1;l<=50;l++){h.level=l;let [hp,atk,def,growth]=G.classProfile(h),t=G.totals(h);assert.equal(t.hp,Math.round(hp*(1+.11*(l-1))));assert.equal(t.attack+t.power,atk+2*(l-1));assert.equal(t.defense,def+Math.floor((l-1)*growth));}});
 test('Shield switch changes profile without healing',()=>{let s=G.newCampaign('Rowan'),h=s.heroes[0];assert.equal(h.hp,250);assert.ok(G.equip(s,h,{name:'Greatsword',slot:'Main Hand',type:'two-handed',stats:{power:4}}));assert.equal(G.totals(h).hp,175);assert.equal(h.hp,175);assert.ok(G.equip(s,h,{name:'Bark Shield',slot:'Off Hand',type:'shield',stats:{defense:0}}));assert.equal(G.totals(h).hp,250);assert.equal(h.hp,175);});
 test('Cleric Heal uses Lab starter amount and old cooldown',()=>{let s=G.newCampaign('Rowan',['Warrior','Cleric','Rogue','Sorcerer']);G.start(s);s.battle.queue=[{side:'hero',index:1,speed:5}];s.battle.cursor=0;s.battle.prepared=true;s.heroes[0].hp=100;G.act(s,'Heal',[0],noCrit);assert.equal(s.heroes[0].hp,156);assert.equal(s.battle.ready[1],s.battle.round+3);});
 test('Cleric gear restrictions and reward mappings',()=>{let s=heroes('Cleric'),h=s.heroes[0];assert.ok(G.restriction(h,{slot:'Off Hand',type:'shield'}));assert.ok(G.restriction(h,{slot:'Body',type:'heavy'}));assert.ok(G.fourfoldWeapon('Cleric',25));assert.equal(G.iceRewardChoices(s)[0].item.iceClass,'Cleric');});

 test('Lab class damage factors apply to ordinary incoming enemy hits',()=>{for(const kind of ['Warrior','Cleric','Rogue','Mage']){const lineup=[kind,...Object.keys(G.classes).filter(k=>k!==kind).slice(0,3)];let s=G.newCampaign('Rowan',lineup);G.start(s);s.battle.enemies=[{name:'Target',hp:100,maxHp:100,attack:40,defense:2,speed:20,boss:false}];s.battle.queue=[{side:'enemy',index:0,speed:20}];s.battle.cursor=0;let h=s.heroes[0],before=h.hp,p=G.classProfile(h);G.advance(s,()=>0);assert.equal(before-h.hp,Math.floor((40-p[2])*p[4]));}});
 test('Cleric Heal caps at max and does not revive downed targets',()=>{for(const hp of [249,0]){let s=G.newCampaign('Rowan',['Warrior','Cleric','Rogue','Sorcerer']);G.start(s);s.battle.queue=[{side:'hero',index:1,speed:5}];s.battle.cursor=0;s.battle.prepared=true;s.heroes[0].hp=hp;G.act(s,'Heal',[0],noCrit);assert.equal(s.heroes[0].hp,hp?250:0);}});

// Actual tactical campaign adapter tests; old-engine fixtures retained for out-of-scope campaigns.
const tacticalParty=()=>G.newCampaign('Rowan',['Warrior','Cleric','Rogue','Sorcerer']);
const skillPolicy={policy:'adds-first',interrupts:true,crowdControl:true,dispels:true,potions:true,rogueAttack:'special'};
test('Tactical opening preserves legacy formations and individual effective stats',()=>{let s=tacticalParty(),old=plain(s);G.start(old);assert.ok(G.tacticalStart(s,undefined,undefined,218));assert.ok(s.battle.tactical);assert.deepEqual(plain(s.battle.enemies),plain(old.battle.enemies));for(let i=0;i<4;i++){let h=s.battle.tactical.heroes[i],v=G.totals(s.heroes[i]);assert.equal(h.max,v.hp);assert.equal(h.atk,v.attack+v.power);assert.equal(h.def,v.defense);}});
test('Tactical manual taunt, healing resource consumption, and target validation',()=>{let s=tacticalParty();s.heroes[0].hp=180;G.tacticalStart(s,undefined,undefined,218);assert.equal(G.tacticalAct(s,'Taunt',0),'');assert.equal(s.battle.tactical.enemies[0].forced,0);assert.equal(G.tacticalAct(s,'Heal',undefined,0),'');assert.equal(s.heroes[0].hp,236);assert.equal(s.battle.tactical.heroes[1].resource,82);let before=JSON.stringify(s);assert.notEqual(G.tacticalAct(s,'Kick',0),'');assert.equal(JSON.stringify(s),before);assert.equal(G.tacticalAct(s,'Sap',1),'');assert.equal(s.battle.tactical.enemies[1].control,2);});
test('Tactical battle deterministic state and reward bridge',()=>{function run(){let s=tacticalParty();G.tacticalStart(s,undefined,undefined,218);let n=0;while(!s.battle.tactical.result&&n++<160)assert.equal(G.tacticalAuto(s,skillPolicy),'');assert.equal(s.battle.tactical.result,'Victory');G.advance(s,()=>.99);assert.equal(s.battle,null);assert.equal(s.wins,1);assert.ok(s.lastReport.victory);assert.equal(s.lastReport.tactical.outcome,'Victory');assert.ok(G.validPartyProgress(s));return plain(s);}assert.deepEqual(run(),run());});
test('Tactical routes include Cyclops, Ogre and Vortex Normal and Elite plus Fourfold and Foundry, exclude old campaigns',()=>{for(const mission of ['cyclops-warlord',G.eliteCyclopsMission,'two-headed-ogre',G.eliteOgreMission,'vortex-eye-beast',G.eliteVortexMission,G.foundryMission,G.iceMission]){let s=tacticalParty();s.mission=mission;G.tacticalStart(s);assert.ok(s.battle.tactical);}let s=tacticalParty();s.mission=G.fourfoldMission;G.tacticalStart(s);assert.ok(s.battle.tactical);let old=heroes('Warrior');G.tacticalStart(old);assert.ok(!old.battle.tactical);});
test('Tactical potion uses shared inventory and syncs HP',()=>{let s=tacticalParty();s.potions=3;s.heroes[0].hp=100;G.tacticalStart(s,undefined,undefined,218);assert.equal(G.tacticalAct(s,'Potion',undefined,0),'');assert.equal(s.heroes[0].hp,200);assert.equal(s.potions,2);assert.equal(s.battle.tactical.metrics.potions,1);});
test('Tactical defeat flows through original revival and report',()=>{let s=tacticalParty();s.heroes.forEach(h=>h.hp=1);G.tacticalStart(s,undefined,undefined,218);let n=0;while(!s.battle.tactical.result&&n++<100)assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(s.battle.tactical.result,'Defeat');G.advance(s,()=>.99);assert.equal(s.battle,null);assert.equal(s.lastReport.victory,false);assert.equal(s.lastReport.tactical.outcome,'Defeat');});
test('Embedded Lab API reproduces seed 218 reference',()=>{let c={encounter:'custom',enemies:['boss','brute','brute'],seed:218};let a=G.labBenchmark.runBattle(c),b=G.labBenchmark.runBattle(c);assert.equal(a.outcome,'Victory');assert.equal(a.rounds,24);assert.equal(a.survivors,4);assert.equal(a.metrics.enemyHealing,0);assert.deepEqual(plain(a),plain(b));});
test('Main game battle command enters tactical route for new Stoneback parties',()=>{const p=browser(JSON.stringify(tacticalParty()));beginBattle(p);assert.ok(p.state().battle.tactical);assert.match(p.root.innerHTML,/Tactical combat/);p.click('action','Taunt');p.click('target','0');assert.equal(p.state().battle.tactical.enemies[0].forced,0);});

// v0.224 role budgets use existing individual item rarity and slot, no rolled-stat mutation.
const roleItem=(slot,rarity='Fine',type='light',stats={})=>({name:'Test '+slot,slot,type,rarity,stats});
function fullRoleKit(h,rarity){return Object.fromEntries(G.slots.map(slot=>[slot,roleItem(slot,rarity,slot==='Main Hand'?'one-handed':slot==='Off Hand'?(h.kind==='Warrior'?'shield':['Cleric','Mage','Sorcerer','Paladin'].includes(h.kind)?'focus':'light weapon'):'light')]));}
test('Every slot budget sums to the approved Lab combined-tier role bonuses; Legendary explicitly extends the scale',()=>{const s=tacticalParty();for(const [rarity,th,ta,ma,en] of [['Common',0,0,0,0],['Fine',20,25,1,2],['Rare',40,50,3,4],['Epic',60,100,5,6],['Legendary',80,125,8,8]])for(const h of [...s.heroes,...s.reserves]){h.gear=fullRoleKit(h,rarity);let r=G.roleBonuses(h);assert.equal(r.threatBonus,h.kind==='Warrior'?th:0);assert.equal(r.tauntBonus,h.kind==='Warrior'?ta:0);assert.equal(r.manaRegen,G.manaKinds.includes(h.kind)?ma:0);assert.equal(r.energyRegen,['Rogue','Ranger'].includes(h.kind)?en:0);}});
test('Individual item upgrades accumulate, remove, and never modify raw roll payload',()=>{let s=tacticalParty(),h=s.heroes[0],shield=roleItem('Off Hand','Fine','shield',{defense:2}),body=roleItem('Body','Fine','heavy',{hp:4});let raw=JSON.stringify(shield);assert.ok(G.equip(s,h,shield));assert.equal(G.roleBonuses(h).threatBonus,3);assert.equal(G.roleBonuses(h).tauntBonus,4);assert.ok(G.equip(s,h,body));assert.equal(G.roleBonuses(h).threatBonus,7);assert.equal(G.roleBonuses(h).tauntBonus,9);assert.ok(G.unequip(s,h,'Body'));assert.equal(G.roleBonuses(h).threatBonus,3);assert.equal(JSON.stringify(shield),raw);assert.ok(G.unequip(s,h,'Off Hand'));assert.equal(G.roleBonuses(h).threatBonus,0);});
test('Role-specific hand-slot budgets match two one-handed weapons; alternate Rogue slots do not double count',()=>{let s=tacticalParty();for(const kind of ['Cleric','Rogue','Warrior']){let h=s.heroes.find(x=>x.kind===kind);for(const rarity of ['Fine','Rare','Epic','Legendary']){let a=G.itemRoleStats(roleItem('Main Hand',rarity,'two-handed'),h),b=G.itemRoleStats(roleItem('Main Hand',rarity,'one-handed'),h),c=G.itemRoleStats(roleItem('Off Hand',rarity,'light weapon'),h);for(const k of G.roleStatKeys)assert.equal(a[k],b[k]+c[k]);}}let r=s.heroes[2],a=roleItem('Main Hand','Fine','one-handed'),b=roleItem('Main Hand','Fine','one-handed');assert.ok(G.equip(s,r,a));assert.ok(G.equip(s,r,b,'Off Hand'));assert.equal(G.roleBonuses(r).energyRegen,2);});
test('Actual drops grant role bonuses by rarity and class, but legacy heroes retain prior stats',()=>{let rng=rolls(.15,.1,.6,.1, .5,.5,.5,.5);let item=G.drop(1,rng);assert.equal(item.slot,'Off Hand');assert.equal(item.rarity,'Fine');let h=tacticalParty().heroes[0];assert.equal(G.itemRoleStats(item,h).threatBonus,3);assert.deepEqual(plain(G.itemRoleStats(item,heroes('Warrior').heroes[0])),{});});
test('Tactical adapter consumes equipped bonuses and logs actual energy regeneration',()=>{let s=tacticalParty();G.equip(s,s.heroes[0],roleItem('Off Hand','Fine','shield'));G.equip(s,s.heroes[1],roleItem('Charm','Fine'));G.equip(s,s.heroes[2],roleItem('Main Hand','Rare','one-handed'));s.heroes[0].hp=180;s.heroes[1].mana=50;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;assert.equal(t.heroes[0].threatBonus,3);assert.equal(t.heroes[0].tauntBonus,4);assert.equal(t.heroes[1].regen,1);assert.equal(t.heroes[1].resource,50);assert.equal(t.heroes[2].regen,22);assert.equal(G.tacticalAct(s,'Taunt',0),'');assert.equal(t.enemies[0].threat[0],31);assert.equal(G.tacticalAct(s,'Heal',undefined,0),'');assert.equal(G.tacticalAct(s,'Backstab',0),'');assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(t.heroes[1].resource,33);assert.equal(t.heroes[2].resource,87);assert.equal(s.heroes[1].mana,33);assert.ok(t.log.some(l=>l.msg.includes('natural 20 + gear 2 energy/round')));});
test('Mana persists after tactical victory and next battle; Energy and Rage reset',()=>{let s=tacticalParty();s.heroes[1].mana=50;s.heroes[0].hp=180;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;G.tacticalAct(s,'Taunt',0);G.tacticalAct(s,'Heal',undefined,0);let n=0;while(!t.result&&n++<160)assert.equal(G.tacticalAuto(s,skillPolicy),'');assert.equal(t.result,'Victory');let end=t.heroes[1].resource;assert.ok(end<50);G.advance(s,()=>.99);assert.equal(s.heroes[1].mana,end);s.loot=[];assert.ok(G.tacticalStart(s,undefined,undefined,218));assert.equal(s.battle.tactical.heroes[1].resource,end);assert.equal(s.battle.tactical.heroes[2].resource,100);assert.equal(s.battle.tactical.heroes[0].resource,0);});
test('Inn restores active caster Mana, not reserves, and swapping preserves it',()=>{let s=tacticalParty();s.heroes[1].mana=20;s.reserves.find(h=>h.kind==='Mage').mana=13;delete s.mission;s.gold=20;assert.ok(G.rest(s));assert.equal(s.heroes[1].mana,100);assert.equal(s.reserves.find(h=>h.kind==='Mage').mana,13);assert.ok(G.swapRoster(s,1,s.reserves.findIndex(h=>h.kind==='Mage')));assert.equal(s.heroes[1].mana,13);});
test('Defeat restores mana only with paid revival',()=>{for(let gold of [0,20]){let s=tacticalParty();s.gold=gold;s.heroes.forEach(h=>h.hp=1);s.heroes[1].mana=25;G.tacticalStart(s,undefined,undefined,218);let n=0;while(!s.battle.tactical.result&&n++<100)assert.equal(G.tacticalAct(s,'Wait'),'');G.advance(s,()=>.99);assert.equal(s.heroes[1].mana,gold?100:25);}});
test('Party level-up leaves Mana unchanged and save roundtrip preserves resource and role stats',()=>{let s=tacticalParty();s.heroes[1].mana=12;G.equip(s,s.heroes[1],roleItem('Charm','Epic'));G.awardPartyXp(s,20);assert.equal(s.heroes[1].mana,12);let p=browser(JSON.stringify(s));assert.equal(p.state().heroes[1].mana,12);assert.equal(G.roleBonuses(p.state().heroes[1]).manaRegen,1);});

// Normal Stoneback lessons use the approved level-one Lab enemy profiles.
test('Four Normal Stoneback preliminaries match Lab type, HP, attack and defense; reward levels preserved',()=>{for(const [step,preset] of ['tank','heal','control','poison'].entries()){let s=tacticalParty();s.wins=step;G.tacticalStart(s,undefined,undefined,218);let lab=G.labBenchmark.runBattle({encounter:preset,seed:218,detail:'full'});let t=s.battle.tactical;assert.equal(t.c.enemyLevel,1);assert.equal(s.battle.level,step+1);assert.deepEqual(plain(t.enemies.map(e=>[e.type,e.max,e.atk,e.def])),plain(lab.enemies.map(e=>[e.type,e.max,e.atk,e.def])));assert.equal(G.stonebackLesson(s).preset,preset);}});
test('Normal boss retains approved Lab formation; Elite route uses tactical profiles',()=>{let s=tacticalParty();s.wins=4;assert.equal(G.stonebackLesson(s).preset,'boss');G.tacticalStart(s,undefined,undefined,218);assert.equal(s.battle.tactical.enemies[0].max,535);assert.equal(s.battle.enemies.length,1);assert.ok(s.battle.enemies[0].boss);assert.equal(s.battle.level,5);for(let step=0;step<5;step++){let e=tacticalParty();e.mission='elite-stoneback';e.wins=step;assert.equal(G.stonebackLesson(e).preset,['tank','heal','control','poison','elite'][step]);G.tacticalStart(e,undefined,undefined,218);assert.ok(e.battle.enemies.every(x=>x.tacticalType));}});
test('Replaying a preliminary uses its own lesson rather than current campaign step',()=>{let s=tacticalParty();s.wins=3;assert.ok(G.tacticalStart(s,undefined,1,218));assert.equal(G.stonebackLesson(s).preset,'heal');assert.equal(s.battle.replayStep,1);assert.equal(s.battle.tactical.enemies[1].type,'shaman');});
test('Shaman, Hexer and Crawler perform actual Lab cast mechanics in the main adapter',()=>{for(let [step,cast] of [[1,'Mending Chant'],[2,'Hex Burst'],[3,'Poison Spit']]){let s=tacticalParty();s.wins=step;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;t.enemies[0].hp=Math.floor(t.enemies[0].hp/2);for(let i=0;i<24&&!t.result&&!t.log.some(x=>x.msg.includes('prepares '+cast));i++)assert.equal(G.tacticalAct(s,'Wait'),'');assert.ok(t.log.some(x=>x.msg.includes('prepares '+cast)),cast);}});
test('New preliminary state roundtrips through save decoder and preserves lesson',()=>{let s=tacticalParty();s.wins=2;G.tacticalStart(s,undefined,undefined,218);let p=browser(JSON.stringify(s));assert.equal(p.state().battle.tactical.enemies[2].type,'caster');assert.match(p.root.innerHTML,/RIVERSIDE MILL I/);});

test('Normal boss fixed level-one profile',()=>{for(let level of [1,3,5,12]){let s=tacticalParty();s.wins=4;for(let h of [...s.heroes,...s.reserves])h.level=level;s.partyLevel=level;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;assert.equal(t.c.enemyLevel,1);assert.deepEqual(plain(t.enemies.map(e=>[e.type,e.max,e.atk,e.def])),[['boss',535,43,6]]);}});
test('Boss summons once below half HP; reinforcement acts on later phase',()=>{let s=tacticalParty();s.wins=4;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;t.enemies[0].hp=250;for(let i=0;i<4;i++)assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(t.enemies.length,2);assert.equal(t.enemies[1].type,'guard');assert.equal(t.enemies[1].hp,160);assert.ok(t.log.some(e=>e.msg.includes('calls a reinforcement')));assert.ok(!t.log.some(e=>e.msg.includes('Summoned Stoneback Guard attacks')));for(let i=0;i<4;i++)assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(t.enemies.length,2);assert.ok(t.log.some(e=>e.msg.includes('Summoned Stoneback Guard attacks')));});
test('Actual Normal boss regeneration interrupted or resolved',()=>{for(let interrupt of [false,true]){let s=tacticalParty();s.wins=4;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;t.enemies[0].hp=300;for(let i=0;i<24&&!t.result&&t.enemies[0].cast?.name!=='Stone Regeneration';i++)assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(t.enemies[0].cast?.name,'Stone Regeneration');assert.equal(t.turn,0);if(interrupt){t.heroes[0].resource=50;assert.equal(G.tacticalAct(s,'Shield Bash',0),'');}for(let i=0;i<(interrupt?3:4);i++)assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(t.metrics.enemyHealing,interrupt?0:214);}});
test('Normal boss victory preserves clear and reward pipeline',()=>{let s=tacticalParty();s.wins=4;s.potions=3;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;let n=0;while(!t.result&&n++<160)assert.equal(G.tacticalAuto(s,skillPolicy),'');assert.equal(t.result,'Victory');assert.ok(t.enemies.some(e=>e.type==='guard'));G.advance(s,()=>.99);assert.equal(s.wins,5);assert.ok(s.campaignClears.includes('stoneback-troll'));assert.ok(s.regionalBossClears.includes('stoneback-troll'));assert.ok(s.loot.length>0);assert.equal(s.lastReport.tactical.enemies.length,2);});

test('Elite initial profiles match scaled Lab presets at all party levels; reward levels retained',()=>{for(let level of [1,5,12])for(const [step,preset] of ['tank','heal','control','poison','elite'].entries()){let s=tacticalParty();s.mission='elite-stoneback';s.wins=step;s.partyLevel=level;for(let h of [...s.heroes,...s.reserves])h.level=level;assert.ok(G.tacticalStart(s,undefined,undefined,218));let t=s.battle.tactical;let lab=G.labBenchmark.runBattle({encounter:preset,hpScale:120,atkScale:125,enemyLevel:1,seed:218,detail:'full'});assert.deepEqual(plain(t.enemies.map(e=>[e.type,e.max,e.atk,e.def])),plain(lab.enemies.slice(0,t.enemies.length).map(e=>[e.type,e.max,e.atk,e.def])));assert.equal(t.c.hpScale,120);assert.equal(t.c.atkScale,125);assert.equal(s.battle.level,[5,5,5,6,6][step]);assert.equal(s.battle.enemies.filter(e=>e.elite).length,step===4?0:1);}});
test('Elite boss initial supports and actual summoned guard remain distinct',()=>{let s=tacticalParty();s.mission='elite-stoneback';s.wins=4;G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;assert.deepEqual(plain(t.enemies.map(e=>[e.type,e.max,e.atk,e.def])),[['boss',642,54,6],['guard',192,35,5],['shaman',132,20,2]]);t.enemies[0].hp=310;for(let i=0;i<4;i++)assert.equal(G.tacticalAct(s,'Wait'),'');assert.equal(t.enemies.length,4);assert.equal(t.enemies[3].type,'guard');assert.ok(t.log.some(e=>e.msg.includes('calls a reinforcement')));assert.equal(s.battle.tacticalOriginalCount,3);});
test('Elite replay uses the correct scaled preliminary formation',()=>{let s=tacticalParty();s.mission='elite-stoneback';s.wins=4;assert.ok(G.tacticalStart(s,undefined,1,218));assert.equal(G.stonebackLesson(s).preset,'heal');assert.equal(s.battle.tactical.enemies[1].type,'shaman');assert.equal(s.battle.tactical.enemies[1].max,132);});

test('Stoneback town services require confirmation on committed runs, charge existing prices, block combat and pending loot',()=>{for(const mission of ['stoneback-troll','elite-stoneback']){let s=tacticalParty();s.mission=mission;s.wins=2;s.gold=30;s.heroes[0].hp=10;s.heroes[1].mana=0;assert.equal(G.rest(s),false);assert.equal(G.missionStep(s),2);assert.ok(G.rest(s,true));assert.equal(G.missionStep(s),0);assert.equal(s.gold,25);assert.equal(s.heroes[1].mana,100);assert.ok(G.buyPotion(s));assert.equal(s.gold,10);assert.equal(s.potions,1);assert.equal(s.mission,mission);assert.equal(s.wins,2);s.gold=30;G.tacticalStart(s,undefined,undefined,218);assert.equal(G.rest(s),false);assert.equal(G.buyPotion(s),false);s.battle=null;s.loot=[{}];assert.equal(G.rest(s),false);assert.equal(G.buyPotion(s),false);}});
test('Stoneback level-up preserves injury deficit rather than full healing',()=>{let s=tacticalParty();s.heroes[0].hp=100;let max=G.totals(s.heroes[0]).hp;G.awardPartyXp(s,20);assert.equal(s.heroes[0].hp,100+G.totals(s.heroes[0]).hp-max);});
test('Stoneback deployed companions use tactical engine and retain independent progression',()=>{let s=G.newCampaign('Rowan',['Warrior','Cleric','Ranger','Sorcerer']);s.heroes[2].animals=[{name:'Wolf',species:'Thornwolf',level:1,xp:0,hp:39}];s.heroes[2].activeAnimal=0;s.heroes[3].dominatedAlly={name:'Goblin Brute',level:1,xp:0,hp:33};assert.ok(G.tacticalStart(s,undefined,undefined,218));assert.equal(s.battle.tactical.heroes.length,6);assert.equal(s.battle.tactical.heroes[4].name,'Animal Companion');assert.equal(s.battle.tactical.heroes[5].name,'Dominated Ally');let n=0;while(!s.battle.tactical.result&&n++<240)assert.equal(G.tacticalAuto(s,skillPolicy),'');assert.equal(s.battle.tactical.result,'Victory');G.advance(s,()=>.99);assert.equal(s.heroes.length,4);assert.equal(s.heroes[2].animals[0].xp,10);assert.equal(s.heroes[3].dominatedAlly.xp,10);});
test('Tactical Dominate acquisition uses existing chance and appends an ally',()=>{let s=tacticalParty();G.tacticalStart(s,undefined,undefined,218);for(let i=0;i<3;i++)assert.equal(G.tacticalAct(s,'Wait'),'');s.battle.tactical.rng=0;assert.ok(G.tacticalActions(s).includes('Dominate'));assert.equal(G.tacticalAct(s,'Dominate',0),'');assert.equal(s.heroes.length,5);assert.equal(s.battle.tactical.heroes[4].name,'Dominated Ally');assert.equal(s.battle.tactical.enemies[0].hp,0);});

// v0.229 class-locked Epic reward identities, raw allocation and budget invariants.
test('Epic Stoneback Warrior reward is a shield-tank weapon regardless of original affix roll',()=>{for(const affix of [.1,.9]){let i=G.stonebackWeapon('Warrior',rolls(.9,affix));assert.deepEqual(plain(i.stats),{power:14,hp:3,defense:1});assert.deepEqual(plain(i.roleStats),{threatBonus:9,tauntBonus:16});assert.equal(i.value,11);assert.ok(G.validEpicRoleStats(i));}let s=tacticalParty(),h=s.heroes[0],i=G.stonebackWeapon('Warrior',rolls(.9,.9));assert.ok(G.equip(s,h,i));assert.equal(G.roleBonuses(h).threatBonus,9);assert.equal(G.roleBonuses(h).tauntBonus,16);assert.equal(G.roleBonuses(h).manaRegen,0);G.unequip(s,h,'Off Hand');assert.equal(G.roleBonuses(h).threatBonus,0);});
test('All nineteen class-specific Epic rewards use only their class-compatible slot budget',()=>{let s=tacticalParty();let items=Object.keys(G.classes).map(k=>G.stonebackWeapon(k,rolls(.9,.9)));for(const h of [...s.heroes,...s.reserves]){let t=G.newCampaign('Rowan',[h.kind,...['Warrior','Cleric','Rogue','Sorcerer','Mage'].filter(k=>k!==h.kind).slice(0,3)]);items.push(...G.iceRewardChoices(t).filter(c=>c.item.iceClass===h.kind).map(c=>c.item));}assert.equal(items.length,19);for(const i of items){let kind=G.epicRewardClass(i),h=[...s.heroes,...s.reserves].find(h=>h.kind===kind);assert.ok(G.validEpicRoleStats(i));assert.deepEqual(plain(G.itemRoleStats(i)),plain(i.roleStats));assert.deepEqual(plain(G.itemRoleStats(i,h)),plain(i.roleStats));const n=i.type==='two-handed'?2:1;assert.equal(i.roleStats.manaRegen||0,G.manaKinds.includes(kind)?2*n:0);assert.equal(i.roleStats.energyRegen||0,['Rogue','Ranger'].includes(kind)?2*n:0);assert.equal(i.roleStats.threatBonus||0,kind==='Warrior'&&!(i.iceClass&&i.type==='two-handed')?9*n:0);assert.equal(i.roleStats.tauntBonus||0,kind==='Warrior'&&!(i.iceClass&&i.type==='two-handed')?16*n:0);for(const other of [...s.heroes,...s.reserves].filter(x=>x.kind!==kind))assert.deepEqual(plain(G.itemRoleStats(i,other)),{});}});
test('Existing Epic reward payloads read with corrected identity; no double count; invalid explicit allocations rejected',()=>{let s=tacticalParty(),h=s.heroes[0],i=G.stonebackWeapon('Warrior',rolls(.9,.9));delete i.roleStats;i.stats={power:14,hp:3,crit:5};assert.deepEqual(plain(G.itemStats(i,h)),{power:14,hp:3,defense:1});assert.deepEqual(plain(G.itemRoleStats(i)),{threatBonus:9,tauntBonus:16});let raw=JSON.stringify(i);assert.ok(G.equip(s,h,i));assert.equal(G.roleBonuses(h).threatBonus,9);assert.equal(JSON.stringify(i),raw);i.roleStats={threatBonus:9,tauntBonus:16,manaRegen:2};assert.equal(G.validEpicRoleStats(i),false);});
test('Rare and Legendary Stoneback rewards retain old affix allocation and all rarity boundaries',()=>{for(const [r,rarity] of [[0,'Rare'],[.799,'Rare'],[.8,'Epic'],[.979,'Epic'],[.98,'Legendary']]){let i=G.stonebackWeapon('Warrior',r<.8?rolls(r):rolls(r,.9));assert.equal(i.rarity,rarity);if(rarity!=='Epic'){assert.equal(i.roleStats,undefined);assert.equal(i.stats.defense,undefined);assert.equal(i.stats.crit,rarity==='Legendary'?5:undefined);}}});

// v0.230 artwork only (inherited).
test('Cleric artwork replaces placeholder using the common portrait class',()=>{
 const matches=[...html.matchAll(/\.portrait-cleric\{background-image:url\("data:image\/webp;base64,([A-Za-z0-9+/=]+)"\)/g)];
 assert.equal(matches.length,1);
 const bytes=Buffer.from(matches[0][1],'base64');
 assert.equal(bytes.toString('ascii',0,4),'RIFF');
 assert.equal(bytes.toString('ascii',8,12),'WEBP');
 assert.ok(!html.includes('.portrait-cleric::before'));
 assert.ok(Buffer.byteLength(html)<25000000);
});

// v0.243 committed runs, exact difficulty farm records, shared XP floor.
test('Confirmed abandonment preserves earned XP, level, bag, and lifetime victories',()=>{let s=tacticalParty();s.wins=3;s.gold=30;G.awardPartyXp(s,27);s.bag=[G.drop(1,()=>.5)];let before=JSON.stringify(s);assert.equal(G.rest(s),false);assert.equal(JSON.stringify(s),before);let bag=JSON.stringify(s.bag);assert.ok(G.rest(s,true));assert.equal(G.missionStep(s),0);assert.equal(s.wins,3);assert.equal(s.partyLevel,2);assert.equal(s.partyXp,7);assert.equal(JSON.stringify(s.bag),bag);assert.ok(G.validPartyProgress(s));});
test('Normal farm does not unlock Elite farm; both preserve route position after their own clear',()=>{for(const [normal,elite] of [['stoneback-troll',G.eliteTrollMission],['cyclops-warlord',G.eliteCyclopsMission],['two-headed-ogre',G.eliteOgreMission],['vortex-eye-beast',G.eliteVortexMission]]){let s=tacticalParty();s.mission=normal;s.wins=2;s.gold=30;s.campaignClears=[normal];assert.ok(G.onFarm(s));assert.ok(G.rest(s));assert.equal(G.missionStep(s),2);s.mission=elite;assert.equal(G.onFarm(s),false);assert.equal(G.rest(s),false);s.campaignClears.push(elite);assert.ok(G.onFarm(s));assert.ok(G.rest(s));assert.equal(G.missionStep(s),2);}});
test('Shared wipe loses only unbanked XP, keeps bag and level, and resets route',()=>{let s=tacticalParty();s.wins=3;G.awardPartyXp(s,27);s.bag=[G.drop(1,()=>.5)];let bag=JSON.stringify(s.bag);G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;t.heroes.forEach(h=>h.hp=0);t.result='Defeat';s.heroes.forEach(h=>h.hp=0);G.advance(s,()=>.99);assert.equal(s.partyXp,0);assert.equal(s.partyLevel,2);assert.equal(G.missionStep(s),0);assert.equal(JSON.stringify(s.bag),bag);assert.ok(G.validPartyProgress(s));});
test('An individual down in a winning battle retains unbanked XP',()=>{let s=tacticalParty();G.awardPartyXp(s,22);G.tacticalStart(s,undefined,undefined,218);let t=s.battle.tactical;t.heroes[0].hp=0;s.heroes[0].hp=0;t.enemies.forEach(e=>e.hp=0);s.battle.enemies.forEach(e=>e.hp=0);t.result='Victory';G.advance(s,()=>.99);assert.equal(s.partyLevel,2);assert.ok(s.partyXp>2);assert.equal(G.missionStep(s),1);assert.ok(G.validPartyProgress(s));});

// ---- v0.246: Class-Adaptive Eternal Epics ----
const eternalArmor = () => [
  G.scalableEpic('stoneback-troll'), G.scalableEpic('cyclops-warlord'),
  G.scalableEpic('two-headed-ogre'), G.scalableEpic('vortex-eye-beast'),
  G.scalableEpic('fourfold-challenge'), G.scalableEpic('shattered-foundry')];
const byKind = (s,kind) => [...s.heroes,...s.reserves].find(h=>h.kind===kind);

test('v0.246 Frost Dragon Eternal drop is a single adaptive weapon, never a class variant',()=>{
  const state=heroes('Warrior','Cleric','Rogue','Sorcerer');state.mission=G.iceMission;
  const loot=G.campaignLoot(state,28,()=>.01,true);
  assert.equal(loot.length,2);assert.equal(loot[0].rarity,'Rare');
  assert.equal(loot[1].name,'Eternal Frostbound Weapon');assert.equal(loot[1].type,'adaptive');
  assert.equal(loot[1].scalableClass,undefined);assert.ok(G.isAdaptiveWeapon(loot[1]));assert.ok(G.validScalableEpic(loot[1]));
  const s2=heroes('Warrior');s2.mission='cyclops-warlord';
  const loot2=G.campaignLoot(s2,28,()=>.01,true);
  assert.equal(loot2.length,2);assert.equal(loot2[1].name,'Cyclops Eternal Helm');assert.ok(G.validScalableEpic(loot2[1]));
});

test('v0.246 final-boss drop math: guaranteed Rare always, Eternal at 5 percent',()=>{
  const state=heroes('Warrior','Cleric','Rogue','Sorcerer');state.mission=G.iceMission;
  let seed=123456789;const rng=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  let epics=0;const runs=20000;
  for(let n=0;n<runs;n++){const loot=G.campaignLoot(state,28,rng,true);assert.equal(loot[0].rarity,'Rare');if(loot.length>1){epics++;assert.ok(G.isAdaptiveWeapon(loot[1]));}}
  const rate=epics/runs;assert.ok(rate>.04&&rate<.06,'Eternal rate '+rate);
});

test('v0.246 adaptive Eternal weapon gives every class its own weapon stats',()=>{
  const weapon=G.scalableEpic(G.iceMission);
  for(const kind of Object.keys(G.classes)){
    const state=heroes(kind);const hero=state.heroes[0];hero.level=28;
    const legacy=G.scalableEpic(G.iceMission,kind);
    assert.equal(G.scalableWeaponType(weapon,hero),legacy.type,kind);
    assert.deepEqual(plain(G.itemStats(weapon,hero)),plain(G.itemStats(legacy,hero)),kind);
  }
});

test('v0.246 Eternal role packages follow the wearer class on every slot',()=>{
  const s=tacticalParty();
  const expect={Warrior:[12,20,0,0],Cleric:[0,0,2,0],Paladin:[12,20,2,0],Rogue:[0,0,0,2],Ranger:[0,0,0,2],Mage:[0,0,2,0],Sorcerer:[0,0,2,0]};
  const coat=G.scalableEpic('stoneback-troll');
  for(const [kind,[th,ta,ma,en]] of Object.entries(expect)){
    assert.deepEqual(plain(G.itemRoleStats(coat,byKind(s,kind))),{threatBonus:th,tauntBonus:ta,manaRegen:ma,energyRegen:en},kind+' coat');
  }
  const helm=G.scalableEpic('cyclops-warlord'),charm=G.scalableEpic('shattered-foundry'),weapon=G.scalableEpic(G.iceMission);
  assert.deepEqual(plain(G.itemRoleStats(helm,byKind(s,'Warrior'))),{threatBonus:6,tauntBonus:8,manaRegen:0,energyRegen:0});
  assert.deepEqual(plain(G.itemRoleStats(helm,byKind(s,'Cleric'))),{threatBonus:0,tauntBonus:0,manaRegen:1,energyRegen:0});
  assert.deepEqual(plain(G.itemRoleStats(charm,byKind(s,'Rogue'))),{threatBonus:0,tauntBonus:0,manaRegen:0,energyRegen:2});
  assert.deepEqual(plain(G.itemRoleStats(charm,byKind(s,'Paladin'))),{threatBonus:6,tauntBonus:12,manaRegen:1,energyRegen:0});
  // the tactical Warrior carries a shield, so his adaptive resolves one-handed and draws the shield-Warrior package
  assert.deepEqual(plain(G.itemRoleStats(weapon,byKind(s,'Warrior'))),{threatBonus:9,tauntBonus:16,manaRegen:0,energyRegen:0});
  assert.deepEqual(plain(G.itemRoleStats(weapon,byKind(s,'Paladin'))),{threatBonus:9,tauntBonus:16,manaRegen:2,energyRegen:0});
  assert.deepEqual(plain(G.itemRoleStats(weapon,byKind(s,'Cleric'))),{threatBonus:0,tauntBonus:0,manaRegen:4,energyRegen:0});
  assert.deepEqual(plain(G.itemRoleStats(weapon,byKind(s,'Rogue'))),{threatBonus:0,tauntBonus:0,manaRegen:0,energyRegen:2});
  assert.deepEqual(plain(G.itemRoleStats(weapon,byKind(s,'Ranger'))),{threatBonus:0,tauntBonus:0,manaRegen:0,energyRegen:4});
});

test('v0.246 no Eternal piece grants a stat its wearer cannot use',()=>{
  const s=tacticalParty();const pieces=[...eternalArmor(),G.scalableEpic(G.iceMission)];
  for(const hero of [...s.heroes,...s.reserves])for(const item of pieces){
    const r=G.itemRoleStats(item,hero);
    if(hero.kind!=='Warrior'&&hero.kind!=='Paladin'){assert.equal(r.threatBonus,0,hero.kind);assert.equal(r.tauntBonus,0,hero.kind);}
    if(!G.manaKinds.includes(hero.kind))assert.equal(r.manaRegen,0,hero.kind);
    if(!['Rogue','Ranger'].includes(hero.kind))assert.equal(r.energyRegen,0,hero.kind);
  }
});

test('v0.246 adaptive weapon equips by resolved type: Warrior shield pairing, plain two-hander still conflicts, Rogue alternate hand',()=>{
  const s=tacticalParty();const weapon=G.scalableEpic(G.iceMission);
  const warrior=byKind(s,'Warrior');
  assert.ok(G.equip(s,warrior,plain(weapon)));
  const shield={name:'Test Shield',slot:'Off Hand',type:'shield',rarity:'Common',stats:{defense:2},value:1};
  // the adaptive pairs with the Warrior's equipped shield instead of ejecting it
  assert.ok(warrior.gear['Off Hand']);
  assert.equal(G.conflict(warrior,shield,'Off Hand'),'');
  const greatsword={name:'Test Greatsword',slot:'Main Hand',type:'two-handed',rarity:'Common',stats:{power:9},value:1};
  assert.ok(G.equip(s,warrior,plain(greatsword)));
  assert.equal(G.conflict(warrior,shield,'Off Hand'),'Main Hand');
  const rogue=byKind(s,'Rogue');
  assert.ok(G.equip(s,rogue,plain(weapon),'Main Hand'));
  assert.ok(G.equip(s,rogue,plain(weapon),'Off Hand'));
  assert.notEqual(rogue.gear['Main Hand'],rogue.gear['Off Hand']);
});

test('v0.246 legacy class-locked Eternal weapons and shield keep prior behavior',()=>{
  const s=tacticalParty();
  const legacy=G.scalableEpic(G.iceMission,'Rogue');
  assert.equal(legacy.scalableClass,'Rogue');assert.ok(G.validScalableEpic(legacy));
  assert.ok(G.restriction(byKind(s,'Warrior'),legacy));
  assert.equal(G.restriction(byKind(s,'Rogue'),legacy),'');
  assert.deepEqual(plain(G.itemRoleStats(legacy,byKind(s,'Rogue'))),{threatBonus:0,tauntBonus:0,manaRegen:0,energyRegen:2});
  const paladin=byKind(s,'Paladin');paladin.level=28;
  const shield=G.scalableEpic(G.iceMission,'Paladin',true);
  assert.ok(G.validScalableEpic(shield));
  assert.deepEqual(plain(G.itemStats(shield,paladin)),{defense:46});
  assert.deepEqual(plain(G.itemRoleStats(shield,paladin)),{threatBonus:9,tauntBonus:16,manaRegen:2,energyRegen:0});
});

// ---- Elite Frostbound + Foundry charm rate (George, 2026-12-12) ----
test('Elite Frostbound is offered after the Frostbound clear and only then',()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');state.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});state.foundryUnlocked=true;
  assert.equal(G.missions[G.eliteIceMission],'Elite Frostbound');
  assert.equal(G.regionalEligible(state,G.eliteIceMission),false);
  assert.equal(G.acceptMission(state,G.eliteIceMission),false);
  state.campaignClears=[G.iceMission];
  assert.equal(G.regionalEligible(state,G.eliteIceMission),true);
  assert.equal(G.acceptMission(state,G.eliteIceMission),true);
  assert.equal(state.mission,G.eliteIceMission);
});

test('Elite Frostbound route scales regulars and both dragons; Normal route unchanged',()=>{
  const mk=(elite)=>{const st=heroes('Warrior','Paladin','Ranger','Mage');st.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});st.foundryUnlocked=true;if(elite){st.campaignClears=[G.iceMission];assert.ok(G.acceptMission(st,G.eliteIceMission));}else assert.ok(G.acceptMission(st,G.iceMission));return st;};
  const elite=mk(true);elite.wins=1;G.start(elite);
  const wolf=elite.battle.enemies.find(e=>e.name==='Frost Wolf');
  assert.deepEqual([wolf.hp,wolf.attack,wolf.defense],[306,76,16]);
  elite.wins=4;G.start(elite);
  const dragon=elite.battle.enemies[0];
  assert.deepEqual([dragon.name,dragon.hp,dragon.attack,dragon.defense],['Adult Ice Dragon',4920,108,24]);
  const normal=mk(false);normal.wins=4;G.start(normal);
  const nd=normal.battle.enemies[0];
  assert.deepEqual([nd.hp,nd.attack,nd.defense],[4100,86,24]);
});

test('Elite dragon kill offers a Legendary weapon choice instead of dropping the adaptive form',()=>{
  const state=heroes('Warrior','Paladin','Ranger','Mage');state.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});state.foundryUnlocked=true;state.campaignClears=[G.iceMission];
  assert.ok(G.acceptMission(state,G.eliteIceMission));
  for(let step=0;step<5;step++){G.start(state);assert.ok(state.battle);state.battle.enemies.forEach(e=>e.hp=0);G.advance(state,()=>.99);}
  assert.equal(state.iceRewardPending,undefined);
  assert.equal(state.iceLegendaryPending,true);
  assert.deepEqual(plain(state.loot.map(i=>i.rarity)),['Rare']);
  state.bag.push(...state.loot.splice(0));G.completeMission(state);
  assert.equal(state.mission,G.eliteIceMission);
  assert.deepEqual(plain(G.iceLegendaryChoices(state).map(c=>c.kind)),['Warrior','WarriorBlade','WarriorShield','Paladin','Ranger','Mage','PaladinShield','Adaptive']);
  assert.equal(G.claimIceLegendary(state,'Nope'),false);
  assert.equal(G.claimIceLegendary(state,'Mage'),true);
  assert.equal(state.iceLegendaryPending,undefined);
  const weapon=state.bag.at(-1);
  assert.equal(weapon.rarity,'Legendary');assert.equal(weapon.scalableClass,'Mage');
  assert.ok(weapon.name.startsWith('Legendary '));assert.notEqual(weapon.name,'Legendary Frostbound Weapon');
  assert.ok(G.validScalableEpic(weapon));
  assert.equal(state.mission,undefined);
});

test('Legendary scalable presentation: single rarity in the name, orange treatment, class art, blizzard frame',()=>{
  const state=heroes('Mage','Warrior');
  state.bag.push(G.scalableLegendary(G.iceMission),G.scalableEpic(G.iceMission));
  const page=browser(JSON.stringify(state));
  page.click('party');
  page.click('bag','0');
  const dialog=page.root.innerHTML;
  assert.match(dialog,/Legendary Frostbound Weapon/);
  assert.doesNotMatch(dialog,/Legendary Legendary/);
  assert.match(dialog,/scalable-legendary-name/);
  assert.match(dialog,/ice-weapon-mage/);
  assert.match(dialog,/data-element-effect="blizzard"/);
  page.click('close-bag-item');
  page.click('bag','1');
  const epicDialog=page.root.innerHTML;
  assert.match(epicDialog,/Epic Eternal Frostbound Weapon/);
  assert.match(epicDialog,/scalable-epic-name/);
  assert.match(epicDialog,/data-element-effect="blizzard"/);
  assert.match(html,/\.scalable-legendary-name\{/);
  assert.match(html,/\.scalable-legendary-border,\.scalable-legendary-art\{/);
  assert.match(html,/\.loot-element-frame>\.scalable-legendary-art\{width:100%/);
  assert.match(html,/\.loot-element-frame:has\(>\.scalable-epic-art,>\.scalable-legendary-art\)\{width:min\(100%,9rem\)/);
  assert.match(html,/#bag-transfer-form select\{width:min\(100%,18rem\)\}/);
});

test('Foundry Eternal Charm rolls at 5 percent like every scalable epic',()=>{
  const foundry=heroes('Warrior','Cleric','Rogue','Sorcerer');foundry.mission=G.foundryMission;
  assert.ok(G.campaignLoot(foundry,28,()=>.01,true).some(i=>i.name==='Foundry Eternal Charm'));
  assert.ok(!G.campaignLoot(foundry,28,()=>.1,true).some(i=>i.name==='Foundry Eternal Charm'));
  let seed=987654321;const rng=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  let charms=0;const runs=20000;
  for(let n=0;n<runs;n++){if(G.campaignLoot(foundry,28,rng,true).some(i=>i.name==='Foundry Eternal Charm'))charms++;}
  const rate=charms/runs;assert.ok(rate>.04&&rate<.06,'Foundry charm rate '+rate);
});

test('Forge Colossus drops an ice-resistance charm at 25 percent',()=>{
  const foundry=heroes('Warrior','Cleric','Rogue','Sorcerer');foundry.mission=G.foundryMission;
  const isResist=i=>i.name==='Tempered Ward'||i.name==='Quicksteel Seal';
  const loot=G.campaignLoot(foundry,28,()=>.1,true);
  assert.equal(loot.filter(isResist).length,1);
  const drop=loot.find(isResist);
  const key=drop.name==='Tempered Ward'?'ward':'seal';
  assert.equal(G.foundryAccessoryKey(drop),key);
  assert.deepEqual(plain(drop.stats),plain(G.foundryRewards[key].stats));
  drop.stats.defense=999;
  assert.notEqual(G.foundryRewards.ward.stats.defense,999);
  assert.ok(!G.campaignLoot(foundry,28,()=>.3,true).some(isResist));
  const vortex=heroes('Warrior','Cleric','Rogue','Sorcerer');vortex.mission='vortex-eye-beast';
  assert.ok(!G.campaignLoot(vortex,28,()=>.1,true).some(isResist));
  let seed=123456789;const rng=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  let drops=0,wards=0;const runs=20000;
  for(let n=0;n<runs;n++){const d=G.campaignLoot(foundry,28,rng,true).find(isResist);if(d){drops++;if(d.name==='Tempered Ward')wards++;}}
  const rate=drops/runs;assert.ok(rate>.24&&rate<.26,'resistance drop rate '+rate);
  assert.ok(wards>0&&wards<drops,'both resistance charms drop');
  assert.ok(wards/drops>.4&&wards/drops<.6,'ward share '+(wards/drops));
});

test('Scalable Legendary weapons run 25 percent over the Epic curve with Legendary role stats',()=>{
  const state=tacticalParty();const warrior=byKind(state,'Warrior'),paladin=byKind(state,'Paladin');warrior.level=28;paladin.level=28;
  const epic=G.scalableEpic(G.iceMission), legendary=G.scalableLegendary(G.iceMission);
  // the tactical Warrior's shield pairs the adaptive down to the one-handed curve
  assert.equal(G.itemStats(epic,warrior).power,48);
  assert.equal(G.itemStats(legendary,warrior).power,60);
  delete warrior.gear['Off Hand'];
  assert.equal(G.itemStats(epic,warrior).power,96);
  assert.equal(G.itemStats(legendary,warrior).power,120);
  const epicShield=G.scalableEpic(G.iceMission,'Paladin',true), legendaryShield=G.scalableLegendary(G.iceMission,'Paladin',true);
  assert.ok(G.validScalableEpic(legendaryShield));
  assert.deepEqual(plain(G.itemStats(legendaryShield,paladin)),{defense:58});
  assert.equal(G.itemRoleStats(epicShield,paladin).threatBonus,9);
  assert.equal(G.itemRoleStats(legendaryShield,paladin).threatBonus,12);
  assert.equal(G.itemRoleStats(legendaryShield,paladin).tauntBonus,20);
});

test('Elite Frostbound tactical formation carries the scaled dragon and route stats',()=>{
  const mk=(elite)=>{const st=heroes('Warrior','Paladin','Ranger','Mage');st.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});st.foundryUnlocked=true;st.fullRoster=true;if(elite){st.campaignClears=[G.iceMission];assert.ok(G.acceptMission(st,G.eliteIceMission));}else assert.ok(G.acceptMission(st,G.iceMission));return st;};
  const elite=mk(true);elite.wins=4;
  assert.deepEqual(plain(G.stonebackLesson(elite).formation),[['boss','Adult Ice Dragon',4920,108,24,'ice-dragon']]);
  elite.wins=1;
  assert.deepEqual(plain(G.stonebackLesson(elite).formation[0].slice(0,5)),['slinker','Frost Wolf',306,76,16]);
  const normal=mk(false);normal.wins=4;
  assert.deepEqual(plain(G.stonebackLesson(normal).formation),[['boss','Adult Ice Dragon',4100,86,24,'ice-dragon']]);
});

test('Elite Frostbound runs in the tactical battle layer with the scaled dragon',()=>{
  let s=tacticalParty(); s.mission=G.eliteIceMission; s.wins=4;
  assert.ok(G.tacticalProgression(s)); assert.ok(G.tacticalEligible(s));
  assert.ok(G.tacticalStart(s,undefined,undefined,218)); assert.ok(s.battle.tactical);
  const dragon=s.battle.tactical.enemies.find(e=>e.name==='Adult Ice Dragon');
  assert.ok(dragon); assert.equal(dragon.max,4920); assert.equal(dragon.atk,108); assert.equal(dragon.def,24);
  assert.ok(dragon.threat && typeof dragon.threat==='object');
});

test('Elite Frostbound fallback battle keeps the ice scene and location',()=>{
  const st=heroes('Warrior','Paladin','Ranger','Mage'); st.foundryUnlocked=true; st.campaignClears=[G.iceMission];
  assert.ok(G.acceptMission(st,G.eliteIceMission)); st.wins=4; assert.ok(G.start(st));
  const page=browser(JSON.stringify(st));
  assert.match(page.root.innerHTML,/data-scene="ice-4"/);
  assert.match(page.root.innerHTML,/ICE DRAGON LAIR · ROUND/);
});

test('Auto stop controls are pinned: top-band button at desktop sizes, fixed battle button in the old-generation screen',()=>{
  assert.match(html,/#top-stop-button\{position:absolute;top:6px;right:150px;height:36px/);
  assert.match(html,/#top-stop-button\{grid-area:rail;position:static;top:auto;right:auto;/);
  assert.match(html,/#battle-stop-button\{position:fixed;right:16px;bottom:16px/);
  assert.match(html,/\.battle-home:not\(\.tactical-home\)\[data-auto-running\] \.combat-buttons button\[data-command="auto"\]\{visibility:hidden\}/);
  assert.match(html,/\.tactical-dock-scale button\[data-command="auto"\]\{visibility:hidden\}/);
  const state=scenario('Rogue',2); const page=browser(JSON.stringify(state));
  assert.doesNotMatch(page.root.innerHTML,/id="battle-stop-button"/);
  page.click('auto');
  assert.match(page.root.innerHTML,/id="battle-stop-button"/);
  assert.match(page.root.innerHTML,/Stop Auto Battle/);
});

test('Adaptive weapons turn one-handed in a Warrior shield hand',()=>{
  const shield=()=>({name:'Test Shield',slot:'Off Hand',type:'shield',rarity:'Rare',stats:{defense:10}});
  const s=heroes('Warrior','Mage');const w=s.heroes.find(h=>h.kind==='Warrior');w.level=32;w.hp=G.totals(w).hp;
  const adaptive=G.scalableLegendary(G.iceMission);
  assert.equal(G.scalableWeaponType(adaptive,w),'two-handed');
  const sh=shield();
  assert.ok(G.equip(s,w,sh));
  assert.ok(G.equip(s,w,adaptive));
  assert.equal(w.gear['Off Hand'],sh);
  assert.equal(w.gear['Main Hand'],adaptive);
  assert.equal(G.scalableWeaponType(adaptive,w),'one-handed');
  const pairedPower=G.itemStats(adaptive,w).power;
  assert.equal(pairedPower,68);
  assert.ok(G.unequip(s,w,'Off Hand'));
  assert.equal(G.scalableWeaponType(adaptive,w),'two-handed');
  assert.equal(G.itemStats(adaptive,w).power,135);
  // reverse order: adaptive first, then the shield joins it
  const s2=heroes('Warrior');const w2=s2.heroes[0];w2.level=32;
  const ad2=G.scalableLegendary(G.iceMission);const sh2=shield();
  assert.ok(G.equip(s2,w2,ad2));
  assert.ok(G.equip(s2,w2,sh2));
  assert.equal(w2.gear['Main Hand'],ad2);assert.equal(w2.gear['Off Hand'],sh2);
  assert.equal(G.scalableWeaponType(ad2,w2),'one-handed');
  // transferring a shield to an adaptive-holding Warrior is allowed too
  const s3=heroes('Warrior','Warrior');const [holder,carrier]=s3.heroes;
  holder.level=32;carrier.level=32;
  const ad3=G.scalableLegendary(G.iceMission);const sh3=shield();
  assert.ok(G.equip(s3,holder,ad3));
  assert.ok(G.equip(s3,carrier,sh3));
  assert.ok(G.transferGear(carrier,holder,'Off Hand'));
  assert.equal(holder.gear['Off Hand'],sh3);
  assert.equal(G.scalableWeaponType(ad3,holder),'one-handed');
  // a non-shield off hand does not pair: the adaptive still claims both hands
  const s4=heroes('Warrior');const w4=s4.heroes[0];w4.level=32;
  const dagger={name:'Test Dagger',slot:'Off Hand',type:'light weapon',rarity:'Rare',stats:{power:5}};
  const ad4=G.scalableLegendary(G.iceMission);
  assert.ok(G.equip(s4,w4,dagger,'Off Hand'));
  assert.ok(G.equip(s4,w4,ad4));
  assert.equal(w4.gear['Off Hand'],undefined);
  assert.equal(G.scalableWeaponType(ad4,w4),'two-handed');
  // the Eternal pairs the same way; other classes are untouched
  const s5=heroes('Warrior');const w5=s5.heroes[0];w5.level=32;
  const eternal=G.scalableEpic(G.iceMission);
  assert.ok(G.equip(s5,w5,shield()));
  assert.ok(G.equip(s5,w5,eternal));
  assert.equal(G.scalableWeaponType(eternal,w5),'one-handed');
  const mage=s.heroes.find(h=>h.kind==='Mage');mage.level=32;
  assert.equal(G.scalableWeaponType(adaptive,mage),'two-handed');
});

test('Legendary Warrior blade and shield forms claim, validate, and round-trip',async()=>{
  const mk=()=>{const st=heroes('Warrior','Paladin','Ranger','Mage');st.heroes.forEach(h=>{h.level=28;h.hp=G.totals(h).hp;});st.foundryUnlocked=true;st.campaignClears=[G.iceMission];assert.ok(G.acceptMission(st,G.eliteIceMission));for(let step=0;step<5;step++){G.start(st);st.battle.enemies.forEach(e=>e.hp=0);G.advance(st,()=>.99);}st.bag.push(...st.loot.splice(0));G.completeMission(st);return st;};
  const a=mk();
  assert.equal(G.claimIceLegendary(a,'WarriorBlade'),true);
  const blade=a.bag.at(-1);
  assert.equal(blade.name,'Legendary Frostbound Bulwark Blade');
  assert.equal(blade.type,'one-handed');assert.equal(blade.slot,'Main Hand');
  assert.ok(G.validScalableEpic(blade));
  const b=mk();
  assert.equal(G.claimIceLegendary(b,'WarriorShield'),true);
  const bulwark=b.bag.at(-1);
  assert.equal(bulwark.name,'Legendary Frostbound Bulwark Shield');
  assert.equal(bulwark.type,'shield');assert.equal(bulwark.slot,'Off Hand');
  assert.ok(G.validScalableEpic(bulwark));
  const w=b.heroes.find(h=>h.kind==='Warrior');
  assert.ok(G.equip(b,w,bulwark));
  assert.deepEqual(plain(G.itemStats(bulwark,w)),{defense:58});
  const spare=downloadFrom(browser(JSON.stringify(b))).payload;
  const page=browser(JSON.stringify(heroes('Rogue')));
  page.openGame();
  await page.chooseSave(spare);
  assert.match(page.dialog.innerHTML,/Save &amp; Load/);
  page.gameClick('backup-switch');
  const imported=page.state();
  assert.ok(G.validScalableEpic(imported.heroes.find(h=>h.kind==='Warrior').gear['Off Hand']));
  const fake={...bulwark,scalableClass:'Paladin'};
  assert.equal(G.validScalableEpic(fake),false);
  const fakeBlade={...blade,type:'two-handed'};
  assert.equal(G.validScalableEpic(fakeBlade),false);
});

const rushRng = seed => () => (seed = seed*1664525+1013904223 >>> 0)/4294967296;
const rushParty = (level,kinds = ['Warrior','Paladin','Cleric','Mage']) => {
  const state = heroes(...kinds);
  for (const hero of state.heroes) { hero.level = level; hero.hp = G.totals(hero).hp; }
  return state;
};

test('Boss Rush covers every boss mission including the Fourfold and gates on farm status', () => {
  const state = rushParty(20);
  assert.equal(G.bossRushMissions.includes(G.fourfoldMission),true);
  for (const m of [G.iceMission,G.eliteIceMission,G.foundryMission,'stoneback-troll','cyclops-warlord'])
    assert.ok(G.bossRushMissions.includes(m),m);
  assert.equal(G.bossRushFarm(state,'stoneback-troll'),false);
  assert.equal(G.bossRushTrial(state,'stoneback-troll'),null);
  state.regionalBossClears = ['stoneback-troll'];
  assert.equal(G.bossRushFarm(state,'stoneback-troll'),true);
  assert.equal(G.bossRushFarm(state,G.iceMission),false);
  state.campaignClears = [G.iceMission];
  assert.equal(G.bossRushFarm(state,G.iceMission),true);
  assert.equal(G.bossRushFarm(state,G.fourfoldMission),false);
  state.fourfoldWins = 1;
  assert.equal(G.bossRushFarm(state,G.fourfoldMission),true);
});

test('The Boss Rush playbook defends the Heavy Swing target and the Slag Brute mark', () => {
  const state = rushParty(24);
  assert.ok(G.acceptMission(state,'cyclops-warlord'));
  state.wins = 4; G.start(state);
  assert.ok(state.battle.enemies.some(e => e.name === 'Cyclops Warlord'));
  state.battle.heavySwingTarget = 1;
  assert.equal(G.bossRushPlaybook(state,1)[0],'Defend');
  assert.notEqual(G.bossRushPlaybook(state,0)[0],'Defend');
  delete state.battle.heavySwingTarget;
  state.battle.foundryMark = 2;
  assert.equal(G.bossRushPlaybook(state,2)[0],'Defend');
});

test('A Boss Rush step banks the boss loot in the pool and leaves the state clean', () => {
  const state = rushParty(28);
  state.regionalBossClears = ['stoneback-troll'];
  const out = G.bossRushStep(state,'stoneback-troll',rushRng(7));
  assert.equal(out.victory,true);
  assert.ok(state.bossRushPool.length >= 1);
  assert.ok(state.bossRushPool.some(item => item.rarity === 'Rare'));
  assert.equal(state.bossRushSummary.runs,1);
  assert.equal(state.bossRushSummary.items,state.bossRushPool.length);
  assert.equal(state.mission,undefined);
  assert.equal(state.battle,null);
  assert.equal(state.loot.length,0);
});

test('The trial is deterministic, leaves the real state untouched, and only opens for a dominant party', () => {
  const strong = rushParty(28);
  strong.regionalBossClears = ['stoneback-troll'];
  const winsBefore = strong.wins;
  const trial = G.bossRushTrial(strong,'stoneback-troll');
  assert.equal(trial.wins,20);
  assert.ok(trial.avgHp >= 60);
  assert.equal(trial.ready,true);
  assert.deepEqual(G.bossRushTrial(strong,'stoneback-troll'),trial);
  assert.equal(strong.wins,winsBefore);
  assert.equal(strong.bossRushPool,undefined);
  const weak = rushParty(2);
  weak.campaignClears = [G.iceMission];
  const weakTrial = G.bossRushTrial(weak,G.iceMission);
  assert.ok(weakTrial.wins < 20);
  assert.equal(weakTrial.ready,false);
});

test('An Elite Boss Rush banks the Legendary as a claim instead of interrupting', () => {
  const state = rushParty(36);
  for (const hero of state.heroes) {
    hero.gear['Main Hand'] = G.scalableLegendary(G.iceMission,hero.kind);
    hero.gear.Charm = JSON.parse(JSON.stringify(G.foundryRewards.ward));
    hero.hp = G.totals(hero).hp;
  }
  state.campaignClears = [G.iceMission];
  state.foundryUnlocked = true;
  const out = G.bossRushStep(state,G.eliteIceMission,rushRng(99));
  assert.equal(out.victory,true);
  assert.equal(out.legendary,true);
  assert.equal(state.bossRushLegendary,1);
  assert.equal(state.iceLegendaryPending,undefined);
  assert.equal(state.mission,undefined);
  const bagBefore = state.bag.length;
  assert.equal(G.claimBossRushLegendary(state,'Adaptive'),true);
  assert.equal(state.bossRushLegendary,0);
  assert.equal(state.bag.length,bagBefore+1);
  assert.ok(G.validScalableEpic(state.bag[state.bag.length-1]));
  assert.equal(G.claimBossRushLegendary(state,'Adaptive'),false);
});

test('Pooled loot keeps to the bag and salvages for its value in gold', () => {
  const state = rushParty(28);
  state.regionalBossClears = ['stoneback-troll'];
  G.bossRushStep(state,'stoneback-troll',rushRng(11));
  assert.ok(state.bossRushPool.length >= 1);
  const goldBefore = state.gold, value = state.bossRushPool[0].value ?? 1;
  assert.equal(G.bossRushSalvage(state,0),true);
  assert.equal(state.gold,goldBefore+value);
  G.bossRushStep(state,'stoneback-troll',rushRng(12));
  const bagBefore = state.bag.length, pooled = state.bossRushPool.length;
  assert.ok(pooled >= 1);
  assert.equal(G.bossRushKeep(state,0),true);
  assert.equal(state.bag.length,bagBefore+1);
  G.bossRushSalvageAll(state);
  assert.equal(state.bossRushPool.length,0);
  G.bossRushStep(state,'stoneback-troll',rushRng(13));
  G.bossRushKeepAll(state);
  assert.equal(state.bossRushPool.length,0);
  assert.equal(G.bossRushKeep(state,0),false);
});

test('A Boss Rush wipe stops the batch cleanly with the mission abandoned', () => {
  const state = rushParty(2);
  state.campaignClears = [G.iceMission];
  const out = G.bossRushStep(state,G.iceMission,rushRng(5));
  assert.equal(out.victory,false);
  assert.equal(state.battle,null);
  assert.equal(state.mission,undefined);
  assert.equal(state.bossRushPool,undefined);
});

test('Boss Rush pool, banked Legendary and summary survive save export and import, while a forged pool item is rejected', async () => {
  const state = rushParty(28);
  state.regionalBossClears = ['stoneback-troll'];
  const out = G.bossRushStep(state,'stoneback-troll',rushRng(21));
  assert.equal(out.victory,true);
  state.bossRushLegendary = 2;
  const pooled = state.bossRushPool.length;
  const spare = downloadFrom(browser(JSON.stringify(state))).payload;
  const page = browser(JSON.stringify(heroes('Rogue')));
  page.openGame();
  await page.chooseSave(spare);
  assert.match(page.dialog.innerHTML,/Save &amp; Load/);
  page.gameClick('backup-switch');
  assert.equal(page.state().bossRushPool.length,pooled);
  assert.equal(page.state().bossRushLegendary,2);
  assert.equal(page.state().bossRushSummary.runs,1);
  const tampered = JSON.parse(spare);
  tampered.campaign.bossRushPool = [{name:42}];
  const page2 = browser(JSON.stringify(heroes('Rogue')));
  const before = page2.raw();
  page2.openGame();
  await page2.chooseSave(JSON.stringify(tampered));
  assert.match(page2.dialog.innerHTML,/not a valid Aethervale save/);
  assert.equal(page2.raw(),before);
});

test('Fourfold rush: farm gate follows fourfoldWins, and a win pools one random Fourfold weapon', () => {
  const strong = rushParty(33);
  strong.partyLevel = 33; strong.partyXp = 20*32+10;
  for (const hero of strong.heroes) { hero.xp = strong.partyXp; hero.gear['Main Hand'] = G.scalableLegendary(G.iceMission,hero.kind); hero.hp = G.totals(hero).hp; }
  strong.regionalBossClears = ['stoneback-troll','cyclops-warlord','two-headed-ogre','vortex-eye-beast'];
  assert.equal(G.bossRushFarm(strong,G.fourfoldMission),false);
  assert.equal(G.bossRushTrial(strong,G.fourfoldMission),null);
  strong.fourfoldWins = 1;
  assert.equal(G.bossRushFarm(strong,G.fourfoldMission),true);
  const winsBefore = strong.wins, fourfoldBefore = strong.fourfoldWins;
  const out = G.bossRushStep(strong,G.fourfoldMission);
  assert.equal(out.victory,true);
  assert.equal(strong.fourfoldWins,fourfoldBefore+1);
  assert.equal(strong.wins,winsBefore);
  assert.equal(strong.mission,undefined);
  assert.equal(strong.fourfoldWeaponPending,undefined);
  assert.equal(strong.fourfoldChoicePending,undefined);
  const pool = strong.bossRushPool;
  assert.ok(pool.length === 1 || pool.length === 2);
  assert.equal(pool[0].fourfoldGear,true);
  assert.equal(pool[0].slot,'Main Hand');
  assert.ok(G.validFourfoldGear(pool[0]));
  if (pool.length === 2) {
    assert.equal(pool[1].scalableEpic,G.fourfoldMission);
    assert.equal(pool[1].slot,'Legs');
    assert.equal(pool[1].rarity,'Epic');
  }
});

test('Fourfold rush: the scalable Epic Legs land near the 5 percent rate across many wins', () => {
  let seed = 424242;
  const rng = () => { seed = seed+0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed>>>15,1 | seed);
    t = t+Math.imul(t ^ t>>>7,61 | t) ^ t; return ((t ^ t>>>14) >>> 0)/4294967296; };
  let epics = 0, wins = 0, attempts = 0;
  while (wins < 400 && attempts < 700) {
    attempts++;
    const state = rushParty(33);
    state.partyLevel = 33; state.partyXp = 20*32+10;
    for (const hero of state.heroes) { hero.xp = state.partyXp; hero.gear['Main Hand'] = G.scalableLegendary(G.iceMission,hero.kind); hero.hp = G.totals(hero).hp; }
    state.regionalBossClears = ['stoneback-troll','cyclops-warlord','two-headed-ogre','vortex-eye-beast'];
    state.fourfoldWins = 1;
    const out = G.bossRushStep(state,G.fourfoldMission,rng);
    if (!out.victory) continue;
    wins++;
    if (state.bossRushPool.some(item => item.scalableEpic === G.fourfoldMission)) epics++;
  }
  assert.equal(wins,400);
  assert.ok(attempts <= 430, 'attempts='+attempts+' for 400 wins');
  assert.ok(epics >= 8 && epics <= 34, 'epics='+epics+' of '+wins);
});

test('Fourfold rush trial: deterministic, non-mutating, and closed to a merely adequate party', () => {
  const strong = rushParty(33);
  strong.partyLevel = 33; strong.partyXp = 20*32+10;
  for (const hero of strong.heroes) { hero.xp = strong.partyXp; hero.gear['Main Hand'] = G.scalableLegendary(G.iceMission,hero.kind); hero.hp = G.totals(hero).hp; }
  strong.regionalBossClears = ['stoneback-troll','cyclops-warlord','two-headed-ogre','vortex-eye-beast'];
  strong.fourfoldWins = 1;
  const trial = G.bossRushTrial(strong,G.fourfoldMission);
  assert.equal(trial.wins,20);
  assert.equal(trial.ready,true);
  assert.deepEqual(G.bossRushTrial(strong,G.fourfoldMission),trial);
  assert.equal(strong.fourfoldWins,1);
  assert.equal(strong.bossRushPool,undefined);
  const bare = rushParty(33);
  bare.partyLevel = 33; bare.partyXp = 20*32+10;
  for (const hero of bare.heroes) { hero.xp = bare.partyXp; hero.hp = G.totals(hero).hp; }
  bare.regionalBossClears = ['stoneback-troll','cyclops-warlord','two-headed-ogre','vortex-eye-beast'];
  bare.fourfoldWins = 1;
  const bareTrial = G.bossRushTrial(bare,G.fourfoldMission);
  assert.equal(bareTrial.ready,false);
});

test('Dragon off-hands: the Sorcerer focus and Rogue knife join both Frostbound pickers', () => {
  const state = heroes('Sorcerer','Rogue','Warrior','Mage');
  const fixed = Object.fromEntries(G.iceRewardChoices(state).map(c => [c.kind,c.item]));
  assert.equal(fixed.SorcererFocus.name,'Frostbound Crystal Focus');
  assert.equal(fixed.SorcererFocus.slot,'Off Hand');
  assert.equal(fixed.SorcererFocus.type,'focus');
  assert.equal(fixed.SorcererFocus.iceClass,'Sorcerer');
  assert.equal(fixed.RogueKnife.name,'Frostbound Wind Knife');
  assert.equal(fixed.RogueKnife.slot,'Off Hand');
  assert.equal(fixed.RogueKnife.type,'light weapon');
  assert.equal(fixed.RogueKnife.iceClass,'Rogue');
  const legendary = Object.fromEntries(G.iceLegendaryChoices(state).map(c => [c.kind,c.item]));
  assert.equal(legendary.SorcererFocus.name,'Legendary Frostbound Crystal Focus');
  assert.equal(legendary.SorcererFocus.slot,'Off Hand');
  assert.equal(legendary.RogueKnife.name,'Legendary Frostbound Wind Knife');
  assert.ok(G.validScalableEpic(legendary.SorcererFocus));
  assert.ok(G.validScalableEpic(legendary.RogueKnife));
  const forged = {...legendary.SorcererFocus,slot:'Main Hand'};
  assert.equal(G.validScalableEpic(forged),false);
  const sorcerer = state.heroes[0]; sorcerer.level = 33;
  assert.equal(G.itemStats(legendary.SorcererFocus,sorcerer).power,70);
});

test('Dragon off-hands: both claims land in the bag, elite and Boss Rush banked alike', () => {
  const fixed = heroes('Sorcerer','Rogue','Cleric','Mage');
  fixed.heroes.forEach(h => { h.level = 28; h.hp = G.totals(h).hp; });
  fixed.foundryUnlocked = true;
  assert.ok(G.acceptMission(fixed,G.iceMission));
  for (let step = 0; step < 5; step++) { G.start(fixed); fixed.battle.enemies.forEach(e => e.hp = 0); G.advance(fixed,() => .99); }
  assert.equal(fixed.iceRewardPending,true);
  fixed.bag.push(...fixed.loot.splice(0));
  assert.equal(G.claimIceReward(fixed,'SorcererFocus'),true);
  assert.equal(fixed.bag.at(-1).name,'Frostbound Crystal Focus');
  const elite = heroes('Sorcerer','Rogue','Cleric','Mage');
  elite.heroes.forEach(h => { h.level = 28; h.hp = G.totals(h).hp; });
  elite.foundryUnlocked = true;
  elite.campaignClears = [G.iceMission];
  assert.ok(G.acceptMission(elite,G.eliteIceMission));
  for (let step = 0; step < 5; step++) { G.start(elite); elite.battle.enemies.forEach(e => e.hp = 0); G.advance(elite,() => .99); }
  assert.equal(elite.iceLegendaryPending,true);
  elite.bag.push(...elite.loot.splice(0));
  assert.equal(G.claimIceLegendary(elite,'RogueKnife'),true);
  assert.equal(elite.bag.at(-1).name,'Legendary Frostbound Wind Knife');
  const banked = heroes('Sorcerer','Rogue','Cleric','Mage');
  banked.bossRushLegendary = 1;
  assert.equal(G.claimBossRushLegendary(banked,'SorcererFocus'),true);
  assert.equal(banked.bag.at(-1).name,'Legendary Frostbound Crystal Focus');
  assert.equal(banked.bossRushLegendary,0);
});

test('Dragon off-hands: claimed pieces survive a save round trip and a renamed piece is rejected', async () => {
  const state = heroes('Sorcerer','Rogue','Cleric','Mage');
  state.heroes.forEach(h => { h.level = 28; h.hp = G.totals(h).hp; });
  const fixed = Object.fromEntries(G.iceRewardChoices(state).map(c => [c.kind,c.item]));
  state.bag.push(fixed.SorcererFocus,fixed.RogueKnife);
  const good = downloadFrom(browser(JSON.stringify(state))).payload;
  const fresh = browser();
  fresh.openGame(); fresh.gameClick('choose-file');
  await fresh.chooseSave(good);
  assert.equal(fresh.dialog.open,false);
  assert.deepEqual(fresh.state().bag.map(i => i.name),['Frostbound Crystal Focus','Frostbound Wind Knife']);
  const tampered = JSON.parse(good);
  tampered.campaign.bag[0] = {...tampered.campaign.bag[0],name:'Frostbound Crystal Focuss'};
  const page = browser(JSON.stringify(heroes('Rogue')));
  page.openGame();
  await page.chooseSave(JSON.stringify(tampered));
  assert.match(page.dialog.innerHTML,/not a valid Aethervale save/);
});
