export const MODES={
 advance:{rate:5,denominator:1000,label:"Предоплата за непереданный товар — статья 23.1",source:"https://www.consultant.ru/document/cons_doc_LAW_305/cd5055f2729d0ba6bf1c3724ba16ca46ea92e0f7/",unit:"дней"},
 service:{rate:3,denominator:100,label:"Нарушение срока работ/услуг — пункт 5 статьи 28",source:"https://www.consultant.ru/document/cons_doc_LAW_305/f190d8f6c0d4f03af399cc0efcc722d87a0f83a6/",unit:"дней или часов"}
};
export function calculatePenalty(mode,base,units){
 const rule=Object.hasOwn(MODES,mode)?MODES[mode]:null;if(!rule||typeof base!=="string"||!/^\d{1,9}([,.]\d{1,2})?$/.test(base.trim())||!/^\d{1,5}$/.test(String(units)))return null;
 const n=Number(base.replace(",",".")),days=Number(units);if(n<=0||days<0||days>36500)return null;
 const cents=BigInt(Math.round(n*100)),den=BigInt(rule.denominator);
 const raw=(cents*BigInt(rule.rate)*BigInt(days)+den/2n)/den;
 return {amount:Number(raw>cents?cents:raw)/100,uncapped:Number(raw)/100,cap:n,rate:rule.rate/rule.denominator*100,units:days};
}
export function sumClaim(amounts){let total=0;for(const value of amounts){if(value==="")continue;if(!/^\d{1,9}([,.]\d{1,2})?$/.test(value.trim()))return null;total+=Math.round(Number(value.replace(",","."))*100);}return total/100;}
