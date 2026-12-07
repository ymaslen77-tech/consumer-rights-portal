import {PageIntro,Trail} from "@/components/SiteShell";
import {LocalCabinet} from "@/components/LocalCabinet";
export const metadata={title:"Мои дела — локальная история",robots:{index:false,follow:false}};
export default function Page(){return <><PageIntro eyebrow="МОИ ДЕЛА" title="Локальный кабинет" lead="Сохранённые маршруты и история запуска выгрузки документов на этом устройстве."/><section className="container section narrow"><Trail items={[{label:"Мои дела"}]}/><LocalCabinet/></section></>;}
