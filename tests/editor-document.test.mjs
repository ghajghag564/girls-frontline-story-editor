import test from 'node:test';
import assert from 'node:assert/strict';
import {EditorDocument} from '../src/core/editor-document.mjs';
import {compileProject,entryAt,stateAt} from '../src/core/timeline.mjs';
import {compileValidatedProject,validateProject} from '../src/core/project.mjs';
import {moveLine} from '../src/core/story-order.mjs';
import {PROJECT_LIMITS} from '../src/core/project-budget.mjs';

const selection={sceneId:'s',lineId:'one'};
const second={sceneId:'s',lineId:'two'};
const dialogue=id=>({id,kind:'dialogue',speakerInstanceId:'a',text:'收到，\n出发👩‍🚀。',hold:1,transition:.2});
const sample=()=>({
 formatVersion:1,title:'QA',catalogVersion:'test',
 scenes:[{id:'s',title:'场景一',entries:[
  {...dialogue('one'),stage:{actors:[{assetId:'hero',instanceId:'a',expression:'idle'}],
   compositions:{'16:9':{actors:{a:{x:.25}}}}},music:{op:'play',assetId:'bgm'}},
  dialogue('two'),
  {id:'movie',kind:'cutscene',text:'',video:{assetId:'video_test',seconds:.5,audioId:'audio'}},
 ]},{id:'s2',title:'场景二',entries:[{id:'end',kind:'pause',text:'',hold:.75,music:{op:'stop'}}]}],
});
function checkTimeline(doc){
 const reference=compileProject(structuredClone(doc.project));
 assert.deepEqual(doc.compiled,reference);
 for(const entry of reference.entries)for(const at of [entry.start,entry.start+.025,entry.end]){
  assert.deepEqual(stateAt(doc.compiled,at),stateAt(reference,at));
  assert.equal(entryAt(doc.compiled,at),stateAt(doc.compiled,at).entry);
 }
 assert.doesNotThrow(()=>validateProject(doc.project));
}

test('an edit shares untouched lines, snapshots edited placements and recomputes inherited state',()=>{
 const doc=new EditorDocument(sample());
 const prior=doc.project,before=doc.compiled;
 doc.edit(selection,({line})=>{
  line.stage.compositions['16:9'].actors.a.x=.75;
  line.stage.actors[0].communication=true;
  line.text='修改第一句';
  line.hold=.5;
 });
 assert.equal(prior.scenes[0].entries[0].stage.compositions['16:9'].actors.a.x,.25);
 assert.equal(doc.project.scenes[0].entries[1],prior.scenes[0].entries[1]);
 assert.throws(()=>{prior.scenes[0].entries[1].text='stale';},TypeError);
 assert.equal(doc.compiled.entries[1].chars,before.entries[1].chars);
 assert.notEqual(doc.compiled.entries[1].speech.starts,before.entries[1].speech.starts);
 assert.equal(doc.compiled.entries[1].stage.compositions['16:9'].actors.a.x,.75);
 assert.notEqual(doc.compiled.entries[1].start,before.entries[1].start);
 checkTimeline(doc);
 doc.step('undo',selection);
 assert.equal(doc.project,prior);
 assert.deepEqual(doc.compiled,before);
 doc.step('redo',selection);
 checkTimeline(doc);
});

test('failed edits and no-op moves keep the active snapshot, redo and save data intact',()=>{
 const doc=new EditorDocument(sample());
 doc.edit(selection,({line})=>{line.text='first';});
 doc.step('undo',selection);
 const before=doc.project,timeline=doc.compiled;
 assert.throws(()=>doc.edit(selection,({line})=>{
  line.text='';line.transition=line.hold=0;
 }),/条目时长/);
 assert.throws(()=>doc.edit(selection,({project,line})=>{
  line.text='not committed';project.scenes.length=0;throw new Error('aborted');
 }),/aborted/);
 assert.equal(doc.edit(selection,({project})=>moveLine(project,'one','s','one')),null);
 assert.equal(doc.project,before);
 assert.equal(doc.compiled,timeline);
 assert.ok(!doc.canUndo&&doc.canRedo);
 doc.step('redo',selection);
 assert.equal(doc.project.scenes[0].entries[0].text,'first');
});

test('crossing the entry limit never poisons the next save',()=>{
 const project=sample();
 project.scenes=[{id:'s',title:'满',entries:Array.from({length:PROJECT_LIMITS.entries},(_,n)=>
  ({id:n?'a'+n:'one',kind:'pause',text:'',hold:.1,transition:0}))}];
 const doc=new EditorDocument(project);
 assert.throws(()=>doc.edit(selection,({scene})=>scene.entries.push(dialogue('over'))),/2000/);
 assert.equal(doc.project.scenes[0].entries.length,PROJECT_LIMITS.entries);
 assert.equal(doc.canUndo,false);
 assert.doesNotThrow(()=>validateProject(doc.project));
 doc.edit(selection,({line})=>{line.hold=1.5;});
 assert.equal(doc.compiled.entries[0].end,1.5);
});

test('fast input merges only within the same line and undo starts a fresh edit group',()=>{
 const doc=new EditorDocument(sample());
 const type=(where,text,now)=>doc.edit(where,({line})=>{line.text=text;},{key:'line-text',now});
 type(selection,'a',1);type(selection,'ab',2);type(second,'c',3);
 assert.deepEqual(doc.step('undo',second),second);
 assert.equal(doc.compiled.entries[0].line.text,'ab');
 assert.equal(doc.compiled.entries[1].line.text,dialogue('two').text);
 type(second,'d',4);
 assert.equal(doc.canRedo,false);
 doc.step('undo',second);
 assert.equal(doc.compiled.entries[1].line.text,dialogue('two').text);
 assert.deepEqual(doc.step('undo',second),selection);
 assert.equal(doc.compiled.entries[0].line.text,dialogue('one').text);
 assert.equal(doc.canUndo,false);
});

test('moving lines across scenes updates inherited music and actors, undo restores order',()=>{
 const doc=new EditorDocument(sample());
 const moved=doc.edit(selection,({project,selection})=>{
  assert.ok(moveLine(project,'one','s2','end'));
  selection.sceneId='s2';
 });
 assert.equal(moved.sceneId,'s2');
 assert.equal(doc.compiled.entries[0].stage.actors.length,0);
 checkTimeline(doc);
 assert.deepEqual(doc.step('undo',moved),selection);
 assert.deepEqual(doc.project,sample());
 checkTimeline(doc);
 assert.deepEqual(doc.step('redo',selection),moved);
 checkTimeline(doc);
});

test('freshly compiled project snapshots stay independent of later input changes',()=>{
 const input=sample();
 const {project,compiled}=compileValidatedProject(input);
 input.scenes[0].entries[0].stage.actors[0].expression='other';
 assert.equal(compiled.entries[0].stage.actors[0].expression,'idle');
 assert.deepEqual(compiled,compileProject(project));
 const mutable=compileProject(input);
 input.scenes[0].entries[2].video.seconds=42;
 assert.equal(mutable.entries[2].video.seconds,.5);
 assert.equal(entryAt(compiled,compiled.duration),compiled.entries.at(-1));
 assert.equal(entryAt(compiled,compiled.entries[0].end),compiled.entries[1]);
 assert.equal(entryAt({entries:[],duration:0},0),null);
});
