import assert from 'node:assert/strict';
import {atlasLayout} from './src/hamster-atlas.js';
import {HAMSTER_ANIMATIONS} from './src/hamster.js';
const a=atlasLayout(HAMSTER_ANIMATIONS);
assert.equal(a.width,1536); assert.equal(a.height,3072); assert.equal(a.clips.length,16);
assert.deepEqual(a.anchor,{x:96,y:160});
for(const clip of a.clips){assert.equal(clip.frames.length,8);assert.equal(clip.frames[0].time,0);assert.equal(clip.frames[0].y,clip.row*a.cell);assert(clip.frames.every(f=>f.x+f.w<=a.width&&f.y+f.h<=a.height));if(clip.loop)assert(clip.frames.at(-1).time<clip.duration);else assert.equal(clip.frames.at(-1).time,clip.duration);}
assert.throws(()=>atlasLayout(HAMSTER_ANIMATIONS,1),RangeError);
assert.throws(()=>atlasLayout(['unknown']));
console.log('PASS: atlas dimensions, anchor, animation coverage, frame bounds and loop/one-shot timing.');
