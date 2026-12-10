import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProject} from '../src/core/project.mjs';
import {compileProject,stateAt} from '../src/core/timeline.mjs';

const makeLine = (id, stage) => ({id,kind:'dialogue',text:'',hold:1,transition:0,stage});

function projectWithRotatingCast() {
  const actors = Array.from({length:12}, (_, index) => ({
    instanceId:'actor-'+index,
    assetId:'model',
    x:.5,
  }));
  const entries = actors.map((actor,index) => makeLine('line-'+index, {
    actors:[actor],
    compositions:{
      '16:9':{
        actors:Object.fromEntries(actors.slice(0,index+1).map((past,position) => [
          past.instanceId,{x:position/20,y:1.2,scale:1.3},
        ])),
        background:{x:.25,y:.75,scale:1.5},
      },
    },
  }));
  const returnLine = makeLine('return', {actors:[actors[0],actors.at(-1)]});
  return {
    formatVersion:1,
    title:'人物依序入场',
    catalogVersion:'test',
    scenes:[
      {id:'first',title:'第一幕',entries},
      {id:'second',title:'第二幕',entries:[returnLine]},
    ],
  };
}

test('actor compositions can remember more than ten placements across cast changes', () => {
  const project = projectWithRotatingCast();
  const checked = validateProject(project);
  assert.deepEqual(checked,project);

  const compiled = compileProject(checked);
  const returning = stateAt(compiled,12.5);
  assert.deepEqual(returning.actors.map(actor => [actor.instanceId,actor.x,actor.y,actor.scale]), [
    ['actor-11',.55,1.2,1.3],
    ['actor-0',0,1.2,1.3],
  ]);
  assert.deepEqual(returning.composition.background,{x:.25,y:.75,scale:1.5});
  assert.equal(stateAt(compiled,10.5).actors[0].x,.5);
});

test('the on-stage limit still applies independently of remembered placements', () => {
  const project = projectWithRotatingCast();
  const entries = project.scenes[0].entries;
  entries[0].stage.actors = entries.slice(0,11).map(line => line.stage.actors[0]);
  assert.throws(() => validateProject(project), /同时在场人数超出范围/);
});

test('invalid inactive placements still fail validation', () => {
  const project = projectWithRotatingCast();
  const compositions = project.scenes[0].entries.at(-1).stage.compositions;
  compositions['16:9'].actors['actor-0'].scale = 0;
  assert.throws(() => validateProject(project), /scale超出范围/);
});
