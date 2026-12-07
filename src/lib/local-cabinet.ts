export type LocalEntry={id:string;kind:"route"|"document";title:string;href:string;format?:string;at:string};
const KEY="consumer-local-cabinet-v1";
export function readLocal():LocalEntry[]{try{const data:unknown=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(data)?data.filter(x=>x&&typeof x.id==="string"&&typeof x.title==="string"&&typeof x.href==="string"&&/^\/(razbor|dokumenty)\/[a-z0-9-]+$/.test(x.href)&&["route","document"].includes(x.kind)).slice(0,100):[];}catch{return [];}}
export function recordLocal(entry:Omit<LocalEntry,"id"|"at">){try{if(!/^\/(razbor|dokumenty)\/[a-z0-9-]+$/.test(entry.href))return false;const rows=readLocal().filter(x=>entry.kind!=="route"||x.kind!=="route"||x.href!==entry.href);localStorage.setItem(KEY,JSON.stringify([{...entry,id:Date.now()+"-"+Math.random().toString(36).slice(2),at:new Date().toISOString()},...rows].slice(0,100)));return true;}catch{return false;}}
export function removeLocal(id:string){try{localStorage.setItem(KEY,JSON.stringify(readLocal().filter(x=>x.id!==id)));return true;}catch{return false;}}
export function clearLocal(){try{localStorage.removeItem(KEY);return true;}catch{return false;}}
