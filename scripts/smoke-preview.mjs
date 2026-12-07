import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const origin = process.env.CONSUMER_SMOKE_ORIGIN || "http://127.0.0.1:3000";
const topics = JSON.parse(readFileSync("src/data/topics.json", "utf8"));
const situations = JSON.parse(readFileSync("src/data/situations.json", "utf8"));
const docs = JSON.parse(readFileSync("src/data/documents.json", "utf8"));
const seoGuides = JSON.parse(readFileSync("src/data/seo-guides.json", "utf8"));
const regions = JSON.parse(readFileSync("src/data/rospotrebnadzor-regions.json", "utf8"));
const courtCases = JSON.parse(readFileSync("src/data/verified-court-cases.json", "utf8"));
const publicAppeals = JSON.parse(readFileSync("src/data/public-consumer-appeals.json", "utf8"));
const cases = ["/","/podbor","/kalkulyatory","/kabinet","/konsultaciya", "/situacii", "/organy", "/dokumenty", "/istochniki",
  "/sudebnaya-praktika", ...courtCases.map(x => "/sudebnaya-praktika/" + x.slug), "/novosti", "/normativnye-akty", "/o-proekte",
  ...seoGuides.map(g => g.path), "/rospotrebnadzor/regiony", ...regions.map(r => "/rospotrebnadzor/regiony/" + r.slug), "/situacii/" + topics[0].slug, "/razbor/" + situations[0].slug,
  "/dokumenty/" + docs[0].slug, "/dokumenty/trebovanie-vozvrat-predoplaty",
  "/razbor/internet-magaziny-2", "/razbor/zhkh-1", "/razbor/banki-strahovanie-3", "/razbor/podpiski-cifrovye-3",
  "/dokumenty/finansovyy-upolnomochennyy-obrashchenie", "/dokumenty/zayavlenie-pereraschet-zhkh", "/api/health"];

async function get(path) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(10000), redirect: "manual" });
  assert.equal(response.status, 200, path + " HTTP " + response.status);
  assert.match(response.headers.get("x-robots-tag") || "", /noindex/i, path + " is indexable");
  return response.text();
}

let ready = false;
for (let i = 0; i < 35; i++) {
  try {
    await get("/api/health");
    ready = true;
    break;
  } catch {
    await new Promise(r => setTimeout(r, 700));
  }
}
assert.ok(ready, "Next.js preview failed to start");
// The health response describes this running build, not GitHub branch HEAD.
const health=JSON.parse(await get("/api/health"));
assert.equal(health.service,"consumer-rights-portal");
assert.equal(health.status,"ok");
assert.equal(health.content.topics,topics.length);
assert.equal(health.content.situations,situations.length);
assert.equal(health.content.documents,docs.length);
assert.equal(health.content.courtCases,courtCases.length);
assert.equal(health.content.publicAppeals,publicAppeals.length);
assert.equal(health.content.contextualDrafts,situations.reduce((n,s)=>n+s.documents.length,0));
assert.equal(health.content.situationDocumentChoices,situations.reduce((n,s)=>n+s.documents.length,0));
assert.ok(health.sourceCommit===null||/^[0-9a-f]{7,40}$/.test(health.sourceCommit));
assert.equal(health.deployment,health.sourceCommit?"reported":"unverified");
console.log("HEALTH_CONTENT_AND_COMMIT_METADATA_OK",health.content,health.sourceCommit||"unknown");
for (const path of cases) {
 const html=await get(path);
 if(!path.startsWith("/api/"))assert.match(html,/rel="icon"[^>]+href="\/favicon\.(svg|ico)"/,path+" missing favicon metadata");
 if(path.startsWith("/razbor/")) assert.match(html,/situation-document-generator|Составить документ по этой ситуации/,path+" lacks inline generator");
}
const allSituationUrls=situations.map(x=>"/razbor/"+x.slug);
const allDocumentUrls=docs.map(x=>"/dokumenty/"+x.slug);
const allTopicUrls=topics.map(x=>"/situacii/"+x.slug);
for(const path of allSituationUrls){
 const html=await get(path);
 assert.match(html,/situation-document-generator/,path+" missing generator");
 const evidence=publicAppeals.filter(a=>path==="/razbor/"+a.situationSlug);
 if(evidence.length){
  assert.match(html,/Разборы опубликованных обращений потребителей/,path+" lacks evidence section");
  for(const entry of evidence){
   assert.ok(html.includes(entry.sourceUrl),path+" lacks regulator source "+entry.slug);
   assert.ok(html.includes(entry.title),path+" lacks real case title "+entry.slug);
  }
  assert.match(html,/публикация обращения не доказывает нарушение/,path+" lacks evidence boundary");
 }
 const situation=situations.find(x=>path==="/razbor/"+x.slug);
 for(const peer of situation.relatedSituations){
  assert.ok(html.includes("/razbor/"+peer),path+" missing linked related situation "+peer);
 }
}
for(const path of allDocumentUrls){
 const html=await get(path);
 assert.match(html,/Подготовить юридический черновик|Сохранить DOCX/,path+" lacks document generator");
}
for(const path of allTopicUrls){
 const html=await get(path);
 const topic=topics.find(x=>path==="/situacii/"+x.slug);
 for(const slug of topic.situationSlugs){
  assert.ok(html.includes("/razbor/"+slug),path+" lacks catalog link "+slug);
 }
}

for(const [path,type] of [["/favicon.svg","image/svg+xml"],["/favicon.ico","image/"],["/apple-icon.png","image/png"]]){const res=await fetch(new URL(path,origin));assert.equal(res.status,200,path);assert.ok((res.headers.get("content-type")||"").includes(type),path);assert.ok((await res.arrayBuffer()).byteLength>50,path);}
console.log("GLOBAL_FAVICON_OK");
assert.match(await get("/kalkulyatory"),/23\.1/);assert.match(await get("/kabinet"),/Локальн/);assert.match(await get("/podbor"),/Выберите тему/);assert.match(await get("/konsultaciya"),/Финансовый уполномоченный/);
// Yandex Webmaster requests an actual root-level HTML file with the exact verification string.
const yandexVerification = await get("/yandex_1f9754a86e0ff1b5.html");
assert.match(yandexVerification, /<body>Verification: 1f9754a86e0ff1b5<\/body>/);
console.log("YANDEX_OWNERSHIP_HTML_OK");

const robots = await get("/robots.txt");
assert.match(robots, /Disallow:\s*\//i);
const sitemap = await get("/sitemap.xml");
assert.doesNotMatch(sitemap, /https:\/\//i, "Closed preview must not advertise public URLs");
// The legal-review intake MUST be disabled until a real HTTPS destination is configured.
const statusResponse=await fetch(new URL("/api/lawyer/status",origin),{cache:"no-store"});
assert.equal(statusResponse.status,200);
const intake=await statusResponse.json();
assert.equal(intake.enabled,false,"Preview must not accept legal submissions");
assert.equal(intake.lawyerOnline,null,"Never claim fictitious online lawyer availability");
const disabled=await fetch(new URL("/api/lawyer/review",origin),{
 method:"POST",headers:{"Content-Type":"application/json"},
 body:JSON.stringify({kind:"document",title:"Тестовая претензия",text:"Проверка текста претензии с тестовыми данными",contact:"test@example.invalid",consent:true,website:""})
});
assert.equal(disabled.status,503,"Unconfigured consultation intake must fail closed");
const visitor=await fetch(new URL("/api/presence",origin),{
 method:"POST",headers:{"Content-Type":"application/json"},
 body:JSON.stringify({id:"6f1b85b4-1bc0-4e9b-82ca-aac5779c2e6b"})
});
assert.equal(visitor.status,200);
assert.ok((await visitor.json()).online>=1,"Anonymous online counter should use actual heartbeats");
console.log("LAWYER_INTAKE_CLOSED_PREVIEW_AND_PRESENCE_OK");
console.log("PREVIEW_HTTP_SMOKE_OK", new Set([...cases,...allSituationUrls,...allDocumentUrls,...allTopicUrls,"/robots.txt","/sitemap.xml"]).size, "routes; all documents, topics and cases verified; noindex enforced");
