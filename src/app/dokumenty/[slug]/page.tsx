import Link from "next/link";
import {getDocumentLegalGrounds} from "@/lib/document-compose.mjs";
import type {ClaimType} from "@/lib/document-compose.mjs";
import {notFound} from "next/navigation";
import {getDocument,documents,getSituation} from "@/lib/content";
import {PageIntro,SourceLink,Trail} from "@/components/SiteShell";
import {DocumentBuilder} from "@/components/DocumentBuilder";
import {STATUTES} from "@/lib/consumer-law-audit.mjs";
type Params={params:Promise<{slug:string}>;searchParams?:Promise<{situation?:string|string[];document?:string|string[]}>};
export function generateStaticParams(){return documents.map(x=>({slug:x.slug}))}
export async function generateMetadata({params}:Params){const {slug}=await params;return {title:getDocument(slug)?.title || 'Документ'}}
export default async function DocumentPage({params,searchParams}:Params){const {slug}=await params;const x=getDocument(slug);if(!x)notFound();const q=await searchParams;const s=x.claimType==="court_document"&&typeof q?.situation==="string"?getSituation(q.situation):undefined;const d=s&&typeof q?.document==="string"&&s.documents.includes(q.document)?getDocument(q.document):undefined;const courtMaterial=d?.claimType==="pretrial_claim"&&d.slug!=="finansovyy-upolnomochennyy-obrashchenie"?getDocumentLegalGrounds(d.legalBasis,s?.slug,d.slug):undefined;return <><PageIntro eyebrow="ЧЕРНОВИК ДОКУМЕНТА" title={x.title} lead={x.scope}/><section className="container section"><Trail items={[{label:'Документы',href:'/dokumenty'},{label:x.title}]}/><div className="notice"><strong>Не автоматическое юридическое заключение</strong><p>Внесите фактические сведения, затем проверьте применимость требований, актуальную редакцию норм, сроки и порядок подачи. Шаблон не хранит введённые персональные данные и не направляет документ адресату.</p><SourceLink href={x.sourceUrl}>Официальный источник по тематике</SourceLink></div>{s&&<div className="notice"><strong>Связанная ситуация: {s.title}</strong><p>Проверьте предложенные материальные основания и измените их по фактам. Досудебный документ не является готовым иском.</p><Link href={"/razbor/"+s.slug}>Вернуться к разбору →</Link></div>}<DocumentBuilder courtMaterial={courtMaterial} contextTitle={s?.title} slug={x.slug} title={x.title} recipient={x.recipient} requestHint={x.requestHint} legalBasis={x.legalBasis} claimType={x.claimType as ClaimType}
 legalLinks={(x.claimType==="court_document"?
 [STATUTES.courtForm,STATUTES.plenum17,STATUTES.courtPenalty,STATUTES.statute2026]:
 x.claimType==="state_notification"? [STATUTES.regulator,STATUTES.overview]: [STATUTES.overview,STATUTES.statute2026]).map(x=>({title:x.name,url:x.url}))}
 legalRisk={s?"Основания подобраны из связанного досудебного документа. Проверьте материально-правовые нормы, состав требований, подсудность и досудебный порядок; не переносите автоматически условия претензии в иск.":"Это универсальная форма, не привязанная к выбранной ситуации. Для правильного набора отраслевых норм и условий сначала выберите свою ситуацию в каталоге."} reviewDate={x.claimType==="court_document"?"2026-12-07":"2026-11-02"}/></section></>}
