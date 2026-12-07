import {PageIntro,Trail} from "@/components/SiteShell";
import {ConsumerCalculator} from "@/components/ConsumerCalculator";
export const metadata={title:"Калькуляторы потребительских требований — неустойка и суммы",description:"Справочный расчёт по статьям 23.1 и 28 Закона о защите прав потребителей с ограничением суммы."};
export default function Page(){return <><PageIntro eyebrow="РАСЧЁТ ТРЕБОВАНИЙ" title="Калькуляторы" lead="Проверьте формулу и её применимость. Не обещаем размер судебного взыскания."/><section className="container section narrow"><Trail items={[{label:"Калькуляторы"}]}/><ConsumerCalculator/></section></>;}
