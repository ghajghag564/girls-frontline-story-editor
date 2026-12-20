import {catalogBackgroundCategory} from './background-labels.mjs';

const backgroundRows=[
 ['custom','自定义背景'],
 ['storyCG','剧情 CG'],
 ['special','特殊场景',/neuralcloud|dataspace|datatunnel|datahole|cyberspace|simulation|dream|memory|vow|^bg_none_gf1_|zion(flesh|godseal|battlefield)?|虚拟|回忆|特殊/],
 ['vehicle','载具与舱室',/motorhome|carriage|railwaycar|cruiseship|warship|gray(ship|vessel)|shipdeck|_deck_|helipad|_landing_|helicopter|heli(system|cabin)|privateplane|elmo|train|drone|vehicl|房车|列车|车厢|飞船|机舱|船舱/],
 ['ruins','废墟与战场',/ruin|wasted|broken|damaged|battlefield|disuse|abandon|wasteland|废墟|战场|荒废/],
 ['medical','医疗与实验室',/consultingroom|operatingroom|temphospital|hospitalroom|sickroom|_ward|laboratory|实验室|病房|手术室|诊疗室/],
 ['facility','基地与设施',/factory|laboratory|\blab\b|lab[0-9_r]|undergroundlab|mechanicallab|botanylab|paradeuslab|serverroom|warehouse|powerstation|facility|institute|plant|dockyard|barracks|base|hideout|briefcamp|telecompark|marleytower|testfield|saltmine|mineshaft|prison|scientific|sangvis|sewage|sewer|griff?on|antnest|industry|storage|checkpoint|基地|工厂|实验室|研究所|设施|监狱|仓库/],
 ['outdoor','郊野与水域',/canyon|lake|valley|forest|wilderness|marleyoutside|dragonoverlook|\bsea\b|_sea_|ocean|coast|nature|waterside|mountain|country|flowersea|garden|\blands\b|_lands_|desert|snowfield|river|beach|path|meadow|patio|野外|郊野|峡谷|湖泊|海边|森林/],
 ['urban','城镇与街道',/street|town|city|building|suburb|market|station|platform|bridge|\broad\b|_road_|residential|amusementpark|harbo[u]?r|\bport\b|_port_|square|parking|settlement|village(?!house)|城镇|街道|市场|市区|车站|港口/],
 ['indoor','室内',/room|cabin|hotel|lobby|house|home|hospit|ward|cafe|café|kitchen|shop|restaurant|_bar_|office|school|dorm|class|hall|corridor|church|chapel|castl|mansion|cellar|mediaconference|marleyinside|elevator|stage|salon|banquet|studio|pool|lounge|ceiling|_door_|interior|living|bedroom|室内|办公室|旅馆|餐厅|病房|走廊/],
 ['other','其他背景'],
];

const musicRows=[
 ['local','本地音频'],
 ['battle','战斗配乐',/battle|boss|combat|darkov|shambattle|sewagefactory|greatwall|^dz(_|$)|^win$|^lose$|战斗|首领/],
 ['event','活动与角色',/^(ev|event|minigame|birthday|wedding)(_|$)|活动|主题曲|婚礼/],
 ['story','剧情配乐',/^avg(_|$)|^(sad|warm|tension|memory|danger|disturbed|funny|nature|humanity|unknown)(_|$)|剧情|主线/],
 ['menu','界面与休息室',/lobby|restroom|mainmenu|gacha|dorm|liangu|^title$|^naming$|^prepare$|主界面|休息室/],
 ['other','其他音乐'],
];

const rules={background:backgroundRows,music:musicRows};
export function assetCategoryOptions(kind){
 return (rules[kind]??[]).map(([value,label])=>({value,label}));
}

export function assetCategory(kind,item){
 if(kind==='background'){
  const category=catalogBackgroundCategory(item);
  if(category)return category;
 }
 if(kind==='music'&&item.source==='local')return 'local';
 const name=(item.sourceName||item.name||'').toLowerCase();
 const bank=(item.bank||'').toLowerCase().replace(/^bgm_/,'');
 return rules[kind]?.find(([, ,pattern])=>pattern&&(pattern.test(name)||pattern.test(bank)))?.[0]??'other';
}
