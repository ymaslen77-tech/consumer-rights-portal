#!/usr/bin/env python3
"""Read-only source reachability/metadata audit. No automatic editorial approval."""
import json,re,datetime,urllib.request,urllib.error,urllib.parse,concurrent.futures,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def allowed(url):
    try:
        p=urllib.parse.urlsplit(url);h=p.hostname or ""
        domains=("rospotrebnadzor.ru","consultant.ru","garant.ru","pravo.gov.ru","vsrf.ru","ksrf.ru","sudrf.ru","cbr.ru","finombudsman.ru","mos.ru","sudact.ru","minfin.ru","minzdrav.gov.ru","tatarstan.ru","kbr.ru","atlant-pravo.ru","ceur.ru")
        return p.scheme=="https" and not p.username and not p.password and p.port in (None,443) and any(h==d or h.endswith("."+d) for d in domains)
    except ValueError:return False
class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not allowed(newurl):raise urllib.error.HTTPError(newurl,403,"Unapproved redirect",headers,fp)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def collect():
    mapping={}
    files=list((root/"src/data").glob("*.json"))+list((root/"src/app").rglob("*.tsx"))+[root/"src/lib/consumer-law-audit.mjs",root/"src/lib/consumer-legal-links.ts",root/"src/lib/consumer-calculator.mjs"]
    for file in files:
        for url in re.findall(r'https://[^"\s\\<>]+',file.read_text(encoding="utf8")):
            url=url.rstrip("',;)")
            if allowed(url):mapping.setdefault(url,set()).add(str(file.relative_to(root)))
    return mapping
def probe(entry):
    url,refs=entry
    result={"url":url,"files":sorted(refs)}
    try:
        opener=urllib.request.build_opener(SafeRedirect())
        req=urllib.request.Request(url,headers={"User-Agent":"ConsumerPortalSourceAudit/1.0 (read-only)"},method="HEAD")
        try:res=opener.open(req,timeout=8)
        except urllib.error.HTTPError as e:
            if e.code not in (403,405,501):raise
            req=urllib.request.Request(url,headers={"User-Agent":"ConsumerPortalSourceAudit/1.0 (read-only)","Range":"bytes=0-65535"})
            res=opener.open(req,timeout=8)
        with res:
            sample=res.read(65536) if req.get_method()=="GET" else b""
            result.update(status="available",http_status=res.status,final_url=res.geturl(),etag=res.headers.get("ETag"),last_modified=res.headers.get("Last-Modified"),sample_sha256=hashlib.sha256(sample).hexdigest() if sample else None)
    except Exception as e:result.update(status="unavailable_or_unverified",error=type(e).__name__,http_status=getattr(e,"code",None))
    return result
def main():
    mapping=collect()
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:items=list(pool.map(probe,sorted(mapping.items())))
    report={"checked_at_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"publication_approved":False,"method":"HTTP availability and change signals only; not legal verification","items":items}
    out=root/"test-results/source-availability.json";out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    print(json.dumps({"total":len(items),"available":sum(x["status"]=="available" for x in items),"publication_approved":False}))
if __name__=="__main__":main()
