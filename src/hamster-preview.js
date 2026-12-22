import {renderHamsterAtlas} from './hamster-atlas.js?v=13';
import {config} from './config.js';
import {SHOP_ITEMS} from './economy.js';
import {drawHamsterRig, HAMSTER_ANIMATIONS} from './hamster.js?v=13';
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

function readSkin() {
  return {
    fur: field('fur').value, eyes: field('eyes').value,
    eyeStyle: field('eyeStyle').value, expression: field('expression').value,
    clothing: SHOP_ITEMS.find(item => item.id === field('clothing').value),
    hat: SHOP_ITEMS.find(item => item.id === field('hat').value),
    accessory: field('accessory').checked ? {color: '#a98adb'} : null,
  };
}

function frame(now) {
  if (!paused && lastFrame !== null) age += Math.min(now - lastFrame, 100) / 1000;
  lastFrame = now;
  player.facing = field('mirror').checked ? -1 : 1;
  player.onGround = !airborne.has(clip.value);
  player.carrying = field('carry').checked;
  player.rotation = age * Math.PI * 2 / .38;
  const skin = readSkin();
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

let lastExport=null;
function downloadFile(blob,name){
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
field('exportAtlas').addEventListener('click',()=>{
  const button=field('exportAtlas'),status=field('exportStatus');
  button.disabled=true; field('exportMetadata').disabled=true; lastExport=null;
  try {
    const {canvas,metadata}=renderHamsterAtlas(readSkin(),{facing:field('mirror').checked?-1:1,carrying:field('carry').checked});
    canvas.toBlob(blob=>{
      button.disabled=false;
      if(!blob){status.textContent='PNG export failed.';return;}
      lastExport=metadata; downloadFile(blob,'animalia-hamster-atlas.png');
      field('exportMetadata').disabled=false; status.textContent='PNG generated. Download its matching frame metadata next.';
    },'image/png');
  }catch(error){button.disabled=false;status.textContent='Export failed: '+error.message;}
});
field('exportMetadata').addEventListener('click',()=>{
  if(lastExport)downloadFile(new Blob([JSON.stringify(lastExport,null,2)],{type:'application/json'}),'animalia-hamster-atlas.json');
});
