import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, onSnapshot} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = initializeFirestore(fbApp, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});

const LIK = {high:'סבירות גבוהה', mid:'סבירות בינונית', low:'סבירות נמוכה'};
const LIKCLS = {high:'hi', mid:'mid', low:'lo'};
const LIK_OPT = Object.assign({'':'לא הוגדר'}, LIK);
const INC = {vat:'המחיר כולל מע״מ', light:'תאורה', sound:'הגברה', dj:'דיג׳יי / מוזיקה', staff:'בר עובדים (ברמנים)', alc:'בר אלכוהול', waiters:'מלצרות', chuppah:'חופה', design:'עיצוב ופרחים', cake:'עוגה / קינוחים', welcome:'קבלת פנים', security:'אבטחה', parking:'חניה', bridal:'חדר כלה / חתן', ac:'מיזוג'};
const COSTCAT = {venue:'🏛️ אולם', photo:'📷 צלם / וידאו', dj:'🎧 דיג׳יי / מוזיקה', food:'🍽️ קייטרינג / אוכל', bar:'🍸 בר', light:'💡 תאורה והגברה', dress:'👗 שמלה / חליפה', design:'💐 עיצוב ופרחים', invites:'✉️ הזמנות', rabbi:'🕍 רב / חופה', beauty:'💄 איפור ושיער', other:'📦 אחר'};
const REMIND = {d0:'ביום עצמו',d1:'יום לפני',d3:'3 ימים לפני',d7:'שבוע לפני',n:'ללא תזכורת'};
const LEAD = {d0:0,d1:1,d3:3,d7:7,n:null};
const SCHEMA = {
  guests:{one:'מוזמן', fields:[
    {k:'name',l:'שם',t:'text',req:1},
    {k:'count',l:'כמות (מבוגרים)',t:'number',def:1},
    {k:'kids',l:'ילדים',t:'number'},
    {k:'babies',l:'תינוקות (לא נספרים במנות)',t:'number'},
    {k:'likelihood',l:'סבירות הגעה',t:'select',o:LIK_OPT,def:''},
    {k:'side',l:'צד',t:'select',o:{'':'לא הוגדר',a:'צד שלי',b:'צד שלה',c:'משותף'},def:''},
    {k:'group',l:'תיקייה (אפשר מקונן: צד חתן/משפחה)',t:'group'},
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
  const g = data.guests, n = x => (Number(x.count)||1)+(Number(x.kids)||0);
  const sum = k => g.filter(x=>(LIK[x.likelihood]?x.likelihood:'none')===k).reduce((a,x)=>a+n(x),0);
  const high = sum('high'), mid = sum('mid');
  return {total: g.reduce((a,x)=>a+n(x),0), high, mid, low: sum('low'), none: sum('none'), expected: high+Math.round(mid*0.6)};
}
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
            if (f.t==='group') v = normPath(v);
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
const normPath = p => String(p||'').split('/').map(t=>t.trim()).filter(Boolean).join('/');
const gname = x => normPath(x.group);
const leafOf = p => p.split('/').pop();
const parentOf = p => p.includes('/') ? p.slice(0,p.lastIndexOf('/')) : '';
const showPath = p => p.split('/').join(' › ');
const inSub = (p,k) => p===k || p.startsWith(k+'/');
const adultsOf = x => Number(x.count)||1;
const kidsOf = x => Number(x.kids)||0;
const babiesOf = x => Number(x.babies)||0;
const platesOf = x => adultsOf(x)+kidsOf(x);
const peopleOf = x => adultsOf(x)+kidsOf(x)+babiesOf(x);
const likKey = x => LIK[x.likelihood] ? x.likelihood : 'none';
function allPaths(){
  const set = new Set();
  const add = p => { p = normPath(p); if(!p) return; const parts = p.split('/'); for(let i=1;i<=parts.length;i++) set.add(parts.slice(0,i).join('/')); };
  data.guests.forEach(x=>add(x.group)); data.groups.forEach(g=>add(g.name));
  return [...set].sort((a,b)=>a.localeCompare(b,'he'));
}
const groupNames = allPaths;
function syncGroupList(){
  let dl = document.getElementById('grp-list'); if(!dl){ dl = h('datalist',{id:'grp-list'}); document.body.append(dl); }
  dl.replaceChildren(...allPaths().map(n=>h('option',{value:n})));
}
function askGroup(title, initial, okLabel, cb, hint){
  syncGroupList();
  const inp = h('input',{type:'text',list:'grp-list',placeholder:'שם'}); inp.value = initial||'';
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'}, h('h2',{},title), h('label',{},hint||'שם'), inp,
      allPaths().length?h('div',{class:'chips wrap'}, allPaths().map(n=>h('button',{type:'button',class:'chip',onclick:()=>{ inp.value=n; }},showPath(n)))):null,
      h('div',{class:'btns'},
        h('button',{class:'save',onclick:async()=>{ const v = normPath(inp.value); if(!v){ inp.focus(); return; } close(); try{ await cb(v); }catch(e){ toast('שמירה נכשלה: '+(e.message||e)); } }},okLabel),
        h('button',{class:'cancel',onclick:close},'ביטול'))));
  document.body.append(m);
}
function askPick(title, options, cb){
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'}, h('h2',{},title),
      h('div',{class:'chips wrap'}, options.map(([v,l])=>h('button',{type:'button',class:'chip',onclick:async()=>{ close(); try{ await cb(v); }catch(e){ toast('שמירה נכשלה: '+(e.message||e)); } }},l))),
      h('div',{class:'btns'}, h('button',{class:'cancel',onclick:close},'ביטול'))));
  document.body.append(m);
}
const LIKOPTS = [['high','🟢 גבוהה'],['mid','🟡 בינונית'],['low','🔴 נמוכה'],['','⚪ לא הוגדר']];
async function setLik(list, v){ await Promise.all(list.map(x=>save('guests',Object.assign({},x,{likelihood:v})))); toast('הסבירות עודכנה ל־'+list.length+' מוזמנים ✓'); }
async function remapPaths(map){
  const ops = [], taken = new Set(), finalG = new Set();
  data.guests.forEach(x=>{
    const p = gname(x); if(!p){ return; }
    const n = map(p); const f = n===undefined ? p : n; finalG.add(f);
    if (n!==undefined && n!==p) ops.push(save('guests',Object.assign({},x,{group:n})));
  });
  data.groups.forEach(g=>{
    const p = normPath(g.name); const n = map(p); const f = n===undefined ? p : n;
    if (n===undefined || n===p){ taken.add(p); return; }
    if (!f || finalG.has(f) || taken.has(f)) ops.push(remove('groups',g.id));
    else { taken.add(f); ops.push(save('groups',Object.assign({},g,{name:f}))); }
  });
  await Promise.all(ops);
}
const moveMap = (old,nw) => p => p===old ? nw : p.startsWith(old+'/') ? nw+p.slice(old.length) : undefined;
function guestRow(x, showGroup){
  const sel = ui.sel.has(x.id);
  const sides = {a:'צד שלי',b:'צד שלה',c:'משותף'};
  const lk = likKey(x);
  const cell = (label, n, cls) => h('span',{class:(cls||'')+(n?'':' z')}, h('b',{}, n), label);
  const strip = h('div',{class:'cnt'}, cell('מבוגרים',adultsOf(x)), cell('ילדים',kidsOf(x)), cell('תינוקות',babiesOf(x)), cell('סה״כ',peopleOf(x),'tot'));
  return h('div',{class:'row'+(ui.selMode&&sel?' sel':''),onclick:()=>{ if(ui.selMode){ sel?ui.sel.delete(x.id):ui.sel.add(x.id); render(); } else openForm('guests',x); }},
    h('div',{class:'top'},h('span',{class:'name'},(ui.selMode?(sel?'☑ ':'☐ '):'')+x.name),h('span',{class:'tag '+(LIKCLS[lk]||'gray')},lk==='none'?'לא הוגדר':LIK[lk])),
    strip,
    h('div',{class:'meta'},[sides[x.side],showGroup&&gname(x)?showPath(gname(x)):null,x.phone].filter(Boolean).join(' · ')), noteEl('info','📝','הערות',x.notes));
}
function guestsTable(){
  const head = ['קטגוריה','שם המוזמן','כמות','ילדים','תינוקות','סבירות','טלפון','הערות'];
  const rows = data.guests.slice().sort((a,b)=> (gname(a)||'\uffff').localeCompare(gname(b)||'\uffff','he') || String(a.name).localeCompare(String(b.name),'he'))
    .map(x=>[gname(x), x.name||'', adultsOf(x), kidsOf(x)||'', babiesOf(x)||'', LIK[x.likelihood]||'', x.phone||'', String(x.notes||'').replace(/\s*\n\s*/g,' / ')]);
  return [head].concat(rows);
}
function downloadText(name, text, type){
  const a = h('a',{href:URL.createObjectURL(new Blob([text],{type:type||'text/plain;charset=utf-8'})),download:name});
  document.body.append(a); a.click(); setTimeout(()=>a.remove(),500);
}
function openExport(){
  const rows = guestsTable();
  const cell = (v,sep) => { v = String(v); return (v.includes(sep)||v.includes('"')||v.includes('\n')) ? '"'+v.replace(/"/g,'""')+'"' : v; };
  const tsv = rows.map(r=>r.map(v=>cell(v,'\t')).join('\t')).join('\n');
  const csv = '\ufeff'+rows.map(r=>r.map(v=>cell(v,',')).join(',')).join('\r\n');
  const ta = h('textarea',{rows:8,readonly:true,style:'width:100%;direction:ltr;font-size:12px'}); ta.value = tsv;
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'}, h('h2',{},'ייצוא המוזמנים (גיבוי / Sheets)'),
      h('div',{class:'meta'},(rows.length-1)+' רשומות. לחצו על ״העתקה״, פתחו גיליון, סמנו תא A1 והדביקו.'),
      ta,
      h('div',{class:'btns'},
        h('button',{class:'save',onclick:async e=>{ const b=e.currentTarget; try{ await navigator.clipboard.writeText(tsv); b.textContent='הועתק ✓'; }catch(err){ ta.focus(); ta.select(); ta.setSelectionRange(0,tsv.length); b.textContent='סומן, לחצו העתק'; } }},'📋 העתקה'),
        h('button',{class:'cancel',onclick:()=>downloadText('מוזמנים.csv',csv,'text/csv;charset=utf-8')},'⬇️ קובץ CSV'),
        h('button',{class:'cancel',onclick:close},'סגירה'))));
  document.body.append(m);
}

/* ---- import from Excel / Sheets ---- */
function parseTable(text){
  text = String(text||'').replace(/^\ufeff/,'');
  const first = text.split('\n')[0]||'';
  const sep = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : first.includes(',') ? ',' : '\t';
  const rows = []; let row = [], cur = '', q = false;
  for (let i=0;i<text.length;i++){
    const c = text[i];
    if (q){ if (c==='"'){ if (text[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; }
    else if (c==='"' && cur==='') q = true;
    else if (c===sep){ row.push(cur); cur=''; }
    else if (c==='\n'){ row.push(cur); rows.push(row); row=[]; cur=''; }
    else if (c==='\r'){}
    else cur+=c;
  }
  if (cur!=='' || row.length){ row.push(cur); rows.push(row); }
  return rows.filter(r=>r.some(c=>String(c).trim()!==''));
}
function importGuests(text, parent){
  const rows = parseTable(text), out = {guests:[], warns:[], folders:new Set()};
  if (!rows.length) return out;
  const norm = v => String(v||'').trim();
  const head = rows[0].map(norm);
  const find = (...keys) => head.findIndex(c=>keys.some(k=>c.includes(k)));
  const isHead = head.some(c=>/שם|קטגור|כמות|ילד|תינוק/.test(c));
  const col = isHead ? {cat:find('קטגור','קבוצ','תיקי'), name:find('שם'), cnt:find('כמות'), kids:find('ילד'), babies:find('תינוק'), lik:find('סבירות'), phone:find('טלפון'), notes:find('הערות')}
                     : {cat:0,name:1,cnt:2,kids:3,babies:4,lik:-1,phone:-1,notes:-1};
  const num = v => { const n = parseFloat(String(v||'').replace(/[^\d.]/g,'')); return isNaN(n)?0:Math.round(n); };
  let lastCat = '';
  rows.slice(isHead?1:0).forEach((r,i)=>{
    const g = k => col[k]>=0 ? norm(r[col[k]]) : '';
    const name = g('name'); let cat = g('cat');
    if (cat) lastCat = cat; else cat = lastCat;
    if (!name){ if (r.some(c=>norm(c))) out.warns.push('שורה '+(i+(isHead?2:1))+': אין שם, דולגה'); return; }
    let cnt = num(g('cnt')); if (!cnt){ cnt = 1; out.warns.push('"'+name+'": לא הוזנה כמות, הוגדר 1'); }
    const lt = g('lik'); const lik = /גבוה/.test(lt)?'high':/בינונ/.test(lt)?'mid':/נמוכ/.test(lt)?'low':'';
    const path = normPath((parent?parent+'/':'')+cat);
    if (path){ const parts = path.split('/'); for(let k=1;k<=parts.length;k++) out.folders.add(parts.slice(0,k).join('/')); }
    out.guests.push({name, group:path, count:cnt, kids:num(g('kids')), babies:num(g('babies')), likelihood:lik, side:'', phone:g('phone'), notes:g('notes')});
  });
  return out;
}
function openImport(){
  const ta = h('textarea',{rows:6,placeholder:'הדביקו כאן את הטבלה מאקסל / Sheets (כולל שורת הכותרות), או בחרו קובץ CSV',style:'width:100%;font-size:13px'});
  const file = h('input',{type:'file',accept:'.csv,.tsv,.txt,text/csv,text/plain'});
  const parent = h('input',{type:'text',list:'grp-list',placeholder:'לא חובה, למשל: צד חתן'});
  const rep = h('input',{type:'checkbox'}); rep.checked = true;
  const prev = h('div',{class:'imp-prev'});
  const go = h('button',{class:'save'},'ייבוא');
  let parsed = null;
  const upd = () => {
    parsed = importGuests(ta.value, normPath(parent.value));
    const n = parsed.guests.length;
    const plates = parsed.guests.reduce((a,x)=>a+x.count+x.kids+x.babies,0), babies = parsed.guests.reduce((a,x)=>a+x.babies,0);
    prev.replaceChildren(n ? h('div',{},
      h('b',{},n+' מוזמנים · '+nf(plates)+' אנשים'+(babies?' (מתוכם '+nf(babies)+' תינוקות)':'')+' · '+parsed.folders.size+' תיקיות'),
      h('div',{class:'meta'}, parsed.guests.slice(0,4).map(x=>(x.group?showPath(x.group)+': ':'')+x.name+' ('+x.count+(x.kids?'+'+x.kids+' ילדים':'')+(x.babies?'+'+x.babies+' תינוקות':'')+')').join(' | ')+(n>4?' …':'')),
      parsed.warns.length?h('div',{class:'meta',style:'color:var(--lo)'}, parsed.warns.slice(0,4).join(' · ')+(parsed.warns.length>4?' ועוד '+(parsed.warns.length-4):'')):null) : h('div',{class:'meta'},'עדיין אין נתונים לייבוא'));
    go.textContent = rep.checked ? 'ייבוא והחלפת כל המוזמנים' : 'ייבוא והוספה'; delete go.dataset.sure;
  };
  ta.addEventListener('input',upd); parent.addEventListener('input',upd); rep.addEventListener('change',upd);
  file.addEventListener('change',async()=>{ const f = file.files[0]; if(!f) return; ta.value = await f.text(); upd(); });
  const close = () => m.remove();
  go.addEventListener('click',async()=>{
    if(!parsed || !parsed.guests.length){ ta.focus(); return; }
    const old = data.guests.slice(), oldG = data.groups.slice();
    if (rep.checked && old.length && !go.dataset.sure){ go.dataset.sure = 1; go.textContent = 'בטוח? יימחקו '+old.length+' מוזמנים קיימים. לחצו שוב'; return; }
    close(); toast('מייבא…');
    try{
      const items = parsed.guests.map((x,i)=>Object.assign({id:newId()+i},x));
      for (let i=0;i<items.length;i+=25) await Promise.all(items.slice(i,i+25).map(x=>save('guests',x)));
      if (rep.checked){
        for (let i=0;i<old.length;i+=25) await Promise.all(old.slice(i,i+25).map(x=>remove('guests',x.id)));
        await Promise.all(oldG.map(g=>remove('groups',g.id)));
      }
      ui.filter='all'; ui.gview='groups'; ui.gopen={};
      toast('יובאו '+items.length+' מוזמנים ✓');
    }catch(e){ toast('הייבוא נכשל: '+(e.message||e)); }
  });
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'}, h('h2',{},'📥 ייבוא מוזמנים מאקסל'),
      noteEl('info','ℹ️','איך','בטבלה: קטגוריה, שם המוזמן, כמות, ילדים, תינוקות. אפשר גם עמודות סבירות, טלפון והערות. כמות = מבוגרים. אפשר לכתוב תיקיות מקוננות בעמודת הקטגוריה עם סלאש, למשל: צד חתן/משפחה משה'),
      h('label',{},'הדבקת הטבלה'), ta,
      h('label',{},'או קובץ CSV'), file,
      h('label',{},'הוספת הכול בתוך תיקיית אב (לא חובה)'), parent,
      h('label',{style:'display:flex;align-items:center;gap:8px;color:var(--ink)'}, rep, 'להחליף את כל המוזמנים הקיימים'),
      prev,
      h('div',{class:'btns'}, go, h('button',{class:'cancel',onclick:close},'ביטול'))));
  document.body.append(m); upd();
}

/* ---- folder tree ---- */
function buildTree(list){
  const nodes = new Map();
  const get = p => { if(!nodes.has(p)) nodes.set(p,{path:p,kids:[],guests:[]}); return nodes.get(p); };
  get('');
  if (ui.filter==='all') allPaths().forEach(p=>get(p));
  list.forEach(x=>{ const p = gname(x); get(p).guests.push(x); if(p){ const parts = p.split('/'); for(let i=1;i<=parts.length;i++) get(parts.slice(0,i).join('/')); } });
  nodes.forEach(n=>{ if(n.path) get(parentOf(n.path)).kids.push(n); });
  const agg = n => {
    n.kids.sort((a,b)=>a.path.localeCompare(b.path,'he'));
    n.n = n.guests.length; n.plates = n.guests.reduce((a,x)=>a+peopleOf(x),0); n.babies = n.guests.reduce((a,x)=>a+babiesOf(x),0);
    n.dots = {high:0,mid:0,low:0,none:0}; n.guests.forEach(x=>{ n.dots[likKey(x)] += peopleOf(x); });
    n.kids.forEach(k=>{ agg(k); n.n+=k.n; n.plates+=k.plates; n.babies+=k.babies; for(const t in n.dots) n.dots[t]+=k.dots[t]; });
    n.sub = n.guests.slice(); n.kids.forEach(k=>n.sub.push(...k.sub));
    return n;
  };
  return agg(get(''));
}
function folderEl(n){
  const k = n.path, virt = !k, title = virt ? 'ללא קבוצה' : leafOf(k);
  const key = virt ? '(none)' : k, open = !!ui.gopen[key];
  const dots = [['high','hi'],['mid','mid'],['low','lo'],['none','gray']].map(([t,c])=>n.dots[t]?h('span',{class:'gd'},h('i',{class:c}),nf(n.dots[t])):null);
  const box = h('div',{class:'folder'+(open?' open':'')},
    h('div',{class:'fhead',onclick:()=>{ ui.gopen[key]=!open; render(); }},
      h('span',{class:'arrow'},open?'▾':'◂'), h('span',{class:'fname'},(open?'📂 ':'📁 ')+title),
      h('span',{class:'fcount'},'סה״כ '+nf(n.plates)), h('span',{class:'gds'},dots)));
  if (!open) return box;
  const subList = virt ? n.guests : n.sub;
  const btn = (label, fn) => h('button',{class:'chip',onclick:fn},label);
  const parent = parentOf(k);
  const acts = h('div',{class:'facts'},
    !virt?btn('✏️ שינוי שם',()=>askGroup('שינוי שם התיקייה',leafOf(k),'שמירה',async v=>{
      const nw = (parent?parent+'/':'')+v.replace(/\//g,'-'); if(nw===k) return;
      await remapPaths(moveMap(k,nw)); ui.gopen[nw]=true; toast('שם התיקייה עודכן ✓');
    },'שם התיקייה')):null,
    !virt?btn('📁 תיקיית משנה',()=>askGroup('תיקיית משנה בתוך "'+leafOf(k)+'"','','יצירה',async v=>{
      const p = k+'/'+v; if(!allPaths().includes(p)) await save('groups',{id:newId(),name:p}); ui.gopen[k]=true; ui.gopen[p]=true; toast('התיקייה נוצרה ✓');
    },'שם תיקיית המשנה')):null,
    !virt?btn('📂 העברת תיקייה',()=>{
      const opts = [['','🏠 ראשי (בלי תיקיית אב)']].concat(allPaths().filter(p=>!inSub(p,k)).map(p=>[p,'📁 '+showPath(p)]));
      askPick('להעביר את "'+leafOf(k)+'" לתוך…', opts, async dest=>{
        const nw = (dest?dest+'/':'')+leafOf(k); if(nw===k) return;
        await remapPaths(moveMap(k,nw)); if(dest) ui.gopen[dest]=true; ui.gopen[nw]=true; toast('התיקייה הועברה ✓');
      });
    }):null,
    btn('➕ מוזמן לתיקייה',()=>openForm('guests',null,k?{group:k}:{})),
    subList.length?btn('🎯 סבירות לכולם',()=>askPick('סבירות ל־'+subList.length+' מוזמנים'+(virt?'':' (כולל תתי־תיקיות)'), LIKOPTS, v=>setLik(subList,v))):null,
    ui.selMode&&subList.length?btn('☑ בחירת הכול',()=>{ const all = subList.every(x=>ui.sel.has(x.id)); subList.forEach(x=>all?ui.sel.delete(x.id):ui.sel.add(x.id)); render(); }):null,
    !virt?btn('🗑️ מחיקת תיקייה',e=>{
      const b = e.currentTarget; if(!b.dataset.sure){ b.dataset.sure=1; b.textContent='בטוח? התוכן יעבור '+(parent?'לתיקיית האב':'לראשי'); return; }
      (async()=>{ try{
        await remapPaths(p=>p===k ? parent : p.startsWith(k+'/') ? (parent?parent+'/':'')+p.slice(k.length+1) : undefined);
        delete ui.gopen[key]; toast('התיקייה נמחקה');
      }catch(err){ toast('מחיקה נכשלה'); } })();
    }):null);
  box.append(acts);
  if (!virt) n.kids.forEach(c=>box.append(h('div',{class:'sub'},folderEl(c))));
  if (n.guests.length) box.append(...n.guests.map(x=>guestRow(x,false)));
  else if (!n.kids.length) box.append(h('div',{class:'empty',style:'padding:10px'},'התיקייה ריקה. אפשר להוסיף מוזמן, או להעביר אליה דרך ״בחירה והעברה״'));
  return box;
}
function renderGuests(root){
  const g = data.guests, st = guestStats();
  const babies = g.reduce((a,x)=>a+babiesOf(x),0);
  const pe = k => g.filter(x=>likKey(x)===k).reduce((a,x)=>a+peopleOf(x),0);
  root.append(h('div',{class:'stats'},
    h('div',{class:'stat'},h('b',{},nf(g.reduce((a,x)=>a+peopleOf(x),0))),h('span',{},'סה״כ אנשים')),
    ['high','mid','low'].map(k=>h('div',{class:'stat'},h('b',{style:'color:var(--'+LIKCLS[k]+')'},nf(pe(k))),h('span',{},LIK[k]))),
    pe('none')?h('div',{class:'stat'},h('b',{style:'color:var(--mute)'},nf(pe('none'))),h('span',{},'לא הוגדר')):null,
    babies?h('div',{class:'stat'},h('b',{},nf(babies)),h('span',{},'מתוכם תינוקות')):null,
    h('div',{class:'stat'},h('b',{},nf(st.expected)),h('span',{},'הערכת הגעה למנות (גבוהה + 60% בינונית, בלי תינוקות)'))));
  root.append(h('div',{class:'chips'},
    [['all','הכול'],['high','גבוהה'],['mid','בינונית'],['low','נמוכה'],['none','לא הוגדר']].map(([k,l])=>h('button',{class:'chip'+(ui.filter===k?' on':''),onclick:()=>{ui.filter=k;render();}},l))));
  root.append(h('div',{class:'chips'},
    h('button',{class:'chip'+(ui.gview==='groups'?' on':''),onclick:()=>{ui.gview='groups';render();}},'📁 לפי תיקיות'),
    h('button',{class:'chip'+(ui.gview==='list'?' on':''),onclick:()=>{ui.gview='list';render();}},'📋 רשימה אחת'),
    h('button',{class:'chip'+(ui.selMode?' on':''),onclick:()=>{ui.selMode=!ui.selMode; ui.sel=new Set(); render();}},ui.selMode?'✖ יציאה מבחירה':'☑ בחירה והעברה')));
  root.append(h('div',{class:'chips'},
    h('button',{class:'chip',onclick:openImport},'📥 ייבוא מאקסל'),
    h('button',{class:'chip',onclick:openExport},'📤 ייצוא / גיבוי')));
  if (ui.gview==='groups') root.append(h('div',{class:'chips'}, h('button',{class:'chip pri',onclick:()=>askGroup('תיקייה חדשה','','יצירת תיקייה',async v=>{
    if(!allPaths().includes(v)) await save('groups',{id:newId(),name:v});
    v.split('/').forEach((_,i,a)=>{ ui.gopen[a.slice(0,i+1).join('/')]=true; }); toast('התיקייה נוצרה ✓');
  },'שם התיקייה (אפשר מקונן עם סלאש: צד חתן/משפחה)')},'➕ תיקייה חדשה')));
  const list = g.filter(x=>ui.filter==='all'||likKey(x)===ui.filter).sort((a,b)=>String(a.name).localeCompare(String(b.name),'he'));
  if(!list.length && !(ui.gview==='groups' && ui.filter==='all' && allPaths().length)) root.append(h('div',{class:'empty'},'עוד אין מוזמנים כאן. לחצו על + להוספה, או על ״ייבוא מאקסל״'));
  if (ui.gview==='list'){
    list.forEach(x=>root.append(guestRow(x,true)));
  } else {
    const tree = buildTree(list);
    tree.kids.forEach(c=>root.append(folderEl(c)));
    if (tree.guests.length) root.append(folderEl(tree));
  }
  if (ui.selMode){
    root.append(h('div',{style:'height:70px'}));
    root.append(h('div',{class:'selbar'},
      h('span',{},'נבחרו '+ui.sel.size),
      h('button',{class:'chip pri',onclick:()=>{
        if(!ui.sel.size){ toast('לא נבחרו מוזמנים'); return; }
        askGroup('העברת '+ui.sel.size+' מוזמנים לתיקייה','','העברה',async v=>{
          const ids = [...ui.sel];
          await Promise.all(ids.map(id=>{ const x = data.guests.find(q=>q.id===id); return x?save('guests',Object.assign({},x,{group:v})):null; }));
          if(!allPaths().includes(v)) await save('groups',{id:newId(),name:v});
          v.split('/').forEach((_,i,a)=>{ ui.gopen[a.slice(0,i+1).join('/')]=true; }); ui.sel=new Set(); toast('הועברו ל־'+showPath(v)+' ✓');
        },'שם התיקייה');
      }},'📁 העברה'),
      h('button',{class:'chip pri',onclick:()=>{
        if(!ui.sel.size){ toast('לא נבחרו מוזמנים'); return; }
        askPick('סבירות ל־'+ui.sel.size+' מוזמנים', LIKOPTS, async v=>{ await setLik([...ui.sel].map(id=>data.guests.find(q=>q.id===id)).filter(Boolean), v); ui.sel=new Set(); });
      }},'🎯 סבירות'),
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
