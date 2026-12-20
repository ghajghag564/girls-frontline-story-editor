import test from 'node:test';
import assert from 'node:assert/strict';
import {EditorDocument} from '../src/core/editor-document.mjs';
import {createBlankLine,insertFollowingLine,lineTiming,setTextOrTiming} from '../src/core/story-order.mjs';
import {compileValidatedProject,validateProject} from '../src/core/project.mjs';

const original={charactersPerSecond:20,hold:1.8,transition:.35};
const first={id:'first',kind:'dialogue',text:'测试。',speaker:'甲、乙',speakerInstanceId:'a',
 speakerInstanceIds:['a','b'],stage:{color:'#112233'},effects:{shake:{amount:.01,duration:.2}},
 music:{op:'play',assetId:'song'},...original};
const make=(...entries)=>new EditorDocument({formatVersion:1,title:'测试',catalogVersion:'test',scenes:[{id:'s',title:'场景',entries}]});
const entries=doc=>doc.project.scenes[0].entries;
const at=lineId=>({sceneId:'s',lineId});
const insert=(doc,after,id,kind,black=false)=>doc.edit(at(after),draft=>insertFollowingLine(draft,id,kind,black));
const update=(doc,id,key,value)=>doc.edit(at(id),({line})=>setTextOrTiming(line,key,value));

test('new lines inherit the selected cue, not the end of the scene or future changes',()=>{
 const later=createBlankLine('later');
 const doc=make(first,later);
 const selected=insert(doc,'first','second');
 assert.deepEqual(selected,at('second'));
 const [source,next,last]=entries(doc);
 assert.equal(last,later);
 assert.deepEqual(lineTiming(next),original);
 assert.equal(next.text,'');
 assert.equal(next.speaker,source.speaker);
 assert.deepEqual(next.speakerInstanceIds,source.speakerInstanceIds);
 assert.notEqual(next.speakerInstanceIds,source.speakerInstanceIds);
 assert.equal(next.effects,undefined);assert.equal(next.stage,undefined);
 assert.deepEqual(next.music,{op:'inherit'});
 assert.equal(doc.compiled.entries[1].stage.color,first.stage.color);
 assert.equal(doc.compiled.voices.length,1);
 assert.deepEqual(doc.step('undo',selected),at('first'));
 assert.deepEqual(entries(doc).map(l=>l.id),['first','later']);
 assert.deepEqual(doc.step('redo',at('first')),selected);
 update(doc,'first','hold',2.6);
 assert.deepEqual(lineTiming(entries(doc)[1]),original);
 update(doc,'second','charactersPerSecond',17.5);
 insert(doc,'second','third');
 assert.deepEqual(lineTiming(entries(doc)[2]),{...original,charactersPerSecond:17.5});
 assert.equal(entries(doc)[0].charactersPerSecond,20);
 const saved=JSON.parse(JSON.stringify(doc.project));
 assert.deepEqual(compileValidatedProject(saved).compiled,doc.compiled);
});

test('narration, legacy defaults, empty scenes and explicit breaks keep their own rules',()=>{
 const doc=make(first);
 insert(doc,'first','pause','pause');
 insert(doc,'pause','black','pause',true);
 insert(doc,'black','note','narration');
 insert(doc,'note','more');
 const [,pause,black,note,more]=entries(doc);
 assert.deepEqual(lineTiming(pause),{charactersPerSecond:25,hold:1.5,transition:.25});
 assert.equal(black.transition,.5);assert.equal(black.stage.color,'#000000');
 assert.equal(black.speakerInstanceId,null);assert.equal(black.speakerInstanceIds,undefined);
 for(const cue of [note,more]){
  assert.equal(cue.kind,'narration');
  assert.deepEqual(lineTiming(cue),original);
 }
 const empty=make();
 insert(empty,undefined,'new');
 assert.deepEqual(lineTiming(entries(empty)[0]),lineTiming(pause));
 const old=make({id:'old',kind:'dialogue',text:'旧版',hold:0});
 insert(old,'old','new');
 assert.deepEqual(lineTiming(entries(old)[1]),{charactersPerSecond:25,hold:0,transition:.25});
});

test('cutscenes cannot pass their hidden timing to new dialogue or search ahead',()=>{
 const clip={id:'clip',kind:'cutscene',text:'',video:{assetId:'video_sample',seconds:15},hold:42,transition:2};
 const doc=make(first,clip);
 insert(doc,'clip','after');
 assert.equal(entries(doc)[2].kind,'dialogue');
 assert.deepEqual(lineTiming(entries(doc)[2]),original);
 assert.equal(doc.compiled.entries[1].video.seconds,15);
 const noPrior=make(clip,first);
 insert(noPrior,'clip','after');
 assert.deepEqual(lineTiming(entries(noPrior)[1]),lineTiming(createBlankLine('new')));
});

test('zero timings survive empty drafts, text input, undo, explicit overrides and real 0.01 second transitions',()=>{
 const zero={...first,hold:0,transition:0};
 const doc=make(zero);
 insert(doc,'first','blank');
 const reopened=new EditorDocument(validateProject(JSON.parse(JSON.stringify(doc.project))));
 assert.deepEqual(lineTiming(entries(reopened)[1]),lineTiming(zero));
 assert.ok(reopened.compiled.duration>doc.compiled.entries[0].end);
 update(reopened,'blank','text','测试');
 const next=entries(reopened)[1];
 assert.equal(next.transition,0);assert.equal(next.hold,0);
 assert.equal(next.transitionWhileEmpty,undefined);
 assert.ok(Math.abs(reopened.compiled.duration-reopened.compiled.entries[0].end-.1)<1e-8);
 reopened.step('undo',at('blank'));
 update(reopened,'blank','transition',.01);
 update(reopened,'blank','text','继续');
 assert.equal(entries(reopened)[1].transition,.01);
 const other=make({...first,transition:0});
 insert(other,'first','next');
 assert.deepEqual(lineTiming(entries(other)[1]),{...original,transition:0});
 assert.ok(!('transitionWhileEmpty' in entries(other)[1]));
});

test('exceeding the project duration on insert leaves the valid project intact',()=>{
 const doc=make(...Array.from({length:6},(_,i)=>({id:'long'+i,kind:'narration',text:'',transition:0,hold:3500})));
 const before=doc.project;
 assert.throws(()=>insert(doc,'long2','extra'),/6小时/);
 assert.equal(doc.project,before);
 assert.equal(doc.canUndo,false);
 assert.equal(validateProject(before).scenes[0].entries.length,6);
});
