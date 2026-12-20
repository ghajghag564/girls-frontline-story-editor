import {catalogCharacterNames} from '../core/catalog-labels.mjs';
import {t,interfaceLanguage} from './i18n.mjs';

export function actorLabel(definition){
 const {name,styleName}=catalogCharacterNames(definition,interfaceLanguage());
 return styleName&&name!==styleName?name+' · '+styleName:name;
}
export function actorCapabilities(definition){
 const parameters=definition.parameters??[],usable=id=>parameters.some(p=>p.id===id&&p.max>p.min);
 return {mouth:usable('ParamMouthOpenY'),blink:!!definition.eyeBlink?.enabled&&(definition.eyeBlink.parameterIds??[]).some(usable)};
}
export function expressionAvailabilityNote(definition,expression){
 if(!expression)return '';const ids=new Set((definition.parameters??[]).map(p=>p.id)),missing=(expression.parameters??[]).filter(p=>!ids.has(p.id));
 if(!missing.length)return '';
 return missing.length===expression.parameters.length?t("此模型表情在当前造型中与默认姿态一致。"):t("此造型只能显示该模型表情的部分变化，以预览为准。");
}
export function expressionCountNote(definition){if(definition.source==='custom')return t("自定义静态立绘，可移动、缩放、翻转与发言高亮。");if(!definition.expressionsComplete)return t("此造型的模型表情尚未完整接入。");return definition.expressions.length?t("默认姿态与 {0} 个模型表情",definition.expressions.length):t("此模型未提供额外表情，可使用模型默认姿态。");}
