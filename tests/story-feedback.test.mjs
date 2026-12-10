import assert from 'node:assert/strict';
import test from 'node:test';
import {assetCategory,assetCategoryOptions} from '../src/core/asset-categories.mjs';
import {catalogCharacterGroupKey,catalogCharacterSearchText,catalogSpeakerName} from '../src/core/catalog-labels.mjs';
import {validateProject} from '../src/core/project.mjs';
import {compileProject,stateAt} from '../src/core/timeline.mjs';

const lorelei=(id,name)=>({id:'CHA_Lorelei_SSR_'+id,name,styleName:name});
const actor={instanceId:'person',assetId:'CHA_Lorelei_SSR_01',opacity:.8};
const other={instanceId:'other',assetId:'CHA_Groza_SR_01'};
const line=(id,stage,effects)=>({id,kind:'pause',text:'',hold:2,transition:1,stage,effects});
const project=entries=>({formatVersion:1,title:'演出校验',catalogVersion:'test',scenes:[{id:'scene',title:'场景',entries}]});

test('verified outfit variants group by role and use its default speaker name',()=>{
 const ssr=lorelei('01','罗蕾莱SSR'),guard=lorelei('02','罗蕾莱狱警');
 assert.equal(catalogCharacterGroupKey(ssr),catalogCharacterGroupKey(guard));
 assert.equal(catalogSpeakerName(ssr,'zh-CN'),'罗蕾莱');
 assert.equal(catalogSpeakerName(guard,'en'),'Loreley');
 assert.equal(catalogSpeakerName(guard,'ja'),'ローレライ');
 assert.match(catalogCharacterSearchText(guard),/罗蕾莱狱警/);
 assert.match(catalogCharacterSearchText(guard),/loreley/);
 const custom={id:'custom_actor_name',source:'custom',name:'专有称呼SSR'};
 assert.equal(catalogSpeakerName(custom,'zh-CN'),custom.name);
});

test('asset categories work from catalog metadata and keep unfamiliar assets visible',()=>{
 const rows=[
  ['background',{name:'BG_Yellow_Canyon_Factory_Day_01'},'facility'],
  ['background',{name:'BG_None_Motorhome_Night_01'},'vehicle'],
  ['background',{name:'BG_Green_ZuccheroCafe_Kitchen_Day_01'},'indoor'],
  ['background',{name:'BG_Yellow_RuinsHamlet_Night_02'},'ruins'],
  ['background',{name:'BG_Green_Forest_Night_01'},'outdoor'],
  ['background',{name:'BG_White_NewVeniceStreet_Day_01'},'urban'],
  ['background',{name:'BG_NeuralCloud_OasisRuin_01'},'special'],
  ['background',{source:'custom',name:'工厂'},'custom'],
  ['background',{name:'unknown_name'},'other'],
  ['music',{bank:'BGM_AVG_404',name:'绿区404小队'},'story'],
  ['music',{bank:'BGM_Battle_AAA'},'battle'],
  ['music',{bank:'BGM_ev_Lorelei_Main'},'event'],
  ['music',{bank:'BGM_LOBBY_02'},'menu'],
  ['music',{source:'local',bank:'BGM_AVG_404'},'local'],
 ];
 for(const [kind,item,category] of rows){
  assert.equal(assetCategory(kind,item),category,item.name??item.bank);
  assert.ok(assetCategoryOptions(kind).some(option=>option.value===category));
 }
});

test('data flow stays within its entry and can overlay independent camera shake',()=>{
 const input=project([
  line('effect',{actors:[]},{shake:{amount:.012,duration:2},dataFlow:{duration:5}}),
  line('next'),
 ]);
 const compiled=compileProject(validateProject(input));
 assert.equal(stateAt(compiled,0).dataFlow,undefined);
 const cue=stateAt(compiled,.8);
 assert.ok(cue.dataFlow.opacity>0&&cue.camera.zoom>1);
 assert.notEqual(cue.dataFlow.elapsed,stateAt(compiled,1.2).dataFlow.elapsed);
 assert.deepEqual(stateAt(compiled,.8).dataFlow,cue.dataFlow);
 assert.equal(stateAt(compiled,3).dataFlow,undefined);
 assert.throws(()=>validateProject(project([line('bad',{}, {dataFlow:{duration:31}})])),/数据流时长/);
});

test('the communication appearance transitions independently of the actor opacity',()=>{
 const input=project([
  line('normal',{actors:[actor,other]}),
  line('remote',{actors:[{...actor,communication:true},other]}),
  line('inherit'),
  line('normal-again',{actors:[actor,other]}),
 ]);
 const compiled=compileProject(validateProject(input));
 const stage=time=>stateAt(compiled,time).actors;
 assert.equal(stage(3.5).find(a=>a.instanceId==='person').communicationAmount,.5);
 assert.equal(stage(4).find(a=>a.instanceId==='person').opacity,.8);
 assert.equal(stage(7).find(a=>a.instanceId==='person').communicationAmount,1);
 assert.equal(stage(7).find(a=>a.instanceId==='other').communicationAmount,undefined);
 assert.equal(stage(9.5).find(a=>a.instanceId==='person').communicationAmount,.5);
 assert.equal(stage(11).find(a=>a.instanceId==='person').communicationAmount,0);
 input.scenes[0].entries[1].stage.actors[0].communication='true';
 assert.throws(()=>validateProject(input),/人物动态开关格式无效/);
});

test('approach eases around the actor placement, blurs the background and follows inherited entries',()=>{
 const posed={...actor,x:.4,y:1.16,scale:.94};
 const composition={'16:9':{actors:{person:{x:.42,y:1.2,scale:1.05}}}};
 const input=project([
  line('normal',{actors:[posed,other],compositions:composition}),
  line('close',{actors:[{...posed,approach:true},other]}),
  line('inherit'),
  line('back',{actors:[{...posed,approach:false},other]}),
 ]);
 const compiled=compileProject(validateProject(input));
 const sample=time=>stateAt(compiled,time);
 const closeAmount=.25**2*(3-2*.25);
 const normal=sample(2),early=sample(3.25),settled=sample(4);
 assert.equal(normal.backgroundDefocus,undefined);
 assert.equal(early.backgroundDefocus,closeAmount);
 assert.deepEqual(sample(3.25),early);
 assert.equal(settled.backgroundDefocus,actor.opacity);
 assert.equal(settled.actors[0].x,normal.actors[0].x);
 assert.ok(Math.abs(settled.actors[0].scale-1.05*1.25)<1e-9);
 assert.ok(Math.abs(settled.actors[0].y-(1.2+.14*1.05))<1e-9);
 assert.deepEqual(settled.actors[1],normal.actors[1]);
 assert.deepEqual(sample(8).actors,settled.actors);
 assert.equal(sample(9.5).backgroundDefocus,.5);
 assert.equal(sample(11).backgroundDefocus,undefined);
 assert.equal(sample(11).actors[0].scale,normal.actors[0].scale);
 input.scenes[0].entries[1].stage.actors[0].approach='true';
 assert.throws(()=>validateProject(input),/人物动态开关格式无效/);
});

test('an approaching communication actor can fade out without leaving the background defocused',()=>{
 const input=project([
  line('close',{actors:[{...actor,approach:true,communication:true},other]}),
  line('leave',{actors:[other]}),
 ]);
 input.scenes[0].entries[0].transition=0;
 const compiled=compileProject(validateProject(input));
 const active=stateAt(compiled,1),fading=stateAt(compiled,2.5),finished=stateAt(compiled,3.5);
 assert.equal(active.actors[0].communicationAmount,1);
 assert.equal(active.backgroundDefocus,.8);
 assert.equal(fading.actors[0].communicationAmount,1);
 assert.equal(fading.actors[0].opacity,.4);
 assert.equal(fading.backgroundDefocus,.4);
 assert.equal(finished.backgroundDefocus,undefined);
 assert.equal(finished.actors.length,1);
});
