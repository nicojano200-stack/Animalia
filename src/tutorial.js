import {spawnPlayer,updatePlayer} from './player.js';
import {emptyInput} from './input.js';
import {acornReached,homeReached,createStage,stepStage} from './parkour.js';
import {STEP} from './config.js';
// Fixed-step tutorial progress, independent of the renderer and DOM.
export const WALK_SECONDS=2;
export const REVEAL_SECONDS=5.4;
export const TERRAIN_TASKS=[{"id":"vine","label":"Vine","hint":"Jump to catch it. Stay attached, hold A/D to swing, then press W again to jump off."},{"id":"grass","label":"Grass","hint":"Walk on normal ground."},{"id":"ice","label":"Ice","hint":"Slippery! Watch your momentum."},{"id":"spring","label":"Trampoline","hint":"Bounce high on the purple pad."},{"id":"chocolate","label":"Chocolate","hint":"Sticky ground slows you down."},{"id":"wood","label":"Wood","hint":"Walk on solid wooden ground."}];
export function createTutorial(level){return {phase:level?.homeArea?'home':level?.farmLesson?'farm':level?.wallLesson?'wall-intro':level?.terrainLesson?'terrain-intro':'intro',wallJumps:0,demoTime:0,terrainDone:{},vineGrabbed:false,left:0,right:0,jumps:[false,false],airborneJump:false,revealTime:0,foodVisible:!!level?.wallLesson,holeVisible:!!level?.wallLesson};}
export function advanceTutorial(t,level,prev,p,input,events,dt){
  if(t.phase!=='controls')return;
  const dx=p.x-prev.x;
  if(!input.roll&&prev.onGround&&p.onGround){
    if(input.left&&!input.right&&dx<-.01)t.left=Math.min(WALK_SECONDS,t.left+dt);
    if(input.right&&!input.left&&dx>.01)t.right=Math.min(WALK_SECONDS,t.right+dt);
  }
  if(events.some(e=>e.type==='jump'||e.type==='wallJump'))t.airborneJump=true;
  if(p.onGround&&t.airborneJump){
    for(const [i,m] of level.jumpTargets.entries())if(p.groundId===m.platform&&Math.abs(p.x-m.x)<=m.radius)t.jumps[i]=true;
    t.airborneJump=false;
  }
  if(t.left>=WALK_SECONDS-1e-8&&t.right>=WALK_SECONDS-1e-8&&t.jumps.every(Boolean)){t.left=t.right=WALK_SECONDS;t.phase='reveal';}
}
export function advanceReveal(t,dt){
  if(t.phase!=='reveal')return;
  t.revealTime=Math.min(REVEAL_SECONDS,t.revealTime+dt);
  t.foodVisible=t.revealTime>=.7;
  t.holeVisible=t.revealTime>=2.6;
  if(t.revealTime>=REVEAL_SECONDS-1e-8){t.phase='food';t.foodVisible=t.holeVisible=true;}
}
export function revealPose(t,start,player,level,w,h,baseScale){
  const focus=(x,y,scale)=>({scale,x:x-w/(2*scale),y:y-h*.55/scale});
  const endW=w/baseScale,endH=h/baseScale;
  const end={scale:baseScale,x:Math.max(0,Math.min(Math.max(0,level.width-endW),player.x-endW*.43)),y:endH>level.height?(level.height-endH)/2:Math.max(0,Math.min(level.height-endH,player.y-endH*.70))};
  const food=focus(level.acorn.x,level.acorn.y,baseScale*1.26),home=focus(level.hole.x,level.hole.y+20,baseScale*1.26);
  const keys=[[0,start],[.7,food],[1.65,food],[2.6,home],[3.55,home],[REVEAL_SECONDS,end]];
  for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){const [a,A]=keys[i-1],[b,B]=keys[i];let f=Math.max(0,Math.min(1,(t-a)/(b-a)));f=f*f*(3-2*f);return {scale:A.scale+(B.scale-A.scale)*f,x:A.x+(B.x-A.x)*f,y:A.y+(B.y-A.y)*f};}
  return end;
}

export function advanceTerrain(t,prev,p,input,events){
 if(t.phase!=='terrain')return;
 if(p.vineId!=null)t.vineGrabbed=true;
 if(t.vineGrabbed&&prev.vineId!=null&&p.vineId==null&&events.some(e=>e.type==='jump'))t.terrainDone.vine=true;
 if(p.onGround&&['grass','ice','chocolate','wood'].includes(p.groundId)&&Math.abs(p.x-prev.x)>.05&&(input.left||input.right))t.terrainDone[p.groundId]=true;
 if(p.groundId==='spring'&&events.some(e=>e.type==='spring'))t.terrainDone.spring=true;
 if(TERRAIN_TASKS.every(q=>t.terrainDone[q.id]))t.phase='terrain-complete';
}

// Generate a real physics replay of the lesson, independent of the player.
// The ghost never collides with the live player or takes their Paw Coin.
export function buildWallDemo(level,cfg){
 const world={width:level.width,platforms:level.platforms,fans:[],vines:[]};
 let p=spawnPlayer(level.spawn),dir=1,jumps=0,got=false,done=false,frames=[],jumped=false;
 for(let i=0;i<900;i++){
  let keys=emptyInput(),label='D + W · Jump toward the wall';
  if(!got){
   if(p.y<level.acorn.y+130&&jumps>=2){
    const dx=level.acorn.x-p.x;dir=Math.abs(dx)>9?Math.sign(dx):0;
    keys.jump=true;label='Reach the Paw Coin';
   }else if(!jumped&&p.onGround){keys.jump=keys.jumpPressed=true;jumped=true;}
   else if(jumped&&p.wallSide&&!p.wallLock&&!p.onGround){dir=-p.wallSide;keys.jump=keys.jumpPressed=true;label=(dir>0?'D':'A')+' + W · Kick to the opposite wall';}
   else{keys.jump=true;label=(dir>0?'Hold D':'Hold A')+' · Reach the opposite wall';}
   // When close to summit, still kick if touching a wall below the Paw Coin.
   if(!keys.jumpPressed&&p.wallSide&&!p.wallLock&&!p.onGround&&p.y>level.acorn.y+55){dir=-p.wallSide;keys.jump=keys.jumpPressed=true;label=(dir>0?'D':'A')+' + W · Wall jump';}
   keys.left=dir<0;keys.right=dir>0;
  }else{
   const dx=level.hole.x-p.x;const steer=dx-p.vx*.13;keys.left=steer<-8;keys.right=steer>8;label='Return down to the hamster hole';
  }
  const result=updatePlayer(p,keys,world,cfg,STEP);p=result.player;
  jumps+=result.events.filter(e=>e.type==='wallJump').length;
  if(!got&&jumps>=2&&acornReached(level,p)){got=true;p.carrying=true;label='Paw Coin collected!';}
  frames.push({p:{...p},label,keys:{left:keys.left,right:keys.right,jump:keys.jumpPressed},jumps});
  if(got&&homeReached(level,p)){done=true;break;}
 }
 return {frames,jumps,got,done};
}
export function wallDemoFrame(demo,time){if(!demo?.frames.length)return null;const i=Math.min(demo.frames.length-1,Math.max(0,Math.floor(time*60*.75)));return demo.frames[i];}
export function advanceWallLesson(t,level,p,events){
 if(t.phase!=='wall-quest')return null;
 t.wallJumps+=events.filter(e=>e.type==='wallJump').length;
 if(!p.carrying&&t.wallJumps>=2&&acornReached(level,p)){p.carrying=true;t.foodVisible=false;return 'pickup';}
 if(homeReached(level,p)){t.phase='wall-complete';return 'complete';}
 return null;
}

// The mentor rehearses independently of the live player and task progress.
export function mentorCue(s,farmLessonStage){
 const t=s.tutorial;if(!t||s.levelId==='home')return null;
 const cue=(id,speech,keys='',steps=[])=>({id,speech,keys,steps});
 if(t.phase==='controls'){
  if(t.left<WALK_SECONDS-1e-8)return cue('left','Watch me hold A to walk left for two seconds. Then copy me!','A');
  if(t.right<WALK_SECONDS-1e-8)return cue('right','Now hold D to walk right for two seconds.','D');
  if(!t.jumps[0])return cue('jump-one','Stand at the first glowing marker and press W. Land on the marker!','W');
  return cue('jump-two','Move toward the raised block and jump with D + W. Land on the second marker.','D + W');
 }
 if(t.phase==='reveal')return cue('reveal',t.revealTime<.7?'Well done!':t.revealTime<2.6?'Look, a Paw Coin!':t.revealTime<3.55?'This is your hamster hole.':'Now collect the Paw Coin and bring it home.');
 if(t.phase==='food')return s.player.carrying?cue('return','Carry the Paw Coin back to the hamster hole. Jump over the block on the way.','A + W'):cue('pickup','Follow me to the Paw Coin. Touch it to pick it up.','D');
 if(t.phase==='terrain'){
  const next=TERRAIN_TASKS.find(q=>!t.terrainDone[q.id]);if(!next)return null;
  const advice={vine:'Jump with W to catch the vine, release W, swing with A or D, then press W again to let go.',grass:'Walk across the grass with D.',ice:'Move with D, then release it and watch the slide.',spring:'Step onto the purple trampoline and let it bounce you!',chocolate:'Hold D through the sticky chocolate ground.',wood:'Walk onto the wooden ground with D.'};
  return cue(next.id,advice[next.id],next.id==='vine'?'W → A/D → W':'D');
 }
 if(t.phase==='wall-demo')return cue('wall-watch','Watch my wall jumps, then repeat them.','A / D + W');
 if(t.phase==='wall-quest')return cue('wall-copy',s.player.carrying?'Bring the Paw Coin back to the hole!':'Your turn! Jump toward a wall, press W again, then steer to the opposite wall.','A / D + W');
 if(s.levelId==='tutorial-04')return ({
 'shop-guide':cue('shop','First, open the Shop. Follow my example!','Click',['Open Shop','Choose Seeds']),
 buy:cue('buy','Buy five free carrot seeds, one at a time.','Click',['Seeds','Carrot seed','Buy 1 × 5']),
 plant:cue('plant','Choose empty soil, select your carrot seed, equip it and plant it.','Click',['Empty soil','Carrot seed','Equip','Plant 1 seed']),
 grow:cue('grow','Wait five minutes, or use Free skip on a starter crop. Then harvest it.','Click',['Garden plot','Free skip / wait','Harvest']),
 sell:cue('sell','Open your bag, select a carrot and sell one at a time.','Click',['Bag','Carrot','Sell 1'])
 })[farmLessonStage]||null;
 return null;
}
export function buildMentorDemo(level,cfg,id){
 if(!level?.platforms||!['left','right','jump-one','jump-two','pickup','return','vine','grass','ice','spring','chocolate','wood'].includes(id))return [];
 const ground=level.platforms.find(b=>b.id==='ground')||level.platforms[0],target=level.platforms.find(b=>b.id===id);
 const first=level.jumpTargets?.[0],second=level.jumpTargets?.[1],spawn={...level.spawn};
 if(id==='jump-one'&&first){spawn.x=first.x;spawn.y=first.y;}
 if(id==='jump-two'&&second){spawn.x=second.x-155;spawn.y=ground.y;}
 if(id==='pickup'&&level.acorn){spawn.x=level.acorn.x-150;spawn.y=ground.y;}
 if(id==='return'&&level.hole){spawn.x=level.acorn.x;spawn.y=ground.y;}
 if(id==='right')spawn.x=200;
 if(target){spawn.x=target.x+35;spawn.y=target.y;}
 if(id==='spring'&&target){spawn.x=target.x-75;spawn.y=ground.y;}
 let p=spawnPlayer(spawn),stage=createStage(level),frames=[],caught=false,swing=0,released=false,returnJumped=false,delivered=false;
 if(id==='return')p.carrying=true;
 for(let i=0;i<(id==='return'?440:220);i++){
  const keys=emptyInput();
  if(id==='left')keys.left=i>1&&i<130;
  if(id==='return'&&!delivered){keys.left=i>1;const launch=!returnJumped&&p.x<1320&&p.onGround;if(launch)returnJumped=true;keys.jump=returnJumped&&p.x>1050;keys.jumpPressed=launch;}
  if(['right','grass','chocolate','wood'].includes(id))keys.right=i>1&&i<130;
  if(id==='ice')keys.right=i>1&&i<20;
  if(id==='spring')keys.right=i>1&&i<38;
  if(id==='pickup')keys.right=!p.carrying&&i>1;
  if(id==='jump-one'||id==='jump-two'){keys.jump=i>=4&&i<55;keys.jumpPressed=i===4;keys.right=id==='jump-two'&&i>=2&&p.x<(second?.x||0)-12;}
  if(id==='vine'){
   if(!caught){keys.jump=i>=4;keys.jumpPressed=i===4;}
   else if(!released){swing++;keys.left=swing<25;keys.right=swing>=25;keys.jump=keys.jumpPressed=swing===73;if(keys.jumpPressed)released=true;}
   else keys.right=i<175;
  }
  stage=stepStage(stage,level,p,cfg,STEP);
  p=updatePlayer(p,keys,{width:level.width,platforms:stage.platforms,fans:[],vines:stage.vines},cfg,STEP).player;
  if(p.vineId!=null)caught=true;
  if(id==='pickup'&&acornReached(level,p))p.carrying=true;
  if(id==='return'&&homeReached(level,p)){p.carrying=false;delivered=true;p.vx=0;}
  frames.push({p:{...p},keys:{left:keys.left,right:keys.right,jump:keys.jump},vines:stage.vines.map(v=>({...v}))});
 }
 return frames;
}
