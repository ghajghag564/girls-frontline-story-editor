import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogCharacterGroupKey as group, catalogSpeakerName as speaker,
  catalogCharacterNames as labels, catalogCharacterSearchText as search} from '../src/core/catalog-labels.mjs';
import {characterDisplayRecord,localizeLegacySpeakers} from '../src/core/speakers.mjs';

const languages=['zh-CN','zh-TW','en','ja'];
const model=(id,name)=>({id,name,styleName:name});
const cases=[
  ['CHA_Sextans_01','六分仪投放','CHA_Sexdwarf_NPC_01',['六分仪','六分儀','Sextans','セクスタンス'],'三角帽'],
  ['CHA_Colphne_SSR_01','寇尔芙SP','CHA_Colphne_SR_01',['寇尔芙','寇爾芙','Colphne','コルフェン'],'镜刻'],
  ['CHA_Dandely_Lose_01','丹德莱炸毛','CHA_Dandelion_NPC_01',['丹德莱','丹德萊','Dandelion','ダンデライオン'],'凌乱短发'],
];

for(const [id,old,base,names,style] of cases){
  test(old+' belongs to its speaker in every interface language',()=>{
    const item=Object.freeze(model(id,old));
    const original=model(base,names[0]);
    assert.equal(group(item),group(original));
    assert.deepEqual(labels(item,'zh-CN'),{name:names[0],styleName:style});
    for(const [i,language] of languages.entries()){
      assert.equal(speaker(item,language),names[i]);
      assert.equal(labels(item,language).name,names[i]);
      assert.equal(speaker(original,language),names[i]);
    }
    for(const term of [id,old,style,names[0]+'·'+style,...names]){
      assert.ok(search(item).includes(term.normalize('NFKC').toLowerCase()),term);
    }
  });
}

test('a shared resource prefix cannot fold different speakers into one',()=>{
  for(const [id,a,other,b] of [
    ['CHA_Dandelion_02','丹德莱','CHA_Dandelion_M4_01','M4A1'],
    ['CHA_Hunter_NPC_SP','猎手','CHA_Hunter_01','斯派克'],
    ['CHA_AK12_NPC_SP','克莱妲','CHA_AK12_NPC_01','AK-12'],
    ['CHA_OTs-14_Wedding_01','黑闪电','CHA_OTs-14_NPC_SP','闪电'],
    ['CHA_Pavel_01','帕维尔','CHA_Pavel_NPC_01','巴维尔'],
    ['CHA_Bibi_NPC_03','丹德莱','CHA_Bibi_NPC_01','小哔'],
  ]){
    const left=model(id,a),right=model(other,b);
    assert.equal(speaker(left,'zh-CN'),a);
    assert.equal(speaker(right,'zh-CN'),b);
    assert.notEqual(group(left),group(right));
  }
});

test('custom art and existing editable captions are never normalized as outfit names',()=>{
  const custom={...model('custom_actor_1','自设SP'),source:'custom',resourceId:'CHA_Colphne_SSR_01'};
  assert.equal(speaker(custom,'en'),'自设SP');
  const item=model('CHA_Sextans_01','六分仪投放');
  const line={kind:'dialogue',stage:{actors:[{assetId:item.id,instanceId:'a'}]},speakerInstanceId:'a'};
  const project={scenes:[{entries:[{...line,speaker:'神秘来客'},{...line,speaker:'六分仪投放'}]}]};
  assert.equal(localizeLegacySpeakers(project,[item]),project);
});
