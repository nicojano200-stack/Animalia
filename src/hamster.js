// All poses use local world units with (0, 0) at the center of the feet.
// Art and animation never write to the simulation's player object.
const cycle = Math.PI * 2;
const clamp01 = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, weight) => from + (to - from) * weight;
const outline = '#65351f';
const defaults = Object.freeze({fur: '#ffb34f', cream: '#fff0d0', eyes: '#241a17', eyeStyle: 'round'});
const faceEmotes = {happy: 'happy', sad: 'sad', laughing: 'laugh', crying: 'cry', wow: 'wow', cheer: 'cheer', sleeping: 'closed', love: 'love', angry: 'angry', shock: 'shock'};
const gestureEmotes = {happy: 'wave', laughing: 'dance', sad: 'sit', crying: 'cry', cheer: 'celebrate', sleeping: 'sleep'};
const neutral = Object.freeze({height: 1, width: 1, lift: 0, lean: 0, head: 0, left: 0, right: 0, step: 0, stride: 0});
const stridePose = (phase, intensity) => {
  const swing = Math.sin(phase);
  return {stride: swing * 5 * intensity, step: Math.cos(phase) * 4 * intensity,
    lift: (1-Math.cos(phase*2))*.85*intensity, lean: .10 * intensity, height:1-.035*Math.cos(phase*2)*intensity, width:1+.025*Math.cos(phase*2)*intensity, head:.035*Math.sin(phase),
    left: swing * .28 * intensity, right: -swing * .36 * intensity};
};
const tuckedRoll = Object.freeze({left: .45, right: .45});
const carryingArms = Object.freeze({left: -.7, right: -1.2});
const clips = {
  idle: {period: 2.65, pose: phase => ({height: 1 + Math.sin(phase) * .035, width: 1 - Math.sin(phase) * .018})},
  walk: {period: .64, pose: phase => stridePose(phase, .61)},
  run: {period: .34, pose: phase => stridePose(phase, 1)},
  jump: {period: .32, once: true, pose: (_, progress) => ({height: 1.13 - progress * .10, stride: -4, step: 4, left: -.6, right: -.8})},
  fall: {period: .63, pose: phase => ({lean: .06, head: -.06, height: 1.05, left: -.9 + .1 * Math.sin(phase), right: -1.3, step: -3, stride: 2})},
  land: {period: .16, once: true, pose: (_, progress) => ({height: 1 - .24 * (1-progress), width: 1 + .13 * (1-progress), left: .45 * (1-progress)})},
  sit: {period: 2.4, pose: phase => ({height: .75 + .016 * Math.sin(phase), width: 1.1, stride: 2, head: -.10, right: .35})},
  sleep: {period: 2.1, face: 'closed', pose: phase => ({height: .58 + .035 * Math.sin(phase), width: 1.12, head: .25, lean: -.12, right: .5})},
  dance: {period: .72, face: 'happy', pose: phase => ({lean: Math.sin(phase)*.18, head: -.12*Math.sin(phase), lift: Math.abs(Math.sin(phase))*3, step: 3*Math.cos(phase), left: -1+Math.sin(phase), right: -1-Math.sin(phase)})},
  wallSlide: {period: .54, pose: phase => ({height: 1.08, lean: .08, stride: 3, step: 2, left: -.4, right: -2.1+.1*Math.sin(phase)})},
  wallJump: {period: .23, once: true, pose: (_, progress) => ({height: 1.15-.08*progress, lean: .25, head: -.16, stride: -8, step: 5, left: -.55, right: -1.85})},
  celebrate: {period: .65, face: 'happy', pose: phase => ({lift: 5*Math.max(0, Math.sin(phase)), height: 1+.07*Math.sin(phase), left: -2.45, right: -2.55, step: 2})},
  cry: {period: .57, face: 'sad', pose: phase => ({height: .85+.04*Math.sin(phase), width: 1.07, head: .10, left: -.55, right: -1})},
  wave: {period: .51, face: 'happy', pose: phase => ({right: -1.65+.5*Math.sin(phase), head: -.08, height: 1+.02*Math.sin(phase)})},
  roll: {period: .38, face: 'closed', pose: () => tuckedRoll},
  vine: {period: .46, pose: phase => ({stride: 3, step: Math.sin(phase)*3})},
};
export const HAMSTER_ANIMATIONS = Object.freeze(Object.keys(clips));

export function createHamsterRig() {
  return {pose: {...neutral}, clip: null, age: 0, gait: 0, ground: null, landTime: 0, time: 0, spriteMotion: null};
}

function physicsClip(player, speed, rig, config, dt) {
  if (rig) {
    if (rig.ground === false && player.onGround) rig.landTime = clips.land.period;
    else rig.landTime = Math.max(0, rig.landTime - dt);
    rig.ground = player.onGround;
  }
  if (player.rolling) return 'roll';
  if (player.vineId != null) return 'vine';
  if (player.wallSliding) return 'wallSlide';
  if (!player.onGround) {
    if (player.vy < 0 && player.wallLock > 0 && !player.vineDetached) return 'wallJump';
    return player.vy < 0 ? 'jump' : 'fall';
  }
  if (rig ? rig.landTime > 0 : player.squash > .045) return 'land';
  if (speed > 15) {
    const threshold = config.maxSpeed * (rig?.clip === 'run' ? .57 : .65);
    return speed >= threshold ? 'run' : 'walk';
  }
  return 'idle';
}

function resolvePose(player, config, rig, options) {
  const {time = 0, dt = 0, clip, emote} = options;
  const delta = Math.min(Math.max(0, dt), .1);
  const speed = Math.abs(player.vx || 0);
  let name = clip || physicsClip(player, speed, rig, config, delta);
  if (name === 'idle' && gestureEmotes[emote] && !player.carrying) name = gestureEmotes[emote];
  const spec = clips[name];
  let age = time;
  if (rig) {
    rig.time += delta;
    rig.age = rig.clip === name ? rig.age + delta : 0;
    rig.gait = (rig.gait + delta * Math.max(.65, Math.min(3.3, speed/105 || 1))) % 1;
    age = name === 'idle' ? rig.time : rig.age;
  } else if (!clip && spec.once) {
    // Replay samples have no animator. Their vertical speed or squash supplies progress.
    if (name === 'land') age = spec.period * (1 - clamp01((player.squash || 0) / .38));
    else {
      const launchSpeed = name === 'wallJump' ? config.wallJumpVelocity : config.jumpVelocity;
      age = spec.period * (1 - clamp01(-player.vy / launchSpeed));
    }
  }
  const progress = spec.once ? clamp01(age / spec.period) : age / spec.period % 1;
  const moving = name === 'walk' || name === 'run';
  const gait = moving && rig && !clip ? rig.gait : moving && !clip && player.walk !== undefined ? player.walk / 5 % 1 : progress;
  const target = {...neutral, ...spec.pose(gait * cycle, progress)};
  if(name==='idle' && !player.carrying){
    if(emote==='wow'||emote==='shock'){target.height+=.08*Math.sin(age*14);target.left=-.7;target.right=-.8;}
    if(emote==='love'){target.head=.12*Math.sin(age*5);target.left=-.65;target.right=-.85;}
    if(emote==='angry'){target.lean=.07*Math.sin(age*20);target.height-=.06;target.width+=.05;}
  }
  if (player.carrying) Object.assign(target, carryingArms);
  if (rig) {
    const weight = rig.clip === null ? 1 : 1 - Math.exp(-delta * 24);
    for (const key of Object.keys(neutral)) rig.pose[key] = lerp(rig.pose[key], target[key], weight);
    rig.clip = name;
  }
  return {name, pose: rig?.pose || target, face: options.skin?.expression || faceEmotes[emote] || spec.face || (name === 'idle' && age % 4.4 > 4.27 ? 'closed' : null), age};
}

function oval(ctx, x, y, w, h, fill, line = null, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, rotation, 0, cycle);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = line;
    ctx.stroke();
  }
}
function shape(ctx, path, fill, stroke = null) {
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke(path);
  }
}
let art;
function hamsterArt() {
  return art ??= {
    classicBody: new Path2D('M-13 -5 C-23 -10 -20 -24 -13 -28 Q-2 -35 10 -28 C20 -24 21 -12 14 -5 Q8 -1 0 -3 Q-9 -1 -13 -5 Z'),
    classicHead: new Path2D('M-22 -1 C-23 -13 -14 -22 -1 -22 C12 -22 21 -15 22 -6 Q29 1 23 7 Q16 13 1 12 Q-15 13 -22 5 Z'),
    classicMuzzle: new Path2D('M-20 1 Q-15 -7 -5 -5 Q4 -8 14 -6 Q25 -5 25 3 Q23 12 6 12 Q-13 12 -20 5 Z'),
    scarfBand: new Path2D('M-16 -23 Q-2 -17 16 -23 L15 -19 Q0 -13 -15 -19 Z'),
    scarfBow: new Path2D('M0 0 C-12 -13 -21 -9 -18 -2 Q-15 3 -3 3 C-17 4 -18 13 -10 12 Q-5 10 0 4 Z'),
    scarfTail: new Path2D('M-2 1 Q-11 4 -13 13 L-7 10 L-5 14 Q0 8 2 3 Z'),
    heartEye: new Path2D('M0 4 C-2 1 -6 -1 -4 -4 Q-2 -6 0 -3 Q2 -6 4 -4 C6 -1 2 1 0 4 Z'),
    body: new Path2D('M-15 -8 C-20 -13 -17 -28 -10 -32 Q0 -38 11 -32 C18 -29 20 -16 15 -8 Q11 -3 0 -3 Q-9 -3 -15 -8 Z'),
    head: new Path2D('M-17 -2 C-20 -11 -13 -18 -5 -19 Q4 -21 11 -17 C17 -14 20 -8 18 -3 Q22 1 17 5 Q12 10 3 9 Q-3 12 -9 8 Q-19 8 -19 2 Z'),
    bodyShade: new Path2D('M-15 -9 Q-19 -15 -14 -26 Q-15 -12 -4 -6 Q-12 -5 -15 -9 Z'),
    cheekShade: new Path2D('M-17 -9 Q-19 -2 -16 3 Q-12 7 -6 8 Q-11 8 -14 7 Q-20 6 -18 0 Z'),
    forelock: new Path2D('M-4 -18 Q-1 -21 -1 -23 Q4 -22 6 -18 Q3 -17 0 -17 Z'),
    muzzle: new Path2D('M-15 1 Q-14 -4 -8 -4 Q-5 -5 -1 -2 Q4 -3 7 -5 Q15 -6 17 0 Q19 7 9 8 Q3 8 0 9 Q-5 8 -9 7 Q-15 7 -15 1 Z'),
    brow: new Path2D('M-11 -11 Q-8 -13 -6 -12 M3 -13 Q7 -15 10 -13'),
    nose: new Path2D('M2 -3 Q4 -5 8 -4 Q11 -3 9 -1 Q7 2 5 0 Z'),
    shirt: new Path2D('M-15 -21 Q0 -13 15 -21 L17 -10 Q14 -4 0 -4 Q-13 -4 -17 -10 Z'),
    dress: new Path2D('M-14 -22 Q0 -14 14 -22 L19 -6 Q0 1 -19 -6 Z'),
    foxTail: new Path2D('M-12 -12 Q-27 -9 -25 -23 Q-25 -29 -20 -32 Q-20 -23 -12 -23 Q-5 -21 -7 -15 Z'),
    foxTailTip: new Path2D('M-25 -23 Q-25 -29 -20 -32 Q-20 -26 -17 -24 L-22 -19 Z'),
    foxEarL: new Path2D('M-17 -6 L-19 -24 Q-19 -26 -16 -24 L-4 -13 Z'),
    foxEarR: new Path2D('M4 -13 L15 -25 Q17 -27 18 -24 L16 -6 Z'),
    foxInnerL: new Path2D('M-15 -12 L-16 -21 L-8 -13 Z'),
    foxInnerR: new Path2D('M8 -13 L15 -21 L14 -11 Z'),
    foxHead: new Path2D('M-16 -10 Q-10 -18 1 -17 Q12 -18 16 -8 L18 -2 L15 3 L20 4 L10 9 Q2 11 -7 7 L-17 4 L-14 1 L-19 -2 Z'),
    foxMask: new Path2D('M-17 1 Q-13 -7 -6 -4 L2 1 Q8 -5 16 -1 L20 4 L10 9 Q2 11 -7 7 L-17 4 Z'),
    foxFringe: new Path2D('M-5 -17 L-1 -21 L4 -17 L8 -18 L6 -13 L0 -15 Z'),
    foxNose: new Path2D('M6 -1 Q10 -3 13 0 Q12 3 9 2 Z'),
    developerCape: new Path2D('M-13 -27 Q-22 -21 -18 -5 Q-11 -1 0 -5 Q11 -1 18 -5 Q21 -21 12 -27 Q0 -19 -13 -27 Z'),
    developerMantle: new Path2D('M-15 -25 Q0 -16 15 -25 L17 -17 Q0 -10 -17 -17 Z'),
    cap: new Path2D('M-12 -18 Q-11 -30 2 -30 Q12 -30 13 -18 Z'),
    developerCrown: new Path2D('M-12 -18 L-14 -29 L-6 -24 L0 -33 L7 -24 L14 -30 L12 -18 Z'),
    developerStar: new Path2D('M0 -5 L1.7 -1.8 L5 -1.5 L2.5 .9 L3.2 4.5 L0 2.8 L-3.2 4.5 L-2.5 .9 L-5 -1.5 L-1.7 -1.8 Z'),
    tear: new Path2D('M0 -3 Q5 3 0 4 Q-5 3 0 -3 Z'),
    bunnyEarL: new Path2D('M-15 -14 Q-21 -38 -11 -40 Q-4 -39 -6 -16 Z'),
    bunnyEarR: new Path2D('M4 -16 Q7 -40 16 -39 Q23 -36 14 -14 Z'),
    bunnyInnerL: new Path2D('M-13 -16 Q-17 -34 -11 -35 Q-7 -34 -8 -17 Z'),
    bunnyInnerR: new Path2D('M6 -17 Q9 -35 14 -34 Q18 -32 12 -16 Z'),
    catEarL: new Path2D('M-17 -10 L-18 -27 L-5 -16 Z'),
    catEarR: new Path2D('M5 -16 L17 -27 L17 -10 Z'),
    catInnerL: new Path2D('M-15 -13 L-15 -23 L-8 -16 Z'),
    catInnerR: new Path2D('M8 -16 L15 -23 L15 -13 Z'),
    catTail: new Path2D('M-12 -11 Q-25 -13 -25 -25 Q-25 -32 -18 -33 Q-14 -33 -15 -29 Q-20 -29 -20 -24 Q-20 -17 -10 -15 Z'),
  };
}
function eye(ctx, x, y, size, color, face, narrow) {
  if(face==='love'){ctx.save();ctx.translate(x,y);ctx.scale(.8,.8);shape(ctx,hamsterArt().heartEye,'#ef5978');ctx.restore();return;}
  if(face==='shock'){oval(ctx,x,y,size+1,5.4,'#fff9ef',outline);oval(ctx,x,y,1.7,2.2,color);return;}
  if (['closed','happy','laugh','cheer','cry'].includes(face)) {
    ctx.beginPath();
    ctx.moveTo(x-size, y);
    ctx.quadraticCurveTo(x, y+(face === 'closed' ? 3 : -4), x+size, y);
    ctx.strokeStyle = color;
    ctx.stroke();
    return;
  }
  if (face === 'angry') {
    ctx.beginPath();
    ctx.moveTo(x-size-1,y-5);
    ctx.lineTo(x+size+1,y-3);
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
  oval(ctx,x,y,narrow ? size*.78 : size,face === 'surprised' || face === 'wow' ? 5.1 : 4.3,color);
  oval(ctx,x-.85,y-1.35,1.15,1.28,'#fff7e5');
  oval(ctx,x+.75,y+1.5,.52,.55,'#ffd8ae');
}

function paw(ctx, x, y, angle, fur, cream) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  oval(ctx,0,4,3.6,5.5,fur,outline);
  oval(ctx,.15,6.4,2.15,2.5,cream);
  ctx.restore();
}

// Reference-sheet locomotion: low rounded silhouette, four separately animated paws,
// tiny tail, cream muzzle and belly. Feet remain aligned with the physics anchor.
function drawMeadowHamster(ctx, player, skin, name, face, age, pose) {
  const {fur,cream}=skin;
  const moving=name==='walk'||name==='run';
  const air=name==='jump'||name==='fall';
  const phase=moving ? age*cycle/clips[name].period : 0;
  const stride=name==='run'?6:3.8;
  const lift=name==='run'?4:2.5;
  ctx.save();
  ctx.lineWidth=1.65;ctx.lineJoin='round';ctx.lineCap='round';
  if(name==='roll'){
    ctx.translate(0,-17);
    ctx.rotate((player.rotation??age*cycle/clips.roll.period)*(player.facing===-1?-1:1));
    oval(ctx,0,0,17.5,16.5,fur,outline);
    oval(ctx,-5,1,8,12,'#e88c39');
    oval(ctx,4,0,9.5,13,cream);
    oval(ctx,-10,-9,4,3.8,fur,outline);
    oval(ctx,-9.8,-9,2.4,2,'#f38e90');
    oval(ctx,-7,10,4,2.5,fur,outline);
    ctx.restore();return;
  }
  const squash=name==='land'?pose.height:1;
  ctx.translate(0,-(moving?Math.abs(Math.sin(phase))*1.25:0));
  ctx.scale(name==='land'?pose.width:1,squash);
  if(air)ctx.rotate(name==='jump'?-.13:.12);
  function foot(x,offset,back){
    const a=phase+offset;
    const dx=moving?Math.sin(a)*stride:air?(x<0?-3:3):0;
    const dy=moving?Math.max(0,Math.cos(a))*lift:air?2:0;
    oval(ctx,x+dx,-3-dy-(back?2:0),5.5,3.25,back?'#dc883d':cream,outline,.1);
  }
  foot(-12,Math.PI,true);foot(13,0,true);
  oval(ctx,-23,-13,4.8,4.2,fur,outline,-.2);
  oval(ctx,-7,-17,20,14,fur,outline,-.08);
  oval(ctx,-11,-11,15,7,'#e78a38',null,-.05);
  oval(ctx,2,-10,15,7,cream);
  oval(ctx,-12,-24,7,6,'#ffcd80',null,-.12);
  oval(ctx,2,-31,6.2,6.9,fur,outline,-.26);
  oval(ctx,2,-31,4,4.5,'#f38e90',null,-.26);
  oval(ctx,16,-32,5.7,6.2,fur,outline,.18);
  oval(ctx,16,-32,3.5,3.8,'#f38e90',null,.18);
  ctx.save();ctx.translate(9,-20);ctx.scale(.82,.82);
  shape(ctx,hamsterArt().classicHead,fur,outline);
  shape(ctx,hamsterArt().classicMuzzle,cream);
  oval(ctx,-8,-14,7,1.6,'#fff0c28c',null,-.13);
  oval(ctx,-8,1,4.7,2.4,'#f5a1a1');
  eye(ctx,5,-6,3.5,skin.eyes,face,false);
  shape(ctx,hamsterArt().nose,'#8a4b42');
  ctx.beginPath();ctx.moveTo(8,0);ctx.quadraticCurveTo(11,5,15,2);
  ctx.strokeStyle=outline;ctx.lineWidth=1.2;ctx.stroke();
  if(['wow','shock','surprised'].includes(face))oval(ctx,13,4,2.3,3,outline);
  if(face==='laugh'||face==='cheer'){oval(ctx,13,4,4,3,outline);oval(ctx,13,5,2.2,1.2,'#f78f99');}
  if(face==='cry'){oval(ctx,4,1+age*15%6,1.9,3,'#74d3f2');}
  ctx.restore();
  foot(-13,0,false);foot(14,Math.PI,false);
  ctx.restore();
}

// Real transparent raster poses extracted from the owner's Animalia reference.
// 5 columns, 4 rows, 40 px cells, centered at the bottom edge of each cell.
// The existing layered renderer remains a fallback for customized skins,
// gesture-specific poses, the developer fox, and image-load failures.
const referenceFrames = Object.freeze({
  idle:[0,1], walk:[2,3,4], run:[5,6,7,8],
  jump:[9,10,11], fall:[12,13], land:[14,15], roll:[16,17,18],
});
let hamsterReferenceImage=null;
function hamsterReference() {
  if(typeof Image==='undefined')return null;
  if(!hamsterReferenceImage){
    hamsterReferenceImage=new Image();
    hamsterReferenceImage.decoding='async';
    hamsterReferenceImage.src='assets/hamster-reference.png?v=1';
  }
  return hamsterReferenceImage.complete&&hamsterReferenceImage.naturalWidth===200&&hamsterReferenceImage.naturalHeight===160?hamsterReferenceImage:null;
}
function drawHamsterReference(ctx,player,skin,name,face,age,pose,rig,options,facing){
  const frames=referenceFrames[name];
  if(!frames||skin.variant||skin.clothing||skin.hat||skin.accessory||
    skin.fur!==defaults.fur||skin.cream!==defaults.cream||skin.eyes!==defaults.eyes||
    skin.eyeStyle!==defaults.eyeStyle||options.emote||options.skin?.expression)return false;
  const image=hamsterReference();if(!image)return false;
  const moving=name==='walk'||name==='run';
  const spec=clips[name];
  let phase=moving&&rig&&!options.clip?rig.gait:age/spec.period;
  phase=spec.once?clamp01(phase):((phase%1)+1)%1;
  const frame=frames[Math.min(frames.length-1,Math.floor(phase*frames.length))];
  const sx=frame%5*40,sy=Math.floor(frame/5)*40;
  const size=58,anchor=size*39/40;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(name==='roll'){
    const radius=anchor/2;
    ctx.translate(0,-radius);
    ctx.rotate((player.rotation??age*cycle/spec.period)*(facing===-1?-1:1));
    ctx.drawImage(image,sx,sy,40,40,-size/2,-anchor+radius,size,size);
  }else{
    if(name==='idle')ctx.scale(1+Math.sin(age*cycle/spec.period)*.012,1+Math.sin(age*cycle/spec.period)*.025);
    if(moving)ctx.translate(0,-(Math.sin(phase*cycle*2)**2)*.8);
    if(name==='land')ctx.scale(1+(1-phase)*.025,1-(1-phase)*.04);
    ctx.drawImage(image,sx,sy,40,40,-size/2,-anchor,size,size);
  }
  ctx.restore();
  if(player.carrying){
    // Keep the collected acorn visible without altering inventory or collision.
    ctx.save();ctx.lineWidth=1.3;
    oval(ctx,16,-16,5.2,6.1,'#c57a46',outline,-.22);
    oval(ctx,15,-19.5,5.7,2.9,'#a06640',outline,-.22);
    oval(ctx,14,-16.7,1.2,2,'#f2bf77',null,-.22);ctx.restore();
  }
  return true;
}

// Original supplied player artwork: independent left/right rows and a carry row.
// 96px cells retain the sharper supplied image at near-original resolution; feet at 88px.
const playerSpriteRows=Object.freeze({idle:[0,1,8],walk:[2,3,8],run:[2,3,8],jump:[4,5,7],fall:[4,5,7],land:[6,7,4],roll:[8,9,6]});
let playerSpriteImage=null;
function playerSpriteAtlas(){
  if(typeof Image==='undefined')return null;
  if(!playerSpriteImage){playerSpriteImage=new Image();playerSpriteImage.decoding='async';playerSpriteImage.src=globalThis.ANIMALIA_HD_PLAYER_ATLAS||'assets/hamster-player-hd.svg?v=3';}
  return playerSpriteImage.complete&&playerSpriteImage.naturalWidth===768&&playerSpriteImage.naturalHeight===1056?playerSpriteImage:null;
}
// Continuous presentation clock, independent from the fixed-step player physics.
// Keep the original images crisp: animate the pose between cel changes, not
// semi-transparent overlays of two different faces.
function spriteMotion(rig,player,name,facing,options){
  const dt=Math.min(.1,Math.max(0,options.dt||0));
  const speed=Math.abs(player.vx||0);
  const moving=name==='walk'||name==='run';
  const rate=10+6*clamp01((speed-25)/235);
  const initial={phase:0,carryPhase:0,idlePhase:0,speed,turn:1,sx:1,sy:1,bob:0,lean:0,air:0,face:facing,clip:name,rate};
  const v=rig?(rig.spriteMotion??=initial):initial;
  if(!rig)return v;
  const k=1-Math.exp(-dt*18);
  v.speed=lerp(v.speed,speed,k);v.rate=lerp(v.rate,rate,k);
  if(moving)v.phase=(v.phase+dt*v.rate/8)%1;
  v.idlePhase=(v.idlePhase+dt*8/8)%1;
  if(player.carrying)v.carryPhase=(v.carryPhase+dt*(moving?v.rate:8)/8)%1;
  if(v.face!==facing){v.turn=.87;v.face=facing;}
  v.turn=lerp(v.turn,1,1-Math.exp(-dt*22));
  const strength=clamp01(v.speed/260),wave=Math.sin(v.phase*cycle);
  let sx=1,sy=1,bob=0,lean=0;
  if(name==='idle'){const breath=Math.sin(v.idlePhase*cycle);sx=1-.014*breath;sy=1+.025*breath;}
  if(moving){sx=1+.025*wave*strength;sy=1-.035*wave*strength;bob=(1-Math.cos(v.phase*cycle*2))*.75*strength;lean=.035*strength;}
  if(name==='jump'){sx=.97;sy=1.055;lean=-.055;}
  if(name==='fall'){sx=.985;sy=1.025;lean=.055;}
  if(name==='land'){const impact=1-clamp01(rig.age/clips.land.period);sx=1+.10*impact;sy=1-.13*impact;}
  if(name==='roll'){sx=1;sy=1;lean=0;}
  v.sx=lerp(v.sx,sx,k);v.sy=lerp(v.sy,sy,k);v.bob=lerp(v.bob,bob,k);v.lean=lerp(v.lean,lean,k);
  // Air pose progresses monotonically with the velocity, never jumps backwards
  // when the simulation changes from ascent to descent.
  if(name==='jump'&&v.clip!=='jump')v.air=0;
  if(name==='jump')v.air=Math.max(v.air,clamp01(rig.age/.32)*3);
  if(name==='fall')v.air=Math.max(v.air,3+clamp01(Math.abs(player.vy||0)/650)*3);
  v.clip=name;
  return v;
}
function drawPlayerSprite(ctx,player,skin,name,age,rig,options,facing){
  const rows=playerSpriteRows[name];
  if(!rows||skin.variant||skin.clothing||skin.hat||skin.accessory||
    skin.fur!==defaults.fur||skin.cream!==defaults.cream||skin.eyes!==defaults.eyes||
    skin.eyeStyle!==defaults.eyeStyle||options.emote||options.skin?.expression){
    if(rig)rig.spriteMotion=null;
    return false;
  }
  const image=playerSpriteAtlas();if(!image)return false;
  const left=facing===-1;
  const v=spriteMotion(rig,player,name,facing,options);
  let row=rows[left?1:0],frame=0,count=rows[2];
  const unit=96,size=76,anchor=size*88/unit;
  const wrap=x=>((x%1)+1)%1;
  const moving=name==='walk'||name==='run';
  const phase=rig&&!options.clip?(moving?v.phase:v.idlePhase):wrap(age*(moving?(name==='run'?16:10):8)/8);
  if(player.carrying&&name!=='roll'){
    row=10;count=8;frame=Math.floor((rig&&!options.clip?v.carryPhase:wrap(age*(moving?12:8)/8))*count);
  }else if(name==='roll'){
    if(age<.055)frame=0;
    else if(age<.10)frame=1;
    else frame=(left?1:2)+Math.floor((age-.10)*16)%3;
  }else if(name==='jump'){
    frame=Math.min(3,Math.floor(rig&&!options.clip?v.air:clamp01(age/clips.jump.period)*4));
  }else if(name==='fall'){
    frame=Math.max(3,Math.min(6,Math.floor(rig&&!options.clip?v.air:3+clamp01(Math.abs(player.vy||0)/650)*3)));
  }else if(name==='land'){
    frame=Math.min(count-1,Math.floor(clamp01(age/clips.land.period)*count));
  }else frame=Math.min(count-1,Math.floor(phase*count));
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  // Avoid snapping a moving character to discrete pixel positions.
  // Preserve the continuously interpolated world coordinates.
  if(left&&row!==10)ctx.scale(-1,1);
  if(name==='roll'&&age>=.10){
    const radius=anchor*.43;
    ctx.translate(0,-radius);
    ctx.rotate(player.rotation??age*cycle/clips.roll.period);
    ctx.drawImage(image,frame*unit,row*unit,unit,unit,-size/2,-anchor+radius,size,size);
  }else{
    ctx.translate(0,-v.bob);
    ctx.scale(v.sx*v.turn,v.sy);
    ctx.rotate(v.lean*(left?-1:1));
    if(!rig&&name==='idle')ctx.scale(1+.01*Math.sin(age*cycle),1+.02*Math.sin(age*cycle));
    ctx.drawImage(image,frame*unit,row*unit,unit,unit,-size/2,-anchor,size,size);
  }
  ctx.restore();return true;
}

// Dedicated 16-frame teacher loop. It is presentation only, not a gameplay state.
let teacherFoxImage=null;
function loadTeacherFox(){
  if(typeof Image==='undefined')return null;
  if(!teacherFoxImage){
    const image=teacherFoxImage=new Image();
    image.decoding='async';
    const fallback='assets/dev-fox-teacher-hd.svg?v=9';
    let triedFallback=!globalThis.ANIMALIA_FOX_TEACHER_HD;
    image.onerror=()=>{if(!triedFallback){triedFallback=true;image.src=fallback;}};
    image.src=globalThis.ANIMALIA_FOX_TEACHER_HD||fallback;
  }
  return teacherFoxImage;
}
loadTeacherFox();
function drawTeacherFox(ctx,age,talking){
  const image=loadTeacherFox();
  if(!image||!image.complete||image.naturalWidth!==768||image.naturalHeight!==768)return false;
  const t=Math.max(0,age||0);
  // 16 authored mouth/eye/gesture poses at 12fps; continuous breathing at display FPS.
  const frame=talking?Math.floor(t*12)%16:0;
  const unit=192,size=88,anchor=size*184/unit;
  const breath=Math.sin(t*cycle/2.1);
  const gesture=talking?Math.sin(t*cycle*.75):0;
  ctx.save();
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.rotate(.012*gesture);
  ctx.scale(1-.009*breath,1+.018*breath);
  ctx.drawImage(image,(frame%4)*unit,Math.floor(frame/4)*unit,unit,unit,-size/2,-anchor,size,size);
  ctx.restore();
  return true;
}

// Image-only tutorial mentor, also available to the explicitly enabled local owner.
const guideFoxRows=Object.freeze({
  idle:[0,8,10],walk:[1,8,12],run:[2,8,16],jump:[3,6,16],
  fall:[4,4,10],land:[5,4,16],sit:[6,4,8],sleep:[7,4,6],
  dance:[8,8,12],celebrate:[9,6,12],cry:[10,4,10],wave:[11,4,10],
  wallSlide:[4,4,10],wallJump:[3,6,16],vine:[3,6,8],roll:[2,8,16]
});
let guideFoxImage=null;
function loadGuideFoxImage(){
  if(typeof Image==='undefined')return null;
  if(!guideFoxImage){
    const image=guideFoxImage=new Image();
    image.decoding='async';
    const fallback='assets/dev-fox-guide.svg?v=7';
    let triedFallback=!globalThis.ANIMALIA_DEV_FOX_ATLAS;
    image.onerror=()=>{if(!triedFallback){triedFallback=true;image.src=fallback;}};
    image.src=globalThis.ANIMALIA_DEV_FOX_ATLAS||fallback;
  }
  return guideFoxImage;
}
// Start fetching before the first tutorial portrait is drawn.
loadGuideFoxImage();
function drawGuideFox(ctx,player,name,age,options,config){
  const image=loadGuideFoxImage();
  if(!image||!image.complete||image.naturalWidth!==896||image.naturalHeight!==1344)return false;
  const [row,count,rate]=guideFoxRows[name]||guideFoxRows.idle;
  const time=Math.max(0,age||0);
  let frame=Math.floor(time*rate)%count;
  if(name==='jump'||name==='wallJump'){
    const speed=config.jumpVelocity||560;
    frame=Math.min(count-1,Math.floor(clamp01(options.clip?time/.32:1-Math.abs(player.vy||0)/speed)*count));
  }
  if(name==='land')frame=Math.min(count-1,Math.floor(clamp01(time/clips.land.period)*count));
  if(name==='vine')frame=2;
  const unit=112;
  const size=96*(name==='fall'||name==='wallSlide'?1.17:name==='dance'||name==='celebrate'?1.05:1);
  const anchor=size*101/unit;
  const breath=name==='idle'||name==='sleep'?Math.sin(time*cycle/1.4):0;
  const moving=name==='walk'||name==='run';
  const bounce=moving?Math.abs(Math.sin(time*rate*Math.PI/4))*.9:0;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.translate(0,-bounce);
  if(name==='vine')ctx.rotate(Math.max(-.15,Math.min(.15,(player.vx||0)/1500)));
  ctx.scale(1-.012*breath,1+.018*breath);
  ctx.drawImage(image,frame*unit,row*unit,unit,unit,-size/2,-anchor,size,size);
  if(player.carrying){
    ctx.lineWidth=1.2;oval(ctx,15,-12,5.2,6.1,'#c57a46',outline,-.22);
    oval(ctx,14,-15.5,5.7,2.9,'#a06640',outline,-.22);
  }
  ctx.restore();return true;
}

export function drawHamsterRig(ctx, player, config, rig = null, options = {}) {
  const {pose, name, face, age} = resolvePose(player, config, rig, options);
  const skin = {...defaults, ...options.skin};
  const {fur, cream} = skin;
  const isDevFox = skin.variant === 'dev-fox';
  const isFox = isDevFox || skin.variant === 'fox';
  const isBunny = skin.variant === 'bunny';
  const isCat = skin.variant === 'cat';
  const paths = hamsterArt();
  const waving = name === 'wave';
  const gripping = name === 'vine';
  const facing = player.wallSliding ? player.wallSide || player.facing : player.facing;
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.onGround) {
    oval(ctx,0,-.6,18.5,2.6,'#3b293730');
  }
  ctx.scale(facing === -1 ? -1 : 1,1);
  if(isDevFox&&(options.guide===true||options.ownerAppearance===true)){
    const talking=options.talking===true&&(name==='idle'||name==='wave');
    if((talking||name==='idle')&&drawTeacherFox(ctx,age,talking)){ctx.restore();return;}
    // Dialogue must never show the old running fox while the teacher image loads.
    // Keep gameplay demonstrations and owner movement on their existing atlas.
    if(options.guide===true&&talking){
      ctx.font='10px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fffaf0';
      ctx.fillText('Loading guide…',0,-20);ctx.restore();return;
    }
    if(drawGuideFox(ctx,player,name,age,options,config)){ctx.restore();return;}
  }
  if(drawPlayerSprite(ctx,player,skin,name,age,rig,options,facing)){ctx.restore();return;}
  if(drawHamsterReference(ctx,player,skin,name,face,age,pose,rig,options,facing)){ctx.restore();return;}
  // Custom outfits and developer fox retain the complete layered rig.
  if(!skin.variant && !player.carrying && !skin.clothing && !skin.hat && !skin.accessory && ['walk','run','jump','fall','land','roll'].includes(name)) {
    drawMeadowHamster(ctx,player,skin,name,face,age,pose);ctx.restore();return;
  }
  if (name === 'roll') {
    // Fit the complete outfit around a fixed roll pivot, independent of the preceding pose.
    ctx.translate(0,-20.5);
    ctx.rotate((player.rotation ?? age * cycle / clips.roll.period) * (facing === -1 ? -1 : 1));
    ctx.scale(isFox ? .57 : .61,isFox ? .49 : .49);
    ctx.translate(0,29);
  } else {
    ctx.translate(name === 'wallSlide' ? -3 : 0,-pose.lift);
    ctx.rotate(pose.lean);
    ctx.scale(pose.width,pose.height);
  }
  ctx.lineWidth = 1.55;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (isFox) {
    ctx.save();
    ctx.translate(-10,-16);
    ctx.rotate(name === 'roll' ? 0 : Math.sin(age*5)*.10);
    ctx.translate(10,16);
    shape(ctx,paths.foxTail,fur,outline);
    shape(ctx,paths.foxTailTip,isDevFox ? '#5bd9ee' : cream,outline);
    ctx.restore();
  } else if (isBunny) {
    oval(ctx,-16,-12,6.2,5.8,'#fffaf0',outline,-.2);
  } else if (isCat) {
    ctx.save();
    ctx.translate(-12,-13);
    ctx.rotate(name === 'roll' ? 0 : Math.sin(age*4.5)*.14);
    ctx.translate(12,13);
    shape(ctx,paths.catTail,fur,outline);
    ctx.restore();
  } else oval(ctx,-15,-13,5.1,4.3,fur,outline,-.35);
  const stride = name === 'roll' ? 0 : pose.stride;
  const step = name === 'roll' ? 0 : pose.step;
  oval(ctx,-9+stride,-3.5-Math.max(0,step),5.9,2.8,cream,outline,.05);
  oval(ctx,9-stride,-3.5-Math.max(0,-step),6.1,2.8,cream,outline,-.08);
  if (skin.clothing?.id === 'developer-cape') shape(ctx,paths.developerCape,skin.clothing.color,outline);
  shape(ctx,isFox ? paths.body : paths.classicBody,fur,outline);
  shape(ctx,paths.bodyShade,'#6b333021');
  oval(ctx,3,-12.5,12,9.5,cream);
  if (skin.clothing?.id === 'developer-cape') shape(ctx,paths.developerMantle,skin.clothing.accent,outline);
  else if (skin.clothing) shape(ctx, skin.clothing.id === 'dress' ? paths.dress : paths.shirt, skin.clothing.color, outline);
  if (player.carrying) {
    oval(ctx,5,-16,6,7,'#c57a46',outline,-.22);
    oval(ctx,4,-20,6.6,3.3,'#a06640',outline,-.22);
    oval(ctx,3.6,-17,1.6,2.5,'#f2bf77',null,-.22);
  }
  if (!gripping) {
    const arms = name === 'roll' ? (player.carrying ? carryingArms : tuckedRoll) : pose;
    paw(ctx,-12,-16,-arms.left,fur,cream);
    if (!waving) paw(ctx,12,-17,arms.right,fur,cream);
  }
  if (skin.accessory) {
    if (skin.accessory.id === 'developer-sigil') {
      ctx.save();ctx.translate(3,-17);
      if (isFox) {
        oval(ctx,0,0,3.9,3.9,'#eac76e',outline);
        oval(ctx,0,0,2.2,2.2,skin.accessory.color,outline);
      } else shape(ctx,paths.developerStar,skin.accessory.color,outline);
      ctx.restore();
    } else {
      oval(ctx,3,-17,3,3,skin.accessory.color,outline);
      oval(ctx,2.4,-17.7,.85,.85,'#fff4dc');
    }
  }

  ctx.save();
  ctx.translate(0,-28);
  if (name !== 'roll') ctx.rotate(pose.head);
  if (isFox) {
    const accent = isDevFox ? '#5bd9ee' : '#f4b89c';
    shape(ctx,paths.foxEarL,fur,outline);
    shape(ctx,paths.foxEarR,fur,outline);
    shape(ctx,paths.foxInnerL,accent,outline);
    shape(ctx,paths.foxInnerR,accent,outline);
    shape(ctx,paths.foxHead,fur,outline);
    shape(ctx,paths.foxMask,cream);
    if (isDevFox) shape(ctx,paths.foxFringe,'#5bd9ee',outline);
  } else if (isBunny) {
    shape(ctx,paths.bunnyEarL,fur,outline);
    shape(ctx,paths.bunnyEarR,fur,outline);
    shape(ctx,paths.bunnyInnerL,'#f7b3a8');
    shape(ctx,paths.bunnyInnerR,'#f7b3a8');
    shape(ctx,paths.classicHead,fur,outline);
    shape(ctx,paths.classicMuzzle,cream);
  } else if (isCat) {
    shape(ctx,paths.catEarL,fur,outline);
    shape(ctx,paths.catEarR,fur,outline);
    shape(ctx,paths.catInnerL,'#f2a8b0');
    shape(ctx,paths.catInnerR,'#f2a8b0');
    shape(ctx,paths.classicHead,fur,outline);
    shape(ctx,paths.classicMuzzle,cream);
    ctx.beginPath();ctx.moveTo(-4,-19);ctx.lineTo(-4,-13);ctx.moveTo(0,-20);ctx.lineTo(0,-13);ctx.moveTo(4,-19);ctx.lineTo(4,-13);ctx.strokeStyle='#626a7a88';ctx.lineWidth=1.4;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-14,0);ctx.lineTo(-22,-2);ctx.moveTo(-14,3);ctx.lineTo(-22,4);ctx.moveTo(16,0);ctx.lineTo(24,-2);ctx.moveTo(16,3);ctx.lineTo(24,4);ctx.strokeStyle='#5a453c99';ctx.lineWidth=1;ctx.stroke();
  } else {
    oval(ctx,-14,-17,7.5,8,fur,outline,-.24);
    oval(ctx,-14,-17,5.1,5.5,'#f38e90',null,-.24);
    oval(ctx,11,-19,6.9,7,fur,outline,.17);
    oval(ctx,11,-19,4.5,4.7,'#f38e90',null,.17);
    shape(ctx,paths.classicHead,fur,outline);
    shape(ctx,paths.classicMuzzle,cream);
    oval(ctx,-8,-15,6,1.3,'#fff4d988',null,-.17);
  }
  oval(ctx,-10,1,4.7,2.5,'#f4a0a0');
  oval(ctx,18,0,3.1,1.8,'#f4a0a0');
  shape(ctx,paths.brow,fur,'#70443c80');
  eye(ctx,isFox?-7:0,-6,isFox?3.55:3.45,skin.eyes,face,skin.eyeStyle === 'narrow');
  eye(ctx,isFox?8:15,-7,isFox?3.9:3.1,skin.eyes,face,skin.eyeStyle === 'narrow');
  shape(ctx,isFox ? paths.foxNose : paths.nose,isFox ? '#28364e' : '#86494b');
  ctx.beginPath();
  ctx.moveTo(6,0);
  ctx.lineTo(6,2.1);
  ctx.quadraticCurveTo(3.3,face === 'sad' ? .5 : 5.6,2,2.7);
  ctx.moveTo(6,2.1);
  ctx.quadraticCurveTo(8.8,face === 'sad' ? .5 : 5,10.1,2);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.05;
  ctx.stroke();
  if (['surprised','wow','shock'].includes(face)) oval(ctx,6,4,face==='shock'?3.1:2.3,3.2,outline);
  if (face==='laugh'||face==='cheer'){oval(ctx,6,4,4.4,3.7,'#70383b');oval(ctx,6,5.6,2.5,1.4,'#f68f96');}
  if (skin.hat) {
    if (isFox && skin.hat.id === 'developer-goggles') {
      // Forehead goggles leave the eyes and expressions visible.
      oval(ctx,-7,-13,5.2,3.7,skin.hat.color,outline);
      oval(ctx,5,-13,5.2,3.7,skin.hat.color,outline);
      oval(ctx,-7,-13,3.6,2.3,'#365879',outline);
      oval(ctx,5,-13,3.6,2.3,'#365879',outline);
      oval(ctx,-8,-14,1.4,.7,skin.hat.accent);
      oval(ctx,4,-14,1.4,.7,skin.hat.accent);
      ctx.beginPath();ctx.moveTo(-2,-13);ctx.lineTo(0,-13);
      ctx.strokeStyle=skin.hat.color;ctx.stroke();
    } else if (skin.hat.id === 'developer-crown') {
      shape(ctx,paths.developerCrown,skin.hat.color,outline);
      oval(ctx,0,-19,12.5,2,skin.hat.accent,outline);
    } else {
      shape(ctx,paths.cap,skin.hat.color,outline);
      oval(ctx,1,-18,14.3,2.2,skin.hat.color,outline);
    }
  }
  if (name === 'cry' || face === 'cry') {
    ctx.save();
    ctx.translate(-8,2+age*16%7);
    shape(ctx,paths.tear,'#60c6ed');
    ctx.translate(17,2);
    shape(ctx,paths.tear,'#80d8f5');
    ctx.restore();
  }
  ctx.restore();
  if (waving) paw(ctx,14,-22,pose.right,fur,cream);
  if (gripping) {
    // Foreground paws reach the vine endpoint at about 32 world units above the feet.
    paw(ctx,-7,-24,-2.7,fur,cream);
    paw(ctx,7,-24,2.7,fur,cream);
  }
  ctx.restore();
}
