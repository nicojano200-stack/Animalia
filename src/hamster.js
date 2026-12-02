// All poses use local world units with (0, 0) at the center of the feet.
// Art and animation never write to the simulation's player object.
const cycle = Math.PI * 2;
const clamp01 = value => Math.max(0, Math.min(1, value));
const lerp = (from, to, weight) => from + (to - from) * weight;
const outline = '#633b39';
const defaults = Object.freeze({fur: '#ffab64', cream: '#ffe1c4', eyes: '#352934', eyeStyle: 'round'});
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
  return {pose: {...neutral}, clip: null, age: 0, gait: 0, ground: null, landTime: 0, time: 0};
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
    classicBody: new Path2D('M-13 -5 C-21 -10 -20 -23 -13 -28 Q-2 -35 10 -28 C18 -24 20 -11 13 -5 Q8 -2 0 -3 Q-9 -2 -13 -5 Z'),
    classicHead: new Path2D('M-19 -1 C-20 -12 -12 -20 0 -20 C12 -20 19 -13 20 -5 Q26 1 20 6 Q13 12 0 10 Q-14 10 -19 3 Z'),
    classicMuzzle: new Path2D('M-17 0 Q-12 -5 -3 -3 Q5 -7 14 -4 Q23 -3 22 3 Q20 10 4 10 Q-12 10 -17 3 Z'),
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

export function drawHamsterRig(ctx, player, config, rig = null, options = {}) {
  const {pose, name, face, age} = resolvePose(player, config, rig, options);
  const skin = {...defaults, ...options.skin};
  const {fur, cream} = skin;
  const isFox = skin.variant === 'dev-fox';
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
    shape(ctx,paths.foxTailTip,'#5bd9ee',outline);
    ctx.restore();
  } else oval(ctx,-15,-13,5.1,4.3,fur,outline,-.35);
  const stride = name === 'roll' ? 0 : pose.stride;
  const step = name === 'roll' ? 0 : pose.step;
  oval(ctx,-9+stride,-3.5-Math.max(0,step),5.9,2.8,cream,outline,.05);
  oval(ctx,9-stride,-3.5-Math.max(0,-step),6.1,2.8,cream,outline,-.08);
  if (skin.clothing?.id === 'developer-cape') shape(ctx,paths.developerCape,skin.clothing.color,outline);
  shape(ctx,isFox ? paths.body : paths.classicBody,fur,outline);
  shape(ctx,paths.bodyShade,'#6b333021');
  oval(ctx,2,-13,10,8.4,cream);
  if (skin.clothing?.id === 'developer-cape') shape(ctx,paths.developerMantle,skin.clothing.accent,outline);
  else if (skin.clothing) shape(ctx, skin.clothing.id === 'dress' ? paths.dress : paths.shirt, skin.clothing.color, outline);
  if(!isFox && !skin.clothing){
    ctx.save();ctx.translate(-14,-22);ctx.rotate(name==='roll'?0:Math.sin(age*7)*.075-pose.lean*.4);
    shape(ctx,paths.scarfTail,'#d74b3b',outline);shape(ctx,paths.scarfBow,'#ed5544',outline);oval(ctx,-2,1,3.8,3.7,'#ef6950',outline);ctx.restore();
    shape(ctx,paths.scarfBand,'#d94838',outline);
  }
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
    shape(ctx,paths.foxEarL,fur,outline);
    shape(ctx,paths.foxEarR,fur,outline);
    shape(ctx,paths.foxInnerL,'#5bd9ee',outline);
    shape(ctx,paths.foxInnerR,'#5bd9ee',outline);
    shape(ctx,paths.foxHead,fur,outline);
    shape(ctx,paths.foxMask,cream);
    shape(ctx,paths.foxFringe,'#5bd9ee',outline);
  } else {
    oval(ctx,-12,-15,6.3,6.6,fur,outline,-.24);
    oval(ctx,-12,-15,4.1,4.4,'#f38e90',null,-.24);
    oval(ctx,10,-17,6.1,5.8,fur,outline,.17);
    oval(ctx,10,-17,3.8,3.6,'#f38e90',null,.17);
    shape(ctx,paths.classicHead,fur,outline);
    shape(ctx,paths.classicMuzzle,cream);
    oval(ctx,-8,-15,6,1.3,'#fff4d988',null,-.17);
  }
  oval(ctx,-10,1,3.7,1.65,'#ec987d');
  oval(ctx,14,0,2.7,1.4,'#ec987d');
  shape(ctx,paths.brow,fur,'#70443c80');
  eye(ctx,isFox?-7:1,-5,isFox?3.55:2.4,skin.eyes,face,skin.eyeStyle === 'narrow');
  eye(ctx,isFox?8:13,-6,isFox?3.9:2.1,skin.eyes,face,skin.eyeStyle === 'narrow');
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
