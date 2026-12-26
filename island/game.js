import {createKeeperFuse} from './keeper-fuse.js';
import {batchFieldCases} from './field-cases.js';
import {transitCaseFactory} from './transit-case.js';
import {sleepHiddenBranch,prepareRenderer,queueEntryShaders} from './render-lifecycle.js';
import {onGearProgress} from '../assets/touch-assets.js';
import {loadGlb} from '../assets/load-glb.js';
import {createFirstPersonMotion} from './first-person-motion.js';
import {createFirstPersonBody} from './first-person-body.js';
import {installGameplayInput,wrapHeading} from './gameplay-input.js';
import {locomotion,resetLocomotion,bodyClear} from './traversal.js';
import {SHOVE,shoveTarget,interruptEnemy} from './shove.js';
import {surfaceHit} from './surface-hit.js';
import {impactContact,prepareImpactContacts} from './impact-contact.js';
import {createActionHands} from './action-hands.js';
import {createCrimsonVisuals} from './crimson-visuals.js';
import {CRIMSON,crimsonCandidate,inCrimsonReach,advanceCrimson} from './close-combat.js';
import {createBackpackUI} from './backpack-ui.js';
import {createFieldUI} from './field-ui.js';
import {canPickup} from './item-ui.js';
import {canReachPickup,canReachBench} from './interaction-target.js';
import {searchFocused,SEARCH_DURATION} from './search-motion.js';
import {itemDefinition,consumeRemedy,openStash,weaponDamageMultiplier} from './backpack.js';
import {createLootPlan} from './loot-plan.js';
import {createLootVisuals,dressWeaponFinds} from './loot-visuals.js';
import {updateWeaponFinds} from './field-weapon-batches.js';
import {createCoopWorld} from './coop-world.js';
import {SURVIVORS,survivorResponse,claimSurvivorSupply} from './survivor-roles.js';
import {PLACES,CONTACT,discoverPlaces,contactResponse,claimContactSupply,claimNoteSupply} from './places.js';
import {loadExploration} from './exploration.js';
import {hearNoise} from './enemy-behavior.js';
import * as T from '../vendor/three.module.js';
import {createWorldData,createColliders,SpatialGrid,LANDMARKS,SPAWN,regionAt,roadAt,groundHeight,effectFloorHeight,clamp,SAVE_KEY,stationPosition,KEEPER_FUSE,HOSPITAL_GENERATOR} from './data.js';
import {createWorld} from './world.js';
import {updateContactCasters} from './surface-art.js';
import {installCoastalFog} from './surface-art.js';
import {createEnvironment, ENVIRONMENT_SEED} from './environment.js';
import {lightingDefaults, streetlampResponse, wetSurfaceResponse} from './lighting-tuning.js';
import {createPlanarReflection} from './planar-reflection.js';
import {contactShadow} from './contact-shadow.js';
import {loadActors,updateEnemies,damageEnemy,Soundscape,setEnemyAction,resetNavigation,cullActorViews,groundEnemyFeet} from './actors.js';
import {installSunCasters} from './sun-casters.js';
import {freshState,readSave,writeSave,stepPlayer,supportHeight,viewCeiling,objective,allRelaysRestored,restoredRelayCount,restoreRelay,rayBox,clearShot} from './simulation.js';
import {clearShoreTrunk} from './data.js';
import {makeRifle} from './carbine.js';
import {createFeedback} from './feedback.js';
import {createPresentation} from './presentation.js';
import {FieldMap,targetBearing} from './map.js';
import {focusControl,menuNavigation} from './ui-controls.js';
import {loadScenery} from './scenery.js';
import {createInspection} from './inspection.js';
import {createFlight} from './dev-flight.js';
import {createArmoryModels} from './armory-models.js';
import {SALVAGE_RESPONSE} from './salvage-response.js';
import {WEAPONS,weaponProfile,storeAmmo,retainCase,spentCases,ejectCases,equip,collectWeapon,recoverWeapon,repeatsWhileHeld,supplyAmmo,hasAmmoSpace,finishReload,weaponCaches} from './armory-state.js';

const $=id=>document.getElementById(id),canvas=$('world'),touch=matchMedia('(pointer:coarse)').matches;
function setLoading(text,progress=0){const label=$('loading'),meter=$('loading-meter');if(label)label.textContent=text;if(meter){meter.hidden=!text||mode==='load-error';meter.firstElementChild.style.width=Math.round(clamp(progress,0,1)*100)+'%';}}
const params=new URLSearchParams(location.search),debug=params.has('debug');
const lightingReviewMode=debug&&params.has('lighting-review');
let state=freshState(),mode='loading',hasRun=false,settingsFrom='title',pin=null,vehicle=null,photo=null,actors=null,world=null,scene,camera,renderer;
let settings={sensitivity:1,volume:.45,quality:'balanced',guidance:'auto',motion:!matchMedia('(prefers-reduced-motion: reduce)').matches};
try{const s=JSON.parse(localStorage.getItem('blackwater-settings'));if(s){settings.sensitivity=clamp(Number(s.sensitivity)||1,.5,3);settings.volume=Number.isFinite(s.volume)?clamp(s.volume,0,1):.45;settings.quality=s.quality==='retro'&&s.pictureRevision!==4?'balanced':['retro','balanced','native'].includes(s.quality)?s.quality:settings.quality;if(['auto','always','compact'].includes(s.guidance))settings.guidance=s.guidance;settings.motion=typeof s.motion==='boolean'?s.motion:settings.motion;}}catch{}
const keys=new Set(),sound=new Soundscape(),input={forward:0,strafe:0,jump:false,sprint:false},stick={forward:0,strafe:0};
let firing=false,aiming=false,recoil=0,aim=0,reload=0,shotCooldown=0,hitTimer=0,damageTimer=0,contactSoundTimer=0,toastTimer=0,locationTimer=0,lastRegion='',autosave=0,interaction=null,restore=null,moving=false,toastReason=null,toastWeapon=null;
let frameTime=performance.now(),elapsed=0,uiElapsed=0,rifle,data,grid,supplyVisuals,stationVisuals=[],campVisuals=[],map,saveNotice='';
const frameSamples=[];let warmup=null;let presentation, planarRefl, forceRefl=true, fixedTime=null,generatorRun=null,fuseVisual,reviewScene=null,feedback,frameCost=16.7;
let exploration,recordOpen=null,voiceTimer=4,scenery,inspection,inspectionFrom='playing',armoryModels,flight,caches=[],cacheVisuals=[],charge=0,heat=0,barrelCooling=false,shotSequence=0,pendingStrike=null;
let localBody,actionHands,crimsonVisuals,crimson=null,punch=null,sawContact=0,shove=null,shoveCooldown=0,movementFrame={};
let pointerControls,coop=null,expeditionSession=false,weaponWasVisible=false,nextPunch=0,meleeFollowup=null;
let backpackUI,loot=[],lootVisuals,packFrom='playing',searchAction=null,healing=null;
const firstPersonMotion=createFirstPersonMotion(),fieldUI=createFieldUI({touch,getWeapon:()=>state.weapon});
const projectiles=[];let reloadCount=0,reloadSpent=0,reloadEjected=false,reloadCue=0;
function notify(message,seconds=4,reason=null){toastReason=reason;toastWeapon=reason?state.weapon:null;$('toast').textContent=message;$('toast').classList.add('show');toastTimer=seconds;}
function clearNotice(reason){if(toastReason!==reason)return;toastReason=toastWeapon=null;toastTimer=0;$('toast').classList.remove('show');}
function releaseCrimson(action){
 if(action.time>=CRIMSON.extract&&!action.organReleased){crimsonVisuals.releaseOrgan(actionHands.heart,action.frame.front,action.frame);action.organReleased=true;}
 coop?.action('release',{enemy:action.enemy.id});crimsonVisuals.end(action.enemy);action.enemy.finisherHeld=false;if(!action.enemy.alive)setEnemyAction(action.enemy,'dead');
}
function cancelActions(){meleeFollowup=null;pendingStrike=null;searchAction=null;healing=null;punch=null;shove=null;locomotion(state).buffer=locomotion(state).coyote=0;if(crimson){releaseCrimson(crimson);crimson=null;}}
function resetInput(){weaponWasVisible=false;pointerControls?.reset();cancelActions();firstPersonMotion.reset(true);locomotion(state).vx=locomotion(state).vz=0;keys.clear();firing=aiming=false;input.jump=false;stick.forward=stick.strafe=0;const knob=$('joystick').firstElementChild;if(knob)knob.style.transform='';}
function handsFree(){return !healing&&!crimson&&!shove&&!locomotion(state).vault&&!punch;}
function canUseWeapon(){return mode==='playing'&&!vehicle&&reload<=0&&handsFree();}
function canFireInput(){return canUseWeapon()&&!searchAction&&(['melee','saw'].includes(weaponProfile(state).kind)||!firstPersonMotion.obstructed);}
function canInteract(target){return mode==='playing'&&handsFree()&&!pendingStrike&&!searchAction&&!restore&&!!target&&canPickup(target,state)&&(!['weapon','stash','bench'].includes(target.kind)||reload<=0);}
function canAim(){return canFireInput()&&!firstPersonMotion.obstructed&&!['melee','saw'].includes(weaponProfile(state).kind);}
function releaseCombat(){meleeFollowup=null;firing=aiming=false;charge=0;pointerControls?.releaseCombat();}
function resetTravel(){input.jump=false;state.vy=0;resetLocomotion(state);firstPersonMotion.reset();movementFrame={};releaseCombat();}
function showHit(killed=false,duration=.15){$('hitmarker').classList.toggle('kill',killed);hitTimer=duration;}
function lock(){if(!touch&&mode==='playing')try{canvas.requestPointerLock?.()?.catch?.(()=>notify('Click the world to look around.'));}catch{notify('Click the world to look around.');}}
function unlock(){if(document.pointerLockElement)document.exitPointerLock();resetInput();}
function save(announce=false){if(state.health<=0)return false;if(actors){state.vehicles=actors.vehicles.map(v=>({x:v.x,z:v.z,angle:v.angle}));state.activeVehicle=vehicle?actors.vehicles.indexOf(vehicle):null;}if(expeditionSession){coop.progress();saveNotice='Co-op expedition active. Your solo journey is safe.';if(announce)notify(saveNotice);return true;}const success=writeSave(localStorage,state);saveNotice=success?'Journey saved on this device.':'Saving is unavailable in this browser.';if(announce)notify(saveNotice);return success;}
function closePanels(){backpackUI?.close();for(const id of ['map-screen','inspection','record-screen'])$(id).hidden=true;recordOpen=null;}
function showOverlay(kind){if(['dead','won'].includes(kind))closePanels();mode=kind;unlock();sound.pause(true);$('hud').hidden=true;$('overlay').hidden=false;$('pause-actions').hidden=kind!=='pause';$('settings').hidden=kind!=='settings';$('end-actions').hidden=!['dead','won'].includes(kind);$('retry').hidden=kind==='won';$('keep-exploring').hidden=kind!=='won';
  const titles={pause:'Paused',settings:'Options',dead:'The coast falls silent',won:'Signal received'};$('overlay-title').textContent=titles[kind];$('overlay-description').textContent=kind==='dead'?'Return to your shelter with supplies and signals intact.':kind==='won'?'Across the strait, a ferry horn answers. The emergency network is alive. For the first time in days, you are not alone.':kind==='pause'?regionAt(state.x,state.z):'';
  focusControl({pause:'resume',settings:'sensitivity',dead:'retry',won:'keep-exploring'}[kind]);
}
function resume(){mode='playing';sound.menu(false);$('overlay').hidden=true;$('map-screen').hidden=true;$('title').hidden=true;$('hud').hidden=false;resetInput();sound.pause(false);lock();}
function begin(continuing=false){expeditionSession=!!coop?.playing;fieldUI.clear();resetNavigation(grid);cancelActions();crimsonVisuals?.clear();actionHands?.clearBlood();feedback?.clear();searchAction=healing=null;nextPunch=0;backpackUI?.close();backpackUI?.reset();state=continuing?(readSave(localStorage)||freshState()):freshState();hasRun=true;firstPersonMotion.reset();movementFrame={};vehicle=null;photo=null;reload=0;charge=heat=shoveCooldown=0;barrelCooling=false;for(const p of projectiles)p.mesh.removeFromParent();projectiles.length=0;pendingStrike=null;restore=null;generatorRun=null;lastRegion='';autosave=0;damageTimer=contactSoundTimer=0;pin=null;
  for(let index=0;index<actors.vehicles.length;index++){const v=actors.vehicles[index],saved=state.vehicles[index];Object.assign(v,saved||v.home,{speed:0});v.root.position.set(v.x,effectFloorHeight(v.x,v.z,groundHeight(v.x,v.z))+.01,v.z);v.root.rotation.set(0,v.angle+Math.PI,0);v.updateContact();}if(state.activeVehicle!==null)vehicle=actors.vehicles[state.activeVehicle]||null;if(!continuing)save();
  for(const e of actors.enemies){const source=data.enemies.find(s=>s.id===e.id);Object.assign(e,{x:source.x,z:source.z,health:70,alive:!state.kills.includes(e.id),notice:0,hit:0,crimsonWindow:0,finisherHeld:false,pushX:0,pushZ:0,cooldown:0,path:[],navTimer:0,attackTimer:0,lastKnown:null,seesPlayer:false,sightTimer:0});setEnemyAction(e,e.alive?'idle':'dead');if(!e.alive)e.mixer.update(5);}
  if(continuing)clearShoreTrunk(state,data,grid);
  supplyVisuals.sync(state.collected);resume();sound.start().then(()=>sound.setVolume(settings.volume)).catch(()=>{});if(continuing)notify('Your journey continues.',3);updateHUD();
}
function returnTitle(){if(hasRun&&!expeditionSession)save();if(coop?.connection.active||coop?.session)coop.leave();closePanels();hasRun=false;mode='title';unlock();menuSound();$('overlay').hidden=true;$('hud').hidden=true;$('title').hidden=false;$('continue').hidden=!readSave(localStorage);$('begin').textContent='New game';focusControl($('continue').hidden?'begin':'continue');}
let mapFromPause=false;
function drawMap(){
  const target=pin??objective(state).target;
  map.draw(state,pin,target);
  $('map-bearing').textContent=target
    ?`${pin?'◆ '+(target.name==='Your waypoint'?target.name:'Waypoint · '+target.name):'◇ Objective · '+target.name} · ${targetBearing(state,target)}`
    :'No active objective';
  $('clear-pin').hidden=!pin;
  for(const button of $('journal-relays').querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(button.dataset.relay===pin?.id));
  }
}
function setMapPin(value){pin=value;drawMap();}
function renderMapRelays(){
  const list=$('journal-relays');
  list.replaceChildren();
  for(const relay of LANDMARKS.filter(p=>p.type==='relay')){
    const restored=state.relays.includes(relay.id);
    const row=document.createElement('li');
    row.classList.toggle('done',restored);
    const button=document.createElement('button');
    button.type='button';
    button.dataset.relay=relay.id;
    button.textContent=relay.name+(restored?' · Restored':'');
    button.onclick=()=>setMapPin(pin?.id===relay.id?null:relay);
    row.append(button);
    list.append(row);
  }
}
function openMap(){if(!['playing','pause','map'].includes(mode))return;
  if(mode==='map'){
    $('map-screen').hidden=true;
    if(mapFromPause){showOverlay('pause');focusControl('pause-map');}
    else resume();
    return;
  }
  mapFromPause=mode==='pause';mode='map';unlock();sound.pause(true);$('overlay').hidden=true;$('hud').hidden=true;$('map-screen').hidden=false;renderMapRelays();renderRecords();drawMap();$('map-save').textContent=saveNotice||'Progress saves at shelters, stations and every 45 seconds.';$('close-map').focus();}
function showSettings(from){settingsFrom=from;showOverlay('settings');if(from==='title')menuSound();}
function retry(){resetNavigation(grid);resetTravel();searchAction=healing=null;const camp=LANDMARKS.find(p=>p.id===state.checkpoint)||LANDMARKS[0];Object.assign(state,{x:camp.x+3,z:camp.z-4,health:100,stamina:100,vy:0,y:supportHeight(data,camp.x+3,camp.z-4)});state.reserve=Math.max(state.reserve,Math.min(16,weaponProfile(state).reserve));storeAmmo(state);for(const p of projectiles)p.mesh.removeFromParent();projectiles.length=0;pendingStrike=null;charge=heat=0;barrelCooling=false;generatorRun=null;state.medkits=Math.max(state.medkits,1);vehicle=null;reload=0;restore=null;damageTimer=contactSoundTimer=0;for(const e of actors.enemies){e.notice=0;e.lastKnown=null;e.path=[];e.navTimer=0;e.attackTimer=0;e.seesPlayer=false;e.cooldown=1;}save();resume();notify('Back at shelter. The signal is still alive.');}
function openPack(container=null,atBench=false){if(!['playing','pause'].includes(mode)||vehicle||reload>0||crimson)return;if(healing){notify('Finish applying the dressing first.');return;}clearNotice('search');packFrom=mode;searchAction=null;pendingStrike=null;mode='backpack';unlock();sound.pause(true);$('overlay').hidden=true;$('hud').hidden=true;backpackUI.open(container,atBench);}
function closePack(){backpackUI.close();if(packFrom==='pause')showOverlay('pause');else resume();}
function useRemedy(id='dressing'){
 const item=itemDefinition(id),n=id==='dressing'?state.medkits:state.backpack.items[id];if(!item?.heal||!n||state.health>=100||vehicle||reload>0||healing||crimson||shove||locomotion(state).vault||punch)return false;
 if(shove||locomotion(state).vault)return false;if(mode==='backpack'){packFrom='playing';closePack();}if(mode!=='playing')return false;searchAction=null;pendingStrike=null;releaseCombat();healing={id,time:0,duration:item.time};sound.play('reload',.1,.7);return true;
}
function heal(){if(!useRemedy('dressing')){if(state.health>=100)notify('You are already healthy.');else if(state.medkits<1){const alternative=['bandage','beer'].find(id=>state.backpack.items[id]>0);if(alternative)useRemedy(alternative);else notify('No remedies. Search cupboards, luggage and medical bags.');}}}
function updateScavenging(dt){
 if(healing){healing.time+=dt;if(healing.time>=healing.duration){const dose=consumeRemedy(state,healing.id);healing=null;if(dose){const recovered=Math.min(dose.heal,100-state.health);state.health+=recovered;sound.play('collect',.2);notify('Recovered '+recovered+' health.');save();}}}
 if(searchAction){const c=searchAction.container;if(Math.hypot(state.x-searchAction.x,state.z-searchAction.z)>1||Math.hypot(state.x-c.x,state.z-c.z)>3||!searchFocused(state,c)||!canReachPickup(state,c,grid,2.8)){searchAction=null;notify('Search interrupted.',4,'search');}else{searchAction.time+=dt;if(!searchAction.latch&&searchAction.time>=.22){searchAction.latch=true;sound.play('reload',.10,1.3);}if(searchAction.time>=SEARCH_DURATION){openStash(state,c);searchAction=null;save();openPack(c);}}}
 fieldUI.update(interaction,state,{search:searchAction,healing,restore,reloading:reload>0});
}
function doReload(){const w=weaponProfile(state);if(mode!=='playing'||vehicle||healing||searchAction||crimson||shove||locomotion(state).vault||punch||pendingStrike||reload>0||!w.capacity||state.ammo===w.capacity)return;if(state.reserve<=0){notify(w.kind==='saw'?'No spare fuel. Switch weapons or search for supplies.':(touch?'No reserve ammunition. Use PUNCH or search for supplies.':'No reserve ammunition. F to punch; search for supplies.'),4,'reserve');return;}firing=aiming=false;pointerControls?.releaseCombat();reloadCount=Math.min(w.capacity-state.ammo,state.reserve);reloadSpent=spentCases(state);reloadEjected=false;reloadCue=0;reload=w.reload;charge=0;sound.play('reload');updateHUD();}
function takeDamage(amount,source='contact'){if((mode!=='playing'&&!coop?.playing)||state.health<=0)return;const before=state.health;state.health=Math.max(0,state.health-amount*(vehicle?.25:1));if(state.health>=before)return;if(source==='contact'&&contactSoundTimer<=0){sound.play('bat-contact',.18,.92);contactSoundTimer=.45;}healing=null;searchAction=null;damageTimer=Math.max(damageTimer,source==='exhaustion'?.18:.45);restore=null;if(state.health<=0)showOverlay('dead');}
function wound(enemy,amount,point,showImpact=true,heavy=false,contactSound=true,incoming=null,attack=null,weapon=''){if(coop?.guest)coop.wound(enemy,amount,heavy);hearNoise([enemy],state.x,state.z,300);if(showImpact){if(crimson?.enemy!==enemy)point=impactContact(enemy,incoming?point.clone().addScaledVector(incoming,-4):camera.position,point);const impulse=incoming?incoming.clone():point.clone().sub(camera.position);if(impulse.lengthSq()<.0001)impulse.set(0,.25,-1);impulse.normalize();feedback.impact(point,true,impulse,heavy,T.MathUtils.clamp(amount/65,.75,1.45),weapon);const surface=surfaceHit(point,impulse,3,grid);if(surface)feedback.surface(surface,true,heavy);if(contactSound)sound.play('melee-flesh',heavy?.16:.10,heavy?.88:1.08);}const killed=damageEnemy(enemy,amount);if(killed&&!state.kills.includes(enemy.id))state.kills.push(enemy.id);if(attack)attack.killed ||= killed;showHit(attack?.killed??killed);return point;}
function trace(origin,direction,range,width=.9){const o=origin.toArray(),d=direction.toArray(),hits=[];for(const e of actors.enemies){if(!e.alive)continue;const distance=rayBox(o,d,{x:e.x,z:e.z,w:width,d:width,y:e.root.position.y,h:2.05},range);if(distance!==null&&clearShot(o,d,distance,grid))hits.push({enemy:e,distance,point:origin.clone().addScaledVector(direction,distance)});}return hits.sort((a,b)=>a.distance-b.distance);}
// Sweeping wider does not make the victim deeper. Reach is measured against
// the simulation's actor centre, independently of rendered skin or animation.
function traceMelee(origin,direction,range,width){
 const o=origin.toArray(),d=direction.toArray(),hits=[];
 for(const e of actors.enemies){if(!e.alive||Math.hypot(e.x-origin.x,e.z-origin.z)>range)continue;
  const distance=rayBox(o,d,{x:e.x,z:e.z,w:width,d:.55,y:e.root.position.y,h:2.05},range);
  if(distance!==null&&clearShot(o,d,distance,grid))hits.push({enemy:e,distance,point:origin.clone().addScaledVector(direction,distance)});
 }return hits.sort((a,b)=>a.distance-b.distance);
}
function wallDistance(origin,direction,range){const o=origin.toArray(),d=direction.toArray(),candidates=new Set();let nearest=range;for(let t=0;t<=range;t+=8)for(const box of grid.query(o[0]+d[0]*t,o[2]+d[2]*t,9))candidates.add(box);for(const box of candidates){const distance=rayBox(o,d,box,nearest);if(distance!==null)nearest=Math.min(nearest,distance);}return nearest;}
const rocketGeometry=new T.ConeGeometry(.07,.4,6),rocketMaterial=new T.MeshBasicMaterial({color:0xffca73});
function explode(position,damage=175){const attack={killed:false};for(const e of actors.enemies){if(!e.alive)continue;const target=new T.Vector3(e.x,e.root.position.y+1,e.z),dir=target.clone().sub(position),distance=dir.length();if(distance<6&&clearShot(position.toArray(),dir.normalize().toArray(),distance,grid))wound(e,damage*(1-distance/7),target.addScaledVector(dir,-.3),true,true,true,dir,attack);}const toPlayer=new T.Vector3(state.x,state.y+1,state.z).sub(position),distance=toPlayer.length();if(distance<5&&clearShot(position.toArray(),toPlayer.normalize().toArray(),distance,grid))takeDamage(75*(1-distance/5));for(let i=0;i<10;i++)feedback.impact(position.clone().add(new T.Vector3(Math.sin(i)*.7,.15,Math.cos(i)*.7)),false);sound.play('explosion',.65,.8);}
function updateProjectiles(dt){for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i],distance=42*dt,wall=wallDistance(p.mesh.position,p.direction,distance),hit=trace(p.mesh.position,p.direction,distance)[0],step=Math.min(wall,hit?.distance??distance);p.mesh.position.addScaledVector(p.direction,Math.max(0,step-.015));p.life-=dt;if(step<distance||hit||p.life<=0||p.mesh.position.y<groundHeight(p.mesh.position.x,p.mesh.position.z)){explode(p.mesh.position.clone().addScaledVector(p.direction,-.12),p.damage);p.mesh.removeFromParent();projectiles.splice(i,1);}}}
function shoot(melee=false){
 if(mode!=='playing'||vehicle||healing||crimson||shove||locomotion(state).vault||punch||reload>0)return;
 // A deliberate click in the final recovery window commits one next swing.
 // It never repeats from a held trigger, changes contact time or skips return.
 if(shotCooldown>0){if(!melee&&weaponProfile(state).kind==='melee'&&weaponWasVisible&&!pendingStrike&&!searchAction&&shotCooldown<=.14)meleeFollowup={weapon:state.weapon,left:.18};return;}
 meleeFollowup=null;searchAction=null;if(melee){releaseCombat();const direction=new T.Vector3();camera.getWorldDirection(direction);const hit=traceMelee(camera.position,direction,1.35,.9)[0],target=hit?impactContact(hit.enemy,camera.position,hit.point):undefined;punch={kind:'punch',side:nextPunch++%2?'left':'right',time:0,duration:.65,target};pendingStrike={time:.19,damage:35,range:1.35,punch:true};shotCooldown=.65;firing=false;sound.play('bat',.22,1.25);return;}if(!weaponWasVisible)return;const w=melee?{kind:'melee',damage:35,range:2.8,interval:.65,capacity:0}:weaponProfile(state);
 if(!['melee','saw'].includes(w.kind)&&firstPersonMotion.obstructed)return;
 if(w.capacity&&state.ammo<=0){if(state.reserve>0)doReload();else{firing=false;shotCooldown=.32;charge=0;sound.play('reload',.12,1.6);notify(w.kind==='saw'?'Fuel tank empty. Find fuel or switch weapons.':(touch?'Empty. Find ammunition, switch weapons or use PUNCH.':'Empty. Find ammunition, switch weapons or press F to punch.'),2,'empty');}return;}if(w.id==='arc'&&charge<1)return;if(w.id==='carrion'&&heat>=1){shotCooldown=1.2;barrelCooling=true;notify('Barrel hot. Let it cool.',1.2);return;}
 shotCooldown=w.interval;recoil=w.kind==='saw'?.35:1;charge=0;shotSequence++;if(w.capacity){state.ammo--;retainCase(state);}if(w.id==='carrion')heat=Math.min(1.1,heat+.1);storeAmmo(state);
 let traceEnd=w.range;const attack={killed:false},impacted=new Set(),origin=camera.position.clone(),direction=new T.Vector3();camera.getWorldDirection(direction);if(SALVAGE_RESPONSE[w.id])sound.play('cloth',.08,1);else if(w.kind==='melee'||w.kind==='saw')sound.play(w.kind==='melee'?'bat':w.id,w.kind==='saw'?.12:.45,1);
 else sound.report(w.id,Number.isFinite(viewCeiling(grid,state.x,state.y,state.z)));
 if(w.kind==='melee'){if(SALVAGE_RESPONSE[w.id]){const predicted=traceMelee(origin,direction,w.range,w.width)[0];armoryModels.aimStrike(predicted?impactContact(predicted.enemy,origin,predicted.point):null,predicted?.enemy);}pendingStrike={weapon:w.id,time:w.contact,damage:w.damage*weaponDamageMultiplier(state),range:w.range,width:w.width,swingCue:false};}
 else if(w.kind==='rocket'){if(projectiles.length>=12){const old=projectiles.shift();old.mesh.removeFromParent();}const mesh=new T.Mesh(rocketGeometry,rocketMaterial);mesh.position.copy(origin);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);scene.add(mesh);projectiles.push({mesh,direction,life:w.range/42,damage:w.damage*weaponDamageMultiplier(state)});}
 else for(let i=0;i<(w.pellets||1);i++){const dir=direction.clone();if(w.spread){const angle=(i*2.399963+shotSequence*.7),radius=w.spread*Math.sqrt((i+.5)/(w.pellets||1))*(aiming?.45:1);dir.add(new T.Vector3(Math.cos(angle)*radius,Math.sin(angle)*radius,0).applyQuaternion(camera.quaternion)).normalize();}const hits=trace(origin,dir,w.range,w.kind==='melee'?1.8:w.kind==='saw'?1.2:.9);if(hits[0])traceEnd=Math.min(traceEnd,hits[0].distance);for(const hit of hits.slice(0,w.kind==='arc'?3:1)){const head=hit.point.y>hit.enemy.root.position.y+1.55,falloff=w.kind==='pellet'?Math.max(.25,1-hit.distance/40):1;wound(hit.enemy,(head?(w.head||w.damage):w.damage)*falloff*weaponDamageMultiplier(state),hit.point,!impacted.has(hit.enemy.id),w.kind==='saw',true,null,attack);if(w.kind==='saw'){sawContact=.13;sound.play('cut',.2,.85);}impacted.add(hit.enemy.id);}if(!hits.length&&w.kind!=='melee'&&w.kind!=='saw'){const distance=wallDistance(origin,dir,w.range);if(distance<w.range){feedback.impact(origin.clone().addScaledVector(dir,distance),false,dir.clone().negate());const surface=surfaceHit(origin,dir,w.range,grid);if(surface)feedback.surface(surface,false,false);}}}
 if(w.kind==='arc'||w.kind==='bullet'&&shotSequence%3===0){const distance=wallDistance(origin,direction,w.kind==='arc'?w.range:traceEnd),end=origin.clone().addScaledVector(direction,distance),from=new T.Vector3();camera.updateWorldMatrix(true,false);if(w.id==='carbine')rifle.flash.getWorldPosition(from);else{const model=armoryModels.models[WEAPONS.findIndex(p=>p.id===w.id)-1],socket=model?.userData[w.id]?.sockets?.muzzle||model?.userData.rifle?.sockets?.muzzle;if(socket)socket.getWorldPosition(from);else from.set(.08,-.14,-.75).applyMatrix4(camera.matrixWorld);}feedback.trail(from,end,w.kind==='arc');}
 if(w.id==='carbine')feedback.casing(camera,rifle.ejectionSocket);else if(['carrion','mourning'].includes(w.id))feedback.casing(camera,armoryModels.models[WEAPONS.findIndex(p=>p.id===w.id)-1].userData.rifle.sockets.ejectionSocket);hearNoise(actors.enemies,state.x,state.z,w.kind==='melee'?10:w.kind==='saw'?38:90);coop?.noise(w.kind==='melee'?10:w.kind==='saw'?38:90);
}
function crimsonApproach(enemy){const dx=state.x-enemy.x,dz=state.z-enemy.z,d=Math.hypot(dx,dz);return {x:state.x,z:state.z,tx:enemy.x+dx/d*.93,tz:enemy.z+dz/d*.93};}
function clearCrimsonApproach(enemy){const a=crimsonApproach(enemy),steps=Math.max(1,Math.ceil(Math.hypot(a.tx-a.x,a.tz-a.z)/.12));let y=state.y;for(let i=1;i<=steps;i++){const x=T.MathUtils.lerp(a.x,a.tx,i/steps),z=T.MathUtils.lerp(a.z,a.tz,i/steps),next=grid.floorAt(x,z);if(Math.abs(next-y)>.28||!bodyClear(grid,x,next,z))return false;y=next;}return true;}
function availableCrimson(){if(mode!=='playing'||vehicle||reload>0||healing||searchAction||crimson||shove||locomotion(state).vault||punch||pendingStrike)return null;const e=crimsonCandidate(state,actors.enemies,grid);return e&&clearCrimsonApproach(e)?e:null;}
function startCrimson(){
 const enemy=availableCrimson();if(!enemy)return false;
 enemy.root.rotation.y=Math.atan2(state.x-enemy.x,state.z-enemy.z);enemy.root.updateMatrixWorld(true);const frame=crimsonVisuals.fit(enemy);if(!frame)return false;
 searchAction=null;firing=aiming=false;charge=0;enemy.finisherHeld=true;enemy.attackTimer=0;state.stamina-=CRIMSON.cost;crimsonVisuals.begin(enemy);crimson={enemy,frame,time:0,contacted:false,nextSpurt:CRIMSON.contact+.07,approach:crimsonApproach(enemy)};coop?.action('grab',{enemy:enemy.id});sound.play('cloth',.22,.8);return true;
}
function approachCrimson(){
 if(!crimson||crimson.time>.20)return;const a=crimson.approach,t=T.MathUtils.smoothstep(crimson.time,0,.18),x=T.MathUtils.lerp(a.x,a.tx,t),z=T.MathUtils.lerp(a.z,a.tz,t),steps=Math.max(1,Math.ceil(Math.hypot(x-state.x,z-state.z)/.08)),sx=(x-state.x)/steps,sz=(z-state.z)/steps;
 for(let i=0;i<steps;i++){const nx=state.x+sx,nz=state.z+sz,y=grid.floorAt(nx,nz);if(Math.abs(y-state.y)>.28||!bodyClear(grid,nx,y,nz))break;state.x=nx;state.z=nz;state.y=y;}
 const m=locomotion(state);m.vx=m.vz=0;
}
function beginShove(){
 if(mode!=='playing'||vehicle||reload>0||healing||punch||pendingStrike||crimson||shove||locomotion(state).vault||shoveCooldown>0)return false;
 if(state.stamina<SHOVE.cost){notify('Catch your breath before shoving.',1.5);return false;}state.stamina-=SHOVE.cost;searchAction=null;firing=aiming=false;charge=0;shoveCooldown=SHOVE.cooldown;shove={kind:'shove',time:0,duration:SHOVE.duration,contacted:false};const target=shoveTarget(state,actors.enemies,grid);if(target){coop?.action('shove',{enemy:target.id});shove.sentCoop=true;}sound.play('cloth',.2,.9);return true;
}
function updateShove(dt){if(!shove)return;shove.time+=dt;if(!shove.contacted){const e=shoveTarget(state,actors.enemies,grid);if(e){const d=Math.max(.001,Math.hypot(e.x-state.x,e.z-state.z));shove.target=new T.Vector3(e.x-(e.x-state.x)/d*.38,e.root.position.y+1.35,e.z-(e.z-state.z)/d*.38);}else shove.target=null;if(shove.time>=SHOVE.contact){shove.contacted=true;if(e){interruptEnemy(e,state);sound.play('cloth',.45,.7);showHit(false,.10);}else sound.play('bat',.15,1.35);}}if(shove.time>=shove.duration)shove=null;}
function updateCrimson(dt){
 if(crimson){const action=crimson,near=action.time<.22||Math.hypot(state.x-action.enemy.x,state.z-action.enemy.z)<1.35,events=advanceCrimson(action,dt,near&&(action.enemy.alive||action.contacted)&&inCrimsonReach(state,action.enemy,grid));if(!events.includes('cancel')&&action.enemy.finisherHeld)crimsonVisuals.pose(action.enemy,action.frame,Math.min(action.time,CRIMSON.release));for(const event of events){
  if(event==='cancel'){releaseCrimson(action);crimson=null;notify('Too far. Crimson Punch interrupted.',2);break;}
  if(event==='contact'){crimsonVisuals.add(action.enemy,action.frame);crimsonVisuals.burst(action.frame);actionHands.stain();wound(action.enemy,999,action.frame.entry,true,true);feedback.impact(action.frame.exit,true,action.frame.front.clone().negate(),true);sound.play('crimson',.5,.8);}
  if(event==='extract'){crimsonVisuals.extract(action.frame,actionHands.heart,action);feedback.impact(action.frame.entry,true,action.frame.front,true);sound.play('flesh',.4,.7);}
  if(event==='release'){coop?.action('release',{enemy:action.enemy.id});crimsonVisuals.releaseOrgan(actionHands.heart,action.frame.front,action.frame);action.organReleased=true;crimsonVisuals.end(action.enemy);action.frame={...action.frame,entry:action.frame.entry.clone(),exit:action.frame.exit.clone(),rotation:action.frame.rotation.clone(),front:action.frame.front.clone()};action.enemy.finisherHeld=false;setEnemyAction(action.enemy,'dead');}
  if(event==='finish'){crimson=null;shotCooldown=.15;}
 }if(crimson?.contacted&&action.time>=action.nextSpurt&&action.time<CRIMSON.extract+.12){action.nextSpurt+=.11;feedback.arterial(action.frame.entry,action.frame.front);}
 }
 const candidate=availableCrimson();$('crimson-hint').hidden=!candidate;$('crimson-hint').textContent=touch?'CRIMSON PUNCH':'V · CRIMSON PUNCH';
}
function selectWeapon(id){if(reload>0||vehicle||healing||crimson||shove||locomotion(state).vault||punch||pendingStrike||!equip(state,id))return false;meleeFollowup=null;charge=0;barrelCooling=false;pointerControls?.releaseCombat();firing=aiming=false;recoil=0;shotCooldown=.30;sound.play('reload',.10,1.2);updateHUD();return true;}
function toggleInspection(){if(mode==='inspection'){const previous=inspectionFrom;$('inspection').hidden=true;if(previous==='title'){mode='title';menuSound();$('title').hidden=false;focusControl('title-inspect');}else if(previous==='pause'){showOverlay('pause');focusControl('pause-inspect');}else resume();return;}if(!['playing','pause','title'].includes(mode)||!inspection)return;inspectionFrom=mode;mode='inspection';unlock();sound.pause(true);$('title').hidden=true;$('hud').hidden=true;$('overlay').hidden=true;$('inspection').hidden=false;renderArmory();$('inspect-close').focus();}
function renderArmory(){const list=$('armory-list'),hadFocus=list.contains(document.activeElement);list.replaceChildren();for(const [i,w] of WEAPONS.entries()){const owned=state.armory[w.id].owned,button=document.createElement('button');button.className='armory-entry'+(state.weapon===w.id?' selected':'');button.disabled=!owned;button.setAttribute('aria-pressed',String(state.weapon===w.id));button.innerHTML=`<small>${i<9?i+1:'—'}</small><span>${w.name}<em>${owned?w.description:(caches.find(c=>c.weapon===w.id)?.place||'Expedition equipment')}</em></span><b>${owned?(w.capacity?state.armory[w.id].ammo+' / '+state.armory[w.id].reserve:'—'):'LOCKED'}</b>`;button.onclick=()=>{selectWeapon(w.id);renderArmory();};list.append(button);}if(hadFocus)list.querySelector('.selected:not(:disabled)')?.focus();}
function openRecord(record){
 recordOpen=record;mode='record';unlock();sound.pause(true);$('hud').hidden=true;$('record-screen').hidden=false;
 const person=SURVIVORS.find(p=>p.id===record.id);
 if(person){$('record-kicker').textContent=person.place;$('record-title').textContent=person.name;$('record-text').textContent=survivorResponse(person,state);const service=$('record-service');service.hidden=false;const claimed=state.collected.includes('survivor-'+person.id),full=person.reward==='medical'?state.medkits>=20:!hasAmmoSpace(state);service.disabled=claimed||full;service.textContent=claimed?'Supply collected':full?(person.reward==='medical'?'Medical belt full · dressing kept':'Reserves full · supplies kept'):person.service;$('record-reward').textContent='A little help, kept aside for the crossing.';$('record-close').focus();return;}
 $('record-kicker').textContent=record.id==='elias'?'MARINER’S REST · COAST RADIO':'BLACKWATER FIELD RECORD';$('record-title').textContent=record.id==='elias'?CONTACT.name:record.note;
 $('record-text').textContent=record.id==='elias'?contactResponse(state):record.text;const service=$('record-service');service.hidden=record.id!=='elias';const claimedRation=state.contactStage>=state.relays.length,fullRation=state.medkits>=20&&!hasAmmoSpace(state);service.disabled=claimedRation||fullRation;service.textContent=claimedRation?'Ration collected':fullRation?'Storage full · ration kept':'Take field ration';
 if(record.id!=='elias'){
  const first=!state.records.includes(record.id),reward=claimNoteSupply(state,record),medical=record.reward==='medical';
  if(first){state.records.push(record.id);if(!state.discovered.includes(record.id))state.discovered.push(record.id);}
  if(first||reward.status==='recovered')save();
  if(reward.items.length)fieldUI.receipt(reward.items,'Field record supplies');
  $('record-reward').textContent=reward.status==='full'?(medical?'Medical belt full · dressing kept here. Return after making room.':'Reserves full · supply box kept here. Return after making room.'):reward.status==='recovered'?(medical?'Medical tin recovered · +1 field dressing':'Supply box recovered · ammunition & fuel'):'Copied into your field journal.';
 }else $('record-reward').textContent=claimedRation?'A new ration becomes available after each restored station.':fullRation?'Make room in your belt or ammunition reserves. Your ration stays here.':state.medkits>=20?'Ammunition will fit. Your medical belt is full.':!hasAmmoSpace(state)?'One dressing will fit. Your ammunition reserves are full.':'A new ration becomes available after each restored station.';
 $('record-close').focus();
}
function closeRecord(){$('record-screen').hidden=true;recordOpen=null;resume();}
function renderRecords(){const list=$('journal-records');list.replaceChildren();for(const p of PLACES){const button=document.createElement('button'),known=state.discovered.includes(p.id);button.className='journal-place text-button';button.textContent=known?p.name:'Uncharted place';button.disabled=!known;button.onclick=()=>{setMapPin({x:p.x,z:p.z,name:p.name});$('journal-excerpt').textContent=state.records.includes(p.id)?p.text:'A place you discovered. The field record is still there.';};list.append(button);} $('journal-count').textContent=state.discovered.length+' / '+PLACES.length+' PLACES DISCOVERED';}
function toggleFlight(){if(coop?.playing){notify('Developer flight is available outside co-op expeditions.');return;}if(mode==='flight'){const previous=flight.exit();unlock();if(previous==='title'){mode='title';menuSound();$('title').hidden=false;focusControl('title-fly');}else if(previous==='pause'){showOverlay('pause');focusControl('pause-fly');}else resume();return;}if(!['playing','pause','title'].includes(mode)||!flight)return;const previous=mode;unlock();sound.pause(true);mode='flight';$('hud').hidden=true;$('title').hidden=true;$('overlay').hidden=true;flight.enter(previous);}
function nearestInteraction(){
  if(vehicle)return {kind:'vehicle-exit',label:'Leave utility truck',distance:0};
  const choices=[];const add=(kind,item,x,z,label,radius=3.2,priority=0)=>{const d=Math.hypot(state.x-x,state.z-z);if(d>=radius)return;const y=item?.y??supportHeight(data,x,z);if(Math.abs(state.y-y)>=3)return;if(['stash','supply','weapon','fuse'].includes(kind)&&!canReachPickup(state,{x,y,z},grid,radius))return;choices.push({kind,item,x,z,label,distance:d,priority});};
  for(const p of PLACES)add('record',p,p.x,p.z,'Read '+p.note,2.8);add('contact',CONTACT,CONTACT.x,CONTACT.z,'Speak with Elias',3.0);
  for(const c of loot){
    const dx=c.x-state.x,dz=c.z-state.z;
    // Distant containers cannot become candidates. Reject them before focus
    // tests and ray allocations, retaining the exact circular range check.
    if(Math.abs(dx)>=2.6||Math.abs(dz)>=2.6)continue;
    const d=Math.hypot(dx,dz);if(!(d<2.6))continue;
    const searched=state.backpack.searched.includes(c.id),focused=searchFocused(state,c);if(!searched&&!focused)continue;const empty=searched&&!Object.values(state.backpack.remaining[c.id]||{}).some(n=>n>0);if(empty&&!focused)continue;const oy=state.y+1.7,ty=c.y+.5,ray=new T.Vector3(dx,ty-oy,dz),length=ray.length();if(clearShot([state.x,oy,state.z],ray.normalize().toArray(),Math.max(0,length-.7),grid))add('stash',c,c.x,c.z,(searched?'Open ':'Search ')+c.name,empty?2:2.6,empty?2:0);
  }
  for(const b of scenery.benches){
    if(Math.abs(state.x-b.x)>2.65||Math.abs(state.z-b.z)>2.65||Math.abs(state.y-b.y)>1.45)continue;
    if(canReachBench(state,b,grid))
      add('bench',b,b.x,b.z,'Workbench',2.65);
  }
  for(const person of SURVIVORS)add('survivor',person,person.x,person.z,'Speak with '+person.name.split(' · ')[0],2.8);
  for(const s of data.supplies)if(!state.collected.includes(s.id))add('supply',s,s.x,s.z,s.type==='ammo'?'Take ammunition & fuel':'Take field dressing',2.4);
  for(const c of caches)if(!state.collected.includes(c.id))add('weapon',c,c.x,c.z,'Take '+WEAPONS.find(w=>w.id===c.weapon).name,2.5);
  for(const v of actors.vehicles)add('vehicle',v,v.x,v.z,'Drive utility truck',4.5);
  if(!state.fuse)add('fuse',KEEPER_FUSE,KEEPER_FUSE.x,KEEPER_FUSE.z,'Take the keeper’s spare fuse',2.4);if(!state.generatorReady)add('generator',HOSPITAL_GENERATOR,HOSPITAL_GENERATOR.x,HOSPITAL_GENERATOR.z+2.5,generatorRun?'Generator warming up…':'Start emergency generator',3.4);
  for(const p of LANDMARKS){if(p.type==='relay'){const pos=stationPosition(p);add('relay',p,pos.x,pos.z,state.relays.includes(p.id)?'Station online':'Restore '+p.name,3.4);}if(p.type==='camp')add('camp',p,p.x,p.z,'Rest & save journey',3.6);if(p.type==='exit')add('exit',p,p.x,p.z,allRelaysRestored(state)?'Signal the ferry':'Ferry · waiting for three signals',5);}
  // A focused empty container can confirm it is picked clean, but fresh finds
  // and useful interactions win when another object shares the same approach.
  return choices.sort((a,b)=>(a.distance+a.priority)-(b.distance+b.priority))[0]||null;
}
function interact(){
  if(mode!=='playing')return;interaction=nearestInteraction();const i=interaction;if(!canInteract(i))return;
  if(i.kind==='bench'){openPack(null,true);return;}
  if(i.kind==='stash'){clearNotice('search');if(state.backpack.searched.includes(i.item.id)){openPack(i.item);return;}if(reload>0||healing)return;searchAction={container:i.item,time:0,x:state.x,z:state.z};releaseCombat();hearNoise(actors.enemies,state.x,state.z,9);sound.play('reload',.14,.75);return;}
  if(i.kind==='record'||i.kind==='contact'||i.kind==='survivor'){openRecord(i.kind==='contact'?CONTACT:i.item);return;}
  if(i.kind==='weapon'){if(reload>0){notify('Finish reloading before recovering a weapon.',1.5);return;}const receipt=recoverWeapon(state,i.item);if(!receipt){notify(weaponProfile({weapon:i.item.weapon}).kind==='melee'?'Already carried. Choose it from the weapon rack.':'Ammunition reserve full. This weapon stays here.',2);return;}const discovered=receipt.id.startsWith('weapon-');if(discovered){selectWeapon(i.item.weapon);backpackUI.rememberWeapon(i.item.weapon);}cacheVisuals.find(c=>c.id===i.item.id).mesh.visible=false;fieldUI.receipt([receipt],discovered?'Weapon recovered':'Spare ammunition');sound.play('collect');save();updateHUD();return;}
  if(i.kind==='fuse'){state.fuse=true;fuseVisual.visible=false;fieldUI.receipt([{id:'keeper-fuse',name:'Keeper’s spare fuse',count:1}],'Mission item');sound.play('collect');save();updateHUD();return;}
  if(i.kind==='generator'){if(generatorRun)return;generatorRun={time:0};notify('Generator starting. Keep within the courtyard for 18 seconds.',6);sound.play('reload');return;}
  if(i.kind==='supply'){if(i.item.type==='ammo'){const recovered=supplyAmmo(state);if(!recovered.length){notify('Ammunition reserves are full. This cache stays here.');return;}fieldUI.receipt(recovered,'Ammunition recovered');}else{if(state.medkits>=20){notify('Medical belt is full. This dressing stays here.');return;}state.medkits++;fieldUI.receipt([{id:'dressing',count:1}],'Medical belt');}state.collected.push(i.item.id);supplyVisuals.sync(state.collected);sound.play('collect');save();updateHUD();return;}
  if(i.kind==='vehicle'){const index=actors.vehicles.indexOf(i.item);if(coop?.remote?.vehicle===index||coop?.reservedVehicle===index){notify('Your partner is driving this truck. The other truck is free.');return;}if(coop?.guest){coop.claimVehicle(index);notify('Checking the truck seat…',1);return;}resetTravel();vehicle=i.item;state.y=groundHeight(vehicle.x,vehicle.z);state.yaw=vehicle.angle;notify('W / S drive · A / D steer · Space brake · E leave',5);}
  if(i.kind==='vehicle-exit'){
    const v=vehicle;let exit=null;for(const side of [1,-1]){const x=v.x+Math.cos(v.angle)*3*side,z=v.z+Math.sin(v.angle)*3*side,y=supportHeight(data,x,z);if(!grid.blocked(x,z,y,.5)&&y>0){exit={x,z,y};break;}}
    if(!exit){notify('No clear space to leave. Move the truck.');return;}Object.assign(state,exit);resetTravel();v.speed=0;coop?.releaseVehicle(actors.vehicles.indexOf(v));vehicle=null;notify('Back on foot.',1.5);return;
  }
  if(i.kind==='camp'){state.checkpoint=i.item.id;state.health=100;state.stamina=100;save(true);sound.play('collect');}
  if(i.kind==='relay'){if(i.item.id==='lighthouse'&&!state.fuse){notify('The fuse is missing. Search the keeper’s house to the east.',6);return;}if(i.item.id==='hospital'&&!state.generatorReady){notify('No power. Start the generator in the hospital courtyard.',6);return;}if(state.relays.includes(i.item.id)){notify('This station is already transmitting.');return;}if(actors.enemies.some(e=>e.alive&&Math.hypot(e.x-state.x,e.z-state.z)<7)){notify('Clear the infected before restoring the station.');return;}restore={item:i.item,x:state.x,z:state.z,time:0};sound.play('reload');notify('Restoring the emergency signal…',2.5);}
  if(i.kind==='exit'){if(!allRelaysRestored(state)){notify('Restore all three stations. The captain needs the all-clear.');return;}state.won=true;save();showOverlay('won');sound.play('collect');}
}
function updateVehicle(dt){
  const v=vehicle,throttle=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)+stick.forward,steer=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+stick.strafe;
  v.speed+=throttle*12*dt;v.speed*=Math.exp(-(keys.has('Space')?6:throttle?.18:1.1)*dt);v.speed=clamp(v.speed,-8,25);v.angle+=steer*dt*1.1*clamp(v.speed/8,-1,1);
  const n=Math.max(1,Math.ceil(Math.abs(v.speed)*dt/.3));for(let j=0;j<n;j++){const x=v.x+Math.sin(v.angle)*v.speed*dt/n,z=v.z-Math.cos(v.angle)*v.speed*dt/n,y=groundHeight(x,z);if(y>1&&!grid.blocked(x,z,y,1.4)&&Math.abs(y-groundHeight(v.x,v.z))<1){v.x=x;v.z=z;}else{if(Math.abs(v.speed)>8){takeDamage(Math.abs(v.speed)*1.3);sound.play('hit',.3);notify('Hard impact. Slow down at the barricades.');}v.speed=0;break;}}
  v.root.position.set(v.x,effectFloorHeight(v.x,v.z,groundHeight(v.x,v.z))+.01,v.z);v.root.rotation.y=v.angle+Math.PI;const slope=(groundHeight(v.x+Math.sin(v.angle)*1.8,v.z-Math.cos(v.angle)*1.8)-groundHeight(v.x-Math.sin(v.angle)*1.8,v.z+Math.cos(v.angle)*1.8))/3.6;v.root.rotation.x=T.MathUtils.damp(v.root.rotation.x,Math.atan(slope),7,dt);v.root.rotation.z=T.MathUtils.damp(v.root.rotation.z,-steer*v.speed*.0018,6,dt);v.updateContact();sound.engine(Math.abs(v.speed),true);hearNoise(actors.enemies,v.x,v.z,Math.abs(v.speed)>2?65:12);state.x=v.x;state.z=v.z;state.y=groundHeight(v.x,v.z);state.yaw=v.angle;state.pitch=0;
}
function createInteractables(){
  const transitCase=transitCaseFactory();
  const caseFloor=(x,z)=>effectFloorHeight(x,z,supportHeight(data,x,z));
  caches=weaponCaches(data);
  for(const c of caches){
    const mesh=transitCase(c,caseFloor);
    scene.add(mesh);cacheVisuals.push({...c,mesh});
  }

  supplyVisuals=batchFieldCases(scene,data.supplies,(x,z)=>supportHeight(data,x,z));
  fuseVisual=createKeeperFuse(KEEPER_FUSE,supportHeight(data,KEEPER_FUSE.x,KEEPER_FUSE.z));
  scene.add(fuseVisual);
  for(const p of LANDMARKS){if(p.type==='relay'){const m=new T.Mesh(new T.SphereGeometry(.15,6,4),new T.MeshBasicMaterial({color:0xc58c58}));const pos=stationPosition(p);m.position.set(pos.x,groundHeight(pos.x,pos.z)+1.55,pos.z+.48);scene.add(m);stationVisuals.push({id:p.id,mesh:m});}if(p.type==='camp'){const flame=new T.Mesh(new T.ConeGeometry(.5,1.4,5),new T.MeshBasicMaterial({color:0xeeb26c,transparent:true,opacity:.8}));flame.position.set(p.x,groundHeight(p.x,p.z)+.9,p.z);scene.add(flame);campVisuals.push(flame);}}
}
function updateHUD(){
  if(toastReason&&(toastReason==='exhaustion'?!movementFrame.exhausted:toastReason!=='search'&&(state.weapon!==toastWeapon||(toastReason==='empty'?state.ammo+state.reserve>0:state.reserve>0)))){toastTimer=0;toastReason=null;$('toast').classList.remove('show');}
  fuseVisual.visible=!state.fuse;const o=objective(state);if(generatorRun){o.title='Hold the courtyard';o.detail='Stay near the generator · '+Math.ceil(18-generatorRun.time)+' seconds';}$('objective-title').textContent=o.title;$('objective-detail').textContent=o.detail;const target=pin??o.target;$('bearing').hidden=!target;
  if(target){$('bearing-marker').textContent=pin?'◆':'◇';$('bearing-kind').textContent=pin?'Waypoint':'Objective';$('target-name').textContent=target.name;$('target-distance').textContent=targetBearing(state,target);const relative=Math.atan2(target.x-state.x,-(target.z-state.z))-state.yaw;$('bearing').style.marginLeft=clamp(Math.atan2(Math.sin(relative),Math.cos(relative))*95,touch?-45:-108,touch?45:108)+'px';}
  const heading=((state.yaw*180/Math.PI)%360+360)%360;
  const compass=$('heading').parentElement.parentElement;
  const degrees=String(Math.round(heading)%360).padStart(3,'0')+'°';
  if(compass.dataset.degrees!==degrees)compass.dataset.degrees=degrees;
  compass.style.setProperty('--bearing-offset',(-heading%15*2).toFixed(1)+'px');
  const dirs=['N','NE','E','SE','S','SW','W','NW'],index=((Math.round(state.yaw/(Math.PI/4))%8)+8)%8;$('heading').textContent=dirs[index];$('compass-left').textContent=dirs[(index+7)%8];$('compass-right').textContent=dirs[(index+1)%8];
  document.querySelector('.inventory').classList.toggle('held-melee',!vehicle&&weaponProfile(state).kind==='melee');$('health-number').textContent=Math.ceil(state.health);document.querySelector('.health').classList.toggle('exhausted',!!movementFrame.exhausted);document.querySelector('.health>span').textContent=movementFrame.exhausted?'EXHAUSTED':'HEALTH';document.querySelector('.inventory').classList.toggle('is-cooling',!vehicle&&state.weapon==='carrion'&&barrelCooling);document.querySelector('.health').classList.toggle('critical',state.health<30);$('health-fill').style.width=state.health+'%';$('stamina-fill').style.width=state.stamina+'%';const w=weaponProfile(state);$('ammo').textContent=vehicle?Math.abs(Math.round(vehicle.speed*3.6)).toString():w.kind==='melee'?'—':String(state.ammo).padStart(2,'0');$('reserve').textContent=vehicle?'km/h':w.kind==='melee'?'':w.kind==='saw'?state.reserve+' FUEL':state.reserve;$('ammo-divider').hidden=!vehicle&&w.kind==='melee';$('weapon-name').textContent=vehicle?'UTILITY TRUCK':w.name.toUpperCase();$('weapon-status').textContent=searchAction?'SEARCHING':healing?(healing.id==='beer'?'DRINKING':'APPLYING TREATMENT'):crimson?'CRIMSON PUNCH':punch?'PUNCH':shove?'SHOVE':locomotion(state).vault?'VAULTING':vehicle?(touch?'USE · LEAVE TRUCK':'E · LEAVE TRUCK'):reload>0?((w.kind==='saw'?'REFUELLING ':'RELOADING ')+Math.floor((1-reload/w.reload)*100)+'%'):w.kind==='melee'?(shotCooldown>0?'RECOVERING':'SWING READY'):!['melee','saw'].includes(w.kind)&&firstPersonMotion.obstructed?'LOWERED · STEP BACK':w.capacity&&state.ammo===0?(state.reserve>0?(touch?'RELOAD':'R · RELOAD'):w.kind==='saw'?'NO FUEL':'NO AMMUNITION'):w.id==='arc'?(charge>0?'CHARGE '+Math.round(charge*100)+'%':'HOLD FIRE · CHARGE'):w.id==='carrion'&&barrelCooling?'COOLING · '+Math.round(clamp(heat,0,1)*100)+'%':w.id==='carrion'&&heat>.15?'HEAT '+Math.round(clamp(heat,0,1)*100)+'%':w.kind==='saw'?'HOLD FIRE · CUT':w.id==='carrion'?'HOLD FIRE · AUTO':touch?'TAP FIRE · SINGLE':state.ammo<w.capacity&&state.reserve>0?'R  RELOAD':'';$('medical').textContent=`${state.medkits+state.backpack.items.bandage} MED${state.backpack.items.beer?' · '+state.backpack.items.beer+' STOUT':''}`;
  document.querySelectorAll('.relay-dots i').forEach((el,i)=>el.classList.toggle('active',i<restoredRelayCount(state)));
  interaction=nearestInteraction();if(touch){const action=$('touch-actions').querySelector('[data-touch=fire]');action.textContent=w.kind==='melee'?'SWING':w.kind==='saw'?'CUT':'FIRE';action.setAttribute('aria-label',w.kind==='melee'?'Swing held weapon':w.kind==='saw'?'Cut with Ripper':'Fire');const ready=canUseWeapon(),availability={fire:canFireInput(),interact:canInteract(interaction),jump:!vehicle,reload:ready&&!searchAction&&!pendingStrike&&state.ammo<w.capacity&&state.reserve>0,heal:ready&&state.health<100&&(state.medkits+state.backpack.items.bandage+state.backpack.items.beer)>0,melee:ready&&shotCooldown<=0,shove:ready&&!pendingStrike&&state.stamina>=SHOVE.cost&&shoveCooldown<=0};for(const button of document.querySelectorAll('[data-touch]'))button.disabled=!availability[button.dataset.touch];}
  fieldUI.update(interaction,state,{search:searchAction,healing,restore,reloading:reload>0,vehicle:!!vehicle});
  for(const s of stationVisuals)s.mesh.material.color.setHex(state.relays.includes(s.id)?0xc2e6a7:0xc58c58);
  const region=regionAt(state.x,state.z);if(region!==lastRegion){lastRegion=region;$('location-card').querySelector('h2').textContent=region;$('location-card').classList.add('show');locationTimer=4;}
}
function resize(){if(!renderer)return;const h=settings.quality==='retro'?480:settings.quality==='balanced'?(touch?720:900):innerHeight*devicePixelRatio;const ratio=Math.min(settings.quality==='native'?Math.min(devicePixelRatio,2):1,h/innerHeight);renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);presentation?.resize(settings.quality);planarRefl?.resize(settings.quality);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
function settingReadouts(){$('hud').dataset.guidance=settings.guidance;$('sensitivity-value').textContent=settings.sensitivity.toFixed(1)+'×';$('volume-value').textContent=Math.round(settings.volume*100)+'%';}
function applySettings(){settings.sensitivity=Number($('sensitivity').value);settings.volume=Number($('volume').value);settings.quality=$('quality').value;settings.guidance=$('guidance').value;settings.motion=$('motion').checked;settingReadouts();sound.setVolume(settings.volume);resize();try{localStorage.setItem('blackwater-settings',JSON.stringify({...settings,pictureRevision:4}));}catch{}}
function togglePhoto(){if(coop?.playing){notify('Photo mode unavailable in co-op.');return;}if(mode==='photo'){photo=null;mode='playing';$('photo-hint').hidden=true;$('hud').hidden=false;lock();return;}if(mode!=='playing')return;photo={position:camera.position.clone(),yaw:state.yaw,pitch:state.pitch};mode='photo';$('hud').hidden=true;$('photo-hint').hidden=false;resetInput();}
const reflectionHideItems=[];
function collectReflectionHide(){
  reflectionHideItems.length=0;
  for(const item of world.reflHide)reflectionHideItems.push(item);
  if(scenery?.meshes)for(const mesh of scenery.meshes)reflectionHideItems.push(mesh);
  if(actors?.enemies)for(const enemy of actors.enemies)reflectionHideItems.push(enemy.root);
  for(const mesh of supplyVisuals.meshes)reflectionHideItems.push(mesh);
  for(const cache of cacheVisuals)reflectionHideItems.push(cache.mesh);
  reflectionHideItems.push(rifle?.root,armoryModels?.rig,actionHands?.root,localBody?.actor);
  return reflectionHideItems;
}
function frame(now,draw=true){
  pointerControls?.beginFrame();
  const raw=(now-frameTime)/1000,dt=Math.min(.05,raw);frameTime=now;elapsed+=dt;frameCost=T.MathUtils.lerp(frameCost,Math.min(50,raw*1000),.045);frameSamples.push(raw*1000);if(frameSamples.length>240)frameSamples.shift();
  if(mode==='playing'||coop?.playing){
    state.time+=dt;shoveCooldown=Math.max(0,shoveCooldown-dt);feedback.update(dt);updateProjectiles(dt);heat=Math.max(0,heat-dt*.18);if(weaponProfile(state).id==='arc'&&firing&&shotCooldown<=0&&reload<=0)charge=Math.min(1,charge+dt/1.1);else if(!firing)charge=Math.max(0,charge-dt*2);shotCooldown=Math.max(0,shotCooldown-dt);if(shotCooldown===0)barrelCooling=false;recoil=Math.max(0,recoil-dt*6);hitTimer=Math.max(0,hitTimer-dt);damageTimer=Math.max(0,damageTimer-dt);contactSoundTimer=Math.max(0,contactSoundTimer-dt);aim=T.MathUtils.damp(aim,aiming&&canAim()?1:0,12,dt);
    if(reload>0){reload=Math.max(0,reload-dt);if(['carbine','ossuary','breach','arc','reliquary','chainsaw','carrion','mourning'].includes(state.weapon)&&reloadCue<3&&1-reload/weaponProfile(state).reload>=(state.weapon==='breach'?[.18,.54,.82]:state.weapon==='ossuary'?[.2,.60,.82]:[.2,.67,.82])[reloadCue]){sound.play('reload',[.12,.20,.16][reloadCue],[1.25,.9,1.08][reloadCue]);reloadCue++;}if(state.weapon==='breach'&&!reloadEjected&&reload<weaponProfile(state).reload*.7){reloadEjected=true;ejectCases(state);const rig=armoryModels.shotgunReload.hinge;rig.updateWorldMatrix(true,true);for(let i=0;i<reloadSpent;i++){const p=new T.Vector3(i? .052:-.052,-.037,.1);rig.localToWorld(p);feedback.eject(p,new T.Vector3(-.6,.7,.8).applyQuaternion(camera.quaternion));}}if(state.weapon==='ossuary'&&!reloadEjected&&reload<weaponProfile(state).reload*.7){reloadEjected=true;ejectCases(state);const cylinder=armoryModels.models[0].userData.ossuary.cylinder;cylinder.updateWorldMatrix(true,true);for(let i=0;i<reloadSpent;i++){const a=i*Math.PI/3,p=new T.Vector3(Math.sin(a)*.12,Math.cos(a)*.12,.06);cylinder.localToWorld(p);feedback.eject(p,new T.Vector3(-.45-i*.035,-.6,.35).applyQuaternion(camera.quaternion),false);}}if(reload<=0){finishReload(state);sound.play('reload',.18,.85);updateHUD();}}
    if(!vehicle)sound.engine(0,false);if(vehicle){input.jump=false;updateVehicle(dt);moving=Math.abs(vehicle.speed)>.5;}else{input.forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+stick.forward;input.strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stick.strafe;input.sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||Math.hypot(stick.forward,stick.strafe)>.95;input.vault=!(reload>0||healing||searchAction||crimson||punch||shove||pendingStrike);const movement=stepPlayer(state,input,data,grid,dt);const wasExhausted=movementFrame.exhausted;movementFrame=movement;if(movement.environmentalDamage){takeDamage(movement.environmentalDamage,'exhaustion');if(!wasExhausted)notify('Exhausted. Stop swimming to catch your breath.',4,'exhaustion');}const side=firstPersonMotion.advance(movement,dt);moving=movement.moving;input.jump=false;
      if(side){
        const road=roadAt(state.x,state.z);
        const grass=!movement.swimming&&road.distance>road.width&&Math.abs(state.y-groundHeight(state.x,state.z))<.14&&
          !Number.isFinite(viewCeiling(grid,state.x,state.y,state.z));
        sound.travel(movement,side,grass);
        hearNoise(actors.enemies,state.x,state.z,movement.sprinting?15:5);
      }
    }
    approachCrimson();
    const bob=!vehicle&&settings.motion?((Math.sin(firstPersonMotion.stride.phase)*.018*firstPersonMotion.stride.weight)-(movementFrame.landing||0)*.045):0;
    const ceiling=vehicle?Infinity:viewCeiling(grid,state.x,state.y,state.z);
    sound.air?.update(state.y,ceiling,moving,!!vehicle,state,data.trees);
    sound.infectedSteps(actors.enemies,state);
    if(vehicle){const v=vehicle,origin=new T.Vector3(v.x,state.y+2,v.z),desired=new T.Vector3(v.x-Math.sin(v.angle)*8.5,state.y+4.7,v.z+Math.cos(v.angle)*8.5),delta=desired.clone().sub(origin),distance=delta.length();delta.normalize();let boom=distance;for(const box of grid.query(v.x,v.z,11)){const d=rayBox(origin.toArray(),delta.toArray(),box,distance);if(d!==null&&d>.1)boom=Math.min(boom,Math.max(1.5,d-.4));}desired.copy(origin).addScaledVector(delta,boom);camera.position.lerp(desired,1-Math.exp(-7*dt));camera.lookAt(v.x+Math.sin(v.angle)*8,state.y+1.3,v.z-Math.cos(v.angle)*8);}
    else{const vault=locomotion(state).vault,p=vault?vault.time/vault.duration:0,crouch=vault?T.MathUtils.smoothstep(p,0,.28)*(1-T.MathUtils.smoothstep(p,.65,1)):0;camera.position.set(state.x,firstPersonMotion.eyeHeight(state.y,movementFrame.onGround,dt,ceiling)-crouch*1.05+bob,state.z);camera.rotation.set(state.pitch,-state.yaw,0,'YXZ');if(settings.motion)camera.rotation.z=-firstPersonMotion.stride.lateral*.018+Math.sin(firstPersonMotion.stride.phase*.5)*.004*firstPersonMotion.stride.weight;}
    camera.fov=T.MathUtils.damp(camera.fov,aiming&&canAim()?(state.weapon==='mourning'?28:48):74+(settings.motion&&!vehicle&&movementFrame.sprinting?3:0),10,dt);camera.updateProjectionMatrix();sawContact=Math.max(0,sawContact-dt);if(punch){punch.time+=dt;if(punch.time>=punch.duration)punch=null;}updateShove(dt);updateCrimson(dt);if(pendingStrike){pendingStrike.time-=dt;const response=SALVAGE_RESPONSE[pendingStrike.weapon];if(response&&!pendingStrike.swingCue&&pendingStrike.time<=response.swingLead){pendingStrike.swingCue=true;sound.play('bat',.32,response.swingRate);}if(pendingStrike.time<=0){const d=new T.Vector3();camera.getWorldDirection(d);const hit=traceMelee(camera.position,d,pendingStrike.range,pendingStrike.punch?.9:pendingStrike.width||1.15)[0];if(hit){const contact=!pendingStrike.punch&&armoryModels.strikePoint(hit.enemy)||hit.point,struck=wound(hit.enemy,pendingStrike.damage,contact,true,true,!response,null,null,pendingStrike.weapon||'punch');if(punch)punch.target=struck;interruptEnemy(hit.enemy,state,pendingStrike.punch?2.2:3.4);if(!pendingStrike.punch)armoryModels.impact('body',struck,hit.enemy);if(response){sound.play(response.cue,response.gain,response.rate);sound.play('melee-flesh',pendingStrike.weapon==='hammer'?.16:.10,pendingStrike.weapon==='hammer'?.88:1.08);}if(settings.motion)recoil=.65;}else{const range=wallDistance(camera.position,d,pendingStrike.range);if(range<pendingStrike.range){feedback.impact(camera.position.clone().addScaledVector(d,range),false,d.clone().negate(),true);const surface=surfaceHit(camera.position,d,pendingStrike.range,grid);if(surface)feedback.surface(surface,false,true,pendingStrike.weapon);if(response){armoryModels.impact('wall');sound.play(response.wallCue,response.gain*.85,response.rate*1.12);}else sound.play('reload',.2,.7);}}pendingStrike=null;}}const weaponPresented=mode==='playing'&&!vehicle&&!healing&&!searchAction&&!crimson&&!shove&&!locomotion(state).vault&&!punch;if(weaponPresented&&!weaponWasVisible)shotCooldown=Math.max(shotCooldown,.28);weaponWasVisible=weaponPresented;
    if(meleeFollowup){meleeFollowup.left-=dt;if(meleeFollowup.left<=0||meleeFollowup.weapon!==state.weapon||!weaponPresented||searchAction||restore)meleeFollowup=null;else if(shotCooldown<=0){meleeFollowup=null;shoot();}}
    if(firing&&repeatsWhileHeld(weaponProfile(state)))shoot();
    if(generatorRun){
      const d=Math.hypot(state.x-HOSPITAL_GENERATOR.x,state.z-HOSPITAL_GENERATOR.z);
      if(d>25){generatorRun=null;notify('Generator stalled. Stay inside the hospital courtyard.');}
      else{generatorRun.time+=dt;hearNoise(actors.enemies,HOSPITAL_GENERATOR.x,HOSPITAL_GENERATOR.z,90);
        if(generatorRun.time>=18){generatorRun=null;state.generatorReady=true;save();notify('Emergency power restored. Activate the hospital transmitter.',6);sound.play('collect');}}
    }
    if(!coop?.guest)updateEnemies(actors.enemies,state,grid,dt,state.time,takeDamage,coop?.remote?[coop.remote]:[]);
    voiceTimer-=dt;if(voiceTimer<=0){voiceTimer=6+Math.random()*4;const e=actors.enemies.find(e=>e.alive&&Math.hypot(e.x-state.x,e.z-state.z)<24);if(e){const d=Math.hypot(e.x-state.x,e.z-state.z),pan=Math.sin(Math.atan2(e.x-state.x,-(e.z-state.z))-state.yaw);sound.callOut(.2*(1-d/28),e.role==='runner'?1.12:.82,pan);}}
    for(const p of discoverPlaces(state)){notify(p.name+' · added to your field map',5);save();}
    if(restore){if(Math.hypot(state.x-restore.x,state.z-restore.z)>1)restore=null;else{restore.time+=dt;if(restore.time>=2.5){const station=restore.item;restore=null;if(restoreRelay(state,station.id)){notify(`${station.name} is transmitting. ${restoredRelayCount(state)} / 3 stations online.`,6);save();sound.play('collect');}else notify(`${station.name} is already transmitting.`,4);}}}

    autosave+=dt;if(autosave>45){save();autosave=0;}if(state.health<=0&&mode==='playing')showOverlay('dead');
    uiElapsed+=dt;if(uiElapsed>.12){updateHUD();uiElapsed=0;}updateScavenging(dt);
  }else if(mode==='flight'){flight.update(dt,raw,keys);for(const e of actors.enemies){e.root.visible=e.root.position.distanceToSquared(camera.position)<180*180;if(e.root.visible){e.mixer.update(dt);if(e.alive)groundEnemyFeet(e,e.root.position.y);}}
  }else if(mode==='inspection'){inspection.update(dt,innerWidth,innerHeight);
  }else if(mode==='title'||mode==='loading'||(mode==='settings'&&settingsFrom==='title')){
    sound.coastTick();
    // A continuous orbit over the real approach to the suspension bridge.
    const drift=settings.motion?elapsed*.086:0;
    const wide=innerWidth>=innerHeight;
    camera.position.set(-95+34*Math.sin(drift),47+6*Math.sin(drift*.72),-99+27*Math.cos(drift));
    camera.lookAt(wide?165:132,31,wide?48:3);
    camera.fov=wide?43:58;camera.updateProjectionMatrix();
  }else if(mode==='photo'){
    const speed=(keys.has('ShiftLeft')?110:32)*dt,f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));photo.position.x+=(Math.sin(photo.yaw)*f+Math.cos(photo.yaw)*s)*speed;photo.position.z+=(-Math.cos(photo.yaw)*f+Math.sin(photo.yaw)*s)*speed;photo.position.y+=(Number(keys.has('KeyE')||keys.has('Space'))-Number(keys.has('KeyQ')||keys.has('ControlLeft')))*speed;camera.position.copy(photo.position);camera.rotation.set(photo.pitch,-photo.yaw,0,'YXZ');
  }
  coop?.update(dt,{moving,shotSequence,vehicle:vehicle?actors.vehicles.indexOf(vehicle):-1,distance:movementFrame.distance||0,sprinting:movementFrame.sprinting});if(coop?.playing&&mode==='inspection')inspection.update(dt,innerWidth,innerHeight);
  fieldUI.tick(mode==='playing'?dt:0);$('location-card').classList.toggle('obscured',!!(searchAction||healing||punch||pendingStrike||crimson||shove||reload>0||touch&&toastTimer>0));if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show');}if(locationTimer>0){locationTimer-=dt;if(locationTimer<=0)$('location-card').classList.remove('show');}
  $('damage').style.opacity=damageTimer>0?.5:'0';$('hitmarker').style.opacity=String(Math.min(1,hitTimer/.05));$('crosshair').classList.toggle('aim',aim>.5);
  rifle?.update(state.time,moving&&settings.motion,aim,recoil,reload>0?(weaponProfile(state).reload-reload)/weaponProfile(state).reload:-1,mode==='playing'&&!vehicle&&!healing&&!searchAction&&!crimson&&!shove&&!locomotion(state).vault&&!punch&&state.weapon==='carbine',dt,settings.motion,firstPersonMotion.stride,shotSequence);
  armoryModels?.update({id:state.weapon,time:state.time,dt,moving:moving&&settings.motion,aim,recoil,reloading:reload>0?1-reload/weaponProfile(state).reload:-1,charge,heat,firing:reload<=0&&!healing&&!searchAction&&!crimson&&!shove&&!locomotion(state).vault&&!punch&&firing,reloadCount,shotSequence,sawContact,motion:settings.motion,stride:firstPersonMotion.stride,deferHands:true,visible:mode==='playing'&&!vehicle&&!healing&&!searchAction&&!crimson&&!shove&&!locomotion(state).vault&&!punch});
  if(rifle&&armoryModels){const forward=new T.Vector3();camera.getWorldDirection(forward);firstPersonMotion.update(rifle.root,armoryModels.rig,{dt,yaw:state.yaw,pitch:state.pitch,sprinting:mode==='playing'&&movementFrame.sprinting,landing:mode==='playing'?movementFrame.landing||0:0,aim,reload,wallDistance:mode==='playing'?wallDistance(camera.position,forward,2.2):Infinity,motion:settings.motion,weapon:state.weapon});armoryModels.seatHands();rifle.syncFlash();}
  actionHands?.update({dt:mode==='playing'?dt:0,visible:mode==='playing'&&!vehicle,action:locomotion(state).vault?{...locomotion(state).vault,kind:'vault'}:shove|| (crimson?{...crimson,kind:'crimson',duration:CRIMSON.duration}:punch|| (healing?{...healing,kind:'heal'}:searchAction?{...searchAction,kind:'search',duration:SEARCH_DURATION}:null))});crimsonVisuals?.update(mode==='playing'?dt:0);
  localBody?.update(state,movementFrame,firstPersonMotion.stride,mode==='playing'?dt:0,{visible:hasRun&&!vehicle&&state.health>0&&['playing','pause','settings','map','backpack','record'].includes(mode),vault:locomotion(state).vault});
  for(const flame of campVisuals){flame.scale.y=1+Math.sin(elapsed*8)*.15;flame.rotation.y=elapsed;}
  // A touch menu uses a still from Saint Orin. Don't keep submitting
  // the entire bay behind it while the player chooses a save.
  if(draw&&!(touch&&mode==='title'))drawView(dt);
  if(!lightingReviewMode)requestAnimationFrame(frame);
}

function drawView(dt){
    if(mode!=='inspection'){if(actors){cullActorViews(actors.enemies,camera,mode==='flight'?180:150);updateContactCasters(actors.enemies,camera.position);}updateWeaponFinds(cacheVisuals,state,camera.position);world?.update(fixedTime??elapsed,camera.position,.62,state.relays,camera.fov,camera);scenery?.update(camera.position,camera);lootVisuals?.update(mode==='playing'?dt:0,state,camera.position,searchAction);exploration?.update(mode==='playing'?dt:0,state,camera.position);if(planarRefl&&world&&!reviewScene){planarRefl.update(camera,fixedTime??elapsed,collectReflectionHide,forceRefl,!world.shadowUpdated,clamp((frameCost-18)/16,0,1),actors?.enemies);forceRefl=false;}}
    if(mode!=='inspection'&&!reviewScene)supplyVisuals.update(camera);
    // Keep the projected grip and FOV fixed. Pull the whole posed rig
    // closer to the eye as it swings over the world-space knees.
    const held=rifle.root.visible?rifle.root:armoryModels.rig;
    const depth=localBody.actor.visible&&held.visible?1-.56*T.MathUtils.smoothstep(-state.pitch,.82,1.38):1;
    if(depth!==1){held.position.multiplyScalar(depth);held.scale.multiplyScalar(depth);}
    try{
      presentation.render(reviewScene?.scene||(mode==='inspection'?inspection.scene:scene),reviewScene?.camera||(mode==='inspection'?inspection.camera:camera));
    }finally{
      if(depth!==1){held.position.multiplyScalar(1/depth);held.scale.multiplyScalar(1/depth);held.updateMatrixWorld(true);}
    }
}

// Warm exactly the view used to start play, including its shadow, reflection,
// post-processing and rifle programs. Do not simulate a frame, start audio,
// claim input, advance enemies or write a save before the player's choice.
async function prepareTouchEntry(){
  const start=performance.now();
  const entry=readSave(localStorage)??state;
  camera.position.set(entry.x,entry.y+1.7,entry.z);
  camera.rotation.set(entry.pitch,-entry.yaw,0,'YXZ');
  camera.fov=74;
  camera.updateProjectionMatrix();
  rifle.root.visible=true;
  try{
    drawView(0);
    await new Promise(requestAnimationFrame);
    if(renderer.getContext().isContextLost())throw Error('Graphics context lost during preparation');
    return {milliseconds:performance.now()-start,entryOnly:true,
      textures:renderer.info.memory.textures,programs:renderer.info.programs.length};
  }finally{
    rifle.root.visible=false;
  }
}

function tuneKeeperLamp(lamp, amount){
  lamp.intensity=2.4+1.45*amount;
  lamp.distance=10+2*amount;
}

function createLightingReview(shopLamp){
  const actor=actors.enemies.find(enemy=>enemy.actions&&enemy.alive);
  const rest=actor&&{x:actor.x,z:actor.z,position:actor.root.position.clone(),rotation:actor.root.rotation.clone()};
  for(const enemy of actors.enemies)enemy.mixer?.update(.2);
  function snapshot(posedActor=null){
    camera.updateMatrixWorld(true);
    return {
      image:renderer.domElement.toDataURL('image/png'),
      actor:posedActor&&{
        position:posedActor.root.position.toArray(),
        yaw:posedActor.root.rotation.y,
        floor:grid.effectFloorAt(posedActor.x,posedActor.z),
        clip:posedActor.action?.getClip().name,
        clipTime:posedActor.action?.time
      },
      camera:{
        position:camera.position.toArray(),
        quaternion:camera.quaternion.toArray(),
        projection:camera.projectionMatrix.toArray(),
        fov:camera.fov,
        environmentSeed:ENVIRONMENT_SEED,
        sceneTime:fixedTime
      }
    };
  }
  return {
    setLook({fill=0,lamp=0,wet=0,door=0}={}){
      world.lighting.fill=1+clamp(fill,0,.2);
      streetlampResponse.value=clamp(lamp,0,1);
      wetSurfaceResponse.value=clamp(wet,0,1);
      tuneKeeperLamp(shopLamp,clamp(door,0,1));
      forceRefl=true;
    },
    render(pose,{fov=74,sceneTime=48,zombie=null}={}){
      window.__BLACKWATER__.setPhoto(...pose);
      camera.fov=fov;
      camera.updateProjectionMatrix();
      fixedTime=sceneTime;
      if(zombie&&actor){
        actor.x=zombie.x;
        actor.z=zombie.z;
        const floorY=grid.effectFloorAt(actor.x,actor.z);
        actor.root.position.set(actor.x,floorY,actor.z);
        actor.root.rotation.y=zombie.yaw??0;
        if(zombie.run&&actor.actions.AshWitness_Run){
          actor.state='run';
          actor.action=actor.actions.AshWitness_Run;
          actor.action.reset().setEffectiveWeight(1).play();
        }else setEnemyAction(actor,zombie.run?'run':zombie.walk?'walk':'idle');
        if(actor.action){
          // A frozen review frame never advances the outgoing crossfade.
          for(const action of Object.values(actor.actions))if(action!==actor.action)action.stop();
          actor.action.stopFading().setEffectiveWeight(1);
          actor.action.time=(zombie.animationTime??0)%actor.action.getClip().duration;
          actor.mixer.update(0);
        }
        groundEnemyFeet(actor,floorY);
      }else if(actor){
        actor.x=rest.x;
        actor.z=rest.z;
        actor.root.position.copy(rest.position);
        actor.root.rotation.copy(rest.rotation);
      }
      frame(frameTime);
      return snapshot(zombie?actor:null);
    },
    beginWalk(x,z,yaw){
      const api=window.__BLACKWATER__;
      api.begin(false);
      api.teleport(x,z,yaw);
      camera.fov=74;
      camera.updateProjectionMatrix();
    },
    step(milliseconds=1000/30,sceneTime=48,frames=1){
      fixedTime=sceneTime;
      for(let i=1;i<=frames;i++)frame(frameTime+milliseconds,i===frames);
      return snapshot();
    }
  };
}
let menuEnabled=false,menuChosen=false;
function menuSound(){
  const active=menuEnabled&&!document.hidden;
  sound.menu(active);
  if(active){
    sound.setVolume(settings.volume);
    sound.start().catch(()=>{menuEnabled=false;menuSound();});
  }else sound.pause(true);
  $('coast-audio').textContent=menuEnabled?'Sound on':'Sound off';
  $('coast-audio').setAttribute('aria-pressed',String(menuEnabled));
}
function bindControls(){
  $('coast-audio').onclick=()=>{menuChosen=true;menuEnabled=!menuEnabled;menuSound();};
  function unlockCoast(event){
    if(mode!=='title'||event.target.closest?.('#coast-audio'))return;
    if(!menuEnabled&&!menuChosen){menuEnabled=true;menuSound();}
  }
  window.addEventListener('keydown',unlockCoast,true);
  window.addEventListener('pointerdown',unlockCoast,true);
  document.addEventListener('visibilitychange',()=>{if(mode==='title'||(mode==='settings'&&settingsFrom==='title'))menuSound();});
  $('crimson-hint').onclick=startCrimson;
  backpackUI=createBackpackUI({getState:()=>state,equip:selectWeapon,use:useRemedy,close:closePack,changed:(event,items=[])=>{save();updateHUD();if(event==='craft')sound.play('collect',.3,1.1);if(event==='collect'){for(const item of items)if(item.id.startsWith('weapon-'))backpackUI.rememberWeapon(item.id.slice(7));fieldUI.receipt(items);sound.play('collect',.25,.95);}},announce:notify});$('pause-pack').onclick=()=>openPack();$('mobile-pack').onclick=()=>openPack();
  $('record-close').onclick=closeRecord;$('record-service').onclick=()=>{
   const person=SURVIVORS.find(p=>p.id===recordOpen?.id);
   if(person){
    if(claimSurvivorSupply(state,person)){const items=person.reward==='ammo'?supplyAmmo(state):[{id:'dressing',count:1}];fieldUI.receipt(items,person.name.split(' · ')[0]+'’s supplies');save();sound.play('collect');$('record-service').disabled=true;$('record-service').textContent='Supply collected';$('record-reward').textContent=person.reward==='medical'?'One field dressing packed.':`Ammunition packed · ${items.length} reserve${items.length===1?'':'s'} resupplied.`;}
    else{$('record-service').disabled=true;$('record-service').textContent=person.reward==='medical'?'Medical belt full · dressing kept':'Reserves full · supplies kept';}return;
   }
   const rationMedicalBefore=state.medkits;if(recordOpen?.id==='elias'&&claimContactSupply(state)){const items=supplyAmmo(state);if(state.medkits>rationMedicalBefore)items.push({id:'dressing',count:1});fieldUI.receipt(items,'Field ration');save();sound.play('collect');$('record-service').disabled=true;$('record-service').textContent='Ration collected';$('record-reward').textContent=items.some(p=>p.id==='dressing')?'Field dressing packed'+(items.some(p=>p.id.startsWith('ammo-'))?' · ammunition recovered.':'.'):'Ammunition recovered. Your medical belt was full.';}
  };
  $('title-fly').onclick=toggleFlight;$('pause-fly').onclick=toggleFlight;$('flight-close').onclick=toggleFlight;$('title-inspect').onclick=toggleInspection;$('pause-inspect').onclick=toggleInspection;$('inspect-close').onclick=toggleInspection;$('inspect-animation').onchange=e=>inspection.setAnimation(e.target.value);
  let orbitPointer=null,lastX=0,lastY=0;canvas.addEventListener('pointerdown',e=>{if(mode==='inspection'){orbitPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);}});canvas.addEventListener('pointermove',e=>{if(mode==='inspection'&&orbitPointer===e.pointerId){inspection.orbit(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY;}});canvas.addEventListener('pointerup',()=>orbitPointer=null);canvas.addEventListener('pointercancel',()=>orbitPointer=null);canvas.addEventListener('wheel',e=>{if(mode==='inspection'){e.preventDefault();inspection.zoom(e.deltaY);}else if(mode==='flight'){e.preventDefault();flight.zoom(e.deltaY);}else if(mode==='playing'&&!vehicle){e.preventDefault();const owned=WEAPONS.filter(w=>state.armory[w.id].owned),i=owned.findIndex(w=>w.id===state.weapon);selectWeapon(owned[(i+(e.deltaY>0?1:-1)+owned.length)%owned.length].id);}},{passive:false});

  $('begin').onclick=()=>begin(false);$('continue').onclick=()=>begin(true);$('title-settings').onclick=()=>showSettings('title');$('resume').onclick=resume;$('pause-map').onclick=openMap;$('pause-settings').onclick=()=>showSettings('pause');$('save-quit').onclick=returnTitle;$('retry').onclick=retry;$('keep-exploring').onclick=resume;$('settings-back').onclick=()=>{if(settingsFrom==='title'){returnTitle();focusControl('title-settings');}else{showOverlay('pause');focusControl('pause-settings');}};$('close-map').onclick=openMap;$('mobile-map').onclick=openMap;$('clear-pin').onclick=()=>{setMapPin(null);focusControl('close-map');};
  document.querySelector('.title-actions').addEventListener('pointermove',e=>{const button=e.target.closest('button');if(e.pointerType==='mouse'&&button&&!button.disabled&&button!==document.activeElement)button.focus({preventScroll:true});});
  for(const k of ['sensitivity','volume','quality','guidance']){$(k).value=settings[k];$(k).oninput=applySettings;}$('motion').checked=settings.motion;$('motion').onchange=applySettings;settingReadouts();
  window.addEventListener('resize',resize);window.addEventListener('contextmenu',e=>e.preventDefault());window.addEventListener('blur',()=>{resetInput();if(mode==='playing')showOverlay('pause');});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')showOverlay('pause');});
  document.addEventListener('pointerlockchange',()=>{
    // A request made while closing the map can finish after Pause opened.
    if(document.pointerLockElement===canvas&&mode!=='playing'){unlock();return;}
    if(!document.pointerLockElement&&mode==='playing'&&!touch)showOverlay('pause');
  });
  window.addEventListener('keydown',e=>{if(e.code==='F2'||e.code==='F8'||(['playing','photo','flight'].includes(mode)&&e.code==='Space'))e.preventDefault();if(menuNavigation(e,mode))return;if(e.repeat)return;
    if(e.code==='Escape'){if(mode==='backpack'){closePack();return;}if(mode==='record'){closeRecord();return;}if(mode==='inspection'){toggleInspection();return;}if(mode==='flight'){toggleFlight();return;}if(mode==='pause'){resume();return;}if(mode==='playing'){showOverlay('pause');return;}if(mode==='map'){openMap();return;}if(mode==='photo'){togglePhoto();showOverlay('pause');return;}if(mode==='settings'){$('settings-back').click();return;}}
    if(e.code==='KeyB'){if(mode==='backpack')closePack();else openPack();return;}if(e.code==='KeyM'){openMap();return;}if(e.code==='KeyI'){toggleInspection();return;}if(e.code==='F2'){toggleFlight();return;}if(e.code==='F8'&&mode==='flight'){flight.startBenchmark();return;}if(!['playing','photo','flight'].includes(mode))return;keys.add(e.code);if(mode==='photo'||mode==='flight')return;if(/^Digit[1-9]$/.test(e.code))selectWeapon(WEAPONS[Number(e.code.at(-1))-1].id);
    if(e.code==='Space'&&!vehicle)input.jump=true;if(e.code==='KeyE')interact();if(e.code==='KeyR')doReload();if(e.code==='KeyF')shoot(true);if(e.code==='KeyV')startCrimson();if(e.code==='KeyQ')beginShove();if(e.code==='KeyH')heal();
  });window.addEventListener('keyup',e=>keys.delete(e.code));
  pointerControls=installGameplayInput({canvas,look:$('touch-look'),joystick:$('joystick'),buttons:document.querySelectorAll('[data-touch]'),getMode:()=>mode,getVehicle:()=>vehicle,getSensitivity:()=>settings.sensitivity,canFire:canFireInput,isTouch:touch,lock,stick,fire:value=>firing=value,aim:value=>aiming=value&&canAim(),shoot,
    lookBy(delta){if(mode==='flight'){flight.look(delta.yaw/.002,delta.pitch/.002);return;}const p=mode==='photo'?photo:mode==='playing'?state:null;if(!p||vehicle)return;p.yaw=wrapHeading(p.yaw+delta.yaw);p.pitch=clamp(p.pitch-delta.pitch,p===state?-1.55:-1.35,1.35);},
    action(name){if(name==='jump'&&!vehicle)input.jump=true;if(name==='interact')interact();if(name==='reload')doReload();if(name==='heal')heal();if(name==='melee')shoot(true);if(name==='shove')beginShove();}
  });
  $('mobile-pause').onclick=()=>showOverlay('pause');
  window.addEventListener('beforeunload',()=>{if(hasRun)save();});
}
async function init(){
  try{
    // Float reversed depth retains precision across the bay while allowing
    // early depth rejection on hardware supporting clip control and 4x MSAA.
    const context=canvas.getContext('webgl2',{antialias:false,powerPreference:'high-performance',alpha:true});
    const reversed=!!context?.getExtension('EXT_clip_control')&&
      context.getInternalformatParameter(context.RENDERBUFFER,context.DEPTH_COMPONENT32F,context.SAMPLES).includes(4);
    renderer=new T.WebGLRenderer({canvas,context,antialias:false,reversedDepthBuffer:reversed,logarithmicDepthBuffer:!reversed,powerPreference:'high-performance'});renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;scene=new T.Scene();scene.matrixAutoUpdate=false;camera=new T.PerspectiveCamera(74,innerWidth/innerHeight,.06,4800);scene.add(camera);installCoastalFog();createEnvironment(renderer,scene);presentation=createPresentation(renderer);planarRefl=createPlanarReflection(renderer,scene);resize();
    data=createWorldData();const authoredColliders=createColliders(data);const effectsFloor=(x,z)=>effectFloorHeight(x,z,supportHeight(data,x,z));setLoading('Raising the island and Saint Orin',.12);await new Promise(requestAnimationFrame);world=createWorld(scene,data,{arrivalTreads:params.get('art')==='arrival-treads'});setLoading('Charting roads and refuges',.3);await new Promise(requestAnimationFrame);rifle=makeRifle(camera);feedback=createFeedback(scene,effectsFloor);createInteractables();const shopLamp=new T.PointLight(0xffc08a,2.4,10,2);shopLamp.position.set(-795,41.15,-279);scene.add(shopLamp);const shopBulb=new T.Mesh(new T.SphereGeometry(.09,6,4),new T.MeshBasicMaterial({color:0xffe0b0}));shopBulb.position.copy(shopLamp.position);scene.add(shopBulb);const shopCord=new T.Mesh(new T.CylinderGeometry(.018,.018,1.15,6),new T.MeshStandardMaterial({color:0x2b2d2f,roughness:.65,metalness:.3}));shopCord.position.set(-795,41.72,-279);scene.add(shopCord);const shopCap=new T.Mesh(new T.CylinderGeometry(.06,.11,.08,8),new T.MeshStandardMaterial({color:0x2b2d2f,roughness:.5,metalness:.5}));shopCap.position.set(-795,41.24,-279);scene.add(shopCap);const generatorPad=new T.Mesh(new T.BoxGeometry(4.9,.14,3.5),new T.MeshStandardMaterial({color:0x77766a,roughness:.92,metalness:0}));generatorPad.position.set(HOSPITAL_GENERATOR.x,groundHeight(HOSPITAL_GENERATOR.x,HOSPITAL_GENERATOR.z)+.07,HOSPITAL_GENERATOR.z);generatorPad.receiveShadow=true;scene.add(generatorPad);const generatorShadow=contactShadow(5.6,4.4,.72);generatorShadow.position.set(HOSPITAL_GENERATOR.x,groundHeight(HOSPITAL_GENERATOR.x,HOSPITAL_GENERATOR.z)+.16,HOSPITAL_GENERATOR.z);scene.add(generatorShadow);map=new FieldMap($('field-map'),data,setMapPin);
    // Asset parsing and shader preparation own startup. Do not render partially
    // loaded rigs and synchronously compile their materials between fetches.
    setLoading('Unpacking expedition gear',.46);
    // Report actual bytes as the touch downloads finish, without repeatedly
    // announcing the same status to screen readers.
    if(touch)onGearProgress(fraction=>{
      $('loading-meter').firstElementChild.style.width=Math.round(46+19*Math.min(1,fraction))+'%';
    });
    // These immutable templates are parsed once per startup. Each consumer
    // already clones its skeleton, edited geometry and mutable materials.
    let armsAsset=loadGlb(new URL('../assets/survivor/fps-arms-v5.glb',import.meta.url).href),survivorAsset=loadGlb(new URL('../assets/survivor/tld-survivor-v02.glb',import.meta.url).href);
    if(touch&&!lightingReviewMode)queueEntryShaders(renderer,presentation,scene,camera);
    [actors,scenery,inspection,armoryModels,exploration,actionHands,crimsonVisuals]=await Promise.all([loadActors(scene,data),loadScenery(scene,data),createInspection(survivorAsset),createArmoryModels(camera,armsAsset),loadExploration(scene,data,survivorAsset),createActionHands(camera,armsAsset),createCrimsonVisuals(scene,effectsFloor,feedback)]);crimsonVisuals.setOrganSource(actionHands.heart);actionHands.bloodSurface(armoryModels.rig);actionHands.bloodSurface(rifle.root);
    localBody=createFirstPersonBody(scene,await survivorAsset);
    coop=createCoopWorld({scene,gltf:await survivorAsset,actors,rifle,armory:armoryModels,getState:()=>state,getGrid:()=>grid,getMode:()=>mode,getVehicle:()=>vehicle?actors.vehicles.indexOf(vehicle):-1,enterVehicle(index){const v=actors.vehicles[index];if(mode==='playing'&&v&&Math.hypot(state.x-v.x,state.z-v.z)<6){resetTravel();vehicle=v;state.y=groundHeight(v.x,v.z);state.yaw=v.angle;notify('W / S drive · A / D steer · E leave',4);}else coop.releaseVehicle(index);},cancelGrab(id){if(crimson?.enemy.id===id)cancelActions();},begin,returnTitle,unlock(){mode='lobby';unlock();},notify,wound,takeDamage,feedback});
    armsAsset=survivorAsset=null; // Consumers own their live rigs; release startup parser caches.
    await armoryModels.ready;onGearProgress(null);setLoading('Preparing your survivor',.66);await new Promise(requestAnimationFrame);
    // Prepare each shared anatomy variant while startup already owns parsing
    // and shaders. Gameplay queries conservative, bone-deformed triangle bounds.
    if(!touch)await crimsonVisuals.prepare(actors.enemies);
    prepareImpactContacts(actors.enemies);

    // Keep hidden first-person and survivor rigs out of the matrix walk.
    // Enemy roots own the same lifecycle in actors.js. Explicit pose queries
    // can still force a hidden rig to refresh its matrices.
    for(const branch of [rifle.root,armoryModels.rig,...armoryModels.groups,actionHands.root,localBody.actor])sleepHiddenBranch(branch);
    grid=new SpatialGrid([...authoredColliders,...scenery.colliders,...exploration.colliders]);grid.floorAt=(x,z)=>supportHeight(data,x,z);grid.effectFloorAt=(x,z)=>effectFloorHeight(x,z,grid.floorAt(x,z));loot=createLootPlan(data,grid,grid.floorAt);lootVisuals=createLootVisuals(scene,loot);
    grid=new SpatialGrid([...authoredColliders,...scenery.colliders,...exploration.colliders,...lootVisuals.colliders]);grid.floorAt=(x,z)=>supportHeight(data,x,z);grid.effectFloorAt=(x,z)=>effectFloorHeight(x,z,grid.floorAt(x,z));dressWeaponFinds(cacheVisuals,armoryModels);updateWeaponFinds(cacheVisuals,state,camera.position);flight=createFlight(renderer,camera);
    camera.position.set(-610,155,550);camera.lookAt(-85,26,-45);camera.fov=58;camera.updateProjectionMatrix();rifle.root.visible=armoryModels.rig.visible=false;
    world.update(0,camera.position,.62,state.relays);scenery.update(camera.position);lootVisuals.update(0,state,camera.position);exploration.update(0,state,camera.position);
    world.lighting.fill=1+lightingDefaults.fill;
    installSunCasters(renderer,scene,world.sun,world.stats.sunTiles,camera,actors.enemies);
    tuneKeeperLamp(shopLamp,lightingDefaults.door);
    setLoading('Preparing the coast',.84);await new Promise(requestAnimationFrame);
    warmup=lightingReviewMode?{reviewDeferred:true}:touch?await prepareTouchEntry():
      await prepareRenderer(renderer,presentation,scene,camera,inspection);
    forceRefl=true;
    crimsonVisuals.finishWarmup();
    // The frame loop owns presentation from here. A separate synchronous
    // title draw would queue a second full render before input can take over.
    bindControls();mode='title';frameTime=performance.now();if(!lightingReviewMode)requestAnimationFrame(frame);
    $('begin').disabled=false;$('title-coop').disabled=false;$('begin').textContent='New game';$('continue').hidden=!readSave(localStorage);if(!$('continue').hidden)$('begin').className='text-button';setLoading('',1);focusControl($('continue').hidden?'begin':'continue');
    const urlParams=new URLSearchParams(location.search);
    const coopCode=(urlParams.get('room')||urlParams.get('code')||urlParams.get('joinId')||'').trim().toUpperCase();
    const quickJoinCoop=urlParams.get('quickJoin')==='1'||urlParams.get('autoJoin')==='1'||Boolean(coopCode);
    if(quickJoinCoop){
      const callsign=(urlParams.get('name')||urlParams.get('playerName')||('Survivor-'+Math.floor(1000+Math.random()*9000))).slice(0,28);
      if(coopCode){coop?.connection.connect('guest',{player:callsign,code:coopCode}).catch(()=>{});}
      else{coop?.connection.list().then(rooms=>{if(rooms&&rooms[0]?.code)coop?.connection.connect('guest',{player:callsign,code:rooms[0].code}).catch(()=>{});}).catch(()=>{});}
    }
    // An explicitly requested developer mode owns diagnostics; normal players
    // receive no dev panel or mutable globals. Browser QA uses this same runtime.
    if(debug||params.has('dev'))window.__BLACKWATER__={get state(){return state;},get mode(){return mode;},get vehicle(){return vehicle;},data,grid,actors,scene,camera,renderer,world,rifle,presentation,planarRefl,warmup,scenery,exploration,inspection,armoryModels,localBody,flight,caches,projectiles,loot,lootVisuals,actionHands,crimsonVisuals,feedback,beginShove,get shove(){return shove;},get locomotion(){return locomotion(state);},get movement(){return movementFrame;},get stride(){return firstPersonMotion.stride;},startCrimson,get crimson(){return crimson;},get punch(){return punch;},get healing(){return healing;},get searching(){return searchAction;},openPack,closePack,useRemedy,get combat(){return {heat,cooling:barrelCooling,charge,reload,reloadCount,reloadSpent,shotCooldown,generatorRun};},holdFire(value){firing=!!value;},holdAim(value){aiming=!!value&&canAim();},toggleFlight,toggleInspection,selectWeapon,collectWeapon(id){collectWeapon(state,id);},setTime(t){fixedTime=t;},setReviewScene(value){reviewScene=value;},begin,interact,shoot,heal,save,retry,openMap,doReload,takeDamage,teleport(x,z,yaw=state.yaw){resetLocomotion(state);firstPersonMotion.reset();state.x=x;state.z=z;state.y=supportHeight(data,x,z);state.yaw=yaw;state.pitch=0;state.vy=0;vehicle=null;forceRefl=true;updateHUD();},setPhoto(x,y,z,tx,ty,tz){mode='photo';photo={position:new T.Vector3(x,y,z),yaw:Math.atan2(tx-x,-(tz-z)),pitch:Math.atan2(ty-y,Math.hypot(tx-x,tz-z))};forceRefl=true;$('title').hidden=true;$('hud').hidden=true;},metrics(){const sorted=[...frameSamples].sort((a,b)=>a-b);return {frameMs:sorted[Math.floor(sorted.length/2)],p95:sorted[Math.floor(sorted.length*.95)],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,buildings:data.buildings.length,trees:data.trees.length,modules:world.stats.modules,scenery:scenery.stats,heritage:exploration.stats,weapon:state.weapon,animationClips:actors.animationNames};}};
    if(debug||params.has('dev'))window.__BLACKWATER__.coop=coop;
    if(lightingReviewMode)window.__BLACKWATER__.lightingReview=createLightingReview(shopLamp);
    if(params.has('dev'))toggleFlight();
  }catch(error){
    onGearProgress(null);console.error(error);mode='load-error';
    setLoading('The coast could not load. '+error.message,1);
    // Startup may fail before normal controls are bound. Offer one working
    // recovery action without touching the saved journey or partial runtime.
    for(const button of document.querySelectorAll('.title-actions button'))button.disabled=button.id!=='begin';
    const retry=$('begin');retry.textContent='Reload to try again';retry.onclick=()=>location.reload();
    focusControl('begin');
  }
}
init();
