// Transparent, uniformly anchored atlas export for the layered hamster preview.
import {HAMSTER_ANIMATIONS, drawHamsterRig} from './hamster.js?v=13';
import {spawnPlayer} from './player.js';
import {config} from './config.js';
// Sampling durations match the rig clips in hamster.js; keep them in sync.
const periods={"idle":[2.65,true],"walk":[0.64,true],"run":[0.34,true],"jump":[0.32,false],"fall":[0.63,true],"land":[0.16,false],"sit":[2.4,true],"sleep":[2.1,true],"dance":[0.72,true],"wallSlide":[0.54,true],"wallJump":[0.23,false],"celebrate":[0.65,true],"cry":[0.57,true],"wave":[0.51,true],"roll":[0.38,true],"vine":[0.46,true]};
export function atlasLayout(names, frames=8) {
  if (!Number.isInteger(frames)||frames<2||frames>16) throw new RangeError('Use 2–16 frames per clip');
  const cell=192, scale=2, anchor={x:96,y:160};
  const clips=names.map((name,row)=>{
    const spec=periods[name];
    if(!spec) throw new Error('Unknown clip: '+name);
    const [duration,loop]=spec;
    return {name,row,duration,loop,frames:Array.from({length:frames},(_,i)=>({x:i*cell,y:row*cell,w:cell,h:cell,time:duration*i/(loop?frames:frames-1)}))};
  });
  return {version:1,cell,scale,anchor,width:frames*cell,height:clips.length*cell,clips};
}

export function renderHamsterAtlas(skin={}, {facing=1, carrying=false, frames=8}={}) {
  const metadata=atlasLayout(HAMSTER_ANIMATIONS,frames);
  const canvas=document.createElement('canvas');
  canvas.width=metadata.width; canvas.height=metadata.height;
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('Canvas rendering unavailable');
  const player=spawnPlayer({x:0,y:0});
  // Explicit clips select the pose. Skip the world-only ground shadow in exported art.
  player.onGround=false; player.facing=facing===-1?-1:1; player.carrying=!!carrying;
  metadata.facing=player.facing; metadata.carrying=player.carrying; metadata.skin=skin;
  for(const clip of metadata.clips) for(const frame of clip.frames){
    ctx.save(); ctx.beginPath(); ctx.rect(frame.x,frame.y,frame.w,frame.h); ctx.clip();
    ctx.translate(frame.x+metadata.anchor.x,frame.y+metadata.anchor.y); ctx.scale(metadata.scale,metadata.scale);
    player.rotation=frame.time*Math.PI*2/.38;
    drawHamsterRig(ctx,player,config,null,{time:frame.time,clip:clip.name,skin}); ctx.restore();
  }
  return {canvas,metadata};
}
