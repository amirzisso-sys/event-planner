import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = initializeFirestore(fbApp, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});

const LIK = {high:'סבירות גבוהה', mid:'סבירות בינונית', low:'סבירות נמוכה'};
const LIKCLS = {high:'hi', mid:'mid', low:'lo'};
const INC = {vat:'המחיר כולל מע״מ', light:'תאורה', sound:'הגברה', dj:'דיג׳יי / מוזיקה', staff:'בר עובדים (ברמנים)', alc:'בר אלכוהול', waiters:'מלצרות', chuppah:'חופה', design:'עיצוב ופרחים', cake:'עוגה / קינוחים', welcome:'קבלת פנים', security:'אבטחה', parking:'חניה', bridal:'חדר כלה / חתן', ac:'מיזוג'};
const COSTCAT = {venue:'🏛️ אולם', photo:'📷 צלם / וידאו', dj:'🎧 דיג׳יי / מוזיקה', food:'🍽️ קייטרינג / אוכל', bar:'🍸 בר', light:'💡 תאורה והגברה', dress:'👗 שמלה / חליפה', design:'💐 עיצוב ופרחים', invites:'✉️ הזמנות', rabbi:'🕍 רב / חופה', beauty:'💄 איפור ושיער', other:'📦 אחר'};
const REMIND = {d0:'ביום עצמו',d1:'יום לפני',d3:'3 ימים לפני',d7:'שבוע לפני',n:'ללא תזכורת'};
const LEAD = {d0:0,d1:1,d3:3,d7:7,n:null};
const SCHEMA = {
  guests:{one:'מוזמן', fields:[
    {k:'name',l:'שם',t:'text',req:1},
    {k:'count',l:'מספר אנשים (איתו/איתה)',t:'number',def:1},
    {k:'likelihood',l:'סבירות הגעה',t:'select',o:LIK,def:'high'},
    {k:'side',l:'צד',t:'select',o:{a:'צד שלי',b:'צד שלה',c:'משותף'},def:'a'},
    {k:'group',l:'קבוצה (תיקייה) — בחרו או הקלידו חדשה',t:'group'},
    {k:'phone',l:'טלפון',t:'tel'},
    {k:'notes',l:'הערות',t:'textarea'}]},
  costs:{one:'הוצאה', fields:[
    {k:'name',l:'סעיף (צלם, DJ, שמלה…)',t:'text',req:1},
    {k:'cat',l:'קטגוריה',t:'select',o:COSTCAT,def:'other'},
    {k:'estimate',l:'הערכה / הצעת מחיר ₪',t:'number'},
    {k:'actual',l:'מחיר סגור ₪',t:'number'},
    {k:'paid',l:'שולם עד כה ₪',t:'number'},
    {k:'status',l:'סטטוס',t:'select',o:{think:'בבדיקה',closed:'סגור',done:'שולם במלואו'},def:'think'},
    {k:'due',l:'תאריך תשלום הבא',t:'date'},
    {k:'notes',l:'הערות',t:'textarea'}]},
  venues:{one:'גן אירועים', fields:[
    {k:'name',l:'שם האולם / הגן',t:'text',req:1},
    {k:'place',l:'מיקום',t:'text'},
    {k:'status',l:'סטטוס',t:'select',o:{think:'בבדיקה',talk:'במו״מ',closed:'סגרנו',out:'נפסל'},def:'think'},
    {k:'plate',l:'מחיר למנה ₪',t:'number'},
    {k:'includes',l:'מה כלול במחיר?',t:'multi',o:INC},
    {k:'extraItems',l:'תוספות בתשלום שלא כלולות במחיר (שם + סכום ₪). הסכום נכנס לעלות האולם',t:'items'},
    {k:'extras',l:'הערות על מה שלא כלול (טקסט חופשי)',t:'textarea'},
    {k:'cap',l:'קיבולת (אורחים)',t:'number'},
    {k:'minGuests',l:'מינימום מנות',t:'number'},
    {k:'dates',l:'תאריכים פנויים / רלוונטיים',t:'text'},
    {k:'contact',l:'איש קשר וטלפון',t:'text'},
    {k:'pros',l:'יתרונות',t:'textarea'},
    {k:'cons',l:'חסרונות',t:'textarea'},
    {k:'notes',l:'הערות כלליות',t:'textarea'}]},
  tasks:{one:'משימה', fields:[
    {k:'title',l:'מה צריך לעשות?',t:'text',req:1},
    {k:'who',l:'אחראי',t:'select',o:{a:'אני',b:'היא',c:'שנינו'},def:'c'},
    {k:'prio',l:'דחיפות',t:'select',o:{hi:'דחוף',mid:'רגיל',lo:'כשיהיה זמן'},def:'mid'},
    {k:'due',l:'עד תאריך',t:'date'},
    {k:'remind',l:'תזכורת',t:'select',o:REMIND,def:'d1'},
    {k:'done',l:'בוצע',t:'check'},
    {k:'notes',l:'הערות',t:'textarea'}]},
  dates:{one:'תאריך', fields:[
    {k:'title',l:'מה קורה? (סיור באולם, מקדמה, טעימות…)',t:'text',req:1},
    {k:'date',l:'תאריך',t:'date',req:1},
    {k:'time',l:'שעה (לא חובה)',t:'time'},
    {k:'remind',l:'תזכורת',t:'select',o:REMIND,def:'d1'},
    {k:'done',l:'בוצע',t:'check'},
    {k:'notes',l:'הערות',t:'textarea'}]}
};
SCHEMA.groups = {one:'תיקייה', fields:[{k:'name',l:'שם התיקייה',t:'text',req:1}]};
const TABS = [['guests','🧑‍🤝‍🧑','מוזמנים'],['costs','💰','עלויות'],['venues','🏛️','אולמות'],['tasks','✅','משימות'],['dates','📅','תאריכים']];

const data = {guests:[],costs:[],venues:[],tasks:[],dates:[],groups:[]};
const ui = {tab:'guests', filter:'all', tfilter:'open', db:null, ready:{}, gview:'groups', gopen:{}, selMode:false, sel:new Set()};
const $ = s => document.querySelector(s);
function h(tag, props, ...kids){
  const e = document.createElement(tag);
  for (const [k,v] of Object.entries(props||{})){
    if (k==='class') e.className=v; else if (k.startsWith('on')) e.addEventListener(k.slice(2),v); else if (v!==undefined && v!==null && v!==false) e.setAttribute(k,v===true?'':v);
  }
  for (const c of kids.flat(Infinity)) if (c!==null && c!==undefined && c!==false) e.append(c.nodeType?c:document.createTextNode(String(c)));
  return e;
}
const nf = n => (Number(n)||0).toLocaleString('he-IL');
const money = n => '₪' + nf(n);
function toRows(snap){
  const out=[]; const push=d=>{ const v = typeof d.data==='function'?d.data():d; out.push(Object.assign({}, v, {id: d.id ?? v.id})); };
  if (Array.isArray(snap)) snap.forEach(push); else if (snap && snap.docs) snap.docs.forEach(push); else if (snap && snap.forEach) snap.forEach(push);
  return out;
}
const newId = () => Date.now().toString(36)+Math.random().toString(36).slice(2,6);

async function save(col, obj){ await setDoc(doc(db, col, obj.id), obj); }
async function remove(col, id){ await deleteDoc(doc(db, col, id)); }
function toast(t){ $('#status').textContent = t; }
function noteEl(kind, icon, title, text){
  if (!text || !String(text).trim()) return null;
  return h('div',{class:'note '+kind}, h('span',{class:'ico'},icon), h('div',{}, h('b',{},title), String(text).trim()));
}
const sumItems = a => (Array.isArray(a)?a:[]).reduce((t,r)=>t+(Number(r.a)||0),0);
const itemsText = a => (Array.isArray(a)?a:[]).filter(r=>r.n||r.a).map(r=>'• '+(r.n||'תוספת')+' — '+money(r.a)).join('\n');
function venueNote(p,pl,items){
  const list = (Array.isArray(items)?items:[]).filter(r=>r.n||r.a), ex = sumItems(list);
  return 'מחושב: '+nf(p)+' מנות × '+money(pl)+(ex?' + תוספות '+money(ex)+' ('+list.map(r=>(r.n||'תוספת')+' '+money(r.a)).join(', ')+')':'');
}
async function syncVenueCost(v){
  const cost = data.costs.find(c=>c.id==='venue-main' && c.venueId===v.id);
  const p = Number(v.portions)||0; if(!cost || !p) return;
  const pl = Number(v.plate)||0;
  await save('costs', Object.assign({}, cost, {estimate:p*pl+sumItems(v.extraItems), name:'אולם: '+v.name, notes:venueNote(p,pl,v.extraItems)}));
}
function extrasBanner(x){
  const ex = sumItems(x.extraItems);
  const parts = [itemsText(x.extraItems), ex?'סה״כ תוספות: '+money(ex):'', (x.extras||'').trim()].filter(Boolean).join('\n');
  return noteEl('warn2','💸','לא כלול / תוספות בתשלום',parts);
}

function extrasQuick(x){
  const items = (Array.isArray(x.extraItems)?x.extraItems:[]).map(r=>({n:r.n||'',a:r.a}));
  const stop = e => e.stopPropagation();
  const persist = async list => {
    const nv = Object.assign({}, x, {extraItems:list});
    try{ await save('venues', nv); if (nv.chosen) await syncVenueCost(nv); }catch(e){ toast('שמירה נכשלה: '+(e.message||e)); }
  };
  const rows = items.map((r,i)=>{
    const ai = h('input',{type:'number',inputmode:'decimal',class:'qa',value:r.a??''});
    ai.addEventListener('click',stop);
    ai.addEventListener('change',()=>{ const l = items.map(q=>({n:q.n,a:q.a})); l[i].a = Number(ai.value)||0; persist(l); });
    const del = h('button',{type:'button',class:'chip',onclick:e=>{ stop(e); if(!del.dataset.sure){ del.dataset.sure=1; del.textContent='בטוח?'; return; } persist(items.filter((_,j)=>j!==i)); }},'✕');
    return h('div',{class:'qrow'}, h('span',{class:'qn'}, r.n||'תוספת'), ai, h('span',{class:'qs'},'₪'), del);
  });
  const nn = h('input',{type:'text',class:'qn2',placeholder:'תוספת חדשה'});
  const na = h('input',{type:'number',inputmode:'decimal',class:'qa',placeholder:'₪'});
  [nn,na].forEach(i=>i.addEventListener('click',stop));
  const addBtn = h('button',{type:'button',class:'chip pri',onclick:e=>{ stop(e); if(!nn.value.trim() && !Number(na.value)) return; persist(items.concat([{n:nn.value.trim(), a:Number(na.value)||0}])); }},'➕');
  const ex = sumItems(items);
  return h('div',{class:'note warn2',onclick:stop},
    h('span',{class:'ico'},'💸'),
    h('div',{class:'qwrap'},
      h('b',{},'תוספות בתשלום (לחצו על סכום כדי לשנות)'),
      ...rows,
      h('div',{class:'qrow'}, nn, na, addBtn),
      ex ? h('div',{class:'qtot'},'סה״כ תוספות: '+money(ex)) : null,
      (x.extras||'').trim() ? h('div',{class:'qfree'}, (x.extras||'').trim()) : null));
}

// ---- reminders ----
const todayStr = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
function dueItems(){
  const today = new Date(); today.setHours(0,0,0,0); const out = [];
  const add = (col, x, ds) => {
    if (x.done || !ds) return;
    const lead = x.remind===undefined || x.remind===null || x.remind==='' ? 1 : LEAD[x.remind];
    if (lead===null || lead===undefined) return;
    const diff = Math.round((new Date(ds+'T00:00:00') - today)/864e5);
    if (diff > lead) return;
    if (col==='dates' && diff < -2) return;
    out.push({col, x, diff, ds});
  };
  data.tasks.forEach(x=>add('tasks',x,x.due));
  data.dates.forEach(x=>add('dates',x,x.date));
  return out.sort((a,b)=>a.diff-b.diff);
}
const whenText = d => d===0?'היום':d===1?'מחר':d>1?'בעוד '+d+' ימים':d===-1?'אתמול':'באיחור של '+(-d)+' ימים';
function remindBanner(root){
  const items = dueItems();
  const canNotify = typeof Notification!=='undefined';
  const lines = items.slice(0,8).map(it=>h('div',{class:'rl',onclick:()=>{ ui.tab=it.col; render(); }},
    '• '+(it.col==='dates'?'📅 ':'✅ ')+it.x.title+' — '+whenText(it.diff)+(it.x.time?' ב־'+it.x.time:'')));
  const ask = canNotify && Notification.permission==='default' ? h('button',{class:'chip pri',onclick:async()=>{ try{ await Notification.requestPermission(); }catch(e){} render(); }},'🔔 הפעלת התראות בטלפון') : null;
  if (!items.length && !ask) return;
  root.append(h('div',{class:'note warn2 remind'}, h('span',{class:'ico'},'🔔'),
    h('div',{class:'qwrap'}, h('b',{}, items.length?'תזכורות ('+items.length+')':'התראות'), ...lines, items.length>8?h('div',{class:'meta'},'ועוד '+(items.length-8)+'…'):null, ask)));
}
const NOTIFIED = new Set();
function fireNotifications(){
  const items = dueItems();
  try{ if (navigator.setAppBadge){ items.length ? navigator.setAppBadge(items.length) : navigator.clearAppBadge(); } }catch(e){}
  if (typeof Notification==='undefined' || Notification.permission!=='granted') return;
  const day = todayStr();
  items.forEach(it=>{
    const key = 'ntf-'+it.col+'-'+it.x.id+'-'+day;
    if (NOTIFIED.has(key)) return; NOTIFIED.add(key);
    try{ if (localStorage.getItem(key)) return; localStorage.setItem(key,'1'); }catch(e){}
    const opts = {body: whenText(it.diff)+(it.x.time?' ב־'+it.x.time:''), tag:key, icon:'icon-192.png', dir:'rtl', lang:'he'};
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(r=>r.showNotification(it.x.title, opts)).catch(()=>{ try{ new Notification(it.x.title, opts); }catch(e){} });
    else { try{ new Notification(it.x.title, opts); }catch(e){} }
  });
}
function addToCalendar(x, ds){
  const esc = t => String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
  const d = ds.replace(/-/g,''); const lead = x.remind===undefined||x.remind===''||x.remind===null ? 1 : LEAD[x.remind];
  const L = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//wedding//he//EN','BEGIN:VEVENT','UID:'+(x.id||Date.now())+'@wedding','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'];
  if (x.time){
    const [hh,mm] = x.time.split(':'); const st = d+'T'+hh+mm+'00';
    const e = new Date(2000,0,1,Number(hh)+1,Number(mm)); const en = d+'T'+String(e.getHours()).padStart(2,'0')+mm+'00';
    L.push('DTSTART:'+st,'DTEND:'+en);
  } else {
    const nx = new Date(ds+'T00:00:00'); nx.setDate(nx.getDate()+1);
    L.push('DTSTART;VALUE=DATE:'+d,'DTEND;VALUE=DATE:'+nx.getFullYear()+String(nx.getMonth()+1).padStart(2,'0')+String(nx.getDate()).padStart(2,'0'));
  }
  L.push('SUMMARY:'+esc(x.title));
  if (x.notes) L.push('DESCRIPTION:'+esc(x.notes));
  if (lead!==null && lead!==undefined){
    const trig = x.time ? (lead? '-P'+lead+'D' : '-PT1H') : (lead? '-PT'+(lead*24-9)+'H' : 'PT9H');
    L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(x.title),'TRIGGER:'+trig,'END:VALARM');
  }
  L.push('END:VEVENT','END:VCALENDAR');
  const blob = new Blob([L.join('\r\n')],{type:'text/calendar'});
  const a = h('a',{href:URL.createObjectURL(blob), download:'event.ics'});
  document.body.append(a); a.click(); setTimeout(()=>a.remove(),500);
}
function guestStats(){
  const g = data.guests, n = x => Number(x.count)||1;
  const sum = k => g.filter(x=>x.likelihood===k).reduce((a,x)=>a+n(x),0);
  return {total: g.reduce((a,x)=>a+n(x),0), high: sum('high'), mid: sum('mid'), low: sum('low'), expected: sum('high')+Math.round(sum('mid')*0.6)};
}

/* ---------- form modal ---------- */
function openForm(col, item, preset){
  const sc = SCHEMA[col]; const isNew = !item;
  const obj = Object.assign({}, item || {id:newId()});
  if (isNew) sc.fields.forEach(f => { if (f.def!==undefined) obj[f.k]=f.def; });
  if (isNew && preset) Object.assign(obj, preset);
  const inputs = {};
  const body = sc.fields.map(f=>{
    let el;
    if (f.t==='select'){ el = h('select',{}, Object.entries(f.o).map(([v,l])=>h('option',{value:v},l))); el.value = obj[f.k] ?? Object.keys(f.o)[0]; }
    else if (f.t==='textarea'){ el = h('textarea',{rows:3}); el.value = obj[f.k] ?? ''; }
    else if (f.t==='check'){ el = h('input',{type:'checkbox'}); el.checked = !!obj[f.k]; }
    else if (f.t==='multi'){ const cur = Array.isArray(obj[f.k]) ? obj[f.k] : [];
      el = h('div',{class:'opts'}, Object.entries(f.o).map(([v,l])=>{ const cb = h('input',{type:'checkbox',value:v}); cb.checked = cur.includes(v); return h('label',{}, cb, l); })); }
    else if (f.t==='items'){
      const rows = (Array.isArray(obj[f.k])?obj[f.k]:[]).map(r=>({n:r.n||'',a:r.a??''}));
      el = h('div',{class:'items'});
      const totalEl = h('div',{class:'itot'});
      const upd = ()=>{ totalEl.textContent = 'סה״כ תוספות: '+money(sumItems(rows)); };
      const draw = ()=>{
        el.replaceChildren(
          ...rows.map((r,i)=>{
            const ni = h('input',{type:'text',placeholder:'מה (למשל: הגברה)',value:r.n}); ni.addEventListener('input',()=>{ r.n = ni.value; });
            const ai = h('input',{type:'number',inputmode:'decimal',placeholder:'₪',value:r.a}); ai.addEventListener('input',()=>{ r.a = ai.value; upd(); });
            return h('div',{class:'irow'}, ni, ai, h('button',{type:'button',class:'chip',onclick:()=>{ rows.splice(i,1); draw(); }},'✕'));
          }),
          h('button',{type:'button',class:'chip pri',onclick:()=>{ rows.push({n:'',a:''}); draw(); }},'➕ הוספת תוספת'),
          totalEl);
        upd();
      };
      draw();
      el.getValue = () => rows.filter(r=>String(r.n).trim()||Number(r.a)).map(r=>({n:String(r.n).trim(), a:Number(r.a)||0}));
    }
    else if (f.t==='group'){ syncGroupList(); el = h('input',{type:'text',list:'grp-list',placeholder:'למשל: משפחה של אבא'}); el.value = obj[f.k] ?? ''; }
    else { el = h('input',{type:f.t, inputmode:f.t==='number'?'decimal':undefined}); el.value = obj[f.k] ?? ''; }
    inputs[f.k]=el;
    return [h('label',{},f.l), el];
  });
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'},
      h('h2',{}, (isNew?'הוספת ':'עריכת ')+sc.one), body,
      h('div',{class:'btns'},
        h('button',{class:'save',onclick:async()=>{
          for (const f of sc.fields){
            const el=inputs[f.k]; let v = f.t==='check'?el.checked : f.t==='multi' ? [...el.querySelectorAll('input:checked')].map(i=>i.value) : f.t==='items' ? el.getValue() : el.value;
            if (f.t==='number') v = v===''?null:Number(v);
            if (f.t==='group') v = String(v||'').trim();
            obj[f.k]=v;
            if (f.req && !v){ el.focus(); return; }
          }
          close(); try{ await save(col,obj); if (col==='venues' && obj.chosen) await syncVenueCost(obj); }catch(e){ toast('שמירה נכשלה: '+(e.message||e)); }
        }},'שמירה'),
        h('button',{class:'cancel',onclick:close},'ביטול'),
        isNew?null:h('button',{class:'del',onclick:async()=>{
          if (!m.dataset.sure){ m.dataset.sure=1; event.target.textContent='בטוח? לחצו שוב'; return; }
          close(); try{ await remove(col,obj.id);}catch(e){ toast('מחיקה נכשלה'); }
        }},'מחיקה'))));
  document.body.append(m);
}

/* ---------- views ---------- */
const GROUP_SUGGEST = [];
const gname = x => (x.group||'').trim();
function groupNames(){ const set = new Set(); data.guests.forEach(x=>{ if(gname(x)) set.add(gname(x)); }); data.groups.forEach(x=>{ if((x.name||'').trim()) set.add(x.name.trim()); }); return [...set].sort((a,b)=>a.localeCompare(b,'he')); }
function syncGroupList(){
  let dl = document.getElementById('grp-list'); if(!dl){ dl = h('datalist',{id:'grp-list'}); document.body.append(dl); }
  const names = groupNames(); dl.replaceChildren(...names.concat(GROUP_SUGGEST.filter(n=>!names.includes(n))).map(n=>h('option',{value:n})));
}
function askGroup(title, initial, okLabel, cb){
  syncGroupList();
  const inp = h('input',{type:'text',list:'grp-list',placeholder:'שם הקבוצה'}); inp.value = initial||'';
  const names = groupNames(); const all = names.concat(GROUP_SUGGEST.filter(n=>!names.includes(n)));
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'}, h('h2',{},title), h('label',{},'שם הקבוצה'), inp,
      h('div',{class:'chips wrap'}, all.map(n=>h('button',{type:'button',class:'chip',onclick:()=>{ inp.value=n; }},n))),
      h('div',{class:'btns'},
        h('button',{class:'save',onclick:async()=>{ const v = inp.value.trim(); if(!v){ inp.focus(); return; } close(); try{ await cb(v); }catch(e){ toast('שמירה נכשלה: '+(e.message||e)); } }},okLabel),
        h('button',{class:'cancel',onclick:close},'ביטול'))));
  document.body.append(m);
}
function guestRow(x, showGroup){
  const c = Number(x.count)||1, sel = ui.sel.has(x.id);
  const sides = {a:'צד שלי',b:'צד שלה',c:'משותף'};
  return h('div',{class:'row'+(ui.selMode&&sel?' sel':''),onclick:()=>{ if(ui.selMode){ sel?ui.sel.delete(x.id):ui.sel.add(x.id); render(); } else openForm('guests',x); }},
    h('div',{class:'top'},h('span',{class:'name'},(ui.selMode?(sel?'☑ ':'☐ '):'')+x.name+(c>1?' (+'+(c-1)+')':'')),h('span',{class:'tag '+(LIKCLS[x.likelihood]||'gray')},LIK[x.likelihood]||'—')),
    h('div',{class:'meta'},[sides[x.side],showGroup?gname(x):null,x.phone].filter(Boolean).join(' · ')), noteEl('info','📝','הערות',x.notes));
}
function renderGuests(root){
  const g = data.guests;
  const cnt = x => Number(x.count)||1;
  const sum = k => g.filter(x=>x.likelihood===k).reduce((a,x)=>a+cnt(x),0);
  const total = g.reduce((a,x)=>a+cnt(x),0);
  root.append(h('div',{class:'stats'},
    h('div',{class:'stat'},h('b',{},nf(total)),h('span',{},'סה״כ מוזמנים')),
    ['high','mid','low'].map(k=>h('div',{class:'stat'},h('b',{style:'color:var(--'+LIKCLS[k]+')'},nf(sum(k))),h('span',{},LIK[k]))),
    h('div',{class:'stat'},h('b',{},nf(sum('high')+Math.round(sum('mid')*0.6))),h('span',{},'הערכת הגעה (גבוהה + 60% בינונית)'))));
  root.append(h('div',{class:'chips'},
    [['all','הכול'],['high','גבוהה'],['mid','בינונית'],['low','נמוכה']].map(([k,l])=>h('button',{class:'chip'+(ui.filter===k?' on':''),onclick:()=>{ui.filter=k;render();}},l))));
  root.append(h('div',{class:'chips'},
    h('button',{class:'chip'+(ui.gview==='groups'?' on':''),onclick:()=>{ui.gview='groups';render();}},'📁 לפי קבוצות'),
    h('button',{class:'chip'+(ui.gview==='list'?' on':''),onclick:()=>{ui.gview='list';render();}},'📋 רשימה אחת'),
    h('button',{class:'chip'+(ui.selMode?' on':''),onclick:()=>{ui.selMode=!ui.selMode; ui.sel=new Set(); render();}},ui.selMode?'✖ יציאה מבחירה':'☑ בחירה והעברה')));
  if (ui.gview==='groups') root.append(h('div',{class:'chips'}, h('button',{class:'chip pri',onclick:()=>askGroup('תיקייה חדשה','','יצירת תיקייה',async v=>{
    if(!groupNames().includes(v)) await save('groups',{id:newId(),name:v});
    ui.gopen[v]=true; toast('התיקייה נוצרה ✓');
  })},'➕ תיקייה חדשה')));
  const list = g.filter(x=>ui.filter==='all'||x.likelihood===ui.filter).sort((a,b)=>String(a.name).localeCompare(String(b.name),'he'));
  if(!list.length && !(ui.gview==='groups' && ui.filter==='all' && groupNames().length)) root.append(h('div',{class:'empty'},'עוד אין מוזמנים כאן. לחצו על + להוספה'));
  if (ui.gview==='list'){
    list.forEach(x=>root.append(guestRow(x,true)));
  } else {
    const by = new Map(); list.forEach(x=>{ const k = gname(x); if(!by.has(k)) by.set(k,[]); by.get(k).push(x); });
    if (ui.filter==='all') groupNames().forEach(n=>{ if(!by.has(n)) by.set(n,[]); });
    const keys = [...by.keys()].sort((a,b)=> a===''?1 : b===''?-1 : a.localeCompare(b,'he'));
    keys.forEach(k=>{
      const arr = by.get(k), title = k||'ללא קבוצה', open = !!ui.gopen[title];
      const people = arr.reduce((a,x)=>a+cnt(x),0);
      const dots = ['high','mid','low'].map(l=>{ const n = arr.filter(x=>x.likelihood===l).reduce((a,x)=>a+cnt(x),0); return n?h('span',{class:'gd'},h('i',{class:LIKCLS[l]}),nf(n)):null; });
      const box = h('div',{class:'folder'+(open?' open':'')},
        h('div',{class:'fhead',onclick:()=>{ ui.gopen[title]=!open; render(); }},
          h('span',{class:'arrow'},open?'▾':'◂'), h('span',{class:'fname'},'📁 '+title), h('span',{class:'fcount'},nf(people)+' אנשים'), h('span',{class:'gds'},dots)));
      if (open){
        const acts = h('div',{class:'facts'},
          k?h('button',{class:'chip',onclick:()=>askGroup('שינוי שם הקבוצה "'+k+'"',k,'שמירה',async v=>{
            if(v===k) return;
            const exists = groupNames().includes(v);
            const docs = data.groups.filter(g=>(g.name||'').trim()===k);
            await Promise.all(data.guests.filter(x=>gname(x)===k).map(x=>save('guests',Object.assign({},x,{group:v}))));
            if (exists) await Promise.all(docs.map(g=>remove('groups',g.id)));
            else await Promise.all(docs.map(g=>save('groups',Object.assign({},g,{name:v}))));
            ui.gopen[v]=true; delete ui.gopen[title]; toast('שם הקבוצה עודכן ✓');
          })},'✏️ שינוי שם'):null,
          h('button',{class:'chip',onclick:()=>openForm('guests',null,k?{group:k}:{})},'➕ הוספה לקבוצה'),
          k?h('button',{class:'chip',onclick:e=>{ const b=e.currentTarget; if(!b.dataset.sure){ b.dataset.sure=1; b.textContent=arr.length?'בטוח? '+arr.length+' רשומות יעברו ל״ללא קבוצה״':'בטוח? לחצו שוב'; return; }
            (async()=>{ try{ await Promise.all(data.guests.filter(x=>gname(x)===k).map(x=>save('guests',Object.assign({},x,{group:''})))); await Promise.all(data.groups.filter(g=>(g.name||'').trim()===k).map(g=>remove('groups',g.id))); delete ui.gopen[title]; toast('התיקייה נמחקה'); }catch(err){ toast('מחיקה נכשלה'); } })(); }},'🗑️ מחיקת תיקייה'):null,
          ui.selMode?h('button',{class:'chip',onclick:()=>{ const all = arr.every(x=>ui.sel.has(x.id)); arr.forEach(x=>all?ui.sel.delete(x.id):ui.sel.add(x.id)); render(); }},'☑ בחירת כל הקבוצה'):null);
        box.append(acts, ...(arr.length?arr.map(x=>guestRow(x,false)):[h('div',{class:'empty',style:'padding:10px'},'התיקייה ריקה. אפשר להוסיף מוזמן, או להעביר אליה דרך ״בחירה והעברה״')]));
      }
      root.append(box);
    });
  }
  if (ui.selMode){
    root.append(h('div',{style:'height:70px'}));
    root.append(h('div',{class:'selbar'},
      h('span',{},'נבחרו '+ui.sel.size),
      h('button',{class:'chip pri',onclick:()=>{
        if(!ui.sel.size){ toast('לא נבחרו מוזמנים'); return; }
        askGroup('העברת '+ui.sel.size+' מוזמנים לקבוצה','','העברה',async v=>{
          const ids = [...ui.sel];
          await Promise.all(ids.map(id=>{ const x = data.guests.find(q=>q.id===id); return x?save('guests',Object.assign({},x,{group:v})):null; }));
          ui.gopen[v]=true; ui.sel=new Set(); toast('הועברו ל־'+v+' ✓');
        });
      }},'📁 העברה לקבוצה'),
      h('button',{class:'chip',onclick:()=>{ ui.selMode=false; ui.sel=new Set(); render(); }},'ביטול')));
  }
}
function renderCosts(root){
  const c = data.costs;
  const amt = x => Number(x.actual)||Number(x.estimate)||0;
  const est = c.reduce((a,x)=>a+amt(x),0);
  const paid = c.reduce((a,x)=>a+(Number(x.paid)||0),0);
  const closed = c.reduce((a,x)=>a+(Number(x.actual)||0),0);
  root.append(h('div',{class:'stats'},
    h('div',{class:'stat'},h('b',{},money(est)),h('span',{},'סה״כ כולל הכול')),
    h('div',{class:'stat'},h('b',{},money(paid)),h('span',{},'שולם')),
    h('div',{class:'stat'},h('b',{},money(est-paid)),h('span',{},'נשאר לשלם'))));
  if(est) root.append(h('div',{class:'bar'},h('i',{style:'width:'+Math.min(100,paid/est*100)+'%'})));
  if(est) root.append(noteEl('info','🧾','מתוך הסה״כ','מחיר סגור: '+money(closed)+'\nהערכות (עוד לא סגור): '+money(est-closed)));
  const by = {};
  c.forEach(x=>{ const k = COSTCAT[x.cat]?x.cat:'other'; by[k]=(by[k]||0)+amt(x); });
  const rows = Object.entries(by).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  if(rows.length) root.append(h('div',{class:'brk'},
    h('div',{class:'bt'},'פירוט לפי קטגוריה'),
    rows.map(([k,v])=>[h('div',{class:'r'},h('span',{},COSTCAT[k]),h('b',{},money(v))), h('div',{class:'b'},h('i',{style:'width:'+(v/est*100)+'%'}))]),
    h('div',{class:'r tot'},h('span',{},'סה״כ'),h('b',{},money(est)))));
  root.append(h('div',{style:'height:10px'}));
  const st = {think:'בבדיקה',closed:'סגור',done:'שולם'};
  if(!c.length) root.append(h('div',{class:'empty'},'עוד אין הוצאות. לחצו על + להוספה'));
  c.slice().sort((a,b)=>String(a.due||'9').localeCompare(String(b.due||'9'))).forEach(x=>root.append(h('div',{class:'row'+(x.id==='venue-main'?' chosen':''),onclick:()=>openForm('costs',x)},
    h('div',{class:'top'},h('span',{class:'name'},x.name),h('span',{class:'tag '+(x.status==='done'?'hi':x.status==='closed'?'mid':'gray')},st[x.status]||'')),
    h('div',{class:'meta'},[COSTCAT[x.cat], x.actual?'סגור '+money(x.actual):(x.estimate?'הערכה '+money(x.estimate):null), x.paid?'שולם '+money(x.paid):null, x.due?'תשלום ב־'+x.due:null].filter(Boolean).join(' · ')),
    noteEl('info','📝','הערות',x.notes))));
}

/* ----- choose a venue and push its price into the costs ----- */
function openPickVenue(v){
  const gs = guestStats();
  const def = Number(v.portions) || Math.max(gs.expected, Number(v.minGuests)||0);
  const ex = sumItems(v.extraItems);
  const portions = h('input',{type:'number',inputmode:'numeric',value:def||''});
  const plate = h('input',{type:'number',inputmode:'decimal',value:v.plate??''});
  const mark = h('input',{type:'checkbox'}); mark.checked = true;
  const totalEl = h('div',{class:'note good'});
  const val = () => ({p:Number(portions.value)||0, pl:Number(plate.value)||0});
  const calc = () => { const {p,pl} = val(); totalEl.replaceChildren(h('span',{class:'ico'},'🧮'), h('div',{}, h('b',{},'הסכום שיעבור לעלויות'), money(p*pl+ex)+'  ('+nf(p)+' מנות × '+money(pl)+(ex?' + תוספות '+money(ex):'')+')')); };
  [portions,plate].forEach(i=>i.addEventListener('input',calc));
  const quick = (label, n) => n ? h('button',{type:'button',class:'chip',onclick:()=>{portions.value=n;calc();}},label+' ('+nf(n)+')') : null;
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'},
      h('h2',{},'בחירת '+v.name+' כאולם שלנו'),
      ex ? noteEl('warn2','💸','תוספות בתשלום שנכללות בסכום (מהכרטיס של האולם)', itemsText(v.extraItems)+'\nסה״כ תוספות: '+money(ex)) : noteEl('info','💡','תוספות','אין תוספות בתשלום בכרטיס האולם. כדי להוסיף, ערכו את האולם. הסכום ייכנס אוטומטית לעלויות.'),
      h('label',{},'מספר מנות'), portions,
      h('div',{class:'chips'}, quick('הערכת הגעה',gs.expected), quick('כל המוזמנים',gs.total), quick('מינימום האולם',Number(v.minGuests)||0)),
      h('label',{},'מחיר למנה ₪'), plate,
      totalEl,
      h('label',{style:'display:flex;align-items:center;gap:8px;color:var(--ink)'}, mark, 'לסמן את האולם כ״סגרנו״'),
      h('div',{class:'btns'},
        h('button',{class:'save',onclick:async()=>{
          const {p,pl} = val(); const total = p*pl+ex;
          if(!total){ portions.focus(); return; }
          const prev = data.costs.find(c=>c.id==='venue-main'); const same = prev && prev.venueId===v.id;
          const cost = {id:'venue-main', name:'אולם: '+v.name, cat:'venue', estimate:total, venueId:v.id,
            actual: same?(prev.actual??null):null, paid: same?(prev.paid??null):null, due: same?(prev.due||''):'', status: same?(prev.status||'think'):'think',
            notes: venueNote(p,pl,v.extraItems)};
          close();
          try{
            await save('costs', cost);
            for (const x of data.venues){
              const want = x.id===v.id;
              const upd = Object.assign({}, x, {chosen:want});
              if (want){ upd.plate = pl||x.plate||null; upd.portions = p; if (mark.checked) upd.status='closed'; }
              if (!!x.chosen!==want || want) await save('venues', upd);
            }
            toast('האולם נבחר והעלות עודכנה בעלויות ✓');
          }catch(e){ toast('שמירה נכשלה: '+(e.message||e)); }
        }},'בחירה והעברה לעלויות'),
        h('button',{class:'cancel',onclick:close},'ביטול'))));
  document.body.append(m); calc();
}
async function unpickVenue(v){
  try{
    const prev = data.costs.find(c=>c.id==='venue-main');
    if (prev && prev.venueId===v.id) await remove('costs','venue-main');
    await save('venues', Object.assign({}, v, {chosen:false}));
    toast('הבחירה בוטלה והעלות הוסרה מהעלויות');
  }catch(e){ toast('הפעולה נכשלה'); }
}

function renderVenues(root){
  const st = {think:'בבדיקה',talk:'במו״מ',closed:'סגרנו',out:'נפסל'};
  const cls = {think:'gray',talk:'mid',closed:'hi',out:'lo'};
  const gs = guestStats(); const est = gs.total;
  if(est) root.append(h('div',{class:'warn'},'בהתבסס על רשימת המוזמנים: '+nf(est)+' אנשים בסך הכול, והערכת הגעה של כ־'+nf(gs.expected)+'. כך תוכלו להשוות מול המינימום והקיבולת של כל אולם.'));
  if(!data.venues.length) root.append(h('div',{class:'empty'},'עוד אין אולמות. לחצו על + להוספה'));
  data.venues.slice().sort((a,b)=>['closed','talk','think','out'].indexOf(a.status)-['closed','talk','think','out'].indexOf(b.status)).forEach(x=>{
    const exSum = sumItems(x.extraItems);
    const base = x.plate && est ? x.plate*Math.max(est,x.minGuests||0) : null;
    const total = base!==null ? base+exSum : null;
    const cost = data.costs.find(c=>c.id==='venue-main' && c.venueId===x.id);
    const chosen = !!(x.chosen && cost);
    root.append(h('div',{class:'row'+(chosen?' chosen':''),onclick:()=>openForm('venues',x)},
      h('div',{class:'top'},h('span',{class:'name'},(chosen?'🏛️ ':'')+x.name),h('span',{class:'tag '+cls[x.status]},st[x.status]||'')),
      h('div',{class:'meta'},[x.place,x.plate?money(x.plate)+' למנה':null,x.cap?'עד '+nf(x.cap)+' אורחים':null,x.minGuests?'מינימום '+nf(x.minGuests):null].filter(Boolean).join(' · ')),
      x.dates?h('div',{class:'meta'},'📅 '+x.dates):null,
      x.contact?h('div',{class:'meta'},'📞 '+x.contact):null,
      (x.includes&&x.includes.length)?h('div',{class:'inc'}, x.includes.map(k=>h('span',{class:'ic'},'✓ '+(INC[k]||k)))):null,
      extrasQuick(x),
      noteEl('good','👍','יתרונות',x.pros),
      noteEl('bad','⚠️','חסרונות',x.cons),
      noteEl('info','📝','הערות',x.notes),
      total?h('div',{class:'meta'},'הערכת עלות כוללת לפי כל המוזמנים: '+money(total)+(exSum?' ('+money(base)+' מנות + '+money(exSum)+' תוספות)':'')):null,
      chosen?noteEl('good','✅','האולם שלנו','נכנס לעלויות: '+money(Number(cost.actual)||Number(cost.estimate)||0)+(exSum?' (כולל תוספות '+money(exSum)+')':'')):null,
      x.status==='out'?null:h('div',{class:'vbtns'},
        h('button',{class:'chip'+(chosen?'':' pri'),onclick:e=>{e.stopPropagation();openPickVenue(x);}}, chosen?'עדכון החישוב':'📌 בחירה כאולם שלנו'),
        chosen?h('button',{class:'chip',onclick:e=>{e.stopPropagation(); const b=e.currentTarget; if(!b.dataset.sure){b.dataset.sure=1;b.textContent='בטוח? לחצו שוב';return;} unpickVenue(x);}},'ביטול בחירה'):null)));
  });
}
function renderTasks(root){
  const t = data.tasks;
  const today = new Date(); today.setHours(0,0,0,0);
  const late = x => !x.done && x.due && new Date(x.due+'T00:00:00') < today;
  const open = t.filter(x=>!x.done).length;
  root.append(h('div',{class:'stats'},
    h('div',{class:'stat'},h('b',{},nf(open)),h('span',{},'פתוחות')),
    h('div',{class:'stat'},h('b',{style:'color:var(--hi)'},nf(t.length-open)),h('span',{},'בוצעו')),
    h('div',{class:'stat'},h('b',{style:'color:var(--lo)'},nf(t.filter(late).length)),h('span',{},'באיחור'))));
  if(t.length) root.append(h('div',{class:'bar'},h('i',{style:'width:'+((t.length-open)/t.length*100)+'%'})));
  root.append(h('div',{style:'height:10px'}));
  const F = [['open','פתוחות'],['a','שלי'],['b','שלה'],['all','הכול'],['done','בוצעו']];
  root.append(h('div',{class:'chips'}, F.map(([k,l])=>h('button',{class:'chip'+(ui.tfilter===k?' on':''),onclick:()=>{ui.tfilter=k;render();}},l))));
  const f = ui.tfilter;
  const list = t.filter(x=> f==='all' ? true : f==='open' ? !x.done : f==='done' ? x.done : (!x.done && (x.who===f || x.who==='c')));
  const pr = {hi:0,mid:1,lo:2};
  list.sort((a,b)=> (a.done-b.done) || String(a.due||'9').localeCompare(String(b.due||'9')) || (pr[a.prio]??1)-(pr[b.prio]??1));
  if(!list.length) root.append(h('div',{class:'empty'},'אין משימות כאן. לחצו על + להוספה'));
  const who = {a:'אני',b:'היא',c:'שנינו'}, prl = {hi:'דחוף',mid:'רגיל',lo:'כשיהיה זמן'};
  list.forEach(x=>root.append(h('div',{class:'row',style:x.done?'opacity:.55':'',onclick:()=>openForm('tasks',x)},
    h('div',{class:'top'},
      h('span',{class:'name',style:x.done?'text-decoration:line-through':''},x.title),
      h('span',{class:'tag '+(x.done?'hi':late(x)?'lo':x.prio==='hi'?'mid':'gray')},x.done?'בוצע ✓':late(x)?'באיחור':prl[x.prio]||'')),
    h('div',{class:'meta'},[who[x.who],x.due?'עד '+new Date(x.due+'T00:00:00').toLocaleDateString('he-IL',{day:'numeric',month:'long'}):null].filter(Boolean).join(' · ')),
    noteEl('info','📝','הערות',x.notes),
    x.done?null:h('div',{class:'meta'},h('button',{class:'chip',onclick:async e=>{e.stopPropagation();try{await save('tasks',Object.assign({},x,{done:true}));}catch(err){toast('שמירה נכשלה');}}},'סימון כבוצע'),
      x.due?h('button',{class:'chip',onclick:e=>{e.stopPropagation();addToCalendar(x,x.due);}},'📅 ליומן'):null))));
}
function renderDates(root){
  const today = new Date(); today.setHours(0,0,0,0);
  if(!data.dates.length) root.append(h('div',{class:'empty'},'עוד אין תאריכים. לחצו על + להוספה'));
  data.dates.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(x=>{
    const d = new Date(x.date+'T00:00:00'); const diff = Math.round((d-today)/864e5);
    const label = x.done?'בוצע ✓':diff===0?'היום':diff>0?'בעוד '+diff+' ימים':'לפני '+(-diff)+' ימים';
    root.append(h('div',{class:'row',style:x.done?'opacity:.55':'',onclick:()=>openForm('dates',x)},
      h('div',{class:'top'},h('span',{class:'name'},x.title),h('span',{class:'tag '+(x.done?'hi':diff<0?'lo':diff<=7?'mid':'gray')},label)),
      h('div',{class:'meta'},d.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+(x.time?' · '+x.time:'')),
      noteEl('info','📝','הערות',x.notes),
      x.done?null:h('div',{class:'meta'},h('button',{class:'chip',onclick:e=>{e.stopPropagation();addToCalendar(x,x.date);}},'📅 הוספה ליומן'))));
  });
}
function render(){
  const root = $('#main'); root.replaceChildren();
  remindBanner(root);
  syncGroupList();
  $('#fab').style.display = (ui.tab==='guests' && ui.selMode) ? 'none' : '';
  ({guests:renderGuests,costs:renderCosts,venues:renderVenues,tasks:renderTasks,dates:renderDates})[ui.tab](root);
  $('#nav').replaceChildren(...TABS.map(([k,i,l])=>h('button',{class:ui.tab===k?'on':'',onclick:()=>{ui.tab=k;render();window.scrollTo(0,0);}},h('span',{class:'i'},i),l)));
  fireNotifications();
}
$('#fab').addEventListener('click',()=>openForm(ui.tab));
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && typeof data!=='undefined') render(); });

/* ---------- login + live data ---------- */
let unsubs = [];
function stopSync(){ unsubs.forEach(u=>u()); unsubs=[]; for (const k of Object.keys(data)) data[k]=[]; }
function startSync(){
  stopSync();
  for (const col of Object.keys(SCHEMA)){
    unsubs.push(onSnapshot(collection(db, col), snap=>{
      data[col] = snap.docs.map(d=>Object.assign({}, d.data(), {id:d.id}));
      toast(snap.metadata.fromCache ? 'ללא חיבור – השינויים יסתנכרנו כשתחזור הרשת' : 'מסונכרן ✓'); render();
    }, err=>toast('אין הרשאה או שגיאת סנכרון')));
  }
}
function showLogin(msg){
  document.getElementById('login')?.remove();
  const email = h('input',{type:'email',autocomplete:'username',required:true,dir:'ltr'});
  const pass = h('input',{type:'password',autocomplete:'current-password',required:true,dir:'ltr'});
  const err = h('div',{class:'err'}, msg||'');
  const form = h('form',{onsubmit:async e=>{
    e.preventDefault(); err.textContent='נכנסים…';
    try{ await signInWithEmailAndPassword(auth, email.value.trim(), pass.value); }
    catch(ex){ err.textContent='המייל או הסיסמה שגויים'; }
  }}, h('h2',{},'💍 החתונה שלנו'), h('div',{class:'sub'},'כניסה למורשים בלבד'),
     h('label',{},'מייל'), email, h('label',{},'סיסמה'), pass, err,
     h('div',{class:'btns'},h('button',{class:'save',type:'submit'},'כניסה')));
  document.body.append(h('div',{id:'login'},form));
}
document.getElementById('logout').addEventListener('click',()=>signOut(auth));
render();
onAuthStateChanged(auth, user=>{
  if(user){ document.getElementById('login')?.remove(); startSync(); }
  else { stopSync(); render(); showLogin(); }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
