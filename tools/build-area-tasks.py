"""Refresh the bundled Area Tasks catalogue using the RuneScape Wiki API.
Usage: python tools/build-area-tasks.py [cache-directory]
Standard library only; no player data or WikiSync requests.
"""
import concurrent.futures, datetime, html, json, pathlib, re, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser
class Node:
    def __init__(self,tag='',attrs=(),parent=None): self.tag=tag; self.attrs=dict(attrs); self.children=[]; self.parent=parent
    def find(self,tag=None,attr=None):
        for c in self.children:
            if isinstance(c,Node):
                if (not tag or c.tag==tag) and (not attr or attr(c.attrs)): yield c
                yield from c.find(tag,attr)
    def text(self):
        if self.tag in ('script','style','sup'): return ''
        out=''.join(c.text() if isinstance(c,Node) else c for c in self.children)
        return out+ ('\n' if self.tag in ('p','li','br','tr','div') else '')
class Tree(HTMLParser):
    def __init__(self,source): super().__init__(convert_charrefs=True); self.root=Node(); self.stack=[self.root]; self.feed(source)
    def handle_starttag(self,tag,attrs):
        n=Node(tag,attrs,self.stack[-1]);self.stack[-1].children.append(n)
        if tag not in ('img','br','hr','input','link','meta','source','wbr','area','col','embed','param'): self.stack.append(n)
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,0,-1):
            if self.stack[i].tag==tag: self.stack=self.stack[:i];break
    def handle_data(self,data): self.stack[-1].children.append(data)
def clean(s): return '\n'.join(re.sub(r'[ \t\xa0]+',' ',line).strip() for line in s.splitlines() if line.strip())
cache=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '.task-wiki-cache');cache.mkdir(parents=True,exist_ok=True)
def fetch(page,prop):
    p=cache/(re.sub(r'[^\w-]','_',page)+'-'+prop+'.json')
    if p.exists():return json.loads(p.read_text(encoding='utf8'))['parse']
    url='https://runescape.wiki/api.php?'+urllib.parse.urlencode(dict(action='parse',page=page,prop=prop,format='json'))
    req=urllib.request.Request(url,headers={'User-Agent':'RS3QuestHelper-AreaTasks/4.9 (manual diary catalogue; GitHub Mcgowanandrew1993/rs3-quest-helper-assist-fix)'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=45) as r: data=json.load(r)
            if 'parse' not in data:raise ValueError(data)
            p.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8');return data['parse']
        except Exception:
            if attempt==2:raise
            time.sleep(2)
source=fetch('Area Tasks achievements','wikitext')['wikitext']['*']
pages=list(dict.fromkeys(re.findall(r'\{\{Portal-link\|[^|]+\|([^|}]+ achievements)\|',source)))
assert len(pages)>=50, len(pages)
def build(page):
    parsed=fetch(page,'text');doc=Tree(parsed['text']['*']).root
    table=next(doc.find('table',lambda a:'achievements-table' in a.get('class','').split()))
    headers=None;tasks=[]
    for row in table.find('tr'):
        cells=[c for c in row.children if isinstance(c,Node) and c.tag in ('td','th')]
        if not row.attrs.get('data-rowid'):
            if any(c.tag=='th' for c in cells):headers=[clean(c.text()).lower() for c in cells]
            continue
        assert headers and len(cells)==len(headers),(page,len(cells),headers)
        fields=dict(zip(headers,cells));name=fields['name'];link=next(name.find('a'))
        task={'id':row.attrs['data-rowid'],'name':clean(name.text()),'page':urllib.parse.unquote(link.attrs['href'][3:]).replace('_',' '),'description':clean(fields['description'].text()),'requirements':clean(fields['requirements'].text()),'notes':clean(fields['notes'].text())}
        assert task['name'] and task['description'], task
        tasks.append(task)
    assert tasks,page
    reward=next(doc.find(attr=lambda a:a.get('id')=='Rewards'),None)
    rewardtext=''
    if reward:
        heading=reward if reward.tag in ('h2','h3') else reward.parent; siblings=heading.parent.children; start=siblings.index(heading)+1
        for n in siblings[start:]:
            if isinstance(n,Node) and n.tag in ('h2','h3'):break
            rewardtext+=n.text() if isinstance(n,Node) else n
    tier,area=page[:-len(' achievements')].split(' ',1)
    return {'area':area,'tier':tier,'page':page,'revision':parsed.get('revid'),'rewards':clean(rewardtext),'tasks':tasks}
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool: groups=list(pool.map(build,pages))
ids=[t['page'] for g in groups for t in g['tasks']];assert len(ids)==len(set(ids)), 'Duplicate task pages'
result={'updated':datetime.date.today().isoformat(),'source':'https://runescape.wiki/w/Area_Tasks_achievements','license':'CC BY-NC-SA 3.0','groups':groups}
out=pathlib.Path(__file__).resolve().parent.parent/'area-tasks-data.json';out.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(f'Built {len(ids)} tasks, {len(groups)} tiers, {len(set(g["area"] for g in groups))} areas -> {out}')
