const expressionLabels = new Map(Object.entries({
  "不安": ["不安","Uneasy","不安"],
  "不屑": ["不屑","Dismissive","見下し"],
  "不满": ["不滿","Dissatisfied","不満"],
  "严肃": ["嚴肅","Serious","真剣"],
  "为难": ["為難","In a Bind","困り顔"],
  "享受美味": ["享受美味","Savoring","おいしそう"],
  "优雅": ["優雅","Elegant","優雅"],
  "俏皮": ["俏皮","Playful","おちゃめ"],
  "假笑": ["假笑","Forced Smile","作り笑い"],
  "傲娇": ["傲嬌","Tsundere","ツンデレ"],
  "克制": ["克制","Restrained","感情を抑える"],
  "冷淡": ["冷淡","Indifferent","そっけない"],
  "冷眼": ["冷眼","Cold Stare","冷たい視線"],
  "冷笑": ["冷笑","Sneer","冷笑"],
  "凝重": ["凝重","Grave","重々しい"],
  "动容": ["動容","Moved","心を動かされる"],
  "动摇": ["動搖","Shaken","動揺"],
  "匆忙": ["匆忙","Hurried","慌ただしい"],
  "厌恶": ["厭惡","Disgusted","嫌悪"],
  "反对": ["反對","Objecting","反対"],
  "发愣": ["發愣","Dazed","ぼんやり"],
  "发狂": ["發狂","Frantic","取り乱す"],
  "受伤": ["受傷","Injured","負傷"],
  "受控": ["受控","Controlled","支配下"],
  "可爱": ["可愛","Cute","かわいい"],
  "后悔": ["後悔","Regretful","後悔"],
  "含泪": ["含淚","Tearful","涙ぐむ"],
  "呼唤": ["呼喚","Calling Out","呼びかけ"],
  "咄咄逼人": ["咄咄逼人","Aggressive","威圧的"],
  "和善": ["和善","Kindly","人当たりのよい笑顔"],
  "咬牙": ["咬牙","Clenched Teeth","歯を食いしばる"],
  "哭泣": ["哭泣","Crying","泣く"],
  "喜悦": ["喜悅","Joyful","喜び"],
  "嘟囔": ["嘟囔","Muttering","つぶやく"],
  "嘲笑": ["嘲笑","Mocking","あざ笑う"],
  "困倦哈欠": ["睏倦哈欠","Sleepy Yawn","眠そうなあくび"],
  "困惑": ["困惑","Confused","混乱"],
  "坏笑": ["壞笑","Smirk","にやり"],
  "坚定": ["堅定","Determined","決意"],
  "大喊": ["大喊","Shouting","叫ぶ"],
  "大笑": ["大笑","Laughing","大笑い"],
  "失去生机": ["失去生機","Lifeless","生気を失う"],
  "失望": ["失望","Disappointed","失望"],
  "失落": ["失落","Downcast","しょんぼり"],
  "好奇": ["好奇","Curious","好奇心"],
  "妩媚": ["嫵媚","Alluring","色っぽい"],
  "委屈": ["委屈","Wronged","悔しげ"],
  "威胁": ["威脅","Threatening","脅す"],
  "嫉妒": ["嫉妒","Jealous","嫉妬"],
  "安心满意": ["安心滿意","Content","安堵と満足"],
  "宠溺": ["寵溺","Doting","甘やかす"],
  "害怕": ["害怕","Afraid","怖がる"],
  "害羞": ["害羞","Shy","恥ずかしがる"],
  "尴尬": ["尷尬","Awkward","気まずい"],
  "局促": ["侷促","Ill at Ease","居心地が悪い"],
  "带血": ["帶血","Bloodstained","血が付いた顔"],
  "平常": ["平常","Neutral","通常"],
  "平静": ["平靜","Calm","穏やか"],
  "开心": ["開心","Happy","うれしい"],
  "得意": ["得意","Pleased with Oneself","得意げ"],
  "微笑": ["微笑","Smile","微笑み"],
  "心烦": ["心煩","Upset","気が滅入る"],
  "怀疑": ["懷疑","Suspicious","疑いの目"],
  "怜悯": ["憐憫","Pity","哀れむ"],
  "思考": ["思考","Thinking","考え中"],
  "急躁": ["急躁","Impatient","せっかち"],
  "怯懦": ["怯懦","Timid","おどおど"],
  "恼火": ["惱火","Annoyed","いら立ち"],
  "悲伤": ["悲傷","Grieving","悲しみ"],
  "惊叹": ["驚嘆","Amazed","感嘆"],
  "惊恐": ["驚恐","Terrified","恐怖"],
  "惊愕失态": ["驚愕失態","Flustered Shock","仰天して取り乱す"],
  "惊讶": ["驚訝","Surprised","驚き"],
  "愉快": ["愉快","Cheerful","上機嫌"],
  "愣住": ["愣住","Frozen in Place","固まる"],
  "慌张": ["慌張","Panicked","慌てる"],
  "憋闷": ["憋悶","Sullen","むっつり"],
  "戏谑": ["戲謔","Teasing","からかう"],
  "抱怨": ["抱怨","Complaining","不平をこぼす"],
  "担忧": ["擔憂","Worried","心配"],
  "挑衅": ["挑釁","Provocative","挑発"],
  "挣扎": ["掙扎","Struggling","もがく"],
  "振奋": ["振奮","Inspired","奮い立つ"],
  "放松": ["放鬆","Relaxed","リラックス"],
  "故作镇定": ["故作鎮定","Feigned Composure","平静を装う"],
  "敌意": ["敵意","Hostile","敵意"],
  "斥责": ["斥責","Scolding","叱責"],
  "无奈": ["無奈","Resigned","あきらめ顔"],
  "无聊": ["無聊","Bored","退屈"],
  "无言": ["無言","Speechless","言葉を失う"],
  "星星眼": ["星星眼","Starry-Eyed","目を輝かせる"],
  "暴怒": ["暴怒","Furious","激怒"],
  "期待": ["期待","Expectant","期待"],
  "沉郁": ["沉鬱","Gloomy","物憂げ"],
  "沉默": ["沉默","Silent","沈黙"],
  "沮丧": ["沮喪","Dejected","落ち込む"],
  "温柔": ["溫柔","Gentle","優しい"],
  "渴望": ["渴望","Longing","切望"],
  "激动": ["激動","Emotional","感情が高ぶる"],
  "焦急": ["焦急","Anxious","焦り"],
  "犹豫": ["猶豫","Hesitant","ためらい"],
  "生气": ["生氣","Angry","怒り"],
  "疑惑": ["疑惑","Puzzled","首をかしげる"],
  "疲惫": ["疲憊","Exhausted","疲労"],
  "痛苦": ["痛苦","In Pain","苦痛"],
  "皱眉": ["皺眉","Frown","眉をひそめる"],
  "眨眼": ["眨眼","Wink","ウィンク"],
  "睡着": ["睡著","Asleep","眠っている"],
  "祈祷": ["祈禱","Praying","祈り"],
  "窘迫": ["窘迫","Embarrassed","ばつが悪い"],
  "紧张": ["緊張","Nervous","緊張"],
  "绝望": ["絕望","Despairing","絶望"],
  "羞愧": ["羞愧","Ashamed","恥じる"],
  "脸红忍笑": ["臉紅忍笑","Blushing, Holding Back Laughter","赤面して笑いをこらえる"],
  "自信": ["自信","Confident","自信"],
  "苦笑": ["苦笑","Wry Smile","苦笑い"],
  "茫然": ["茫然","Blank Stare","ぼう然"],
  "虚弱": ["虛弱","Weak","弱々しい"],
  "见钱眼开": ["見錢眼開","Money-Eyed","お金に目がくらむ"],
  "警惕": ["警惕","Alert","警戒"],
  "讥讽": ["譏諷","Sarcastic","皮肉"],
  "试探": ["試探","Probing","様子をうかがう"],
  "赞同": ["贊同","Agreeing","賛同"],
  "轻蔑": ["輕蔑","Contemptuous","軽蔑"],
  "迎战": ["迎戰","Ready to Fight","迎撃態勢"],
  "醉意": ["醉意","Tipsy","ほろ酔い"],
  "难过": ["難過","Sad","悲しげ"],
  "雀跃": ["雀躍","Excited","はしゃぐ"],
  "震惊": ["震驚","Shocked","衝撃"],
  "面部阴影": ["臉部陰影","Shaded Face","顔に影"],
  "饥饿": ["飢餓","Hungry","空腹"],
}));

const columns = {'zh-TW': 0, en: 1, ja: 2};

export function catalogCharacterNames(character, language) {
  const labels = Object.hasOwn(columns, language) ? character.displayNames?.[language] : undefined;
  return {name: labels?.name || character.name, styleName: labels?.styleName || character.styleName};
}


// The asset picker keeps the original outfit labels. These roles have separately
// verified names to use when a costume becomes a speaker.
const speakerRoles=new Map(Object.entries({
 Ange:['安洁莉娅','安潔莉婭','Angelia','アンジェリア'],
 Chiloveig:['奇洛薇格','奇洛薇格','Chiloveig','キロヴィーグ'],
 Friday:['星期五','星期五','Friday','フライデー'],
 Groza:['闪电','閃電','Groza','グローザ'],
 Helen:['海伦','海倫','Helen','ヘレン'],
 Kalina:['格琳娜','格琳娜','Kalina','カリーナ'],
 Konny:['柯尼','柯尼','Konny','コニー'],
 Laibnis:['莱布妮丝','萊布妮絲','Laibnis','ライブニス'],
 Lenten:['兰汀','蘭汀','Lenten','レンテン'],
 Lewis:['刘易斯','路易士','Lewis','ルイス'],
 Liberty:['罗贝蒂','羅貝蒂','Liberty','リバティ'],
 Lorelei:['罗蕾莱','羅蕾萊','Loreley','ローレライ'],
 Medquinn:['梅德','梅德','Medquinn','メドクイン'],
 Nemesis:['纳美西丝','納美西絲','Nemesis','ネメシス'],
 'O-201':['指伦娜','指倫娜','O-201 Lenna','O-201 レナ'],
 Orpheoreon:['欧菲露妮','歐菲露妮','Orpheoreon','オルフェレオン'],
 Phaetusa:['翡图萨','翡圖薩','Phaetusa','パエトゥーサ'],
 Sakura:['樱花','櫻花','Sakura','サクラ'],
 Starvoid:['星渊','星淵','Starvoid','星淵'],
 Suomi:['索米','索米','Suomi','スオミ'],
 Ullrid:['乌尔丽德','烏爾麗德','Ullrid','ウルリド'],
}));

const roleKey=character=>/^CHA_([^_]+)_/.exec(character.resourceId||character.id)?.[1];

export function catalogSpeakerName(character,language){
 const verified=speakerRoles.get(roleKey(character));
 const index=Object.hasOwn(columns,language)?columns[language]+1:0;
 return verified?.[index]??catalogCharacterNames(character,language).name;
}

export function catalogCharacterGroupKey(character){
 const key=roleKey(character);
 return speakerRoles.has(key)?'role:'+key:'name:'+character.name;
}

export function catalogCharacterSearchText(character) {
  const translations = Object.keys(columns).flatMap(language => {
    const labels = character.displayNames?.[language];
    return [labels?.name, labels?.styleName];
  });
  return [character.name, character.styleName, character.id, character.resourceId, character.sourceName,
    ...(character.aliases ?? []), ...translations, ...(speakerRoles.get(roleKey(character))??[])].filter(Boolean).join(" ").normalize("NFKC").toLowerCase();
}

export function catalogExpressionName(expression, language) {
  const name = expression.name || expression.id;
  if (!Object.hasOwn(columns, language)) return name;
  const variant = /^(.*?)((?: · \d+)+)?$/.exec(name);
  if (!variant) return name;
  const [, label, suffix = ""] = variant;
  const translated = expressionLabels.get(label)?.[columns[language]];
  if (translated) return translated + suffix;
  const numbered = /^表情 (\d+)$/.exec(label);
  if (numbered && language === "en") return "Expression " + numbered[1] + suffix;
  return name;
}
