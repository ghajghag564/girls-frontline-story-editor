import test from 'node:test';
import assert from 'node:assert/strict';
import {EditorDocument} from '../src/core/editor-document.mjs';
import {validateProject} from '../src/core/project.mjs';
import {insertOffscreenLine, lineTiming} from '../src/core/story-order.mjs';
import {editSpeakerName, nextSpeakerName, projectSpeakerName, speakerIds, speakerNamePlan} from '../src/core/speakers.mjs';
import {catalogCharacterGroupKey, catalogSpeakerKey} from '../src/core/catalog-labels.mjs';
import {createAssetSearch} from '../src/core/asset-search.mjs';
import {musicLabels} from '../src/core/music-labels.mjs';
import {actorParameters} from '../src/core/actor-state.mjs';

const cast=[
 {id:'CHA_Ateraxis_01',name:'星渊（幼解放）',displayNames:{en:{name:'Starvoid (Juvenile, Unleashed)'}}},
 {id:'CHA_Starvoid_02',name:'星渊（少女）'},
 {id:'CHA_Dandely_Lose_01',name:'丹德莱炸毛'},
];
const stage={actors:cast.map(({id},i)=>({assetId:id,instanceId:'actor'+i}))};
const line=(id,changes={})=>({id,kind:'dialogue',text:'Hello',speaker:cast[0].name,speakerInstanceId:'actor0',
 charactersPerSecond:20,hold:1.8,transition:.2,...changes});
const project=(entries,others=[])=>({formatVersion:1,actorFramingRevision:2,catalogVersion:'test',title:'Test',
 scenes:[{id:'s1',title:'First',entries},...others]});
const selection={sceneId:'s1',lineId:'start'};
const entries=doc=>doc.compiled.entries;
const plan=doc=>speakerNamePlan(doc.project,entries(doc),entries(doc)[0],cast,'zh-CN');
const captions=doc=>entries(doc).map(e=>e.line.speaker);
const reopen=doc=>new EditorDocument(validateProject(JSON.parse(JSON.stringify(doc.project))));

test('off-screen shortcut preserves timing and stage but never links or adds an actor',()=>{
 for(const prev of [
  line('start',{stage,speakerInstanceIds:['actor0','actor1'],speakerManual:true}),
  line('start',{kind:'narration',stage}),
  line('start',{stage,hold:0,transition:0}),
  line('start',{kind:'pause',stage,hold:3}),
 ]){
  const doc=new EditorDocument(project([line('before'),prev,line('after')]));
  const selected=doc.edit(selection,d=>insertOffscreenLine(d,'new','指挥官'));
  assert.equal(selected.lineId,'new');
  const added=entries(doc)[2];
  assert.equal(added.line.kind,'dialogue');
  assert.equal(added.line.speaker,'指挥官');
  assert.deepEqual(speakerIds(added.line),[]);
  assert.equal(added.line.speakerManual,undefined);
  assert.equal(added.line.stage,undefined);
  assert.deepEqual(added.stage.actors,entries(doc)[1].stage.actors);
  assert.deepEqual(lineTiming(added.line),lineTiming(prev.kind==='pause'?line('before'):prev));
  assert.deepEqual(reopen(doc).project,doc.project);
  assert.deepEqual(doc.step('undo',selected),selection);
  assert.equal(entries(doc).length,3);
  doc.step('redo',selection);
  assert.equal(entries(doc)[2].line.speaker,'指挥官');
 }
});

test('continue a legacy caption without changing old text, custom names, or off-screen lines',()=>{
 assert.equal(nextSpeakerName({},undefined,cast),'');
 const doc=new EditorDocument(project([line('start',{stage}),line('second',{speaker:cast[0].displayNames.en.name}),
  line('third',{speakerManual:true}),line('last',{speaker:'小星（代号）'}),line('off',{speakerInstanceIds:[]}),
  line('group',{speakerInstanceIds:['actor0','actor1']}),line('missing',{speakerInstanceId:'gone'})]));
 assert.deepEqual(entries(doc).map(e=>nextSpeakerName(doc.project,e,cast)),[
  '星渊','Starvoid',cast[0].name,'小星（代号）',cast[0].name,cast[0].name,cast[0].name]);
 assert.equal(entries(doc)[0].line.speaker,cast[0].name);
 for(const e of entries(doc).slice(4))assert.equal(speakerNamePlan(doc.project,entries(doc),e,cast,'zh-CN'),null);
});

test('set a project name across outfits and scenes with one undo, then restore the original',()=>{
 const manual=line('manual');editSpeakerName(manual,'星渊');
 const doc=new EditorDocument(project([
  line('start',{stage}),line('same',{speakerInstanceIds:['actor0']}),manual,
  line('mask',{speaker:'？？？'}),line('off',{speakerInstanceId:null}),
  line('many',{speakerInstanceIds:['actor0','actor1']}),line('other',{speakerInstanceId:'actor2'}),
  line('narration',{kind:'narration'}),
 ],[{id:'s2',title:'Second',entries:[line('look',{stage,speaker:cast[1].name,speakerInstanceId:'actor1'})]}]));
 const original=captions(doc);
 const operation=plan(doc);
 assert.equal(operation.count,3);assert.equal(operation.suggested,'星渊');
 doc.edit(selection,d=>operation.apply(d,' 小星 '));
 assert.deepEqual(captions(doc),['小星','小星',...original.slice(2,-1),'小星']);
 assert.equal(projectSpeakerName(doc.project,cast[1],'en'),'小星');
 assert.equal(projectSpeakerName(doc.project,cast[2],'zh-CN'),'丹德莱');
 doc.step('undo',selection);assert.deepEqual(captions(doc),original);
 doc.step('redo',selection);
 const loaded=reopen(doc);
 assert.equal(plan(loaded).suggested,'小星');
 loaded.edit(selection,d=>plan(loaded).apply(d,''));
 assert.equal(loaded.project.speakerNames,undefined);
 assert.deepEqual(captions(loaded),['星渊','星渊',...original.slice(2,-1),'星渊']);
 assert.equal(entries(loaded)[2].line.speakerManual,true);
 assert.equal(projectSpeakerName(loaded.project,cast[1],'en'),'Starvoid');
});

test('a shared picker group or identical caption does not rename separate people',()=>{
 for(const defs of [
  ['CHA_MangiKnellA_NPC_01','CHA_MangiKnellB_NPC_01'].map(id=>({id,name:'队员'})),
  ['art1','art2'].map(id=>({id,name:'自设（雪）',source:'custom'})),
 ]){
  assert.equal(catalogCharacterGroupKey(defs[0]),catalogCharacterGroupKey(defs[1]));
  assert.notEqual(catalogSpeakerKey(defs[0]),catalogSpeakerKey(defs[1]));
  const settings={speakerNames:{[catalogSpeakerKey(defs[0])]:'A'}};
  assert.equal(projectSpeakerName(settings,defs[0],'zh-CN'),'A');
  assert.notEqual(projectSpeakerName(settings,defs[1],'zh-CN'),'A');
 }
 assert.notEqual(catalogSpeakerKey({id:'CHA_Helena001_01',name:'海伦娜001'}),
  catalogSpeakerKey({id:'CHA_Helena_NPC_03',name:'海伦娜D68'}));
});

test('reject malformed project names and manual flags',()=>{
 const p=project([line('start',{stage})]);
 for(const names of [[],{'role:Test':''},{'role:Test':1},{'name:Test':'A'.repeat(201)},{plain:'A'}]){
  assert.throws(()=>validateProject({...p,speakerNames:names}));
 }
 assert.throws(()=>validateProject(project([line('start',{stage,speakerManual:'yes'})])));
});

test('music labels stay unique across filters and search keeps old keys and custom titles',()=>{
 const music=[
  {id:'a',name:'BGM_Asteria_Battle',bank:'original-a',duration:20},
  {id:'b',name:'BGM_Asteria_Battle',bank:'original-b',duration:50},
  {id:'c',name:'BGM_Agent_Battle',duration:45},
  {id:'local',name:'BGM_Agent_Battle',source:'local'},
  {id:'own',name:'A_custom_title',source:'custom'},
  {id:'clip',name:'BGM_Movie',videoOnly:true},
 ];
 const before=structuredClone(music);
 for(const locale of ['zh-CN','zh-TW','en','ja']){
  const titles=musicLabels(music,locale);
  assert.equal(titles.size,3);
  assert.deepEqual(titles,musicLabels([...music].reverse(),locale));
  assert.match(titles.get('b'),/ · A$/);assert.match(titles.get('a'),/ · B$/);
  const index=createAssetSearch('music',{music},locale);
  assert.equal(index.find('').length,5);
  assert.deepEqual(index.find('BGM_Asteria_Battle').map(row=>row.item.id),['b','a']);
  assert.equal(index.find('Asteria Battle').length,2);
  assert.equal(index.find('代理人 战斗').length,1);
  assert.equal(index.find('original-a')[0].label,titles.get('a'));
  assert.equal(index.find('A_custom_title')[0].item.name,'A_custom_title');
 }
 assert.deepEqual(music,before);
});

test('the Glass Island cue and bank have distinct spellings that both remain searchable',()=>{
 const track={id:'island',name:'BGM_AVG_Boilidao',bank:'BGM_AVG_Bolidao',duration:104};
 const index=createAssetSearch('music',{music:[track]},'zh-CN');
 for(const query of ['Boilidao','Bolidao','Glass Island','玻璃岛','玻璃島']){
  const [row]=index.find(query);
  assert.equal(row.item,track);
  assert.equal(row.label,'近红区玻璃岛');
 }
});

test('external music titles find real tracks only and keep the original import name',()=>{
 const newKeys=['BGM_AVG_ShowTime','BGM_ev_Lisbeth_Main','BGM_ev_Lisbeth_Skin_UI',
  'BGM_Lobby_Boating','BGM_Lobby_CommanderNeutral_Birthday_2027'];
 const names=[
  ['表演时间','莉丝贝特主题曲','莉丝贝特 服装','大厅 泛舟','指挥官 2027'],
  ['表演時間','莉絲貝特主題曲','莉絲貝特 服裝','大廳 泛舟','指揮官 2027'],
  ['Show Time','Lisbeth Theme','Lisbeth Outfit','Lobby Boating','Birthday 2027'],
  ['ショータイム','リズベットのテーマ','リズベット 衣装','ロビー 舟遊び','誕生日 2027']
 ];
 const tracks=newKeys.map((name,i)=>({id:String(i),name,bank:name,duration:90}));
 const imported=tracks.map(x=>({...x,source:'local',bank:'local'}));
 const clips=tracks.map(x=>({...x,source:'local',videoOnly:true}));
 const before=structuredClone(imported);
 for(const [column,locale] of ['zh-CN','zh-TW','en','ja'].entries()){
  const index=createAssetSearch('music',{music:imported},locale);
  const external=createAssetSearch('music',{music:tracks},locale);
  assert.equal(createAssetSearch('music',{music:[]},locale).find('').length,0);
  assert.equal(createAssetSearch('music',{music:clips},locale).find('Lisbeth').length,0);
  assert.equal(musicLabels(imported,locale).size,0);
  for(const language of names)for(const [i,query] of language.entries()){
   const hits=index.find(query,'local');
   assert.deepEqual(hits.map(x=>x.item.id),[String(i)]);
   assert.equal(hits[0].label,null);
   assert.equal(hits[0].item.name,newKeys[i]);
   const [hit]=external.find(query);
   assert.equal(hit.item.id,String(i));
   for(const word of names[column][i].split(' '))assert.ok(hit.label.includes(word));
  }
  assert.equal(index.find('BGM_ev_Lisbeth_Main')[0].item,imported[1]);
 }
 assert.deepEqual(imported,before);
});

test('a costume switch round-trips as a boolean and only affects a matching model parameter',()=>{
 const actor={...stage.actors[0],showRifle:true};
 const p=project([line('start',{stage:{actors:[actor]}})]);
 const saved=validateProject(JSON.parse(JSON.stringify(p))).scenes[0].entries[0].stage.actors[0];
 assert.equal(saved.showRifle,true);
 const state={time:0,speaking:false,entry:{line:p.scenes[0].entries[0],start:0,transition:0}};
 const def={parameters:[{id:'Prop',default:0,min:0,max:1}],rifleSwitch:{id:'Prop',on:1,off:0}};
 assert.equal(actorParameters(saved,def,state).Prop,1);
 assert.equal(actorParameters(stage.actors[0],def,state).Prop,0);
 assert.equal(actorParameters(saved,{...def,parameters:[]},state).Prop,undefined);
 assert.equal(actorParameters(saved,{...def,rifleSwitch:undefined},state).Prop,undefined);
 actor.showRifle='yes';
 assert.throws(()=>validateProject(p));
});
