import Link from "next/link";
import {SaveRoute} from "@/components/LocalCabinet";
import {notFound} from "next/navigation";
import {situations,getSituation,getTopic,documents} from "@/lib/content";
import {PageIntro,SourceLink,Trail} from "@/components/SiteShell";
import {SituationDocumentWizard,type SituationDocumentOption} from "@/components/SituationDocumentWizard";
import {getLegalAudit} from "@/lib/consumer-law-audit.mjs";
import {getDocumentLegalGrounds,type ClaimType} from "@/lib/document-compose.mjs";
import {getContextualTitle} from "@/lib/consumer-case-guidance.mjs";
import courtCases from "@/data/verified-court-cases.json";
import publicAppeals from "@/data/public-consumer-appeals.json";
type Params={params:Promise<{slug:string}>};
export function generateStaticParams(){return situations.map(x=>({slug:x.slug}))}
export async function generateMetadata({params}:Params){const {slug}=await params;const s=getSituation(slug);return {title:s?.title||"Разбор ситуации",description:s?.summary}}
export default async function CasePage({params}:Params){
 const {slug}=await params;const s=getSituation(slug);if(!s)notFound();
 const relatedCourtCases=courtCases.filter(c=>c.situationSlugs.includes(s.slug));
 const appeals=publicAppeals.filter(x=>x.situationSlug===s.slug);
 const topic=getTopic(s.topic);const checked=s.legalStatus.startsWith("source_checked_");const expanded=s.legalStatus.startsWith("sector_sources_checked");
 return <><PageIntro eyebrow="РАЗБОР СИТУАЦИИ" title={s.title} lead={s.summary}/>
 <section className="container section narrow">
 <Trail items={[{label:"Ситуации",href:"/situacii"},{label:topic?.title||"Тема",href:"/situacii/"+s.topic},{label:s.title}]}/>
 <div className="notice"><strong>{checked?"Источники ранее сверялись: "+s.sourceReviewedAt:expanded?"Отраслевой маршрут расширен; требуется проверка конкретных оснований":"Материал требует индивидуальной правовой доработки"}</strong>
 <p>{checked?"Указаны ранее подобранные нормативные тексты и разъяснения. Это не независимое правовое заключение: применимость норм, сроки, исключения и доказательства необходимо проверить на дату вашего события.":expanded?"Для этой ситуации приведены индивидуальные действия, доказательства, правовые ориентиры и ведомственные источники по отрасли. Конкретная норма, срок, исключения и допустимое требование проверяются на дату события; это ещё не окончательная юридическая квалификация.":"Это универсальный первичный алгоритм. Право на конкретное требование, сроки и исключения должны проверяться индивидуально до использования документа."}</p></div>
 {s.checks.length>0&&<><h2>Что выяснить перед выбором требования</h2><ul className="guide-checklist">{s.checks.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
 {appeals.length>0&&<><h2>Разборы опубликованных обращений потребителей</h2>
 <p className="subtle">Это реальные обращения из открытой виртуальной приёмной Роспотребнадзора. Факты приведены со слов заявителей; публикация обращения не доказывает нарушение и не означает победу в суде. Персональные данные не воспроизводятся.</p>
 {appeals.map(example=><article key={example.slug} className="notice">
 <h3>{example.title}</h3>
 <p><strong>Опубликовано:</strong> {example.publishedAt}</p>
 <p><strong>Что сообщил заявитель:</strong> {example.facts}</p>
 <p><strong>Разъяснение / статус:</strong> {example.regulatorReply}</p>
 <h4>Как действовать в аналогичной ситуации</h4>
 <ol className="steps">{example.plan.map((item,i)=><li key={i}>{item}</li>)}</ol>
 <p><strong>Ограничение:</strong> {example.limit}</p>
 <SourceLink href={example.sourceUrl}>Оригинал обращения на государственном портале Роспотребнадзора</SourceLink>
 </article>)}</>}
 {relatedCourtCases.length>0&&<><h2>Судебные акты по связанным вопросам</h2><p className="subtle">Смотрите предмет спора и результат рассмотрения: направление на пересмотр не равно окончательному взысканию.</p><div className="linkstack">{relatedCourtCases.map(c=><Link key={c.slug} href={"/sudebnaya-praktika/"+c.slug}>{c.title} · № {c.number}<span>→</span></Link>)}</div></>}
 <h2>Порядок действий</h2><ol className="steps">{s.steps.map((x,i)=><li key={i}>{x}</li>)}</ol>
 {s.cautions.length>0&&<><h2>Исключения и риски</h2><div className="notice">{s.cautions.map((x,i)=><p key={i}>{x}</p>)}</div></>}
 {s.legalBasis.length>0&&<><h2>Нормативные основания</h2><ul className="guide-checklist">{s.legalBasis.map((x,i)=><li key={i}>{x}</li>)}</ul><p><Link className="textlink" href="/normativnye-akty">Смотреть нормативные акты и изменения →</Link></p></>}
 <SaveRoute slug={s.slug} title={s.title}/><h2>Документы для защиты права</h2>
 <p className="subtle">Выберите подходящий документ и сохраните редактируемый черновик. Перед направлением проверьте факты, адресата и применимую норму.</p>
 <SituationDocumentWizard situationTitle={s.title} checks={s.checks} documents={s.documents.map(key=>{
   const d=documents.find(x=>x.slug===key);
   if(!d)throw new Error("Missing document for situation "+s.slug+": "+key);
   const audit=getLegalAudit(s.topic,d.slug,d.claimType,s.slug);
   const choice:SituationDocumentOption={
     slug:d.slug,title:getContextualTitle(s.slug,d.slug,d.title),recipient:d.recipient,claimType:d.claimType as ClaimType,
     topicSlug:s.topic,situationSlug:s.slug,
     sourceUrl:d.sourceUrl,requestHint:s.title+". "+d.requestHint,
     legalBasis:getDocumentLegalGrounds(d.legalBasis,s.slug,d.slug),
     lawLinks:audit.links.map(x=>({title:x.name,url:x.url})),
     legalRisk:[audit.risk,...s.cautions].filter(Boolean).join(' '),reviewDate:audit.reviewDate
   };
   return choice;
 })}/>
 <h2>Если спор не урегулирован</h2><p>Проверьте обязательность досудебного порядка, подсудность и возможность судебной защиты. Иск не заменяет претензию.</p><div className="linkstack">{s.documents.filter(id=>documents.some(d=>d.slug===id&&d.claimType==="pretrial_claim")&&id!=="finansovyy-upolnomochennyy-obrashchenie").map(id=><Link key={id} href={"/dokumenty/isk-zpp?situation="+encodeURIComponent(s.slug)+"&document="+encodeURIComponent(id)}>Подготовить иск по основанию: {getContextualTitle(s.slug,id,documents.find(d=>d.slug===id)?.title||id)} →</Link>)}<Link href="/dokumenty/isk-zpp">Общая форма искового заявления →</Link></div>
 <h2>Другие способы открыть документы</h2>
 <div className="linkstack">{s.documents.map(key=>{const d=documents.find(x=>x.slug===key);return d?<Link href={"/dokumenty/"+d.slug} key={key}>▤ {d.title}<span>→</span></Link>:null})}</div>
 <h2>Нормативные тексты и разъяснения</h2><div className="linkstack">{s.sources.map(url=><SourceLink key={url} href={url}>{url}</SourceLink>)}</div>
 <h2>Смежные вопросы</h2><div className="linkstack">
 {s.relatedTopics.map(key=>{const rel=getTopic(key);return rel?<Link href={"/situacii/"+rel.slug} key={key}>{rel.title}<span>→</span></Link>:null})}
 {s.relatedSituations.map(slug=>{const related=getSituation(slug);return related?<Link href={"/razbor/"+related.slug} key={slug}>{related.title}<span>→</span></Link>:null})}
 {s.relatedPages.map(x=><Link href={x.href} key={x.href}>{x.title}<span>→</span></Link>)}
 </div></section></>
}