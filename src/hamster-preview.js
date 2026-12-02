import {config} from './config.js';
import {SHOP_ITEMS} from './economy.js';
import {drawHamsterRig, HAMSTER_ANIMATIONS} from './hamster.js';
import {bodyRect} from './physics.js';
import {spawnPlayer} from './player.js';

const field = id => document.getElementById(id);
const canvas = field('stage');
const ctx = canvas.getContext('2d');
const clip = field('clip');
const labels = {
  idle: 'Idle breathing', walk: 'Walking', run: 'Running', jump: 'Jumping',
  fall: 'Falling', land: 'Landing', sit: 'Sitting', sleep: 'Sleeping',
  dance: 'Dancing', wallSlide: 'Wall sliding', wallJump: 'Wall jumping',
  celebrate: 'Celebrating', cry: 'Crying', wave: 'Waving', roll: 'Rolling', vine: 'Vine hang',
};
const airborne = new Set(['jump', 'fall', 'wallSlide', 'wallJump', 'vine']);
for (const name of HAMSTER_ANIMATIONS) clip.add(new Option(labels[name], name));
for (const item of SHOP_ITEMS) {
  if (item.slot === 'outfit') field('clothing').add(new Option(item.name, item.id));
  if (item.slot === 'hat') field('hat').add(new Option(item.name, item.id));
}
const player = spawnPlayer({x: 0, y: 0});
let age = 0;
let lastFrame = null;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = field('pause');
function showPauseLabel() {
  pause.textContent = paused ? 'Play' : 'Pause';
}
pause.addEventListener('click', () => {
  paused = !paused;
  showPauseLabel();
});
showPauseLabel();
field('replay').addEventListener('click', () => {
  age = 0;
  paused = false;
  showPauseLabel();
});
clip.addEventListener('change', () => { age = 0; });

function frame(now) {
  if (!paused && lastFrame !== null) age += Math.min(now - lastFrame, 100) / 1000;
  lastFrame = now;
  player.facing = field('mirror').checked ? -1 : 1;
  player.onGround = !airborne.has(clip.value);
  player.carrying = field('carry').checked;
  player.rotation = age * Math.PI * 2 / .38;
  const skin = {
    fur: field('fur').value, eyes: field('eyes').value,
    eyeStyle: field('eyeStyle').value, expression: field('expression').value,
    clothing: SHOP_ITEMS.find(item => item.id === field('clothing').value),
    hat: SHOP_ITEMS.find(item => item.id === field('hat').value),
    accessory: field('accessory').checked ? {color: '#a98adb'} : null,
  };
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#8f9e78';
  ctx.beginPath();
  ctx.moveTo(35, 237);
  ctx.lineTo(605, 237);
  ctx.stroke();
  for (const [x, scale] of [[230, 3], [480, 1]]) {
    ctx.save();
    ctx.translate(x, 237);
    ctx.scale(scale, scale);
    drawHamsterRig(ctx, player, config, null, {time: age, clip: clip.value, skin});
    if (field('hitbox').checked) {
      const box = bodyRect(player);
      ctx.strokeStyle = '#76549b';
      ctx.lineWidth = 1 / scale;
      ctx.setLineDash([3 / scale, 3 / scale]);
      ctx.strokeRect(box.x, box.y, box.w, box.h);
    }
    ctx.restore();
  }
  ctx.fillStyle = '#42394b';
  ctx.textAlign = 'center';
  ctx.font = '16px system-ui';
  ctx.fillText('3× detail', 230, 269);
  ctx.fillText('1× world scale', 480, 269);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
