"""Refresh the bundled Area Tasks catalogue using the RuneScape Wiki API.
Usage: python tools/build-area-tasks.py [cache-directory] [--refresh]
Standard library only; no player data or WikiSync requests.
"""
import concurrent.futures, datetime, hashlib, html, json, pathlib, re, sys, time, urllib.parse, urllib.request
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
        if 'floornumber' in self.attrs.get('class','').split() and self.attrs.get('data-sort-value','').isdigit():
            floor=int(self.attrs['data-sort-value'])-1
            if floor==0:return 'ground floor'
            ordinal={1:'first',2:'second',3:'third'}.get(floor,str(floor))
            return f'{ordinal} floor ({floor} above ground level)'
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
cache=pathlib.Path(next((arg for arg in sys.argv[1:] if not arg.startswith('--')),'.task-wiki-cache'));cache.mkdir(parents=True,exist_ok=True)
refresh='--refresh' in sys.argv
def fetch(page,prop):
    p=cache/(re.sub(r'[^\w-]','_',page)+'-'+prop+'.json')
    if p.exists() and not refresh:return json.loads(p.read_text(encoding='utf8'))['parse']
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
        req=fields['requirements']
        checks=[]
        for entry in req.find(attr=lambda a:'skillreq' in a.get('class','').split()):
            checks.append({'kind':'skill','name':entry.attrs.get('data-skill',''),'level':int(entry.attrs.get('data-level','0'))})
        for entry in req.find(attr=lambda a:'achievement-req-quest' in a.get('class','').split()):
            checks.append({'kind':'quest','name':entry.attrs.get('data-quest','')})
        # Complex alternatives and untracked conditions must not be presented as blockers.
        task['requirementChecks']=checks
        task['requirementsComplex']=bool(list(req.find(attr=lambda a:any(c in a.get('class','').split() for c in ('achievement-req-or','achievement-req-intangible','achievement-req-achievement'))))) or '[B]' in task['requirements'] or 'boostable' in task['requirements'].lower() and '[B]' in req.text()
        references=[]
        for cell in (fields['description'],fields['notes']):
            for ref in cell.find('a'):
                href=ref.attrs.get('href','')
                if not href.startswith('/w/') or ':' in href:continue
                title=urllib.parse.unquote(href[3:]).split('#')[0].replace('_',' ')
                if title and title not in references:references.append(title)
        task['references']=references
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
# Aggregate tables can retain historical infobox records after a patch. Audit
# every task's source page instead of treating table membership as proof it is live.
all_tasks=[t for g in groups for t in g['tasks']]
raw_pages={}
for start in range(0,len(all_tasks),50):
    titles=[t['page'] for t in all_tasks[start:start+50]]
    filename=cache/('task-pages-'+hashlib.sha256('|'.join(titles).encode()).hexdigest()[:16]+'.json')
    if filename.exists() and not refresh:
        data=json.loads(filename.read_text(encoding='utf8'))
    else:
        params=dict(action='query',prop='revisions',rvprop='content|ids|timestamp',rvslots='main',format='json',formatversion=2,titles='|'.join(titles))
        req=urllib.request.Request('https://runescape.wiki/api.php?'+urllib.parse.urlencode(params),headers={'User-Agent':'RS3QuestHelper-AreaTasks/4.12 (catalogue source audit)'})
        with urllib.request.urlopen(req,timeout=45) as response:data=json.load(response)
        filename.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
    assert 'query' in data,data
    for page in data['query']['pages']:
        assert 'missing' not in page and page.get('revisions'),page
        raw_pages[page['title'].replace('_',' ')]=page['revisions'][0]['slots']['main']['content']
removed=[]
for group in groups:
    active=[]
    for task in group['tasks']:
        raw=raw_pages.get(task['page'])
        assert raw is not None,task['page']
        if re.search(r'\{\{\s*(?:Deleted content|Historical|Removed content)\b',raw[:2000],re.I):
            removed.append(task)
        else:active.append(task)
    group['tasks']=active
active_tasks=[t for g in groups for t in g['tasks']]
override_file=pathlib.Path(__file__).with_name('area-task-overrides.json')
if override_file.exists():
    overrides=json.loads(override_file.read_text(encoding='utf8'))
    for page,fields in overrides.get('tasks',{}).items():
        matches=[t for t in active_tasks if t['page']==page]
        assert len(matches)==1,('Override target is missing or ambiguous',page)
        for field in ('description','requirements','notes'):
            if field in fields:matches[0][field]=fields[field]
replacements={}
for old in removed:
    candidates=[t for t in active_tasks if t['id']==old['id']]
    if len(candidates)==1:replacements[old['page']]=candidates[0]['page']
location_file=pathlib.Path(__file__).with_name('area-task-locations.json')
if location_file.exists():
    location_data=json.loads(location_file.read_text(encoding='utf8'))
    routes=location_data.get('routes',[location_data])
    task_by_page={t['page']:t for t in active_tasks}
    assigned=set()
    for route in routes:
        expected={t['page'] for g in groups if g['area']==route['area'] for t in g['tasks']}
        actual=[]
        for order,group in enumerate(route['groups']):
            for page in group['tasks']:
                assert page in expected,('Location target missing or wrong area',page,route['area'])
                assert page not in assigned,('Duplicate location target',page)
                assigned.add(page);actual.append(page)
                task_by_page[page]['location']={k:group[k] for k in ('id','name','page','where')}
                task_by_page[page]['location'].update(area=route['area'],order=order)
        assert set(actual)==expected,('Incomplete area locations',route['area'],expected-set(actual))
        for npc in route['npcs']:
            for page in npc['tasks']:
                assert page in expected,('NPC target missing or wrong area',page)
                task_by_page[page].setdefault('npcs',[]).append({k:npc[k] for k in ('name','page','where')})
    assert assigned==set(task_by_page),('Missing locations',set(task_by_page)-assigned)
ids=[t['page'] for g in groups for t in g['tasks']];assert len(ids)==len(set(ids)), 'Duplicate task pages'
result={'updated':datetime.date.today().isoformat(),'source':'https://runescape.wiki/w/Area_Tasks_achievements','license':'CC BY-NC-SA 3.0','replacements':replacements,'excludedRemovedTasks':[t['page'] for t in removed],'verifiedTaskPages':len(raw_pages),'groups':groups}
out=pathlib.Path(__file__).resolve().parent.parent/'area-tasks-data.json';out.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(f'Built {len(ids)} tasks, {len(groups)} tiers, {len(set(g["area"] for g in groups))} areas -> {out}')
print('Excluded retired entries:',result['excludedRemovedTasks'])
print('Progress replacements:',replacements)
