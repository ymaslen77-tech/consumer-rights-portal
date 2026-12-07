// Browser-level regression test without additional dependencies.
// Uses Chrome DevTools Protocol from Node 22 to fill the real React UI, download
// DOCX and render a PDF through Chromium. No real consumer data are used.
import assert from "node:assert/strict";
import {spawn,spawnSync} from "node:child_process";
import {mkdtempSync,readdirSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {getContextualDraft} from "../../src/lib/consumer-case-guidance.mjs";
const situationRows=JSON.parse(readFileSync("src/data/situations.json","utf8"));
const documentRows=JSON.parse(readFileSync("src/data/documents.json","utf8"));

const origin=process.env.CONSUMER_SMOKE_ORIGIN||"http://127.0.0.1:3000";
const candidates=[process.env.CHROME_BIN,"google-chrome","google-chrome-stable","chromium","chromium-browser"].filter(Boolean);
let binary;
for(const name of candidates){
 const test=spawnSync("which",[name],{encoding:"utf8"});
 if(test.status===0){binary=test.stdout.trim();break;}
}
assert.ok(binary,"A chromium-based browser is required for acceptance tests");
const home=mkdtempSync(join(tmpdir(),"consumer-cdp-"));
const downloads=mkdtempSync(join(tmpdir(),"consumer-docx-"));
const chrome=spawn(binary,[
 "--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",
 "--disable-popup-blocking","--no-first-run","--disable-background-networking","--no-proxy-server","--remote-debugging-pipe",
 "--user-data-dir="+home,"about:blank"
],{stdio:["ignore","ignore","pipe","pipe","pipe"]});

let chromeErrors="";
chrome.stderr?.on("data",data=>{chromeErrors=(chromeErrors+String(data)).slice(-4000);});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
class CDP{
 constructor(child){this.child=child;this.counter=0;this.pending=new Map();this.sessionId=null;let buffered="";
  child.stdio[4].setEncoding("utf8");
  child.stdio[4].on("data",data=>{buffered+=data;let i;while((i=buffered.indexOf("\0"))>=0){const raw=buffered.slice(0,i);buffered=buffered.slice(i+1);if(!raw)continue;const msg=JSON.parse(raw);const job=this.pending.get(msg.id);if(!job)continue;this.pending.delete(msg.id);clearTimeout(job.timer);if(msg.error)job.reject(Error(msg.error.message));else job.resolve(msg.result||{});}});
  const fail=error=>{for(const job of this.pending.values()){clearTimeout(job.timer);job.reject(error);}this.pending.clear();};
  child.once("error",fail);child.once("exit",(code,signal)=>fail(Error("Chromium exited: "+code+" "+signal)));
  child.stdio[3].on("error",fail);child.stdio[4].on("error",fail);
 }
 async send(method,params={},session=this.sessionId){
  const id=++this.counter;const payload={id,method,params,...(session?{sessionId:session}:{})};
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.pending.delete(id);reject(Error("CDP timeout: "+method));},60000);
   this.pending.set(id,{resolve,reject,timer});this.child.stdio[3].write(JSON.stringify(payload)+"\0");
  });
 }
 async evaluate(expression){
  const answer=await this.send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
  if(answer.exceptionDetails)throw new Error("CDP evaluation: "+answer.exceptionDetails.text);
  return answer.result?.value;
 }
 close(){this.child.stdio[3].end();}
}
async function until(callback,label,max=60){
 for(let i=0;i<max;i++){
  try{const value=await callback();if(value)return value;}catch(e){if(i===max-1)throw e;}
  await sleep(200);
 }
 throw new Error("Browser check timed out: "+label);
}
let client;
try{
 client=new CDP(chrome);
 await client.send("Browser.getVersion",{},null);
 const target=await client.send("Target.createTarget",{url:"about:blank"},null);
 const attached=await client.send("Target.attachToTarget",{targetId:target.targetId,flatten:true},null);
 client.sessionId=attached.sessionId;
 await client.send("Page.enable");
 await client.send("Runtime.enable");
 await client.send("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:downloads},null);
 const has=selector=>client.evaluate("Boolean(document.querySelector("+JSON.stringify(selector)+"))");
 const click=selector=>client.evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
 await client.send("Page.navigate",{url:origin+"/"});
 await until(()=>has('.heroactions a[href="/situacii"]'),"home navigation");
 await click('.heroactions a[href="/situacii"]');
 await until(()=>has('a[href="/situacii/nekachestvennyy-tovar"]'),"topic catalog");
 await until(()=>has("#situation-search"),"search");
 await sleep(600);
 await client.evaluate(`(()=>{const e=document.querySelector("#situation-search");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"товар перестал");e.dispatchEvent(new Event("input",{bubbles:true}));})()`);
 await until(()=>has('a[href="/razbor/nekachestvennyy-tovar-1"]'),"search results");
 await click('a[href="/razbor/nekachestvennyy-tovar-1"]');
 await until(()=>client.evaluate('Boolean(document.querySelector(".builderform input") && document.querySelector(".legal-confirmation input"))'),"React form");
 await sleep(1100); // hydration
 const setForm=`(()=>{
   const form=document.querySelector(".builderform");
   const all=[...form.querySelectorAll("input:not([type=checkbox])")];
   const ta=[...form.querySelectorAll("textarea")];
   const fire=(element,value)=>{
     const proto=element.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
     Object.getOwnPropertyDescriptor(proto,"value").set.call(element,value);
     element.dispatchEvent(new Event("input",{bubbles:true}));
     element.dispatchEvent(new Event("change",{bubbles:true}));
   };
   [ "ООО Тест", "Тестовый Клиент", "Москва, Тестовая 1"].forEach((v,i)=>fire(all[i],v));
   fire(ta[0],"Товар не работает при соблюдении условий эксплуатации; запись о покупке сохранена.");
   fire(ta[1],"Прошу рассмотреть претензию по статье 18 при наличии необходимых условий.");
   document.querySelector(".legal-confirmation input").click();
   return true;
 })()`;
 assert.equal(await client.evaluate(setForm),true);
 await until(()=>client.evaluate('document.querySelector(".builderpreview pre")?.textContent?.includes("Тестовый Клиент")'),"preview updates");
 assert.ok(await client.evaluate('(()=>{const draft=document.querySelector(".builderpreview pre")?.textContent||"";return draft.includes("2300-1")&&draft.includes("статьи 18, 19 и 22");})()'));
 assert.ok(await client.evaluate('!document.querySelector(".builderpreview pre")?.textContent?.includes("НОРМАТИВНЫЕ ИСТОЧНИКИ ДЛЯ СВЕРКИ")'));
 assert.ok(await client.evaluate('!document.querySelector(".builderpreview pre")?.textContent?.includes("ПРОЕКТ ДОКУМЕНТА")'));
 await client.evaluate('document.querySelector(".document-actions button").click()');
 const filename=await until(()=>{
  const files=readdirSync(downloads).filter(x=>x.endsWith(".docx"));
  return files[0]||false;
 },"downloaded DOCX",80);
 const bytes=readFileSync(join(downloads,filename));
 assert.ok(bytes.length>1000);
 assert.equal(bytes[0],0x50);assert.equal(bytes[1],0x4b);
 console.log("BROWSER_UI_DOCX_DOWNLOAD_OK",filename,bytes.length);
 // Ask Chromium to render the actual document preview as a PDF, verifying that
 // print layout works without depending on the native PDF printer dialog.
 const pdf=await client.send("Page.printToPDF",{printBackground:true,preferCSSPageSize:true});
 const pdfBytes=Buffer.from(pdf.data,"base64");
 assert.ok(pdfBytes.length>1000 && pdfBytes.subarray(0,4).toString()==="%PDF");
 console.log("BROWSER_PDF_RENDER_OK",pdfBytes.length);
 // Switch document in the same React wizard: there must be a second draft.
 const switched=await client.evaluate(`(()=>{
   const select=document.querySelector("#situation-document-select");
   const next=[...select.options].find(x=>x.value!==select.value);
   if(!next)return false;
   const setter=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set;
   setter.call(select,next.value);select.dispatchEvent(new Event("change",{bubbles:true}));return true;
 })()`);
 assert.equal(switched,true);
 await until(()=>client.evaluate('(()=>{const select=document.querySelector("#situation-document-select");const text=document.querySelector(".builderpreview pre")?.textContent||"";return text.includes(select.selectedOptions[0].textContent.toUpperCase())&&!text.includes("ПРОЕКТ ДОКУМЕНТА")&&!text.includes("НОРМАТИВНЫЕ ИСТОЧНИКИ ДЛЯ СВЕРКИ");})()'),"second document");
 assert.equal(await client.evaluate('Boolean(document.querySelector(".lawyer-review-request button"))'),true);
 assert.equal(await client.evaluate('Boolean(document.querySelector(".consultation-widget button"))'),true);
 console.log("BROWSER_MULTI_DOCUMENT_SELECTOR_OK");
 // Regression against the previously visible erroneous ЖКХ seller label and
 // the replacement of legal grounds with reference-link titles.
 await client.send("Page.navigate",{url:origin+"/razbor/zhkh-11"});
 await until(()=>client.evaluate(`(()=>{
  const form=document.querySelector(".builderform");
  const content=form?.textContent||"";
  const documentText=document.querySelector(".builderpreview pre")?.textContent||"";
  return Boolean(form)
   && content.includes("Исполнитель услуги по обращению с ТКО")
   && !content.includes("Продавец, исполнитель или иное обязанное лицо")
   && documentText.includes("Жилищный кодекс РФ, статья 157")
   && documentText.includes("148(49)")
   && !documentText.includes("НОРМАТИВНЫЕ ИСТОЧНИКИ ДЛЯ СВЕРКИ");
 })()`),"specific TKO recipient and legal basis");
 console.log("BROWSER_TKO_CLAIM_LEGAL_GROUNDS_OK");
 // Real user path: open a case-specific court form; reject missing requisites, fill, and export.
 await client.send("Page.navigate",{url:origin+"/razbor/internet-magaziny-2"});
 await until(()=>has('a[href*="/dokumenty/isk-zpp?situation="]'),"court escalation link");
 await click('a[href*="/dokumenty/isk-zpp?situation="]');
 await until(()=>has('[data-field="courtMaterial"]'),"contextual court form");
 await sleep(1100);
 assert.ok(await client.evaluate(`document.querySelector('[data-field="courtMaterial"]')?.value.includes("23.1")`));
 await client.evaluate('document.querySelector(".document-actions button").click()');
 await until(()=>client.evaluate('document.querySelector("[role=alert]")?.textContent?.includes("Сведения об ответчике")'),"court validation");
 const courtFill=`(()=>{const data={recipient:"Тестовый районный суд",sender:"Тестов Иван Иванович",address:"Москва, Тестовая 1",counterpartyName:"ООО Пример",counterpartyAddress:"Москва, Тестовая 2",counterpartyDetails:"ИНН 7700000000, ОГРН 1000000000000",courtBirth:"01.01.1990, Москва",courtIdentifier:"ИНН тестовый",courtNotices:"Квитанция тестовая",courtPretrial:"Претензия направлена",courtCalculation:"1250 руб. предоплата",courtFee:"Льгота по статье 17 Закона № 2300-1 и статье 333.36 НК РФ",claimAmount:"1250",description:"Оплаченный товар не передан в установленный срок.",request:"Взыскать 1250 рублей предоплаты.",evidence:"Копия договора, квитанция, претензия"};for(const [k,v] of Object.entries(data)){const el=document.querySelector('[data-field="'+k+'"]');if(!el)return false;const proto=el.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(el,v);el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));}document.querySelector(".legal-confirmation input").click();return true;})()`;
 assert.equal(await client.evaluate(courtFill),true);
 await until(()=>client.evaluate('document.querySelector(".builderpreview pre")?.textContent?.includes("Взыскать 1250 рублей предоплаты.")'),"court preview");
 assert.ok(await client.evaluate('(()=>{const t=document.querySelector(".builderpreview pre").textContent;return t.includes("Цена иска:")&&t.includes("процессуальный кодекс")&&t.includes("23.1")&&t.includes("Сведения об ответчике");})()'));
 await client.evaluate('document.querySelector(".document-actions button").click()');
 const courtFile=await until(()=>readdirSync(downloads).find(x=>x.startsWith("isk-zpp")&&x.endsWith(".docx")),"court DOCX",80);
 assert.ok(readFileSync(join(downloads,courtFile)).length>1000);
 console.log("BROWSER_CONTEXTUAL_COURT_JOURNEY_OK",courtFile);
 // Traverse every situation and all actual contextual selectors in a real Chromium session.
 // Compare the rendered React preview to the known source-specific guidance.
 let pairs=0; const covered=new Set();
 for(const situation of situationRows){
  const route="/razbor/"+situation.slug;
  await client.send("Page.navigate",{url:origin+route});
  await until(()=>client.evaluate("location.pathname==="+JSON.stringify(route)+" && Boolean(document.querySelector('#situation-document-select'))"),route);
  for(const id of situation.documents){
   const guidance=getContextualDraft(situation.slug,id);assert.ok(guidance,situation.slug+"|"+id);
   const change=`(()=>{const e=document.querySelector("#situation-document-select");if(!e)return false;if(e.value!==${JSON.stringify(id)}){Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(e,${JSON.stringify(id)});e.dispatchEvent(new Event("change",{bubbles:true}));}return true;})()`;
   await until(async()=>{await client.evaluate(change);return client.evaluate(`(()=>{const t=document.querySelector(".builderpreview pre")?.textContent||"";return t.includes(${JSON.stringify(guidance.title.toUpperCase())})&&t.includes(${JSON.stringify(guidance.legalGrounds)})})()`);},route+"|"+id);
   const fill=`(()=>{const data={sender:"Тестовый Посетитель",recipient:"ООО Пример",address:"Тестовый адрес",description:"Тестовые факты для автоматизированной проверки.",request:"Прошу исполнить выбранное требование."};for(const [k,v] of Object.entries(data)){const el=document.querySelector('[data-field="'+k+'"]');if(!el)return false;const proto=el.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(el,v);el.dispatchEvent(new Event("input",{bubbles:true}));}return true;})()`;
   await until(async()=>{await client.evaluate(fill);return client.evaluate(`document.querySelector(".builderpreview pre")?.textContent?.includes("Тестовый Посетитель")&&document.querySelector(".builderpreview pre")?.textContent?.includes("Прошу исполнить выбранное требование.")`);},route+" form");
   const rendered=await client.evaluate('document.querySelector(".builderpreview pre").textContent');assert.ok(rendered.includes(guidance.legalGrounds),route);assert.ok(!rendered.includes("ПРОЕКТ ДОКУМЕНТА"),route);
   if(!covered.has(situation.topic)){
    // Clear previous completed downloads to avoid Chrome filename reuse / overwrite.
    for(const name of readdirSync(downloads))if(name.endsWith(".docx"))rmSync(join(downloads,name));
    await until(async()=>{await client.evaluate('(()=>{const e=document.querySelector(".legal-confirmation input");if(e&&!e.checked)e.click();return true;})()');return client.evaluate('Boolean(document.querySelector(".legal-confirmation input")?.checked)');},route+" legal confirmation");
    const before=new Set(readdirSync(downloads));
    await client.evaluate('document.querySelector(".document-actions button").click()');
    const saved=await until(()=>readdirSync(downloads).find(x=>x.endsWith(".docx")&&!before.has(x)),route+" topic DOCX",80).catch(async e=>{console.error("DOWNLOAD_DIAGNOSTICS",route,await client.evaluate('document.querySelector(".builderpreview [role=status]")?.textContent||""'),readdirSync(downloads));throw e;});
    const file=readFileSync(join(downloads,saved));assert.ok(file.length>1000&&file[0]===0x50&&file[1]===0x4b,route);
    assert.ok(new TextDecoder().decode(file).includes("Тестовый Посетитель"),route+" saved data");
    covered.add(situation.topic);
   }
   pairs++;
  }
 }
 assert.equal(pairs,243);assert.equal(covered.size,28);
 console.log("BROWSER_ALL_SITUATION_CHOICES_OK",pairs,"topic downloads",covered.size);
 for(const d of documentRows){
  const route="/dokumenty/"+d.slug;
  await client.send("Page.navigate",{url:origin+route});
  await until(()=>client.evaluate("location.pathname==="+JSON.stringify(route)+" && Boolean(document.querySelector('.builderpreview pre'))"),route);
  const preview=await client.evaluate('document.querySelector(".builderpreview pre").textContent');
  assert.ok(preview.includes(d.title.toUpperCase())&&preview.includes(d.legalBasis),route+" standalone legal grounds");
 }
 assert.equal(documentRows.length,71);
 console.log("BROWSER_ALL_STANDALONE_TEMPLATES_OK",documentRows.length);
 await client.send("Page.navigate",{url:origin+"/kalkulyatory"});
 await until(()=>client.evaluate('location.pathname==="/kalkulyatory"&&Boolean(document.querySelector("#penalty-base"))'),"calculator route");
 const fillControl=(selector,value)=>client.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;const proto=e.tagName==="SELECT"?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,"value").set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==="SELECT"?"change":"input",{bubbles:true}));return true;})()`);
 await until(async()=>{await fillControl("#penalty-base","10000");await fillControl("#penalty-units","10");await client.evaluate('(()=>{const e=document.querySelector("#penalty-confirm");if(e&&!e.checked)e.click()})()');return client.evaluate('document.querySelector("#penalty-result h3")?.textContent?.includes("500,00")');},"calculator 0.5 percent");
 await client.send("Page.navigate",{url:origin+"/podbor"});
 await until(()=>client.evaluate('location.pathname==="/podbor"&&Boolean(document.querySelector("#guide-topic"))'),"guided route");
 await until(async()=>{await fillControl("#guide-topic","nekachestvennyy-tovar");return client.evaluate('!document.querySelector("#guide-situation").disabled');},"select topic");
 await until(async()=>{await fillControl("#guide-situation","nekachestvennyy-tovar-1");return client.evaluate('Boolean(document.querySelector("#guide-result a[href=\\"/razbor/nekachestvennyy-tovar-1\\"]"))');},"select situation");
 await client.send("Page.navigate",{url:origin+"/razbor/nekachestvennyy-tovar-1"});
 await until(()=>client.evaluate('location.pathname==="/razbor/nekachestvennyy-tovar-1"&&Array.from(document.querySelectorAll("button")).some(x=>x.textContent.includes("Сохранить в «Мои дела»"))'),"bookmark route");
 await until(async()=>{await client.evaluate('Array.from(document.querySelectorAll("button")).find(x=>x.textContent.includes("Сохранить в «Мои дела»"))?.click()');return client.evaluate('Boolean(localStorage.getItem("consumer-local-cabinet-v1")?.includes("nekachestvennyy-tovar-1"))');},"bookmark saved");
 await client.send("Page.navigate",{url:origin+"/kabinet"});
 await until(()=>client.evaluate('location.pathname==="/kabinet"&&Array.from(document.querySelectorAll(".listcard a")).some(a=>a.href.endsWith("/razbor/nekachestvennyy-tovar-1"))'),"cabinet bookmark");
 await client.evaluate('Array.from(document.querySelectorAll("button")).find(x=>x.textContent.includes("Очистить локальную историю"))?.click()');
 await until(()=>client.evaluate('localStorage.getItem("consumer-local-cabinet-v1")===null'),"clear history");
 console.log("BROWSER_CALCULATOR_GUIDED_ROUTE_LOCAL_CABINET_OK");

}catch(error){
 console.error("BROWSER_TEST_DIAGNOSTICS",binary,"exit",chrome.exitCode,"stderr:",chromeErrors.slice(-1500));
 throw error;
}finally{
 client?.close();
 // Terminate Chromium before deleting its profile. Deleting immediately after
 // kill() races Chrome's remaining file writes on GitHub-hosted runners.
 if(chrome.exitCode===null){
  const exited=new Promise(resolve=>chrome.once("exit",resolve));
  chrome.kill("SIGKILL");
  await Promise.race([exited,sleep(2000)]);
 }
 // A cleanup issue with an ephemeral test profile must not make an otherwise
 // successful DOCX/PDF/UI smoke test appear to have failed.
 for(const folder of [home,downloads]){
  try{
   rmSync(folder,{recursive:true,force:true,maxRetries:12,retryDelay:120});
  }catch(error){
   if(!["ENOTEMPTY","EBUSY","EPERM"].includes(error?.code))throw error;
   console.warn("TEMP_CHROMIUM_PROFILE_CLEANUP_DEFERRED",error.code);
  }
 }
}
