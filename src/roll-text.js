// Player-facing names for roll grades and skill kinds. The Engine stores Traditional Chinese labels and
// raw enums on the roll; rendering them through this table keeps the dice panel in the player's language.
const GRADES={
 "zh-Hant":{CRITICAL_SUCCESS:"大成功",SUCCESS:"成功",FAILURE:"失敗",CRITICAL_FAILURE:"大失敗"},
 "zh-Hans":{CRITICAL_SUCCESS:"大成功",SUCCESS:"成功",FAILURE:"失败",CRITICAL_FAILURE:"大失败"},
 en:{CRITICAL_SUCCESS:"Critical success",SUCCESS:"Success",FAILURE:"Failure",CRITICAL_FAILURE:"Critical failure"},
 ja:{CRITICAL_SUCCESS:"大成功",SUCCESS:"成功",FAILURE:"失敗",CRITICAL_FAILURE:"大失敗"}
};
const SKILLS={
 "zh-Hant":{OBSERVE:"觀察",SOCIAL:"交涉",TRAVEL:"旅行",RISKY:"冒險",GENERAL:"應變"},
 "zh-Hans":{OBSERVE:"观察",SOCIAL:"交涉",TRAVEL:"旅行",RISKY:"冒险",GENERAL:"应变"},
 en:{OBSERVE:"Observation",SOCIAL:"Negotiation",TRAVEL:"Travel",RISKY:"Daring",GENERAL:"Improvisation"},
 ja:{OBSERVE:"観察",SOCIAL:"交渉",TRAVEL:"移動",RISKY:"冒険",GENERAL:"機転"}
};
const known=locale=>Object.hasOwn(GRADES,locale)?locale:"zh-Hant";
export function rollGradeText(grade,locale="zh-Hant"){const g=String(grade||"");return GRADES[known(locale)][g]||g.replaceAll("_"," ")}
export function rollSkillText(profile,locale="zh-Hant"){const kind=String(profile?.kind||"").toUpperCase(),table=SKILLS[known(locale)];return table[kind]||String(profile?.skillLabel||"")}
export function skillKindText(kind,locale="zh-Hant"){return SKILLS[known(locale)][String(kind||"").toUpperCase()]||""}
