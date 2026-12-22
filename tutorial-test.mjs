import assert from 'node:assert/strict';
import {LEVELS,LEVEL_FILES,loadLevel} from './src/level.js';
import {DEFAULT_CONFIG,applyMovementPreset,STEP} from './src/config.js';
import {spawnPlayer,updatePlayer} from './src/player.js';
import {emptyInput} from './src/input.js';
import {createShaman,worldFor} from './src/shaman.js';
import {acornReached,homeReached} from './src/parkour.js';
import {createTutorial,advanceTutorial,advanceReveal,revealPose,advanceTerrain,TERRAIN_TASKS,buildWallDemo,wallDemoFrame,advanceWallLesson,mentorCue,buildMentorDemo} from './src/tutorial.js';
const level=await loadLevel();
assert.deepEqual(LEVEL_FILES,['tutorial-01','tutorial-02','tutorial-03','tutorial-04','home']);assert.equal(LEVELS.length,5);assert(level.practice);assert.equal(level.platforms.length,2);assert.equal(level.hazards.length,0);
for(const mode of ['classic','snappy']){
 const cfg={...DEFAULT_CONFIG};applyMovementPreset(cfg,mode);let p=spawnPlayer(level.spawn);const world=worldFor(level,createShaman(),cfg);const t=createTutorial();assert(!t.foodVisible&&!t.holeVisible);t.phase='controls';
 const step=(i={})=>{const raw={...emptyInput(),...i},old=p,result=updatePlayer(p,raw,world,cfg,STEP);p=result.player;advanceTutorial(t,level,old,p,raw,result.events,STEP);};
 const repeat=(n,i)=>{for(let j=0;j<n;j++)step(i);};
 step();repeat(135,{left:true});repeat(140,{right:true});assert(t.left>=2-1e-8&&t.right>=2-1e-8,JSON.stringify(t));
 const walkTo=(x)=>{for(let j=0;j<300&&Math.abs(x-p.x)>12;j++)step({left:p.x>x,right:p.x<x});repeat(20,{});};
 walkTo(990);assert(Math.abs(p.x-1000)<75,p.x);for(let j=0;j<65;j++)step({jump:true,jumpPressed:j===0});assert(t.jumps[0],JSON.stringify({t,p}));
 for(let j=0;j<75&&!t.jumps[1];j++)step({right:p.x<1160,jump:true,jumpPressed:j===0});assert(t.jumps[1],JSON.stringify({t,p}));assert.equal(t.phase,'reveal');
 for(let j=0;j<45;j++)advanceReveal(t,STEP);assert(t.foodVisible&&!t.holeVisible);for(let j=0;j<120;j++)advanceReveal(t,STEP);assert(t.holeVisible);for(let j=0;j<180;j++)advanceReveal(t,STEP);assert.equal(t.phase,'food');
 for(const [w,h] of [[1280,800],[390,844]]){const scale=Math.min(w/(w<h?520:850),h/510),start={x:100,y:0,scale};const first=revealPose(0,start,p,level,w,h,scale);assert.deepEqual(first,start);const food=revealPose(1,start,p,level,w,h,scale),home=revealPose(3,start,p,level,w,h,scale),end=revealPose(5.4,start,p,level,w,h,scale);assert(Math.abs((level.acorn.x-food.x)*food.scale-w/2)<.01);assert(Math.abs((level.hole.x-home.x)*home.scale-w/2)<.01);assert.equal(end.scale,scale);}
 for(let j=0;j<220&&!p.carrying;j++){step({right:true});if(acornReached(level,p))p.carrying=true;}assert(p.carrying,JSON.stringify(p));
 // Walk back, jump over the one grass block and carry the Paw Coin home.
 let jumped=false;for(let j=0;j<650&&!homeReached(level,p);j++){const launch=!jumped&&p.x<1320&&p.onGround;if(launch)jumped=true;step({left:true,jump:jumped&&p.x>1050,jumpPressed:launch});}assert(homeReached(level,p),JSON.stringify(p));console.log('PASS: '+mode+' full tutorial: walk timers, two jump targets, reveal, Paw Coin, home.');
}

const meadow=await loadLevel('tutorial-02');assert(meadow.terrainLesson);assert.equal(meadow.platforms.length,5);assert.equal(meadow.vines.length,1);
const {createStage,stepStage}=await import('./src/parkour.js');
for(const mode of ['classic','snappy']){
 const cfg={...DEFAULT_CONFIG};applyMovementPreset(cfg,mode);const task=createTutorial(meadow);assert.equal(task.phase,'terrain-intro');task.phase='terrain';let stage=createStage(meadow),p=spawnPlayer(meadow.spawn);const shaman=createShaman();
 const tick=(i={})=>{const raw={...emptyInput(),...i},old=p;stage=stepStage(stage,meadow,p,cfg,STEP);const result=updatePlayer(p,raw,worldFor(meadow,shaman,cfg,stage),cfg,STEP);p=result.player;advanceTerrain(task,old,p,raw,result.events);};
 tick();for(let j=0;j<70&&p.vineId==null;j++)tick({jump:true,jumpPressed:j===0});assert(p.vineId!=null,'automatic vine catch '+mode+' '+JSON.stringify(p));const caughtX=p.x;for(let j=0;j<120;j++)tick({jump:true});assert(p.vineId!=null&&Math.abs(p.x-caughtX)<.01,'held W cannot release or drift');for(let j=0;j<24;j++)tick({left:true});assert(p.vineId!=null&&p.x<caughtX-25,'A swings left');const leftX=p.x;for(let j=0;j<48;j++)tick({right:true});assert(p.vineId!=null&&p.x>leftX+40,'D swings right');const rightX=p.x;for(let j=0;j<120;j++)tick();assert(p.vineId!=null&&Math.abs(p.x-rightX)<.01,'idle stays attached');tick({jump:true,jumpPressed:true,right:true});assert(task.terrainDone.vine&&p.vineId==null,'W releases vine');for(let j=0;j<20;j++){tick({right:true});assert(p.vineId==null,'no regrab after release');}
 for(let j=0;j<850&&task.phase!=='terrain-complete';j++)tick({right:true});assert.equal(task.phase,'terrain-complete',mode+' '+JSON.stringify({task,p}));assert(TERRAIN_TASKS.every(q=>task.terrainDone[q.id]));console.log('PASS: '+mode+' meadow discovery: all six features.');
}

const wall=await loadLevel('tutorial-03');assert(wall.wallLesson);assert.equal(wall.hole.x,wall.spawn.x);assert.equal(wall.hole.floor,wall.spawn.y);
for(const mode of ['classic','snappy']){const cfg={...DEFAULT_CONFIG};applyMovementPreset(cfg,mode);const demo=buildWallDemo(wall,cfg);assert(demo.jumps>=2&&demo.got&&demo.done,mode+' '+JSON.stringify({jumps:demo.jumps,got:demo.got,done:demo.done,last:demo.frames.at(-1)}));assert(wallDemoFrame(demo,0));const lesson=createTutorial(wall);assert.equal(lesson.phase,'wall-intro');lesson.phase='wall-quest';let prevJumps=0,player=spawnPlayer(wall.spawn),pickup=false;for(const frame of demo.frames){player={...frame.p,carrying:player.carrying};const events=frame.jumps>prevJumps?[{type:'wallJump'}]:[];prevJumps=frame.jumps;const event=advanceWallLesson(lesson,wall,player,events);if(event==='pickup')pickup=true;}assert(pickup);assert.equal(lesson.phase,'wall-complete');console.log('PASS: '+mode+' wall-jump ghost demonstrates '+demo.jumps+' kicks, Paw Coin and home.');}

const {newFarm,farmAction,farmStage,CARROT_GROW_MS,CARROT_SELL,saveFarm,loadFarm}=await import('./src/economy.js');
const farmTest=newFarm();assert.equal(farmStage(farmTest),'shop-guide');assert(!farmAction(farmTest,'seed'));assert(farmAction(farmTest,'open'));for(let i=0;i<5;i++)assert(farmAction(farmTest,'seed'));assert(!farmAction(farmTest,'seed'));assert.equal(farmTest.coins,0);assert.equal(farmStage(farmTest),'plant');for(let i=0;i<5;i++)assert(farmAction(farmTest,'plot',i,1000+i));assert.equal(farmStage(farmTest),'grow');assert(!farmAction(farmTest,'plot',0,1000+CARROT_GROW_MS-1));const storage=new Map();const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};saveFarm(store,farmTest);const saved=loadFarm(store);for(let i=0;i<5;i++)assert(farmAction(saved,'plot',i,1004+CARROT_GROW_MS));assert.equal(farmStage(saved),'sell');for(let i=0;i<5;i++)assert(farmAction(saved,'sell'));assert.equal(saved.coins,5*CARROT_SELL);assert.equal(farmStage(saved),'done');assert(!farmAction(saved,'sell'));assert(farmAction(saved,'item','shirt'));assert.equal(saved.equipped.outfit,'shirt');assert(farmAction(saved,'seed'));console.log('PASS: shop guide, five single free purchases, five-minute persistent crops, harvest and sell, cosmetic purchase, repeat farming.');

const {inventoryStacks,canStore,INVENTORY_CAPACITY,STACK_SIZE}=await import('./src/economy.js');const bag=newFarm();bag.shopSeen=true;bag.starterBought=5;bag.seeds=101;bag.carrots=3;assert.deepEqual(inventoryStacks(bag,'seeds').map(i=>i.quantity),[99,2]);assert(farmAction(bag,'collect','wood'));assert(!farmAction(bag,'collect','wood'));assert.equal(inventoryStacks(bag,'resources')[0].quantity,1);assert(farmAction(bag,'sellResource','wood'));assert.equal(bag.coins,2);assert.equal(inventoryStacks(bag,'resources').length,0);bag.seeds=STACK_SIZE*INVENTORY_CAPACITY;bag.carrots=0;assert(!canStore(bag,'carrot'));assert(!canStore(bag,'seed'));bag.seeds--;assert(canStore(bag,'seed'));saveFarm(store,bag);assert.deepEqual(loadFarm(store).collected,['wood']);console.log('PASS: 20-slot inventory, stack quantities, capacity, resource collection/sale and save migration.');

const beginner=newFarm();farmAction(beginner,'open');for(let i=0;i<5;i++)farmAction(beginner,'seed');assert(!farmAction(beginner,'plantEquipped',0,100));assert(farmAction(beginner,'equipSeed'));for(let i=0;i<5;i++){assert(farmAction(beginner,'plantEquipped',i,100));assert.equal(beginner.plots[i].readyAt,100+CARROT_GROW_MS);assert(farmAction(beginner,'skip',i,101));assert(!farmAction(beginner,'skip',i,102));assert(farmAction(beginner,'plot',i,102));}assert(!beginner.equipped.seed);for(let i=0;i<5;i++)assert(farmAction(beginner,'sell'));assert(farmAction(beginner,'seed'));assert(farmAction(beginner,'equipSeed'));assert(farmAction(beginner,'plantEquipped',0,200));assert(!farmAction(beginner,'skip',0,201));assert(!farmAction(beginner,'plot',0,201));assert.equal(beginner.plots[0].readyAt,200+CARROT_GROW_MS);console.log('PASS: seed equipment, five free tutorial growth skips, normal five-minute crops after tutorial.');

const homeLevel=await loadLevel('home');assert(homeLevel.homeArea&&homeLevel.platforms.length===1&&homeLevel.platforms[0].kind==='grass'&&!homeLevel.farmPlots);const homeSave=newFarm();homeSave.coins=50;assert(!farmAction(homeSave,'buyDecor','bench'));Object.assign(homeSave,{shopSeen:true,starterBought:5,planted:5,harvested:5,sold:5});assert(farmAction(homeSave,'buyDecor','bench'));assert.equal(homeSave.coins,30);assert(farmAction(homeSave,'placeDecor',{id:'bench',x:700}));assert(!farmAction(homeSave,'placeDecor',{id:'bench',x:900}));assert(farmAction(homeSave,'buyDecor','flowerpot'));assert(!farmAction(homeSave,'placeDecor',{id:'flowerpot',x:710}));assert(farmAction(homeSave,'placeDecor',{id:'flowerpot',x:820}));saveFarm(store,homeSave);const hs=loadFarm(store);assert.equal(hs.homeDecor.length,2);assert(farmAction(hs,'putAwayDecor',0));assert(inventoryStacks(hs,'decor').some(i=>i.id==='bench'));assert.equal(hs.coins,20);console.log('PASS: Home, decoration purchases, placement, persistence and put-away.');

const {onboardingLevel,onboardingDone,canEnterOnboarding,completeOnboardingLesson}=await import('./src/economy.js');const fresh=newFarm();assert.equal(onboardingLevel(fresh),'tutorial-01');assert(!canEnterOnboarding(fresh,'tutorial-04'));assert(!canEnterOnboarding(fresh,'home'));assert(!completeOnboardingLesson(fresh,'tutorial-03'));for(const id of ['tutorial-01','tutorial-02','tutorial-03']){assert(completeOnboardingLesson(fresh,id));saveFarm(store,fresh);assert.equal(onboardingLevel(loadFarm(store)),onboardingLevel(fresh));}assert.equal(onboardingLevel(fresh),'tutorial-04');assert(!completeOnboardingLesson(fresh,'tutorial-04'));Object.assign(fresh,{shopSeen:true,starterBought:5,planted:5,harvested:5,sold:5});assert(completeOnboardingLesson(fresh,'tutorial-04'));assert(onboardingDone(fresh));assert.equal(onboardingLevel(fresh),'home');assert(canEnterOnboarding(fresh,'tutorial-04'));saveFarm(store,fresh);assert.equal(onboardingLevel(loadFarm(store)),'home');const legacy={...fresh};delete legacy.tutorialStep;store.setItem('animalia.farm.v1',JSON.stringify(legacy));assert(onboardingDone(loadFarm(store)));console.log('PASS: sequential onboarding, no skipping, checkpoint reloads, home unlock and legacy save migration.');

const mentorState={levelId:'tutorial-01',tutorial:{...createTutorial(level),phase:'controls'},player:spawnPlayer(level.spawn)};
assert.equal(mentorCue(mentorState).id,'left');mentorState.tutorial.left=2;assert.equal(mentorCue(mentorState).id,'right');mentorState.tutorial.right=2;assert.equal(mentorCue(mentorState).id,'jump-one');mentorState.tutorial.jumps[0]=true;assert.equal(mentorCue(mentorState).id,'jump-two');
const beforeMentor=JSON.stringify([level,meadow,mentorState]);
for(const [map,ids] of [[level,['left','right','jump-one','jump-two','pickup','return']],[meadow,['vine','grass','ice','spring','chocolate','wood']]])for(const id of ids){const demo=buildMentorDemo(map,{...DEFAULT_CONFIG},id);assert.equal(demo.length,id==='return'?440:220);assert(demo.every(f=>Number.isFinite(f.p.x)&&Number.isFinite(f.p.y)));}
assert.equal(JSON.stringify([level,meadow,mentorState]),beforeMentor);
console.log('PASS: Dev Fox mentor cues and isolated physics rehearsals.');

for(const preset of ['classic','snappy']){
 const cfg={...DEFAULT_CONFIG};applyMovementPreset(cfg,preset);
 const replay=(map,id)=>buildMentorDemo(map,cfg,id).map(frame=>frame.p);
 const right=replay(level,'right');assert(right.at(-1).x-right[0].x>400);
 const jump=replay(level,'jump-two');assert.equal(jump.at(-1).groundId,'jump-block');
 const carry=replay(level,'return');assert(carry.some(p=>!p.onGround));assert(!carry.at(-1).carrying);assert(Math.abs(carry.at(-1).x-level.hole.x)<30);
 const pickup=replay(level,'pickup');assert(pickup.at(-1).carrying);
 const vine=replay(meadow,'vine');assert(vine.some(p=>p.vineId!=null));assert(vine.at(-1).vineId==null);
 const ice=replay(meadow,'ice');assert(ice.every(p=>p.groundId==='ice'));assert(ice.at(-1).x>ice[19].x+20);
 const spring=replay(meadow,'spring');assert(spring.some(p=>!p.onGround));
}

const {CHARACTER_ITEMS,characterAsset}=await import('./src/economy.js');
assert.equal(CHARACTER_ITEMS.length,4);
assert.equal(characterAsset('bunny'),'assets/characters/bunny.png');
const charSave=newFarm();charSave.coins=100;
assert(farmAction(charSave,'character','hamster'));assert.equal(charSave.equipped.character,'hamster');assert.equal(charSave.coins,100);
assert(farmAction(charSave,'character','bunny'));assert.equal(charSave.equipped.character,'bunny');assert.equal(charSave.coins,60);assert(charSave.owned.includes('bunny'));
assert(farmAction(charSave,'character','hamster'));assert.equal(charSave.equipped.character,'hamster');
assert(farmAction(charSave,'character','bunny'));assert.equal(charSave.coins,60);
charSave.coins=50;assert(!farmAction(charSave,'character','fox'));
charSave.coins=55;assert(farmAction(charSave,'character','fox'));assert.equal(charSave.coins,0);assert.equal(charSave.equipped.character,'fox');
saveFarm(store,charSave);assert.equal(loadFarm(store).equipped.character,'fox');
const {wallHasIce}=await import('./src/physics.js');
const iceWall=[{x:200,y:100,w:40,h:200,iceSide:'left'}];
const nearPlayer={x:180,y:250,w:38,h:43};
assert(!wallHasIce(nearPlayer,iceWall,1,.8));
assert(wallHasIce(nearPlayer,iceWall,1,2));
console.log('PASS: playable animal characters, coin purchases, persistence, and wallHasIce distance check.');
