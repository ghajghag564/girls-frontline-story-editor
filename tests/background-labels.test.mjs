
import assert from 'node:assert/strict';
import test from 'node:test';
import {assetCategory,assetCategoryOptions} from '../src/core/asset-categories.mjs';
import {backgroundDisplayRecord,catalogBackgroundName,catalogBackgroundSearchText,normalizeBackgroundSearch} from '../src/core/background-labels.mjs';

test('background display names localize and keep source references searchable',()=>{
 const plant={id:'e93c0d2ffee7bc99eef88906',name:'BG_Yellow_PharmaFactory_Day_01'};
 const record=backgroundDisplayRecord(plant);
 assert.equal(record.id,plant.id);
 assert.equal(record.sourceName,plant.name);
 assert.equal(catalogBackgroundName(record,'zh-CN'),'制药工厂·生产车间（白天）');
 assert.equal(catalogBackgroundName(record,'zh-TW'),'製藥工廠·生產車間（白天）');
 assert.match(catalogBackgroundName(record,'en'),/Pharmaceutical plant/);
 assert.match(catalogBackgroundName(record,'ja'),/製薬工場/);
 assert.match(catalogBackgroundSearchText(record),/bg_yellow_pharmafactory_day_01/);
 assert.match(catalogBackgroundSearchText(record),/製藥工廠/);
 assert.equal(assetCategory('background',record),'facility');
});

test('reused source names show different scenes and categories',()=>{
 const name='BG_None_Sea_Day_01';
 const beach={id:'fccbf1ada39a8dd768642af3',name};
 const flowers={id:'5fca4bbc6f9c281e6e5847e1',name};
 assert.equal(catalogBackgroundName(beach),'热带海滨躺椅');
 assert.equal(catalogBackgroundName(flowers),'赤霞花原（暗色）');
 assert.equal(assetCategory('background',beach),'outdoor');
 assert.equal(assetCategory('background',flowers),'special');
});

test('curated categories reflect the image and locally named backgrounds keep their name',()=>{
 const clinic={id:'clinic',name:'BG_White_Hospital_Day_01'};
 const loading={id:'loading',name:'BG_None_Cabin_01'};
 assert.equal(assetCategory('background',clinic),'medical');
 assert.equal(assetCategory('background',loading),'facility');
 assert.ok(assetCategoryOptions('background').some(item=>item.value==='medical'));
 const custom={id:'custom_balcony',name:'望海阳台',source:'custom'};
 assert.equal(catalogBackgroundName(custom,'ja'),'望海阳台');
 assert.equal(assetCategory('background',custom),'custom');
 assert.equal(backgroundDisplayRecord(custom),custom);
 const unknown={id:'local_town',name:'BG_Green_NewTown_Day_01'};
 assert.equal(catalogBackgroundName(unknown),'New Town Day 01');
 assert.ok(catalogBackgroundSearchText(unknown).includes('bg_green_newtown_day_01'));
 const original='BG_None_ZionBattlefield\u200c_01';
 assert.ok(catalogBackgroundSearchText({id:'zion',name:original}).includes(normalizeBackgroundSearch(original)));
});

test('new environment labels stay searchable by the source name and respect custom images',()=>{
 const b={name:'BG_Green_SafeHouse_Day_02',id:'b1'};
 const row=backgroundDisplayRecord(b);
 assert.equal(assetCategory('background',row),'ruins');
 assert.match(catalogBackgroundName(row,'en'),/Safe house/);
 assert.match(catalogBackgroundSearchText(row),/安全屋/);
 assert.match(catalogBackgroundSearchText(row),/bg_green_safehouse_day_02/);
 assert.equal(assetCategory('background',{...b,source:'custom'}),'custom');
});

test('story CG is distinct from locations in all four languages',()=>{
 const record=backgroundDisplayRecord({id:'b2',name:'LisbethCG_03_CoffeWay_Hug'});
 assert.equal(assetCategory('background',record),'storyCG');
 assert.ok(assetCategoryOptions('background').some(x=>x.value==='storyCG'));
 for(const [locale,word] of [['zh-CN','拥抱'],['zh-TW','擁抱'],['en','embrace'],['ja','抱擁']]){
  assert.ok(catalogBackgroundName(record,locale).includes(word));
 }
});
