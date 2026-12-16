import json, hashlib, re
from datetime import datetime, timezone
from pathlib import Path
import urllib.request
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
config=json.loads((ROOT/'sources.json').read_text())
items=[]
for src in config.get('sources',[]):
    url=src.get('url','')
    if not url.startswith('https://'): continue
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'GrandLineFiguresBot/1.0 (+public RSS reader)'})
        data=urllib.request.urlopen(req,timeout=20).read()
        root=ET.fromstring(data)
        entries=root.findall('.//item') or root.findall('.//{http://www.w3.org/2005/Atom}entry')
        for e in entries[:50]:
            def val(names):
                for n in names:
                    x=e.find(n)
                    if x is not None and (x.text or '').strip(): return x.text.strip()
                return ''
            title=val(['title','{http://www.w3.org/2005/Atom}title'])
            link=val(['link','{http://www.w3.org/2005/Atom}id'])
            if not link:
                x=e.find('{http://www.w3.org/2005/Atom}link')
                if x is not None: link=x.attrib.get('href','')
            desc=val(['description','{http://www.w3.org/2005/Atom}summary','{http://www.w3.org/2005/Atom}content'])
            if not title or not link: continue
            typ=src.get('type','official')
            if typ not in ['official','preorder','reprint','release','leak','rumor']: typ='rumor'
            ident=hashlib.sha256((link+title).encode()).hexdigest()[:20]
            items.append({'id':ident,'title':title,'description':re.sub('<[^>]+>',' ',desc)[:500],'url':link,'source':src.get('name','Fonte RSS'),'type':typ,'kind':src.get('kind','Da classificare'),'region':src.get('region','Internazionale'),'published_at':val(['pubDate','{http://www.w3.org/2005/Atom}updated'])})
    except Exception as ex: print('Feed non letto:',src.get('name',url),str(ex))
# dedup by stable id; leaks remain explicitly typed and separate in UI
unique={x['id']:x for x in items}
result={'updated_at':datetime.now(timezone.utc).isoformat(),'items':sorted(unique.values(),key=lambda x:x.get('published_at',''),reverse=True)}
(ROOT/'data'/'feed.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
print('Segnalazioni:',len(result['items']))
