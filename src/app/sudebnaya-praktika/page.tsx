import Link from "next/link";
import { PageIntro, SourceLink, Trail } from "@/components/SiteShell";
import cases from "@/data/verified-court-cases.json";
export const metadata={title:"Судебная практика по защите прав потребителей — решения и правовые позиции",description:"Проверенные судебные акты по защите прав потребителей: постановления Конституционного Суда, решения районных судов, ссылки на полные официальные копии."};
export default function Courts(){return <>
 <PageIntro eyebrow="ПРОВЕРЕННАЯ СУДЕБНАЯ ПРАКТИКА" title="Решения и правовые позиции судов по защите прав потребителей" lead="Только документы с подтверждёнными реквизитами и полным текстом официального первоисточника; постановления, решения по искам и обзоры не смешиваются."/>
 <section className="container section narrow"><Trail items={[{label:"Судебная практика"}]}/>
 <div className="notice"><strong>Что считается проверенным решением</strong><p>Публикуем акт только после сверки номера, суда, даты, предмета, правовой позиции и официального полного текста. Для решения имущественного спора отдельно фиксируем исход и статус. Копии решений районных судов из ГИС ЗПП сверяем с карточкой ведомства; независимость источников и факт вступления в силу отмечаем отдельно. Статистические сообщения ведомств без судебного акта не выдаём за проверенную судебную карточку.</p></div>
 <h2>Подтверждённые судебные акты ({cases.length})</h2><div className="stack">
 {cases.map(c=><Link className="listcard" key={c.slug} href={"/sudebnaya-praktika/"+c.slug}>
 <span className="listnum">§</span><span><strong>{c.court}: {c.type} № {c.number}</strong>
 <small>{c.title} · {c.date}{"outcome" in c ? " · "+(c.outcome==="granted"?"Иск удовлетворён":c.outcome==="dismissed"?"Отказано":c.outcome==="left_without_consideration"?"Оставлено без рассмотрения":"Удовлетворено частично"):""}</small></span><span className="arrow">→</span>
 </Link>)}
 </div>
 <h2>Обзоры судебной практики Верховного Суда Российской Федерации</h2>
 <div className="notice"><strong>Обзор — не отдельное решение по иску</strong><p>Обзоры утверждаются Президиумом ВС РФ и содержат подборки правовых позиций по нескольким делам. Мы не приписываем им самостоятельное взыскание денежных сумм или отдельного ответчика.</p></div>
 <div className="linkstack">
 <SourceLink href="https://vsrf.ru/documents/all/33968">Обзор по делам о защите прав потребителей, утверждён 23.10.2024</SourceLink>
 <SourceLink href="https://vsrf.ru/documents/all/33038">Обзор по делам о защите прав потребителей, утверждён 18.10.2023</SourceLink>
 <SourceLink href="https://vsrf.ru/documents/all/35663/">Обзор судебной практики ВС РФ № 1 (2026), утверждён 25.03.2026</SourceLink>
 </div>
 <h2>Источники для дальнейшего расширения базы</h2><div className="linkstack">
 <SourceLink href="https://www.ksrf.ru/">Конституционный Суд РФ</SourceLink>
 <SourceLink href="https://vsrf.ru/">Верховный Суд РФ</SourceLink>
 <SourceLink href="https://sudrf.ru/">ГАС «Правосудие»</SourceLink>
 <SourceLink href="https://zpp.rospotrebnadzor.ru/">ГИС ЗПП — реестр судебной практики</SourceLink>
 </div></section></>
}