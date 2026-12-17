import {ITEMS,PACK_CAPACITY,itemDefinition,packCount,craftBandage,fitWeapon,transferLootReceipt,previewLoot,discardItem,lootSpace} from './backpack.js';
import {WEAPONS} from './armory-state.js';

import {itemIcon} from './item-icons.js';
import {itemLabel,itemPurpose,weaponSupplyLabel} from './item-ui.js';
export {itemIcon} from './item-icons.js';

export function createBackpackUI({getState,equip,use,close,changed,announce}){
 const root=document.createElement('section');root.id='backpack';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','pack-title');root.innerHTML=`<div class="pack-sheet"><header><i class="pack-header-emblem" aria-hidden="true">${itemIcon('pack')}</i><div><p class="eyebrow" id="pack-kicker">BLACKWATER · FIELD EQUIPMENT</p><h2 id="pack-title">Field pack</h2></div><button class="text-button" id="pack-close">Return <kbd>B</kbd></button></header><div class="pack-status"><span id="pack-health"></span><span id="pack-rack"></span><div class="pack-storage"><span id="pack-capacity"></span><div class="pack-capacity-track" aria-hidden="true"><i id="pack-capacity-fill"></i><b id="pack-capacity-gain"></b></div></div></div><nav class="pack-tabs" aria-label="Pack category"><button id="pack-supplies">Supplies</button><button id="pack-weapons">Weapons</button><button id="pack-container" hidden>Container</button></nav><div class="pack-layout"><div><p class="eyebrow" id="pack-list-label"></p><div id="pack-grid"></div></div><article id="pack-detail" aria-label="Selected equipment"></article></div><footer><p id="pack-message" role="status"></p></footer><p class="pack-navigation keyboard-note"><span><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> Select</span><span><kbd>Enter</kbd> Confirm</span></p></div>`;document.body.append(root);
 let bench=false,tab='supplies',selected='dressing',stash=null,container=null,lastTab='supplies',makingRoom=false;const remembered={supplies:'dressing',weapons:null};
 const el=id=>root.querySelector('#'+id),button=(label,fn,disabled=false,action='')=>{const b=document.createElement('button');b.className='primary';b.textContent=label;b.disabled=disabled;b.onclick=fn;if(action)b.dataset.action=action;return b;};
 const rackHint=document.createElement('p');rackHint.id='pack-rack-hint';rackHint.textContent=matchMedia('(pointer:coarse)').matches?'Choose a weapon, then Equip.':'Wheel cycles carried weapons · choose any weapon here.';el('pack-grid').before(rackHint);
 function revealSelection(){el('pack-grid').querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});}
 // Narrow layouts scroll the item grid while keeping the selected action visible.
 // Reveal after layout settles without moving keyboard focus or changing the selection.
 let revealFrame=0;window.addEventListener('resize',()=>{cancelAnimationFrame(revealFrame);revealFrame=requestAnimationFrame(()=>{if(!root.hidden&&!stash)revealSelection();});},{passive:true});
 function switchTab(next,choice=null,makeSpace=false){if(!stash)remembered[tab]=selected;stash=null;makingRoom=makeSpace;tab=lastTab=next;if(choice)remembered[next]=choice;selected=remembered[next]||getState().weapon;render(makeSpace?'Craft or discard to make room.':'');revealSelection();}
 el('pack-close').onclick=close;el('pack-supplies').onclick=()=>switchTab('supplies');el('pack-weapons').onclick=()=>switchTab('weapons');el('pack-container').onclick=showContainer;
 function showContainer(){if(!container)return;remembered[tab]=selected;stash=container;makingRoom=false;render();(el('pack-grid').querySelector('button:not(:disabled)')||el('pack-make-room')||el('pack-close')).focus();}
 function makeBandage(){if(craftBandage(getState(),bench)){changed('craft');const msg=bench?'+2 bandages':'+1 bandage';announce(msg);if(!bench)selected=remembered.supplies='bandage';else selected='cloth';render(msg);el('pack-grid').querySelector('.selected')?.focus();}};
 function render(message=''){
  root.classList.toggle('at-bench',bench);root.classList.toggle('is-looting',!!stash);root.dataset.category=stash?'container':tab;delete root.dataset.itemKind;const s=getState(),p=s.backpack;el('pack-title').textContent=bench?'Workbench':stash?stash.name:'Field pack';el('pack-kicker').textContent=bench?'FIELD MEDICINE':stash?'SEARCHED':'BLACKWATER';el('pack-health').textContent=`HEALTH ${Math.ceil(s.health)} / 100`;el('pack-rack').textContent=`${WEAPONS.filter(w=>s.armory[w.id].owned).length} WEAPONS`;el('pack-capacity').textContent=`POUCH ${packCount(s)} / ${PACK_CAPACITY}`;el('pack-message').textContent=message;
  el('pack-container').hidden=!container;el('pack-container').setAttribute('aria-pressed',String(!!stash));el('pack-capacity-fill').style.width=packCount(s)/PACK_CAPACITY*100+'%';el('pack-capacity-gain').style.width='0%';root.classList.toggle('pack-full',packCount(s)>=PACK_CAPACITY);
  el('pack-supplies').setAttribute('aria-pressed',String(!stash&&tab==='supplies'));el('pack-weapons').setAttribute('aria-pressed',String(!stash&&tab==='weapons'));
  const grid=el('pack-grid'),detail=el('pack-detail');grid.replaceChildren();detail.replaceChildren();grid.className=stash?'loot-list':tab==='weapons'?'weapon-list':'supply-grid';el('pack-list-label').textContent=stash?'CONTAINER CONTENTS':tab==='weapons'?'WEAPON RACK':'CONTENTS';rackHint.hidden=!!stash||tab!=='weapons';
  if(stash){
   const loot=p.remaining[stash.id]||{},entries=Object.entries(loot).filter(([,n])=>n>0);for(const [id,n]of entries){const b=button('',()=>{const taken=transferLootReceipt(s,stash,id);if(taken)changed('collect',[taken]);render(taken?`${taken.count} × ${itemLabel(taken.id)} added.`:'No room. Supplies stay here.');(grid.querySelector('button:not(:disabled)')||el('pack-close')).focus();});
    const carried=ITEMS[id]?p.items[id]:id==='dressing'?s.medkits:null,space=lootSpace(s,id),loose=!!ITEMS[id],def=itemDefinition(id),w=WEAPONS.find(w=>w.id===def?.weapon),melee=w?.kind==='melee',duplicate=id.startsWith('weapon-')&&s.armory[w?.id]?.owned,reserve=w?(w.id===s.weapon?s.reserve:s.armory[w.id].reserve):0,gain=w?Math.min(w.capacity,999-reserve):0,gainLabel=w?weaponSupplyLabel(w,gain):'';
    b.classList.add('loot-item');b.disabled=space<1;b.innerHTML=`${itemIcon(id)}<span>${itemLabel(id)}<small>${space<1?(loose?'Pouch full':id.startsWith('weapon-')?(melee?'Already carried':'Reserves full'):'Reserves full'):loose?itemPurpose(id)+' · Have '+carried+(space<n?' · Fits '+space:''):id.startsWith('ammo-')?reserve+' in reserve':duplicate?gainLabel:'Adds to weapon rack'}</small></span><b>×${n}</b>`;
    b.setAttribute('aria-label',duplicate&&!b.disabled?'Take '+gainLabel+' from '+def.name:'Take '+def.name);grid.append(b);}
   if(!entries.length)grid.innerHTML='<p class="pack-empty">Picked clean.</p>';
   detail.innerHTML=`<div class="loot-capacity" hidden><span class="eyebrow">POUCH SPACE</span><strong>${PACK_CAPACITY-packCount(s)} <small>FREE</small></strong></div><div class="loot-manifest"><p id="pack-forecast"></p><p id="pack-leftovers"></p></div><p class="loot-quick-hint"><kbd>E</kbd> Take all<br><kbd>B</kbd> Leave container</p>`;
   const forecast=previewLoot(s,stash),pouchGain=forecast.packed.filter(item=>ITEMS[item.id]).reduce((sum,item)=>sum+item.count,0),describe=items=>items.map(p=>p.count+' × '+itemLabel(p.id)).join(' · ');
   detail.querySelector('.loot-quick-hint').textContent=forecast.packed.length?'Choose a stack, or take everything that fits.':entries.length?forecast.left.some(item=>ITEMS[item.id])?'Open Supplies to make room.':'Already carried / reserves full.':'There is nothing left to take.';
   el('pack-capacity').textContent=pouchGain?`POUCH ${packCount(s)} → ${packCount(s)+pouchGain} / ${PACK_CAPACITY}`:`POUCH ${packCount(s)} / ${PACK_CAPACITY}`;el('pack-capacity-gain').style.left=packCount(s)/PACK_CAPACITY*100+'%';el('pack-capacity-gain').style.width=pouchGain/PACK_CAPACITY*100+'%';el('pack-forecast').hidden=!forecast.packed.length||!forecast.left.length;el('pack-forecast').textContent=forecast.packed.length?(forecast.left.length?'Will pack: '+describe(forecast.packed):'All items fit.'):entries.length?'Nothing fits right now.':'This container is empty.';
   el('pack-leftovers').hidden=!forecast.left.length||!forecast.packed.length;el('pack-leftovers').textContent=forecast.left.length?'Stays here: '+describe(forecast.left):'';
   const takeLabel=!entries.length?'Picked clean':!forecast.packed.length?'Nothing fits':forecast.left.length?'Take what fits':'Take all';
   detail.append(button(takeLabel,()=>{const collected=[];for(const id of Object.keys(loot)){const result=transferLootReceipt(s,stash,id);if(result)collected.push(result);}if(collected.length){changed('collect',collected);close();return;}render('Nothing fits. Supplies stay here.');el('pack-close').focus();},!entries.some(([id])=>lootSpace(s,id)>0)));const take=detail.lastChild;take.id='pack-take-all';take.setAttribute('aria-label',takeLabel);take.innerHTML=`<span>${takeLabel}</span><kbd class=keyboard-note aria-hidden=true>E</kbd>`;take.hidden=!entries.length;
   if(!forecast.packed.length&&packCount(s)>=PACK_CAPACITY&&forecast.left.some(item=>ITEMS[item.id])){take.hidden=true;const room=button('Make room',()=>{const spare=p.items.cloth>=2&&p.items.antiseptic?'cloth':Object.keys(ITEMS).filter(id=>p.items[id]>0).sort((a,b)=>p.items[b]-p.items[a])[0];switchTab('supplies',spare,true);grid.querySelector('.selected')?.focus();});room.id='pack-make-room';room.setAttribute('aria-label','Make room');room.innerHTML='<span>Make room</span><kbd class=keyboard-note aria-hidden=true>E</kbd>';detail.append(room);}return;
  }
  if(tab==='supplies'){
   const ids=['dressing',...Object.keys(ITEMS)];if(!ids.includes(selected))selected='dressing';for(const id of ids){const def=itemDefinition(id),n=id==='dressing'?s.medkits:p.items[id],b=document.createElement('button');b.className='pack-item'+(selected===id?' selected':'')+(n<1?' is-empty':'');b.setAttribute('aria-pressed',String(selected===id));b.setAttribute('aria-label',def.name+', '+n);b.innerHTML=`${itemIcon(id)}<span>${itemLabel(id)}<small>${id==='dressing'?'MEDICAL BELT':def.heal?'RECOVERY':'MATERIAL'}</small></span><b>×${n}</b>`;b.onclick=()=>{selected=remembered.supplies=id;render();grid.querySelector('.selected')?.focus();};grid.append(b);}
   const def=itemDefinition(selected),n=selected==='dressing'?s.medkits:p.items[selected];detail.innerHTML=`<div class="pack-illustration">${itemIcon(selected)}</div><p class="eyebrow">${def.heal?(n>0?'RECOVERY':'RECOVERY · +'+def.heal+' HEALTH'):'SALVAGED MATERIAL'}</p><h3>${itemLabel(selected)}</h3>${selected==="scrap"?"<p>8 fittings · +20% damage</p>":""}`;
   if(def.heal&&n>0){const preview=document.createElement('div'),gain=n>0?Math.min(def.heal,100-s.health):0;preview.className='pack-health-preview';preview.innerHTML=`<div><span>HEALTH</span><strong>${Math.ceil(s.health)}${gain>0?' <i>→</i> '+Math.ceil(s.health+gain):' / 100'}</strong><small>${n<1?'NONE CARRIED':gain>0?'+'+Math.ceil(gain):''}</small></div><div class="pack-health-track" aria-hidden="true"><i style="width:${s.health}%"></i><b style="left:${s.health}%;width:${gain}%"></b></div>`;detail.querySelector('h3').after(preview);}
   const making=selected==='bandage'&&n<1;if(selected==='cloth'||selected==='antiseptic'||making){const recipe=document.createElement('div');recipe.className='pack-recipe';recipe.innerHTML=`<p class=eyebrow>${bench?'MATERIALS':'ONE BANDAGE'}</p><div><span class="${p.items.cloth>=2?'ready':''}">${itemIcon('cloth')}<b>${p.items.cloth} / 2</b> Cloth</span><i>+</i><span class="${p.items.antiseptic>=1?'ready':''}">${itemIcon('antiseptic')}<b>${p.items.antiseptic} / 1</b> Antiseptic</span></div>`;detail.append(recipe);}
   if(bench&&detail.querySelector('.pack-recipe')){
     const result=document.createElement('div');
     result.className='bench-result';
     const needed=[p.items.cloth<2&&(2-p.items.cloth)+' cloth',!p.items.antiseptic&&'1 antiseptic'].filter(Boolean);
     result.innerHTML=itemIcon('bandage')+'<strong>Bandage ×2</strong><span>'+(needed.length?'Need '+needed.join(' + '):'Pouch '+packCount(s)+' → '+(packCount(s)-1))+'</span>';
     detail.append(result);
   }
   if(making)detail.append(button(bench?'Craft ×2':'Craft bandage',makeBandage,p.items.cloth<2||p.items.antiseptic<1,'craft'));
   else if(def.heal)detail.append(button(n<1?'None carried':s.health>=100?'Health is full':'Use '+def.short,()=>use(selected),n<1||s.health>=100));
   else if(selected==='scrap')detail.append(button(p.fittings[s.weapon]?'Equipped weapon reinforced':'Reinforce '+WEAPONS.find(w=>w.id===s.weapon).name,()=>{if(fitWeapon(s,s.weapon)){changed();render('Equipped weapon reinforced.');grid.querySelector('.selected')?.focus();}},n<8||p.fittings[s.weapon]));
   else detail.append(button(bench?'Craft ×2':'Craft bandage',makeBandage,p.items.cloth<2||p.items.antiseptic<1,'craft'));
   if(selected==='bandage'&&n>0&&p.items.cloth>=2&&p.items.antiseptic>=1)detail.append(button(bench?'Craft ×2':'Craft another',makeBandage,false,'craft'));
   if(selected!=='dressing'&&n>0){
    const label='Discard 1 × '+def.short;
    let until=0;
    const discard=button(label,()=>{
      if(performance.now()>=until){
        until=performance.now()+3000;
        const question='Discard '+def.short+'?';
        discard.firstChild.nodeValue=question;discard.setAttribute('aria-label',question);
        setTimeout(()=>{
          if(!discard.isConnected||performance.now()<until)return;
          discard.firstChild.nodeValue=label;discard.setAttribute('aria-label',label);
        },3010);
        return;
      }
      if(discardItem(s,selected)){changed();render('1 × '+def.short+' discarded.');grid.querySelector('.selected')?.focus();}
    },false,'discard');
    detail.append(discard);
   }
  }else{
   for(const w of WEAPONS){const owned=s.armory[w.id].owned,current=s.weapon===w.id,b=document.createElement('button');b.className='pack-weapon'+(selected===w.id?' selected':'')+(owned?'':' is-undiscovered');b.setAttribute('aria-pressed',String(selected===w.id));b.setAttribute('aria-label',w.name+(current?', equipped':owned?', carried':', undiscovered'));b.innerHTML=`${itemIcon('weapon-'+w.id)}<span>${w.name}<small>${owned&&w.capacity?(current?s.ammo:s.armory[w.id].ammo)+' / '+(current?s.reserve:s.armory[w.id].reserve)+(w.kind==='saw'?' FUEL':''):''}</small></span><i class="pack-equipped" aria-hidden="true">${current?'◆':''}</i>`;b.onclick=()=>{selected=remembered.weapons=w.id;render();grid.querySelector('.selected')?.focus();};grid.append(b);}
   const w=WEAPONS.find(w=>w.id===selected)||WEAPONS[0],a=s.armory[w.id],current=s.weapon===w.id;detail.innerHTML=`<div class="pack-illustration">${itemIcon('weapon-'+w.id)}</div><p class="eyebrow">${p.fittings[w.id]?'REINFORCED · +20% DAMAGE':a.owned?'RECOVERED EQUIPMENT':'SEARCH BLACKWATER'}</p><h3>${w.name}</h3><p>${w.description.replace(/ No ammunition needed\./,'')}</p><p class="pack-ammunition">${w.capacity?`${current?s.ammo:a.ammo} loaded / ${current?s.reserve:a.reserve} ${w.kind==='saw'?'fuel':'reserve'}`:''}</p><dl class="pack-weapon-facts"><div><dt>${w.kind==='melee'||w.kind==='saw'?'Reach':'Range'}</dt><dd>${w.range} m</dd></div><div><dt>Damage</dt><dd>${Math.round(w.damage*(p.fittings[w.id]?1.2:1))}${w.pellets?' × '+w.pellets:''}</dd></div></dl>`;
   if(!a.owned||!w.capacity)detail.querySelector('.pack-ammunition').remove();
   root.dataset.itemKind=w.kind;const facts=detail.querySelector('.pack-weapon-facts');detail.querySelector('h3').after(facts);
   if(a.owned&&w.capacity){const loaded=current?s.ammo:a.ammo,reserve=current?s.reserve:a.reserve,meter=document.createElement('div');meter.className='pack-load-preview';meter.innerHTML=`<div><span>${w.kind==='saw'?'FUEL TANK':'LOADED'}</span><strong>${loaded} <small>/ ${w.capacity}</small></strong><b>${reserve} ${w.kind==='saw'?'SPARE FUEL':'RESERVE'}</b></div><div class=pack-load-track role=meter aria-label="${w.kind==='saw'?'Fuel tank':'Loaded ammunition'}" aria-valuemin=0 aria-valuemax=${w.capacity} aria-valuenow=${loaded} style="--chambers:${Math.min(w.capacity,30)}"><i style="width:${loaded/w.capacity*100}%"></i></div>`;facts.after(meter);detail.querySelector('.pack-ammunition').remove();}
   if(w.kind==='melee'){const controls=document.createElement('p');controls.className='pack-use-note';controls.textContent=matchMedia('(pointer:coarse)').matches?'SWING uses this weapon. PUNCH uses your fist.':'Fire swings this weapon · F punches with your fist.';detail.append(controls);}
   detail.append(button(!a.owned?'Not yet found':s.weapon===w.id?'Equipped':'Equip '+w.name,()=>{equip(w.id);changed();render();grid.querySelector('.selected')?.focus();},!a.owned||s.weapon===w.id));detail.append(button(p.fittings[w.id]?'Reinforced':`Reinforce · ${p.items.scrap} / 8 fittings`,()=>{if(fitWeapon(s,w.id)){changed();render('Weapon reinforced.');grid.querySelector('.selected')?.focus();}},!a.owned||p.fittings[w.id]||p.items.scrap<8));detail.lastChild.hidden=!a.owned;
  }
  // Recovery stays in the same container until the player explicitly returns.
  const roomReady=makingRoom&&container&&previewLoot(s,container).packed.some(item=>ITEMS[item.id]);
  if(roomReady){
   for(const child of [...detail.children])if(child.matches('button,.pack-recipe,.pack-health-preview'))child.remove();
   detail.append(button('Back to container',showContainer,false,'return'));
  }
  // Keep the useful action visible while long weapon descriptions scroll.
  const recovery=makingRoom?detail.querySelector('button[data-action=craft]:not(:disabled),button[data-action=discard]:not(:disabled)'):null;
  const craftInstead=detail.querySelector('button').disabled?detail.querySelector('button[data-action=craft]:enabled'):null;
  const primary=detail.querySelector('button[data-action=return]')||recovery||craftInstead||(tab==='weapons'?detail.querySelector('button:not(:disabled)'):null)||detail.querySelector('button');primary.id='pack-primary';primary.classList.add('pack-confirm');primary.setAttribute('aria-label',primary.textContent);const key=document.createElement('kbd');key.className='keyboard-note';key.setAttribute('aria-hidden','true');key.textContent='E';primary.append(key);
  const confirm=root.querySelector('.pack-navigation>span:nth-child(2)');confirm.hidden=primary.disabled;confirm.innerHTML=primary.disabled?'':`<kbd>Enter</kbd> / <kbd>E</kbd> ${primary.dataset.action==='return'?'Back to container':primary.textContent.startsWith('Discard')?'Discard':primary.textContent.startsWith('Craft ')?'Craft':primary.textContent.startsWith('Reinforce')?'Reinforce':tab==='weapons'?'Equip':selected==='scrap'?'Reinforce':'Use'}`;
  const copy=document.createElement('div'),actions=document.createElement('div');copy.className='pack-detail-copy';copy.tabIndex=0;copy.setAttribute('aria-label','Item details');actions.className='pack-actions';
  for(const child of [...detail.children])(child.tagName==='BUTTON'||child.matches('.pack-recipe,.pack-health-preview,.pack-load-preview')?actions:copy).append(child);detail.append(copy,actions);
 }
 root.addEventListener('keydown',event=>{
  // Selected equipment confirms once; pointer clicks still select before acting.
  if(!stash&&(event.code==='KeyE'||event.code==='Enter'&&el('pack-grid').contains(event.target))){event.preventDefault();event.stopPropagation();if(!event.repeat)el('pack-primary')?.click();return;}
  if(stash&&event.code==='KeyE'&&!event.repeat){
   event.preventDefault();event.stopPropagation();const room=el('pack-make-room');if(room){room.click();return;}const take=el('pack-take-all');
   // A full pouch must not dismiss the find as though it was collected.
   // Keep the saved contents visible and make the next useful action clear.
   if(take?.disabled){const remaining=Object.entries(getState().backpack.remaining[stash.id]||{}).filter(([,n])=>n>0),empty=!remaining.length,loose=remaining.some(([id])=>ITEMS[id]),message=empty?'Picked clean.':loose?'Pouch full. Open Supplies.':'Already carried or reserves full.';el('pack-message').textContent=message;announce(message);if(!empty)el(loose?'pack-supplies':'pack-weapons').focus();return;}
   take?.click();return;
  }
  const grid=el('pack-grid'),keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'];
  if(grid.contains(event.target)&&keys.includes(event.code)){
   const buttons=[...grid.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(document.activeElement);if(!buttons.length)return;
   const columns=Math.max(1,getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length),step=event.code==='ArrowUp'?-columns:event.code==='ArrowDown'?columns:event.code==='ArrowLeft'?-1:1,next=event.code==='Home'?0:event.code==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,index+step));
   event.preventDefault();event.stopPropagation();let target=buttons[next];if(!stash){target.click();target=grid.querySelector('.selected')||target;}target.focus();target.scrollIntoView({block:'nearest',inline:'nearest'});return;
  }
  if(event.target.closest('.pack-tabs')&&['ArrowLeft','ArrowRight'].includes(event.code)){
   const tabs=[...root.querySelectorAll('.pack-tabs button')].filter(b=>!b.hidden),index=tabs.indexOf(document.activeElement),target=tabs[(index+(event.code==='ArrowLeft'?-1:1)+tabs.length)%tabs.length];event.preventDefault();event.stopPropagation();target.click();target.focus();
  }
 });
 return {root,render,reset(){makingRoom=false;remembered.supplies='dressing';remembered.weapons=null;tab=lastTab='supplies';selected='dressing';},rememberWeapon(id){if(getState().armory[id]?.owned){remembered.weapons=id;lastTab='weapons';}},open(source=null,atBench=false){bench=atBench;makingRoom=false;container=stash=source;tab=bench?'supplies':lastTab;selected=bench?'cloth':remembered[tab]||(tab==='weapons'?getState().weapon:'dressing');root.hidden=false;render();const target=stash?(el('pack-grid').querySelector('button:not(:disabled)')||el('pack-supplies')):el('pack-grid').querySelector('.selected');(target||el('pack-close')).focus({preventScroll:true});if(!stash)revealSelection();},close(){if(!stash&&!bench)remembered[tab]=selected;bench=false;root.hidden=true;stash=container=null;makingRoom=false;}};
}
