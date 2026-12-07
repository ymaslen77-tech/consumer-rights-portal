import {PageIntro,Trail} from "@/components/SiteShell";
import {GuidedRoute} from "@/components/GuidedRoute";
import {topics,situations} from "@/lib/content";
export const metadata={title:"Подбор решения потребительского спора",description:"Выбор темы, ситуации и этапа спора с переходом к источникам и документам."};
export default function Page(){return <><PageIntro eyebrow="ПОДБОР РЕШЕНИЯ" title="Найдите свой путь защиты" lead="Выберите тему, проблему и этап. Это навигация, а не автоматическое юридическое заключение."/><section className="container section narrow"><Trail items={[{label:"Подбор решения"}]}/><GuidedRoute topics={topics.map(t=>({slug:t.slug,title:t.title}))} situations={situations.map(s=>({slug:s.slug,topic:s.topic,title:s.title,summary:s.summary,checks:s.checks,steps:s.steps,documents:s.documents}))}/></section></>;}
