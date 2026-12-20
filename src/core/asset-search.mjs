import {musicLabels,musicSearchNames} from './music-labels.mjs';
import {assetCategory,assetCategoryOptions} from './asset-categories.mjs';
import {catalogBackgroundName,catalogBackgroundSearchText,normalizeBackgroundSearch} from './background-labels.mjs';
import {catalogCharacterSearchText,catalogCharacterGroupKey} from './catalog-labels.mjs';

// Verified default appearances for characters with multiple story outfits.
const defaultCharacterCoverIds=new Set([
 'CHA_6P62_BOSS_01',
 'CHA_Acicular_NPC_01',
 'CHA_Bathilda_SSR_01',
 'CHA_Bibi_NPC_01',
 'CHA_Charolic_SR_01',
 'CHA_Cheyanne_01',
 'CHA_Colphne_SR_01',
 'CHA_Commander2_01',
 'CHA_Dandelion_NPC_01',
 'CHA_Dragon_02',
 'CHA_Groza_SR_01',
 'CHA_Kuro_02',
 'CHA_Lene_SSR_01',
 'CHA_Lenna_SSR_02',
 'CHA_Levva_SSR_01',
 'CHA_Macqiato_SSR_01',
 'CHA_Nemesis_SR_01',
 'CHA_Orpheoreon_NPC_01',
 'CHA_Sextans_01',
 'CHA_Sharkry_SR_01',
 'CHA_Soppo_02',
 'CHA_Springfield_SSR_01',
 'CHA_Suomi_SSR_01',
 'CHA_Vepley_SR_01',
 'CHA_Voymastina_SSR_01',
]);

export const isMusicTrack=track=>!track.videoOnly;

function searchText(type,item){
 if(type==='background')return catalogBackgroundSearchText(item);
 if(type==='character')return catalogCharacterSearchText(item);
 return [item.name,item.bank,item.styleName,item.id,item.resourceId,item.sourceName,...musicSearchNames(item),...(item.aliases??[])]
  .filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
}

// An index lives only for an open picker. Rebuild it after an import or
// language change. Keystrokes never have to sort or relocalize the catalog.
export function createAssetSearch(type,catalog,locale){
 const background=type==='background',characters=type==='character';
 const items=background?catalog.backgrounds:characters?catalog.characters:catalog.music.filter(isMusicTrack);
 const titles=type==='music'?musicLabels(items,locale):null;
 const covers=new Map();
 const rows=items.map(item=>{
  const group=characters?catalogCharacterGroupKey(item):null;
  if(characters&&(!covers.has(group)||defaultCharacterCoverIds.has(item.id)))covers.set(group,item);
  return {item,group,category:characters?null:assetCategory(type,item),
   label:background?catalogBackgroundName(item,locale):titles?.get(item.id)??null};
 });
 if(background){
  const order=new Intl.Collator(locale,{numeric:true});
  rows.sort((a,b)=>order.compare(a.label,b.label));
 }else if(titles){
  // Keep imports first. The label map groups the built-in recordings in A/B order.
  const order=new Map([...titles.keys()].map((id,index)=>[id,index]));
  rows.sort((a,b)=>(order.get(a.item.id)??-1)-(order.get(b.item.id)??-1));
 }
 const populated=new Set(rows.map(row=>row.category));
 const categories=assetCategoryOptions(type).filter(option=>populated.has(option.value));
 function find(value,category='',group=null){
  const query=value.trim().normalize('NFKC').toLowerCase();
  const terms=background?normalizeBackgroundSearch(query).split(/\s+/).filter(Boolean):
   type==='music'?query.split(/\s+/).filter(Boolean):[query].filter(Boolean);
  const matches=rows.filter(row=>{
   if(category&&category!==row.category||group!==null&&row.group!==group)return false;
   if(!terms.length)return true;
   row.search??=searchText(type,row.item)+(titles&&row.label?' '+row.label.normalize('NFKC').toLowerCase():'');
   return terms.every(word=>row.search.includes(word));
  });
  if(!characters||group!==null)return matches;
  // Keep the representative cover stable, even when a search only matches
  // a different appearance. The count always describes the filtered list.
  const grouped=new Map();
  for(const row of matches){
   if(!grouped.has(row.group))grouped.set(row.group,{item:covers.get(row.group),group:row.group,count:0});
   grouped.get(row.group).count++;
  }
  return [...grouped.values()];
 }
 return {categories,find,cover:key=>covers.get(key)};
}
