/* Manual + visible-chat Area Tasks tracker. Catalogue: RuneScape Wiki, CC BY-NC-SA 3.0.
 * Task progress uses its own storage key; no WikiSync/player API calls.
 */
(function () {
    'use strict';
    var KEY = 'rs3qh-area-tasks-v1', PREFS = 'rs3qh-area-task-prefs-v1', PREFIX = 'RS3QH-TASKS1:';
    var catalogue = null, byPage = {}, state = load(KEY, {done:{},notes:{}}), prefs = load(PREFS,{area:'',tier:'',hide:false});
    var undoState = null, loading = false, chatReader = null, chatSeen = {}, lastDetected = '';
    if (!state.done || typeof state.done !== 'object') state.done = {};
    if (!state.notes || typeof state.notes !== 'object') state.notes = {};
    function $(id) { return document.getElementById(id); }
    function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; } }
    function save() { try { localStorage.setItem(KEY,JSON.stringify(state)); } catch (_) { message('Could not save task progress. Export a backup before closing.'); } }
    function savePrefs() { try { localStorage.setItem(PREFS,JSON.stringify(prefs)); } catch (_) {} }
    function node(tag, cls, text) { var n=document.createElement(tag); if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n; }
    function link(title,label) { var a=node('a',null,label || title);a.href='https://runescape.wiki/w/'+encodeURIComponent(title.replace(/ /g,'_'));a.target='_blank';a.rel='noopener';return a; }
    function count(tasks) { return tasks.filter(function(t){return state.done[t.page]===true;}).length; }
    function allTasks() { return catalogue.groups.reduce(function(a,g){return a.concat(g.tasks);},[]); }
    function message(text) { $('task-backup-status').textContent=text; }
    function change(fn) { undoState=JSON.stringify(state);fn();save();render(); }
    function mark(task,done) { change(function(){if(done)state.done[task.page]=true;else delete state.done[task.page];}); }
    function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]/g,''); }
    function currentTaskPage(page) {
        var replacements=catalogue&&catalogue.replacements||{};
        return Object.prototype.hasOwnProperty.call(replacements,page)?replacements[page]:page;
    }
    function markChatCompletions(names) {
        if(!catalogue)return [];
        var tasks=allTasks(),matches=[];
        names.forEach(function(name){
            var key=norm(name);if(chatSeen[key])return;
            var exact=tasks.filter(function(t){return norm(t.name)===key;});
            // Ambiguous or unknown names are never guessed from partial text.
            if(exact.length!==1)return;
            chatSeen[key]=true;if(!state.done[exact[0].page])matches.push(exact[0]);
        });
        if(matches.length){change(function(){matches.forEach(function(t){state.done[t.page]=true;});});lastDetected='Marked '+matches.map(function(t){return t.name;}).join(', ')+' complete from chat.';}
        return matches;
    }
    function chatStatus(text) {
        var field=$('task-chat-status'),value='Auto-mark checks visible chat.';
        if(field.textContent!==value)field.textContent=value;
        field.title=text+(lastDetected?' '+lastDetected:'');
    }
    function watchChat(force) {
        if(!catalogue||$('view-tasks').classList.contains('hidden'))return;
        if(!force&&prefs.watchChat===false){chatStatus('Automatic chat tracking is off.');return;}
        if(typeof alt1==='undefined'||!alt1.permissionPixel){chatStatus('Chat tracking needs Alt1 pixel permission.');return;}
        if(alt1.rsLinked===false){chatStatus('Link Alt1 to the game to watch chat.');return;}
        if(!chatReader)chatReader=new AreaTaskChatReader();
        if(chatReader.busy)return;
        try{
            var side=prefs.chatSide==='right'?'right':'left';
            if(force)chatReader.lastHash=null;
            chatReader.scan(A1lib.captureHoldFullRs(),side,function(names){
                if($('view-tasks').classList.contains('hidden')||(!force&&prefs.watchChat===false))return;
                markChatCompletions(names);chatStatus('Watching bottom-'+side+' chat.');
            });
            chatStatus(chatReader.error?'Chat reader: '+chatReader.error:'Watching bottom-'+side+' chat.');
        }catch(error){chatStatus('Could not read chat: '+error.message);}
    }
    function decode(code) {
        if(typeof code!=='string' || code.length>2000000 || code.trim().indexOf(PREFIX)!==0)throw Error('Paste an Area Tasks backup code starting with '+PREFIX);
        var value=JSON.parse(decodeURIComponent(escape(atob(code.trim().slice(PREFIX.length)))));
        if(!value || value.version!==1 || !value.done || typeof value.done!=='object' || Array.isArray(value.done))throw Error('Invalid task backup.');
        var done={},notes={};
        Object.keys(value.done).forEach(function(k){var page=currentTaskPage(k);if(byPage[page] && value.done[k]===true)done[page]=true;});
        Object.keys(value.notes||{}).forEach(function(k){var page=currentTaskPage(k);if(byPage[page] && typeof value.notes[k]==='string' && !notes[page])notes[page]=value.notes[k].slice(0,2000);});
        return {done:done,notes:notes};
    }
    function exportCode() { return PREFIX+btoa(unescape(encodeURIComponent(JSON.stringify({version:1,done:state.done,notes:state.notes})))); }
    function infoButton(page,label) {
        var b=node('button','task-info-link',label||page);b.type='button';
        b.onclick=function(){if(window.__rs3qh&&__rs3qh.showEntityInfo)__rs3qh.showEntityInfo(page);};return b;
    }
    function tierCompleteButton(g) {
        var complete=node('button',null,'Mark tier complete'),armed=false,timer;
        complete.onclick=function(){if(!armed){armed=true;complete.textContent='Confirm all '+g.tasks.length+' tasks?';timer=setTimeout(function(){armed=false;complete.textContent='Mark tier complete';},3000);return;}clearTimeout(timer);change(function(){g.tasks.forEach(function(t){state.done[t.page]=true;});});};return complete;
    }
    function requirementStatus(task,player) {
        var checks=task.requirementChecks||[],complex=task.requirementsComplex,lines=[],missing=false,unknown=false;
        checks.forEach(function(c){var key=norm(c.name.toLowerCase().replace(/\((mini)?quest\)|\(saga\)|\(minigame\)/g,'').replace(/&/g,'and')),value=c.kind==='skill'?player.skills[key]:player.quests[key],known=value!==undefined,met=known&&(c.kind==='skill'?value>=c.level:value==='COMPLETED');
            if(!known)unknown=true;else if(!met)missing=true;
            lines.push((!known?'?':met?'✓':'✗')+' '+(c.kind==='skill'?c.level+' '+c.name+(known?' (you: '+value+')':''):c.name));
        });
        if(!checks.length){return {kind:!task.requirements||/^None[.\s]*$/i.test(task.requirements)?'met':'unknown',text:!task.requirements||/^None[.\s]*$/i.test(task.requirements)?'✓ No level / quest requirements':'? Check requirements',lines:lines};}
        if(complex)return {kind:'unknown',text:'? Check alternatives / conditions',lines:lines.concat(['Individual checks above; alternatives, boosts or other conditions need checking in the guide.'])};
        return {kind:missing?'unmet':unknown?'unknown':'met',text:missing?'✗ Requirements not met':unknown?'? Sync levels & quests':'✓ Levels & quests met',lines:lines};
    }
    window.addEventListener('rs3qh:player-sync',function(){if(catalogue)render();});
    function render() {
        if(!catalogue)return;
        var player=window.__rs3qh&&__rs3qh.playerProgress?__rs3qh.playerProgress():{skills:{},quests:{}};
        var list=$('task-list'),query=$('task-search').value.trim().toLowerCase();list.replaceChildren();
        var selected=catalogue.groups.filter(function(g){return (!prefs.area||g.area===prefs.area)&&(!prefs.tier||g.tier===prefs.tier);});
        var scope=selected.reduce(function(a,g){return a.concat(g.tasks);},[]),total=allTasks();
        $('task-summary').replaceChildren(node('span',null,count(scope)+' / '+scope.length+' marked complete'+(prefs.area?' in '+prefs.area:' across all areas')));
        if(undoState){var undo=node('button',null,'Undo last change');undo.onclick=function(){state=JSON.parse(undoState);undoState=null;save();render();};$('task-summary').appendChild(undo);}
        var located=prefs.order!=='wiki'&&scope.some(function(t){return !!t.location;});
        if(located&&selected.length===1)$('task-summary').appendChild(tierCompleteButton(selected[0]));
        var tiers=$('task-tiers');tiers.replaceChildren();
        var available=[''];catalogue.groups.forEach(function(g){if((!prefs.area||g.area===prefs.area)&&available.indexOf(g.tier)<0)available.push(g.tier);});
        available.sort(function(a,b){return ['','Beginner','Easy','Medium','Hard','Elite'].indexOf(a)-['','Beginner','Easy','Medium','Hard','Elite'].indexOf(b);});
        available.forEach(function(tier){var b=node('button',prefs.tier===tier?'active':'',tier||'All tiers');b.setAttribute('aria-pressed',String(prefs.tier===tier));b.onclick=function(){prefs.tier=tier;savePrefs();render();};tiers.appendChild(b);});
        if(!prefs.area&&!query&&!prefs.tier){
            var areas=[];catalogue.groups.forEach(function(g){if(areas.indexOf(g.area)<0)areas.push(g.area);});
            areas.forEach(function(area){var tasks=total.filter(function(t){return byPage[t.page].area===area;}),done=count(tasks);if(prefs.hide&&done===tasks.length)return;
                var b=node('button','task-area-card');b.append(node('strong',null,area),node('span',null,done+' / '+tasks.length+' complete'));
                var progress=node('progress');progress.max=tasks.length;progress.value=done;progress.setAttribute('aria-label',area+' progress');b.appendChild(progress);
                b.onclick=function(){prefs.area=area;prefs.tier='';$('task-area').value=area;savePrefs();render();};list.appendChild(b);
            });
            if(!list.childElementCount)list.appendChild(node('p','task-empty','All areas marked complete. Untick Hide completed to review them.'));
            return;
        }
        var shown=0,displayGroups=selected;
        if(located){
            var clusters={};displayGroups=[];
            selected.forEach(function(g,gi){g.tasks.forEach(function(t){
                var key=t.location?'location:'+t.location.area+':'+t.location.id:g.page;
                if(!clusters[key]){clusters[key]={area:g.area,tier:g.tier,page:t.location?t.location.page:g.page,location:t.location||null,rank:t.location?t.location.order:1000+gi,tasks:[]};displayGroups.push(clusters[key]);}
                clusters[key].tasks.push(t);
            });});
            displayGroups.sort(function(a,b){return a.area.localeCompare(b.area)||a.rank-b.rank;});
        }
        if(prefs.order!=='wiki')list.appendChild(node('p','task-route-note',located?'Nearby stops are grouped across tiers. Gather your items first; requirements still apply.':'Location grouping currently covers Lumbridge. This area uses wiki order.'));
        displayGroups.forEach(function(g){
            var tasks=g.tasks.filter(function(t){return (!prefs.hide||!state.done[t.page])&&(!query||[t.name,t.description,t.requirements,t.notes,state.notes[t.page]||'',g.area,g.tier].join(' ').toLowerCase().indexOf(query)!==-1);});
            if(!tasks.length)return;
            var group=node('section','task-group'),header=node('div','task-group-header');
            header.appendChild(node('h2',null,g.location?g.location.name:g.area+' · '+g.tier));header.appendChild(node('span',null,count(g.tasks)+' / '+g.tasks.length));group.appendChild(header);
            if(g.location)group.appendChild(node('p','task-location-intro',g.location.where));
            var tools=node('div','task-actions');tools.appendChild(link(g.page,g.location?'Location guide':'Tier guide & rewards'));
            if(!g.location)tools.appendChild(tierCompleteButton(g));group.appendChild(tools);
            tasks.forEach(function(t){shown++;var card=node('article','task-card'+(state.done[t.page]?' task-done':''));card.dataset.task=t.page;
                var label=node('label','task-title'),check=node('input');check.type='checkbox';check.checked=state.done[t.page]===true;check.setAttribute('aria-label','Complete '+t.name);check.onchange=function(){mark(t,check.checked);};
                label.append(check,node('strong',null,t.name));card.append(label,node('p','task-description',t.description));
                if(g.location)card.appendChild(node('span','task-tier-chip',byPage[t.page].tier));
                if(t.location&&!g.location)card.appendChild(node('p','task-where','Location: '+t.location.name+'. '+t.location.where));
                (t.npcs||[]).forEach(function(npc){var where=node('p','task-where');where.append(infoButton(npc.page,npc.name),document.createTextNode(' — '+npc.where));card.appendChild(where);});
                var requirements=requirementStatus(t,player),badge=node('p','task-requirements task-requirements-'+requirements.kind,requirements.text);badge.title=requirements.lines.join('\n');card.appendChild(badge);
                var details=node('details','task-details');details.appendChild(node('summary',null,'Requirements, notes & guide'));
                details.appendChild(node('h3',null,'Requirements'));if(requirements.lines.length)details.appendChild(node('p','task-copy',requirements.lines.join('\n')));details.appendChild(node('p','task-copy',t.requirements||'See the wiki guide.'));
                if(t.notes){details.appendChild(node('h3',null,'How to complete'));details.appendChild(node('p','task-copy',t.notes));}
                details.appendChild(link(t.page,'Open full task guide'));
                if(t.references&&t.references.length){details.appendChild(node('h3',null,'People, places & items'));var refs=node('div','task-reference-links');t.references.forEach(function(ref){refs.appendChild(infoButton(ref));});details.appendChild(refs);}
                var noteLabel=node('label','task-note-label','Your notes'),note=node('textarea');note.rows=2;note.maxLength=2000;note.value=state.notes[t.page]||'';note.placeholder='Items to bring, route, or a reminder…';note.setAttribute('aria-label','Notes for '+t.name);note.oninput=function(){state.notes[t.page]=note.value;save();};noteLabel.appendChild(note);details.appendChild(noteLabel);card.appendChild(details);group.appendChild(card);
            });list.appendChild(group);
        });
        if(!shown)list.appendChild(node('p','task-empty',query?'No matching tasks in these filters. Choose All areas / All tiers to widen the search.':'No uncompleted tasks in these filters. Untick Hide completed to review them.'));
    }
    function loadCatalogue() {
        if(catalogue){render();return;}if(loading)return;loading=true;$('task-list').textContent='Loading area tasks…';
        var base=location.protocol==='file:'?'https://mcgowanandrew1993.github.io/rs3-quest-helper-assist-fix/':location.href;
        fetch(new URL('area-tasks-data.json?v=4.13',base).href).then(function(r){if(!r.ok)throw Error('Could not load tasks ('+r.status+').');return r.json();}).then(function(data){
            if(!data.groups||!data.groups.length)throw Error('Task catalogue is empty.');catalogue=data;var areas=[];
            catalogue.groups.forEach(function(g){if(areas.indexOf(g.area)<0)areas.push(g.area);g.tasks.forEach(function(t){byPage[t.page]={area:g.area,tier:g.tier};});});
            var migrated=false;
            Object.keys(catalogue.replacements||{}).forEach(function(old){
                var page=currentTaskPage(old);if(!byPage[page])return;
                if(state.done[old]===true && !state.done[page]){state.done[page]=true;migrated=true;}
                if(state.notes[old] && !state.notes[page]){state.notes[page]=state.notes[old];migrated=true;}
                if(Object.prototype.hasOwnProperty.call(state.done,old)){delete state.done[old];migrated=true;}
                if(Object.prototype.hasOwnProperty.call(state.notes,old)){delete state.notes[old];migrated=true;}
            });
            if(migrated)save();
            areas.forEach(function(area){var option=node('option',null,area);option.value=area;$('task-area').appendChild(option);});
            if(areas.indexOf(prefs.area)<0)prefs.area='';if(!catalogue.groups.some(function(g){return (!prefs.area||g.area===prefs.area)&&g.tier===prefs.tier;}))prefs.tier='';
            $('task-area').value=prefs.area;render();watchChat(false);
        }).catch(function(error){$('task-list').replaceChildren(node('p','task-empty',error.message));var retry=node('button',null,'Try again');retry.onclick=loadCatalogue;$('task-list').appendChild(retry);}).finally(function(){loading=false;});
    }
    $('tab-tasks').onclick=function(){window.dispatchEvent(new Event('rs3qh:open-tasks'));loadCatalogue();watchChat(false);};
    $('task-watch-chat').checked=prefs.watchChat!==false;
    $('task-watch-chat').onchange=function(){prefs.watchChat=this.checked;savePrefs();watchChat(false);};
    $('task-chat-side').value=prefs.chatSide==='right'?'right':'left';
    $('task-chat-side').onchange=function(){prefs.chatSide=this.value;savePrefs();if(chatReader)chatReader.lastHash=null;watchChat(false);};
    $('task-chat-scan').onclick=function(){watchChat(true);};
    setInterval(function(){watchChat(false);},2500);
    $('task-search').oninput=render;
    $('task-order').value=prefs.order==='wiki'?'wiki':'location';
    $('task-order').onchange=function(){prefs.order=this.value;savePrefs();render();};
    $('task-area').onchange=function(){prefs.area=this.value;prefs.tier='';savePrefs();render();};
    $('task-hide-done').checked=!!prefs.hide;$('task-hide-done').onchange=function(){prefs.hide=this.checked;savePrefs();render();};
    $('task-export').onclick=function(){if(!catalogue)return;var field=$('task-backup-code');field.value=exportCode();field.focus();field.select();var copied=false;try{copied=document.execCommand('copy');}catch(_){}message(copied?'Task backup copied. Save it somewhere safe.':'Task backup ready. Copy the code and save it somewhere safe.');};
    $('task-import').onclick=function(){if(!catalogue)return;try{var data=decode($('task-backup-code').value),added=0;change(function(){Object.keys(data.done).forEach(function(k){if(!state.done[k]){state.done[k]=true;added++;}});Object.keys(data.notes).forEach(function(k){if(!state.notes[k])state.notes[k]=data.notes[k];});});$('task-backup-code').value='';message('Imported '+added+' additional completed tasks. Existing completion and notes were kept.');}catch(error){message(error.message);}};
    window.AreaTaskTracker={decode:decode,exportCode:exportCode,normalise:norm,requirementStatus:requirementStatus,markChatCompletions:markChatCompletions};
})();
