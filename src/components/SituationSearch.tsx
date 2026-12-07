"use client";
import {useState} from "react";
import Link from "next/link";
export function SituationSearch({items}:{items:{slug:string;title:string;summary:string;topic:string}[]}){
 const [query,setQuery]=useState("");
 const tokens=query.toLocaleLowerCase("ru").replace(/ё/g,"е").trim().split(/\s+/).filter(Boolean);
 const result=tokens.length?items.filter(s=>{const hay=(s.title+" "+s.summary+" "+s.topic).toLocaleLowerCase("ru").replace(/ё/g,"е");return tokens.every(t=>hay.includes(t))}):[];
 return <div className="notice" style={{marginBottom:24}}><label htmlFor="situation-search"><strong>Найти проблему по словам</strong></label><input id="situation-search" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Например: возврат, ремонт, подписка" style={{width:"100%",padding:12,marginTop:8,border:"1px solid #dfe3e8",borderRadius:8}}/>
 {tokens.length>0&&<><p role="status">Найдено: {result.length}</p><div className="linkstack">{result.map(s=><Link href={"/razbor/"+s.slug} key={s.slug}>{s.title} · {s.topic} →</Link>)}</div>{!result.length&&<p>Попробуйте другие слова или выберите раздел ниже.</p>}</>}</div>;
}
