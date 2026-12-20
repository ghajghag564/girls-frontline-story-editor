import test from 'node:test';
import assert from 'node:assert/strict';
import {actorParameters} from '../src/core/actor-state.mjs';
import {compileProject, frameTimes, stateAt, validateExport} from '../src/core/timeline.mjs';

const pose = (id, value, fade = 1) => ({
  id, fadeIn:fade, fadeOut:fade, parameters:[{id:'Param2', value, blend:'Overwrite'}],
});
const actor = expression => ({instanceId:'cast', assetId:'model', expression});

test('export keeps equal endpoint poses inside the model range at the frame after a cut', () => {
  // Model fade times are float32, while the timeline adds clip durations as doubles.
  const fade = Math.fround(.15);
  const cut = 220.99000000000007;
  const line = (id, hold) => ({
    id, kind:'pause', text:'', transition:0, hold, stage:{actors:[actor(id)]},
  });
  const compiled = compileProject({formatVersion:1, title:'test', catalogVersion:'test',
    scenes:[{id:'scene',title:'test',entries:[line('a',cut),line('b',1)]}]});
  for (const edge of [30, -30]) {
    const definition = {
      parameters:[{id:'Param2', min:-30, max:30, default:0}],
      expressions:[pose('a',edge,fade), pose('b',edge,fade)],
    };
    for (const fps of [24, 30, 60]) {
      const options = validateExport({ratio:'16:9', resolution:1080, fps, bitrateMbps:16,
        codec:'h264', start:220.5, end:221.5}, compiled.duration);
      for (const {time} of frameTimes(options)) {
        const state = stateAt(compiled,time);
        const {Param2:value} = actorParameters(state.actors[0],definition,state);
        assert.ok(value >= -30 && value <= 30, `out of range: ${value} at ${time}s, ${fps} fps`);
        assert.ok(Math.abs(value - edge) < 1e-12);
      }
    }
  }
});
