"use client";
import {useState} from "react";
import {MODES,calculatePenalty,sumClaim} from "@/lib/consumer-calculator.mjs";
const rub=(n:number)=>new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB"}).format(n);
export function ConsumerCalculator(){
 const [mode,setMode]=useState("advance"),[base,setBase]=useState(""),[units,setUnits]=useState(""),[confirmed,setConfirmed]=useState(false);
 const [items,setItems]=useState(["","","",""]);
 const r=confirmed?calculatePenalty(mode,base,units):null;
 return <div className="stack"><div className="notice"><strong>Неустойка по закону — справочный расчёт</strong><p>Сначала определите правовое основание и период просрочки. Не применяйте эти формулы к ОСАГО, ДДУ, банковским спорам и специальным режимам. Суд может снизить неустойку; результат не гарантирует взыскание.</p>
 <div className="builderform"><label>Основание<select id="penalty-mode" value={mode} onChange={e=>{setMode(e.target.value);setConfirmed(false);}}>{Object.entries(MODES).map(([k,m])=><option key={k} value={k}>{m.label}</option>)}</select></label>
 <label>{mode==="advance"?"Сумма предоплаты":"Цена отдельной работы/услуги либо общая цена заказа, когда отдельная не установлена"}<input id="penalty-base" inputMode="decimal" value={base} onChange={e=>{setBase(e.target.value);setConfirmed(false);}}/></label><label>Подтверждённое количество {MODES[mode].unit} просрочки<input id="penalty-units" inputMode="numeric" value={units} onChange={e=>{setUnits(e.target.value);setConfirmed(false);}}/></label><label className="legal-confirmation"><input id="penalty-confirm" type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Я проверил вид договора, период и действующую редакцию; для работ использую законную ставку, а не повышенную договорную.</label></div>
 {r?<div role="status" id="penalty-result"><h3>{rub(r.amount)}</h3><p>{rub(r.cap)} × {r.rate.toLocaleString("ru-RU")}% × {r.units} = {rub(r.uncapped)}; предел {rub(r.cap)}.</p></div>:<p role="status">Введите корректные данные и подтвердите применимость нормы.</p>}
 <a href={MODES[mode].source} target="_blank" rel="noopener noreferrer">Текст статьи закона</a></div>
 <div className="notice"><h2>Сумма заявляемых требований</h2><p>Самостоятельно введите подтверждённые суммы. Моральный вред определяет суд (статья 15); штраф по статье 13 и исключения не рассчитываются автоматически. Итог не является ценой иска для подсудности или госпошлины.</p><div className="builderform">{["Основная сумма","Обоснованные убытки","Проверенная неустойка","Заявляемая компенсация морального вреда"].map((label,i)=><label key={label}>{label}<input inputMode="decimal" value={items[i]} onChange={e=>setItems(a=>a.map((x,j)=>i===j?e.target.value:x))}/></label>)}</div><p role="status">Арифметический итог: {sumClaim(items)===null?"проверьте суммы":rub(sumClaim(items)!)}</p></div></div>;
}
