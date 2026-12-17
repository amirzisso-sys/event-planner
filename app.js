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
const SCHEMA = {
  guests:{one:'מוזמן', fields:[
    {k:'name',l:'שם',t:'text',req:1},
    {k:'count',l:'מספר אנשים (איתו/איתה)',t:'number',def:1},
    {k:'likelihood',l:'סבירות הגעה',t:'select',o:LIK,def:'high'},
    {k:'side',l:'צד',t:'select',o:{a:'צד שלי',b:'צד שלה',c:'משותף'},def:'a'},
    {k:'group',l:'קבוצה (משפחה, חברים, עבודה…)',t:'text'},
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
    {k:'extras',l:'לא כלול / תוספות בתשלום (למשל: הגברה 3,000 ₪)',t:'textarea'},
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
    {k:'done',l:'בוצע',t:'check'},
    {k:'notes',l:'הערות',t:'textarea'}]},
  dates:{one:'תאריך', fields:[
    {k:'title',l:'מה קורה? (סיור באולם, מקדמה, טעימות…)',t:'text',req:1},
    {k:'date',l:'תאריך',t:'date',req:1},
    {k:'done',l:'בוצע',t:'check'},
    {k:'notes',l:'הערות',t:'textarea'}]}
};
const TABS = [['guests','🧑‍🤝‍🧑','מוזמנים'],['costs','💰','עלויות'],['venues','🏛️','אולמות'],['tasks','✅','משימות'],['dates','📅','תאריכים']];

const data = {guests:[],costs:[],venues:[],tasks:[],dates:[]};
const ui = {tab:'guests', filter:'all', tfilter:'open', db:null, ready:{}};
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
function guestStats(){
  const g = data.guests, n = x => Number(x.count)||1;
  const sum = k => g.filter(x=>x.likelihood===k).reduce((a,x)=>a+n(x),0);
  return {total: g.reduce((a,x)=>a+n(x),0), high: sum('high'), mid: sum('mid'), low: sum('low'), expected: sum('high')+Math.round(sum('mid')*0.6)};
}

/* ---------- form modal ---------- */
function openForm(col, item){
  const sc = SCHEMA[col]; const isNew = !item;
  const obj = Object.assign({}, item || {id:newId()});
  if (isNew) sc.fields.forEach(f => { if (f.def!==undefined) obj[f.k]=f.def; });
  const inputs = {};
  const body = sc.fields.map(f=>{
    let el;
    if (f.t==='select'){ el = h('select',{}, Object.entries(f.o).map(([v,l])=>h('option',{value:v},l))); el.value = obj[f.k] ?? Object.keys(f.o)[0]; }
    else if (f.t==='textarea'){ el = h('textarea',{rows:3}); el.value = obj[f.k] ?? ''; }
    else if (f.t==='check'){ el = h('input',{type:'checkbox'}); el.checked = !!obj[f.k]; }
    else if (f.t==='multi'){ const cur = Array.isArray(obj[f.k]) ? obj[f.k] : [];
      el = h('div',{class:'opts'}, Object.entries(f.o).map(([v,l])=>{ const cb = h('input',{type:'checkbox',value:v}); cb.checked = cur.includes(v); return h('label',{}, cb, l); })); }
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
            const el=inputs[f.k]; let v = f.t==='check'?el.checked : f.t==='multi' ? [...el.querySelectorAll('input:checked')].map(i=>i.value) : el.value;
            if (f.t==='number') v = v===''?null:Number(v);
            obj[f.k]=v;
            if (f.req && !v){ el.focus(); return; }
          }
          close(); try{ await save(col,obj);}catch(e){ toast('שמירה נכשלה: '+(e.message||e)); }
        }},'שמירה'),
        h('button',{class:'cancel',onclick:close},'ביטול'),
        isNew?null:h('button',{class:'del',onclick:async()=>{
          if (!m.dataset.sure){ m.dataset.sure=1; event.target.textContent='בטוח? לחצו שוב'; return; }
          close(); try{ await remove(col,obj.id);}catch(e){ toast('מחיקה נכשלה'); }
        }},'מחיקה'))));
  document.body.append(m);
}

/* ---------- views ---------- */
function renderGuests(root){
  const g = data.guests;
  const sum = k => g.filter(x=>x.likelihood===k).reduce((a,x)=>a+(Number(x.count)||1),0);
  const total = g.reduce((a,x)=>a+(Number(x.count)||1),0);
  root.append(h('div',{class:'stats'},
    h('div',{class:'stat'},h('b',{},nf(total)),h('span',{},'סה״כ מוזמנים')),
    ['high','mid','low'].map(k=>h('div',{class:'stat'},h('b',{style:'color:var(--'+LIKCLS[k]+')'},nf(sum(k))),h('span',{},LIK[k]))),
    h('div',{class:'stat'},h('b',{},nf(sum('high')+Math.round(sum('mid')*0.6))),h('span',{},'הערכת הגעה (גבוהה + 60% בינונית)'))));
  const sides = {a:'צד שלי',b:'צד שלה',c:'משותף'};
  root.append(h('div',{class:'chips'},
    [['all','הכול'],['high','גבוהה'],['mid','בינונית'],['low','נמוכה']].map(([k,l])=>h('button',{class:'chip'+(ui.filter===k?' on':''),onclick:()=>{ui.filter=k;render();}},l))));
  const list = g.filter(x=>ui.filter==='all'||x.likelihood===ui.filter).sort((a,b)=>String(a.name).localeCompare(String(b.name),'he'));
  if(!list.length) root.append(h('div',{class:'empty'},'עוד אין מוזמנים כאן. לחצו על + להוספה'));
  list.forEach(x=>root.append(h('div',{class:'row',onclick:()=>openForm('guests',x)},
    h('div',{class:'top'},h('span',{class:'name'},x.name+((Number(x.count)||1)>1?' (+'+((Number(x.count)||1)-1)+')':'')),h('span',{class:'tag '+(LIKCLS[x.likelihood]||'gray')},LIK[x.likelihood]||'—')),
    h('div',{class:'meta'},[sides[x.side],x.group,x.phone].filter(Boolean).join(' · ')), noteEl('info','📝','הערות',x.notes))));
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
  const def = Math.max(gs.expected, Number(v.minGuests)||0);
  const portions = h('input',{type:'number',inputmode:'numeric',value:def||''});
  const plate = h('input',{type:'number',inputmode:'decimal',value:v.plate??''});
  const extra = h('input',{type:'number',inputmode:'decimal',placeholder:'0'});
  const mark = h('input',{type:'checkbox'}); mark.checked = true;
  const totalEl = h('div',{class:'note good'});
  const val = () => ({p:Number(portions.value)||0, pl:Number(plate.value)||0, ex:Number(extra.value)||0});
  const calc = () => { const {p,pl,ex} = val(); totalEl.replaceChildren(h('span',{class:'ico'},'🧮'), h('div',{}, h('b',{},'הסכום שיעבור לעלויות'), money(p*pl+ex)+'  ('+nf(p)+' מנות × '+money(pl)+(ex?' + '+money(ex):'')+')')); };
  [portions,plate,extra].forEach(i=>i.addEventListener('input',calc));
  const quick = (label, n) => n ? h('button',{type:'button',class:'chip',onclick:()=>{portions.value=n;calc();}},label+' ('+nf(n)+')') : null;
  const close = () => m.remove();
  const m = h('div',{class:'modal',onclick:e=>{ if(e.target===m) close(); }},
    h('div',{class:'sheet'},
      h('h2',{},'בחירת '+v.name+' כאולם שלנו'),
      noteEl('warn2','💸','לא כלול / תוספות בתשלום (מהכרטיס של האולם)',v.extras),
      h('label',{},'מספר מנות'), portions,
      h('div',{class:'chips'}, quick('הערכת הגעה',gs.expected), quick('כל המוזמנים',gs.total), quick('מינימום האולם',Number(v.minGuests)||0)),
      h('label',{},'מחיר למנה ₪'), plate,
      h('label',{},'תוספות בתשלום שלא כלולות במחיר ₪ (אם יש)'), extra,
      totalEl,
      h('label',{style:'display:flex;align-items:center;gap:8px;color:var(--ink)'}, mark, 'לסמן את האולם כ״סגרנו״'),
      h('div',{class:'btns'},
        h('button',{class:'save',onclick:async()=>{
          const {p,pl,ex} = val(); const total = p*pl+ex;
          if(!total){ portions.focus(); return; }
          const prev = data.costs.find(c=>c.id==='venue-main'); const same = prev && prev.venueId===v.id;
          const cost = {id:'venue-main', name:'אולם: '+v.name, cat:'venue', estimate:total, venueId:v.id,
            actual: same?(prev.actual??null):null, paid: same?(prev.paid??null):null, due: same?(prev.due||''):'', status: same?(prev.status||'think'):'think',
            notes:'מחושב: '+nf(p)+' מנות × '+money(pl)+(ex?' + תוספות '+money(ex):'')};
          close();
          try{
            await save('costs', cost);
            for (const x of data.venues){
              const want = x.id===v.id;
              const upd = Object.assign({}, x, {chosen:want});
              if (want){ upd.plate = pl||x.plate||null; if (mark.checked) upd.status='closed'; }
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
    const total = x.plate && est ? x.plate*Math.max(est,x.minGuests||0) : null;
    const cost = data.costs.find(c=>c.id==='venue-main' && c.venueId===x.id);
    const chosen = !!(x.chosen && cost);
    root.append(h('div',{class:'row'+(chosen?' chosen':''),onclick:()=>openForm('venues',x)},
      h('div',{class:'top'},h('span',{class:'name'},(chosen?'🏛️ ':'')+x.name),h('span',{class:'tag '+cls[x.status]},st[x.status]||'')),
      h('div',{class:'meta'},[x.place,x.plate?money(x.plate)+' למנה':null,x.cap?'עד '+nf(x.cap)+' אורחים':null,x.minGuests?'מינימום '+nf(x.minGuests):null].filter(Boolean).join(' · ')),
      x.dates?h('div',{class:'meta'},'📅 '+x.dates):null,
      x.contact?h('div',{class:'meta'},'📞 '+x.contact):null,
      (x.includes&&x.includes.length)?h('div',{class:'inc'}, x.includes.map(k=>h('span',{class:'ic'},'✓ '+(INC[k]||k)))):null,
      noteEl('warn2','💸','לא כלול / תוספות בתשלום',x.extras),
      noteEl('good','👍','יתרונות',x.pros),
      noteEl('bad','⚠️','חסרונות',x.cons),
      noteEl('info','📝','הערות',x.notes),
      total?h('div',{class:'meta'},'הערכת עלות אירוח לפי כל המוזמנים: '+money(total)):null,
      chosen?noteEl('good','✅','האולם שלנו','נכנס לעלויות: '+money(Number(cost.actual)||Number(cost.estimate)||0)):null,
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
    x.done?null:h('div',{class:'meta'},h('button',{class:'chip',onclick:async e=>{e.stopPropagation();try{await save('tasks',Object.assign({},x,{done:true}));}catch(err){toast('שמירה נכשלה');}}},'סימון כבוצע')))));
}
function renderDates(root){
  const today = new Date(); today.setHours(0,0,0,0);
  if(!data.dates.length) root.append(h('div',{class:'empty'},'עוד אין תאריכים. לחצו על + להוספה'));
  data.dates.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(x=>{
    const d = new Date(x.date+'T00:00:00'); const diff = Math.round((d-today)/864e5);
    const label = x.done?'בוצע ✓':diff===0?'היום':diff>0?'בעוד '+diff+' ימים':'לפני '+(-diff)+' ימים';
    root.append(h('div',{class:'row',style:x.done?'opacity:.55':'',onclick:()=>openForm('dates',x)},
      h('div',{class:'top'},h('span',{class:'name'},x.title),h('span',{class:'tag '+(x.done?'hi':diff<0?'lo':diff<=7?'mid':'gray')},label)),
      h('div',{class:'meta'},d.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long',year:'numeric'})),
      noteEl('info','📝','הערות',x.notes)));
  });
}
function render(){
  const root = $('#main'); root.replaceChildren();
  ({guests:renderGuests,costs:renderCosts,venues:renderVenues,tasks:renderTasks,dates:renderDates})[ui.tab](root);
  $('#nav').replaceChildren(...TABS.map(([k,i,l])=>h('button',{class:ui.tab===k?'on':'',onclick:()=>{ui.tab=k;render();window.scrollTo(0,0);}},h('span',{class:'i'},i),l)));
}
$('#fab').addEventListener('click',()=>openForm(ui.tab));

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
