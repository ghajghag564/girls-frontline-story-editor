const expressionLabels = new Map(Object.entries({
  "不甘心": ["不甘心","Reluctant","悔しい"],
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

// Names used for both the picker and the editable speaker caption. A prefab's
// CharacterName and NameText may both contain a costume or a production label.
const speakerRoles=new Map(Object.entries({
 MedicStaff:['医护人员','醫護人員','Medic','医療スタッフ'],
 URNCGuard:['官方武装人员','官方武裝人員','Government Trooper','政府武装員'],
 GreenElder:['绿区老人','綠區老人','Green Zone Elder','グリーンゾーンの老人'],
 WhiteElder:['白区老人','白區老人','White Zone Elder','ホワイトゾーンの老人'],
 YellowElder:['黄区老人','黃區老人','Yellow Zone Elder','イエローゾーンの老人'],
 Mercenary:['雇佣兵','僱傭兵','Mercenary','傭兵'],
 WhiteStaff:['白区工作人员','白區工作人員','White Zone Staff','ホワイトゾーンの職員'],
 CivStaff:['非军管人员','非軍管人員','Civilian Staff','文民職員'],
 SecurityStaff:['治安管理人员','治安管理人員','Public Security Officer','治安管理官'],
 Technician:['技术人员','技術人員','Technician','技術者'],
 CommonSoldier:['普通军人','普通軍人','Soldier','一般兵'],
 Operative:['特工','特工','Special Agent','特殊工作員'],
 YellowGuard:['卫队成员','衛隊成員','Guard','衛兵'],
 Courier:['配送员','配送員','Courier','配送員'],
 CommonWorker:['工人','工人','Worker','作業員'],
 Official:['罗联官员','羅聯官員','URNC Official','ロクスァート主義合衆国連盟の官僚'],
 Officer:['罗联军官','羅聯軍官','URNC Officer','ロクスァート主義合衆国連盟の将校'],
 LabStaff:['研究员','研究員','Researcher','研究員'],
 PascalDoll:['帕斯卡','帕斯卡','Pascal','パスカル'],
 HelenaCopies:['量产型海伦娜','量產型海倫娜','Mass-Produced Helena','量産型ヘレナ'],
 UnknownFigure:['神秘人','神祕人','Mysterious Figure','謎の人物'],
 MangiStaff:['曼尼安保成员','曼尼安保成員','Mangi Security Member','マンギ警備隊員'],
 KnellMember:['噩兆小队队员','噩兆小隊隊員','Knell Squad Member','ナール小隊員'],
 HelenaStory:['海伦娜','海倫娜','Helena','ヘレナ'],
 '6P62':['6P62','6P62','6P62','6P62'],
 Acicular:['针','針','Acicular','アキキュラー'],
 Agent:['代理人','代理人','Agent','エージェント'],
 Alchemist:['炼金术士','煉金術士','Alchemist','アルケミスト'],
 Alf:['埃芙','埃芙','Alva','アルヴァ'],
 Ange:['安洁莉娅','安潔莉婭','Angelia','アンジェリア'],
 Ankyrie:['安吉莉','安吉莉','Ankyrie','アンキリー'],
 Architect:['建筑师','建築師','Architect','アーキテクト'],
 Asteria:['阿斯缇亚','阿斯緹亞','Asteria','アステリア'],
 BlackGroza:['黑闪电','黑閃電','Black Groza','ブラックグローザ'],
 Caldwell:['科德韦尔','科德韋爾','Caldwell','コールドウェル'],
 Celia:['希丽雅','希麗雅','Celia','セリア'],
 Chiloveig:['奇洛薇格','奇洛薇格','Chiloveig','キロヴィーグ'],
 Cocoon:['茧','繭','Cocoon','コクーン'],
 Colphne:['寇尔芙','寇爾芙','Colphne','コルフェン'],
 Commander2:['指挥官','指揮官','Commander','指揮官'],
 Consignor:['委托人','委託人','Client','依頼人'],
 Dandelion:['丹德莱','丹德萊','Dandelion','ダンデライオン'],
 Darcular:['黑眼','黑眼','Black Eye','ブラックアイ'],
 Destroyer:['破坏者','破壞者','Destroyer','デストロイヤー'],
 Dragon:['乔扎','喬扎','Joza','ジョザ'],
 Dreamer:['梦想家','夢想家','Dreamer','ドリーマー'],
 Dusevnyj:['杜莎妮','杜莎妮','Dushevnaya','ドゥシェーヴヌイ'],
 Eagletta:['伊格蕾塔','伊格蕾塔','Eagletta','イーグレッタ'],
 Elisa:['伊莱莎','伊萊莎','Elisa','エリザ'],
 Executioner:['行裁者','行裁者','Executioner','エクスキューショナー'],
 FacilitatorC:['瓦西尔','瓦西爾','Vasyl','ヴァシル'],
 Friday:['星期五','星期五','Friday','フライデー'],
 Fuchin:['芙铃','芙鈴','Faelynn','フェアリン'],
 Gager:['计量官','計量官','Gager','ゲーガー'],
 Groza:['闪电','閃電','Groza','グローザ'],
 Helen:['海伦','海倫','Helen','ヘレン'],
 HunterGFL1:['猎手','獵手','Hunter','ハンター'],
 Intruder:['干扰者','干擾者','Intruder','イントゥルーダー'],
 Kalina:['格琳娜','格琳娜','Kalina','カリーナ'],
 Koleda:['克莱妲','克萊妲','Koleda','コレダ'],
 Konny:['柯尼','柯尼','Konny','コニー'],
 Laibnis:['莱布妮丝','萊布妮絲','Laibnis','ライブニス'],
 Lenten:['兰汀','蘭汀','Lenten','レンテン'],
 Lewis:['刘易斯','路易士','Lewis','ルイス'],
 Liberty:['罗贝蒂','羅貝蒂','Liberty','リバティ'],
 Lorelei:['罗蕾莱','羅蕾萊','Loreley','ローレライ'],
 M16:['白烨戈','白燁戈','Bai Yege','白燁戈'],
 ManagerB:['乔治','喬治','George','ジョージ'],
 Medquinn:['梅德','梅德','Medquinn','メドクイン'],
 Nemesis:['纳美西丝','納美西絲','Nemesis','ネメシス'],
 'O-201':['指伦娜','指倫娜','O-201 Lenna','O-201 レナ'],
 Orpheoreon:['欧菲露妮','歐菲露妮','Orpheoreon','オルフェレオン'],
 Phaetusa:['翡图萨','翡圖薩','Phaetusa','パエトゥーサ'],
 'RPK-16':['RPK-16','RPK-16','RPK-16','RPK-16'],
 Robella:['洛贝拉','洛貝拉','Robella','ロベラ'],
 Romy:['罗密','羅密','Romy','ロミー'],
 Sakura:['樱花','櫻花','Sakura','サクラ'],
 Scarecrow:['稻草人','稻草人','Scarecrow','スケアクロウ'],
 Sextans:['六分仪','六分儀','Sextans','セクスタンス'],
 Soppo:['索普','索普','Soppo','ソップ'],
 Starvoid:['星渊','星淵','Starvoid','星淵'],
 Suomi:['索米','索米','Suomi','スオミ'],
 'Type56-1':['知穗','知穗','Zhisui','知穂'],
 U:['莱特','萊特','Light','ライト'],
 Ullrid:['乌尔丽德','烏爾麗德','Ullrid','ウルリド'],
}));

// Exact exceptions win over prefab families. In particular the Dandelion family
// includes M4A1, and the OTs-14 assets include two different speakers.
const modelRoles=new Map(Object.entries({
 CHA_MedicalFemale01_01:'MedicStaff',
 CHA_MedicalMale01_01:'MedicStaff',
 CHA_ArmedFemale01_01:'URNCGuard',
 CHA_ArmedMale01_01:'URNCGuard',
 CHA_Green_OldNormalFemale01_01:'GreenElder',
 CHA_Green_OldNormalMale01_01:'GreenElder',
 CHA_Green_OldRichFemale01_01:'WhiteElder',
 CHA_Green_OldRichMale01_01:'WhiteElder',
 CHA_Yellow_OldNormalFemale01_01:'YellowElder',
 CHA_Yellow_OldNormalMale01_01:'YellowElder',
 CHA_PMCFemale01_01:'Mercenary',
 CHA_PMCMale01_01:'Mercenary',
 CHA_PSAFemale01_01:'WhiteStaff',
 CHA_PSAMale01_01:'WhiteStaff',
 CHA_PSAFemale_02:'CivStaff',
 CHA_PSAMale_02:'CivStaff',
 CHA_PSAFemale_03:'SecurityStaff',
 CHA_PSAMale_03:'SecurityStaff',
 CHA_Researcher_02:'Technician',
 CHA_Researcher_01:'Technician',
 CHA_SoliderFemale_01:'CommonSoldier',
 CHA_SoliderMale_01:'CommonSoldier',
 CHA_SpecialAgentFemale01_01:'Operative',
 CHA_SpecialAgentMale01_01:'Operative',
 CHA_Yellow_GuardFemale_01:'YellowGuard',
 CHA_Yellow_GuardMale_01:'YellowGuard',
 CHA_FemaleCouriers_NPC_01:'Courier',
 CHA_MaleCouriers_NPC_01:'Courier',
 CHA_AdultWorker_01:'CommonWorker',
 CHA_FatOfficial1_01:'Official',
 CHA_MaleVeteran01_01:'Officer',
 CHA_Tracy_01:'LabStaff',
 CHA_PersicariaDoll_NPC_01:'PascalDoll',
 CHA_MassHelena_01:'HelenaCopies',
 CHA_MassHelena_02:'HelenaCopies',
 CHA_MysteryMan_NPC_01:'UnknownFigure',
 CHA_MysteryMan_NPC_02:'UnknownFigure',
 CHA_MangiEmployee_NPC_01:'MangiStaff',
 CHA_MangiEmployee_NPC_02:'MangiStaff',
 CHA_MangiEmployee_NPC_03:'MangiStaff',
 CHA_MangiEmployee_NPC_04:'MangiStaff',
 CHA_MangiKnellA_NPC_01:'KnellMember',
 CHA_MangiKnellB_NPC_01:'KnellMember',
 CHA_MangiKnellC_NPC_01:'KnellMember',
 CHA_MangiKnellD_NPC_01:'KnellMember',
 CHA_Helena_NPC_01:'HelenaStory',
 CHA_Helena_NPC_02:'HelenaStory',
 CHA_Helena_Paradeus_01:'HelenaStory',
 '6P62BOSS_S':'6P62',
 CHA_AK12_NPC_SP:'Koleda',
 CHA_Alva_Suit_01:'Alf',
 CHA_Ateraxis_01:'Starvoid',
 CHA_Bibi_NPC_03:'Dandelion',
 CHA_Commander1_01:'Commander2',
 CHA_Commander1_02:'Commander2',
 CHA_Dandelion_M4_01:null,
 CHA_Dandely_Lose_01:'Dandelion',
 CHA_Darture_Losses_01:'Darcular',
 CHA_G41_01:'Fuchin',
 'CHA_H-35_01':'Orpheoreon',
 CHA_Hunter_NPC_SP:'HunterGFL1', // CHA_Hunter_01 is Spike.
 'CHA_OTs-14_01':'BlackGroza',
 'CHA_OTs-14_02':'BlackGroza',
 'CHA_OTs-14_Wedding_01':'BlackGroza',
 'CHA_OTs-14_NPC_SP':'Groza',
 CHA_RPK16_NPC_SP:'RPK-16',
 CHA_Joza_01:'Dragon',
 CHA_Sexdwarf_NPC_01:'Sextans',
 CHA_Sexdwarf_Paradeus_01:'Sextans',
 CHA_Sop_NPC_01:'Soppo',
}));

const standard=['标准装','標準裝','Standard','通常衣装'];
const story=['剧情造型','劇情造型','Story','ストーリー'];
const female=['女性','女性','Female','女性'],male=['男性','男性','Male','男性'];
const outfitNames=new Map(Object.entries({
 CHA_Pavel_01:['浅色披风','淺色披風','Light cloak','薄い色のマント'],
 CHA_Pavel_NPC_01:['格纹围巾','格紋圍巾','Plaid scarf','チェックのマフラー'],
 CHA_MedicalFemale01_01:female,
 CHA_MedicalMale01_01:male,
 CHA_ArmedFemale01_01:female,
 CHA_ArmedMale01_01:male,
 CHA_Green_OldNormalFemale01_01:female,
 CHA_Green_OldNormalMale01_01:male,
 CHA_Green_OldRichFemale01_01:female,
 CHA_Green_OldRichMale01_01:male,
 CHA_Yellow_OldNormalFemale01_01:female,
 CHA_Yellow_OldNormalMale01_01:male,
 CHA_PMCFemale01_01:female,
 CHA_PMCMale01_01:male,
 CHA_PSAFemale01_01:female,
 CHA_PSAMale01_01:male,
 CHA_PSAFemale_02:female,
 CHA_PSAMale_02:male,
 CHA_PSAFemale_03:female,
 CHA_PSAMale_03:male,
 CHA_Researcher_02:female,
 CHA_Researcher_01:male,
 CHA_SoliderFemale_01:female,
 CHA_SoliderMale_01:male,
 CHA_SpecialAgentFemale01_01:female,
 CHA_SpecialAgentMale01_01:male,
 CHA_Yellow_GuardFemale_01:female,
 CHA_Yellow_GuardMale_01:male,
 CHA_FemaleCouriers_NPC_01:female,
 CHA_MaleCouriers_NPC_01:male,
 CHA_AdultWorker_01:male,
 CHA_FatOfficial1_01:['魁梧男性','魁梧男性','Stocky man','大柄な男性'],
 CHA_MaleVeteran01_01:['年长男性','年長男性','Older man','年配の男性'],
 CHA_Tracy_01:['敌方女性','敵方女性','Enemy, female','敵側の女性'],
 CHA_PersicariaDoll_NPC_01:['人形','人形','Doll','人形'],
 CHA_MassHelena_01:['造型一','造型一','Look 1','外見 1'],
 CHA_MassHelena_02:['造型二','造型二','Look 2','外見 2'],
 CHA_MysteryMan_NPC_01:['造型一','造型一','Look 1','外見 1'],
 CHA_MysteryMan_NPC_02:['造型二','造型二','Look 2','外見 2'],
 CHA_MangiEmployee_NPC_01:['A','A','A','A'],
 CHA_MangiEmployee_NPC_02:['B','B','B','B'],
 CHA_MangiEmployee_NPC_03:['C','C','C','C'],
 CHA_MangiEmployee_NPC_04:['D','D','D','D'],
 CHA_MangiKnellA_NPC_01:['A','A','A','A'],
 CHA_MangiKnellB_NPC_01:['B','B','B','B'],
 CHA_MangiKnellC_NPC_01:['C','C','C','C'],
 CHA_MangiKnellD_NPC_01:['D','D','D','D'],
 CHA_Helena_NPC_01:['常服','常服','Regular','通常'],
 CHA_Sexdwarf_NPC_01:['宽檐帽','寬簷帽','Wide-brimmed hat','つば広帽'],
 CHA_Sexdwarf_Paradeus_01:['兜帽','兜帽','Hood','フード'],
 CHA_Sextans_01:['三角帽','三角帽','Tricorn','三角帽'],
 CHA_Colphne_N_01:['冬装','冬裝','Winter coat','冬服'],
 CHA_Colphne_SR_01:['医疗制服','醫療制服','Medic uniform','医療制服'],
 CHA_Colphne_SSR_01:['镜刻','鏡刻','Doppelgänger','鏡刻'],
 CHA_Nemesis_Gnosis_01:['衍光','衍光','Gnosis','グノーシス'],
 CHA_Dandely_Lose_01:['凌乱短发','凌亂短髮','Tousled short hair','乱れたショートヘア'],
 CHA_Dandelion_02:['战斗','戰鬥','Combat','戦闘'],
 CHA_Bibi_NPC_03:['小哔','小嗶','Bibi','ビビ'],
 'CHA_H-35_01':['海伦娜','海倫娜','Helena','ヘレナ'],
 CHA_Commander1_01:['一代（男）','一代（男）','GFL1, male','初代・男性'],
 CHA_Commander1_02:['一代（女）','一代（女）','GFL1, female','初代・女性'],
 CHA_Commander2_01:['追放（男）','追放（男）','Exilium, male','追放・男性'],
 CHA_Commander2_02:['追放（女）','追放（女）','Exilium, female','追放・女性'],
 CHA_Dragon_01:['幼年展翅','幼年展翅','Juvenile, wings spread','幼体・翼展開'],
 CHA_Unitas_NPC_02:['年轻','年輕','Young','若年期'],
 CHA_Helena_NPC_02:['附体','附體','Possessed','憑依'],
 CHA_Springfield_NPC_SP:['一代','一代','GFL1','初代'],
 CHA_Agent_04:['标准装（战斗）','標準裝（戰鬥）','Standard, combat','通常衣装・戦闘'],
 CHA_Acicular_01:standard, CHA_Agent_03:standard, CHA_Asteria_01:standard,
 CHA_Celia_01:standard, CHA_Destroyer_02:standard, CHA_Eagletta_01:standard,
 CHA_Fuchin_01:standard, CHA_Koleda_01:standard, CHA_Kuro_02:standard, CHA_Mityl_01:standard,
 'CHA_OTs-14_01':standard, CHA_Soppo_02:standard,
 CHA_Kuro_01:story, CHA_M16_01:story, CHA_Sop_NPC_01:story, 'CHA_Type56-1_01':story,
}));

// Alternate prefabs can share a resourceId. Select their style by unique asset ID.
const alternateLooks=new Set(['CHA_Lieutenant_NPC_01__87706cdf','CHA_Saga_NPC_01__ed9ada45','CHA_kano_01__eb5386cf']);
const alternate=['另一造型','另一造型','Alternate look','別バージョン'];
const modelId=character=>character.source==='custom'?undefined:character.resourceId||character.id;
function roleKey(character){
 const id=modelId(character);
 return modelRoles.has(id)?modelRoles.get(id):/^CHA_([^_]+)_/.exec(id)?.[1];
}
const languageIndex=language=>Object.hasOwn(columns,language)?columns[language]+1:0;

export function catalogSpeakerName(character,language){
 const index=languageIndex(language);
 return speakerRoles.get(roleKey(character))?.[index] ||
   (index && character.displayNames?.[language]?.name) || character.name;
}

export function catalogCharacterNames(character,language){
 const name=catalogSpeakerName(character,language);
 const index=languageIndex(language);
 if(character.source!=='custom'&&alternateLooks.has(character.id))return {name,styleName:alternate[index]};
 const outfit=outfitNames.get(modelId(character))?.[index];
 if(outfit)return {name,styleName:outfit};
 let styleName=(index && character.displayNames?.[language]?.styleName)||character.styleName;
 if(character.source==='custom')return {name,styleName};
 if(index===1 && styleName==='委托人')styleName='委託人';
 // Remove only a repeated, already resolved name from the secondary label.
 if(name && styleName!==name && styleName?.startsWith(name)){
  styleName=styleName.slice(name.length).trim().replace(/^[·・:]\s*/,'').replace(/^[（(]([^()（）]*)[）)](?=$| · )/,'$1');
  if(index<2){
   if(styleName==='Rest')styleName='休息';
   if(styleName==='Paradeus')styleName='帕拉蒂斯';
   if(styleName==='戰斗')styleName='戰鬥';
  }
 }
 return {name,styleName};
}

export function catalogCharacterGroupKey(character){
 const key=roleKey(character);
 return speakerRoles.has(key)?'role:'+key:'name:'+character.name;
}

// The picker groups similar extras, but a project can name each member independently.
const separateMembers=new Set([
 'MedicStaff','URNCGuard','GreenElder','WhiteElder','YellowElder','Mercenary',
 'WhiteStaff','CivStaff','SecurityStaff','Technician','CommonSoldier','Operative',
 'YellowGuard','Courier','HelenaCopies','UnknownFigure','MangiStaff','KnellMember',
 'Soldier01','RNDmale',
]);
export function catalogSpeakerKey(character){
 if(character.source==='custom')return 'custom:'+character.id;
 const key=roleKey(character);
 if(separateMembers.has(key) ||
   /^CHA_CaptainKellen_NPC_0[234]$/.test(modelId(character)))return 'role:'+modelId(character);
 return catalogCharacterGroupKey(character);
}

export function catalogCharacterSearchText(character) {
  const translations = ['zh-CN',...Object.keys(columns)].flatMap(language => {
    const labels = character.displayNames?.[language];
    const {name,styleName}=catalogCharacterNames(character,language);
    return [labels?.name,labels?.styleName,name,styleName,
      ...(styleName && styleName!==name ? [name+styleName,name+'·'+styleName,name+' · '+styleName] : [])];
  });
  return [character.name, character.styleName, character.id, character.resourceId, character.sourceName,
    ...(character.aliases ?? []), ...translations].filter(Boolean).join(" ").normalize("NFKC").toLowerCase();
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
