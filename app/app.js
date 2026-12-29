{
const $=i=>document.getElementById(i), $$=(q,r=document)=>[...r.querySelectorAll(q)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CATS=[
 ['veg','خضار','كيلو',['طماطم','بطاطس','بصل','خيار','فلفل','باذنجان','كوسة','جزر','ليمون','توم','خس','جرجير','ملوخية']],
 ['fruit','فاكهة','كيلو',['موز','برتقال','تفاح','جوافة','يوسفي','عنب','فراولة','مانجا','بطيخ']],
 ['meat','لحوم وفراخ','كيلو',['فراخ','لحمة','بانيه','كفتة','سمك','كبدة']],
 ['dairy','ألبان وبيض','علبة',['لبن','زبادي','جبنة بيضا','جبنة رومي','بيض','زبدة']],
 ['bread','مخبوزات','رغيف',['عيش بلدي','عيش فينو','توست','بقسماط']],
 ['pantry','بقالة','كيس',['رز','مكرونة','زيت','سكر','شاي','سمنة','صلصة','فول','عدس','دقيق']],
 ['clean','منظفات','علبة',['مسحوق غسيل','صابون مواعين','كلور','مناديل','شامبو','صابون']],
 ['other','حاجات تانية','قطعة',['مية','عصير','أنبوبة','دوا']]];
const CAT=Object.fromEntries(CATS.map(c=>[c[0],{id:c[0],name:c[1],unit:c[2],set:c[3]}]));
const cat=c=>CAT[c]||CAT.other;
const UNITS=['كيلو','جرام','قطعة','علبة','كيس','ربطة','رغيف','لتر','كرتونة','زجاجة'];
const WD=['الحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
const MN=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

/* dates are local YYYY-MM-DD strings */
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const day=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>key(new Date());
const addD=(k,n)=>{const d=day(k);d.setDate(d.getDate()+n);return key(d)};
const addM=(m,n)=>{const d=day(m+'-01');d.setMonth(d.getMonth()+n);return key(d).slice(0,7)};
const isDay=k=>/^\d{4}-\d\d-\d\d$/.test(k)&&key(day(k))===k;
const dName=k=>{const d=day(k);return `${WD[d.getDay()]} ${d.getDate()} ${MN[d.getMonth()]}`};
const mName=m=>`${MN[+m.slice(5)-1]} ${m.slice(0,4)}`;
const daysIn=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate();

const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const fmt=n=>(n<0?'\u200e':'')+r2(n||0).toLocaleString('en-US',{maximumFractionDigits:2}); // LRM keeps the minus on the left in RTL
const egp=n=>fmt(n)+' جنيه';
const num=s=>{ // accepts Arabic digits and separators; NaN when unreadable
  s=String(s).trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/٫/g,'.').replace(/[٬\s]/g,'');
  if(/^\d+,\d{1,2}$/.test(s))s=s.replace(',','.');
  s=s.replace(/,/g,'');return /^(\d+\.?\d*|\.\d+)$/.test(s)?+s:NaN};
const norm=s=>String(s||'').replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ').trim().toLowerCase();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- storage: one document per day, items merged by id ---------- */
const S={home:{},work:{},budget:0};
let db=null,ready=false,mode='';
const LS='talabat-maryam-v1';
const loadLocal=()=>{try{const v=JSON.parse(localStorage.getItem(LS));if(v){S.home=v.home||{};S.work=v.work||{};S.budget=+v.budget||0}}catch{}};
const saveLocal=()=>localStorage.setItem(LS,JSON.stringify(S));
const chain={};
function queue(path,fn){const p=(chain[path]||Promise.resolve()).catch(()=>{}).then(fn);chain[path]=p;return p}
async function merge(path,body){
  const ref=db.doc(path);
  try{await ref.update(body)}
  catch(e){
    if(e?.code==='unavailable'){await new Promise(r=>setTimeout(r,500+Math.random()*700));return ref.update(body)}
    if(e?.code!=='invalid_argument')throw e;
    if((await ref.get()).exists)throw e;
    await ref.set(body)}
}
async function put(col,d,id,val){
  const old=S[col][d]?.[id]??null;
  (S[col][d]??={});if(val)S[col][d][id]=val;else delete S[col][d][id];
  render();
  try{if(mode==='local')saveLocal();else if(mode==='cloud')MaryamCloud.putItem(col,d,id,val).catch(cloudFail);else await queue(col+'/'+d,()=>merge(col+'/'+d,{items:{[id]:val}}))}
  catch(e){
    (S[col][d]??={});if(old)S[col][d][id]=old;else delete S[col][d][id];render();
    toast(e?.code==='quota_exceeded'?'المساحة اتملت، وآخر تعديل ما اتحفظش':'آخر تعديل ما اتحفظش. جرّب تاني');throw e}
}
async function setBudget(v){
  const old=S.budget;S.budget=v;render();
  try{if(mode==='local')saveLocal();else if(mode==='cloud')MaryamCloud.putSettings({budget:v}).catch(cloudFail);else await queue('settings/main',()=>merge('settings/main',{budget:v}))}
  catch{S.budget=old;render();toast('الميزانية ما اتحفظتش. جرّب تاني')}
}
const notice=t=>{$('notice').textContent=t||'';$('notice').hidden=!t};
function goLocal(msg){mode='local';loadLocal();ready=true;notice(msg);render()}
const fromDocs=docs=>{const o={};for(const [d,v] of docs){if(!isDay(d))continue;const it={};for(const [i,x] of Object.entries(v?.items||{}))if(x&&typeof x==='object')it[i]={...x};o[d]=it}return o};

/* ---------- accounts: only in the phone app, through window.MaryamCloud ---------- */
const GUEST=LS+'-guest';
let user=null,offs=[],waiting={},signing=false;
const cloudFail=e=>{console.error(e);toast('آخر تعديل ما اترفعش على حسابك. جرّب تاني')}; // the listener puts the old value back by itself
const flag=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{return null}};
const localCount=()=>{try{const v=JSON.parse(localStorage.getItem(LS));return['home','work'].reduce((n,c)=>n+Object.values(v?.[c]||{}).reduce((a,d)=>a+Object.keys(d).length,0),0)}catch{return 0}};
function wipe(){offs.forEach(f=>f());offs=[];waiting={};S.home={};S.work={};S.budget=0;ready=false;mode='';V.day=today();V.month=V.day.slice(0,7);resetItem();resetWork();notice('');
  // nothing of the last account may stay on the page: not hidden lists, not a pending undo
  V.tab='day';$('find').value='';$('toast').hidden=true;$('toast').lastElementChild.onclick=null;for(const i of ['items','dayList','wItems','owe','late','catBars','monthBars','bars'])$(i).innerHTML='';$('prices').tBodies[0].innerHTML=''}
function login(show){$('login').hidden=!show;document.body.classList.toggle('locked',show)}
function openAccount(u){
  wipe();user=u;mode='cloud';login(false);flag(GUEST,null);
  const need=new Set(['home','work']);
  const bad=e=>{console.error(e);ready=false;notice('مش قادرين نفتح بيانات حسابك دلوقتي. اقفل التطبيق وافتحه تاني.');render()};
  for(const c of ['home','work'])offs.push(MaryamCloud.watch(c,(docs,w)=>{S[c]=fromDocs(docs);waiting[c]=w;need.delete(c);if(!need.size)ready=true;render()},bad));
  offs.push(MaryamCloud.watch('settings',(docs,w)=>{S.budget=+(docs.find(d=>d[0]==='main')?.[1]?.budget)||0;waiting.settings=w;render()},()=>{}));
  render();
}
function cloudBoot(){
  MaryamCloud.onUser(u=>{
    if(u)return u.id===user?.id?0:openAccount(u);
    if(user){user=null;wipe()}
    if(flag(GUEST))goLocal('');else{render();login(true)}
  });
}
function account(){
  const on=!!window.MaryamCloud;$('account').hidden=!on||!mode;if(!on||!mode)return;
  const inn=mode==='cloud',w=Object.values(waiting).some(Boolean),n=inn&&ready&&!flag(LS+'-skip-'+user.id)?localCount():0;
  $('accWho').textContent=inn?user.email:'بتستخدم التطبيق من غير حساب';
  $('accState').textContent=inn?(w?'آخر تعديلات محفوظة على الموبايل، وهتترفع على حسابك أول ما النت ييجي':'كل حاجة محفوظة على حسابك'):'اعمل حساب علشان بياناتك تتحفظ على الإنترنت وتلاقيها على أي جهاز';
  $('accBtn').textContent=inn?'خروج من الحساب':'دخول أو حساب جديد';
  $('move').hidden=!n;if(n)$('moveSay').textContent=`فيه ${n} تسجيل على الموبايل ده من قبل الحساب. تضيفهم لحسابك؟`;
}
$('accBtn').onclick=async()=>{
  if(mode==='local'){login(true);$('lMail').focus();return}
  if(Object.values(waiting).some(Boolean))return toast('فيه تعديلات لسه ما اترفعتش. شغّل النت واستنى لحظة وبعدها اخرج');
  try{await MaryamCloud.signOut()}catch(e){console.error(e);toast('الخروج ما تمش. جرّب تاني')}};
$('moveNo').onclick=()=>{flag(LS+'-skip-'+user.id,'1');render()};
$('moveYes').onclick=()=>{
  let v;try{v=JSON.parse(localStorage.getItem(LS))}catch{return}
  for(const c of ['home','work'])for(const [d,items] of Object.entries(v?.[c]||{}))if(isDay(d)&&Object.keys(items).length)MaryamCloud.putDay(c,d,items).catch(cloudFail);
  if(!S.budget&&+v.budget)MaryamCloud.putSettings({budget:+v.budget}).catch(cloudFail);
  flag(LS+'-moved',JSON.stringify(v));flag(LS,null);toast('اتضافوا لحسابك');render()};
let making=false;
const lUi=()=>{$('lTitle').textContent=making?'اعمل حساب جديد':'ادخل على حسابك';$('lGo').textContent=making?'اعمل الحساب':'دخول';$('lSwap').textContent=making?'عندي حساب، ادخل':'ما عنديش حساب، اعمل واحد';$('lForgot').hidden=making;$('lPass').autocomplete=making?'new-password':'current-password';$('lErr').textContent=''};
$('lSwap').onclick=()=>{making=!making;lUi()};
$('lShow').onchange=e=>$('lPass').type=e.target.checked?'text':'password';
$('lGuest').onclick=()=>{flag(GUEST,'1');login(false);if(mode!=='local')goLocal('')};
const lMsg=e=>({'auth/invalid-credential':'الإيميل أو كلمة السر غلط','auth/wrong-password':'الإيميل أو كلمة السر غلط','auth/user-not-found':'الإيميل أو كلمة السر غلط','auth/email-already-in-use':'الإيميل ده عليه حساب. ادخل بيه','auth/invalid-email':'الإيميل مكتوب غلط','auth/missing-email':'اكتب الإيميل','auth/weak-password':'كلمة السر لازم تكون 6 حروف أو أكتر','auth/network-request-failed':'مفيش نت. أول دخول بس هو اللي محتاج نت','auth/too-many-requests':'محاولات كتير. استنى شوية وجرّب تاني','auth/user-disabled':'الحساب ده متوقف'}[e?.code]||'حصلت مشكلة. جرّب تاني');
$('loginForm').onsubmit=async e=>{
  e.preventDefault();if(signing)return;const m=$('lMail').value.trim(),p=$('lPass').value;
  if(!m)return fail('lErr','اكتب الإيميل','lMail');if(p.length<6)return fail('lErr','كلمة السر لازم تكون 6 حروف أو أكتر','lPass');
  signing=true;$('lGo').disabled=true;$('lErr').textContent='';
  try{await(making?MaryamCloud.signUp(m,p):MaryamCloud.signIn(m,p));$('lPass').value='';making=false;lUi()}
  catch(x){$('lErr').textContent=lMsg(x)}finally{signing=false;$('lGo').disabled=false}};
$('lForgot').onclick=async()=>{const m=$('lMail').value.trim();if(!m)return fail('lErr','اكتب إيميلك الأول','lMail');
  try{await MaryamCloud.reset(m);$('lErr').textContent='';toast('لو الإيميل ده عليه حساب، هتوصلك رسالة لتغيير كلمة السر')}catch(x){$('lErr').textContent=lMsg(x)}};

async function boot(){
  if(window.MaryamCloud)return cloudBoot();
  if(!window.claude?.use)return goLocal('');
  let slow=setTimeout(()=>notice('لسه بنحاول نوصل لبياناتك…'),10000);
  try{db=await claude.use('db')}catch{db=null}
  if(!db){clearTimeout(slow);return goLocal('البيانات هتتحفظ على الجهاز ده بس. سجّل دخولك في Claude علشان تلاقيها على كل أجهزتك.')}
  mode='db';const need=new Set(['home','work']);
  const ok=c=>{need.delete(c);if(!need.size){clearTimeout(slow);notice('');ready=true}render()};
  const bad=()=>{clearTimeout(slow);notice('الاتصال بالبيانات وقف. اقفل الصفحة وافتحها تاني قبل ما تسجّل حاجة.');ready=false;render()};
  for(const c of ['home','work'])db.collection(c).onSnapshot(q=>{
    S[c]=fromDocs(q.docs.map(x=>[x.id,x.data()]));if(!q.metadata.fromCache)ok(c);else render()},bad);
  db.doc('settings/main').onSnapshot(s=>{S.budget=+s.data()?.budget||0;render()},()=>{});
}

/* ---------- reading ---------- */
const list=(col,d)=>Object.entries(S[col][d]||{}).map(([id,v])=>({id,d,...v})).sort((a,b)=>(a.at||0)-(b.at||0));
const days=(col,m)=>Object.keys(S[col]).filter(d=>!m||d.startsWith(m)).sort();
const all=(col,m)=>days(col,m).flatMap(d=>list(col,d));
const sum=(a,f)=>a.reduce((s,x)=>s+(+f(x)||0),0);
const spent=a=>sum(a.filter(x=>x.b),x=>x.t);
const uPrice=x=>x.q>0?x.t/x.q:0;
function prevBuy(x){ // the last purchase of the same thing in the same unit, before x
  const n=norm(x.n);let best=null;
  for(const y of all('home')){if(y.id===x.id||!y.b||!(y.t>0)||y.u!==x.u||norm(y.n)!==n)continue;
    if(y.d>x.d||(y.d===x.d&&(y.at||0)>=(x.at||Infinity)))continue;if(!best||y.d>best.d||(y.d===best.d&&y.at>best.at))best=y}
  return best}
function change(x,u){const p=x.b&&x.t>0&&prevBuy(x);if(!p)return'';const c=r2(uPrice(x)-uPrice(p));
  return Math.abs(c)<.01?'':`<span class="${c>0?'up':'down'}">${c>0?'زاد':'نزل'} ${fmt(Math.abs(c))}${u?' عن آخر مرة':''}</span>`}
const work=m=>{const a=all('work',m),j=a.filter(x=>x.k!=='exp'),e=a.filter(x=>x.k==='exp');
  const job=sum(j,x=>x.a),got=sum(j,x=>x.r),exp=sum(e,x=>x.a);return{a,job,got,exp,owe:job-got,net:got-exp}};

/* ---------- view state ---------- */
const V={tab:'day',day:today(),month:today().slice(0,7),cat:'veg',edit:null,wEdit:null};
const TABS=['day','month','work'];
let lastToday=today();

function render(){
  for(const t of TABS){$(t).hidden=V.tab!==t;$('tab-'+t).setAttribute('aria-selected',V.tab===t)}
  hero();({day:rDay,month:rMonth,work:rWork})[V.tab]();
  $('iSave').disabled=$('wSave').disabled=!ready;$('backup').hidden=mode!=='local';account();
}
function hero(){
  const big=n=>ready?`${esc(fmt(n))} <small>جنيه</small>`:'…';let l,n,s='';
  if(V.tab==='day'){l=V.day===today()?'اتصرف النهارده':'اتصرف يوم '+dName(V.day);n=spent(list('home',V.day));const m=V.day.slice(0,7);s=`${MN[+m.slice(5)-1]} كله: ${egp(spent(all('home',m)))}`}
  else if(V.tab==='month'){l='اتصرف على البيت في '+mName(V.month);n=spent(all('home',V.month));const p=addM(V.month,-1),o=spent(all('home',p));
    if(o)s=n===o?`زي ${MN[+p.slice(5)-1]} بالظبط`:`${n>o?'أكتر':'أقل'} من ${MN[+p.slice(5)-1]} بـ ${egp(Math.abs(n-o))}`}
  else{const w=work(V.month);l='صافي شغلي في '+mName(V.month);n=w.net;s=w.owe>0?`ولسه ليك ${egp(w.owe)}`:'اللي وصلك ناقص مصاريف الشغل'}
  $('heroLabel').textContent=l;$('heroNum').innerHTML=big(n);$('heroSub').textContent=ready?s:'بنفتح الدفتر';
}
const pic=c=>`<img src="img/${c}.webp" alt="">`;
const OWN={جزر:'carrot',باذنجان:'eggplant',فلفل:'pepper',خيار:'cucumber',بروكلي:'broccoli'};
const itemPic=x=>pic(OWN[norm(x.n)]||cat(x.c).id);
function rDay(){
  const t=today(),d=V.day,a=list('home',d);
  $('dayTitle').textContent=(d===t?'النهارده، ':'')+dName(d);$('dayPick').value=d;$('goToday').hidden=d===t;
  const st=addD(d,-((day(d).getDay()+1)%7)); // week starts Saturday
  $('week').innerHTML=Array.from({length:7},(_,i)=>{const k=addD(st,i),v=spent(list('home',k));
    return `<button data-d="${k}" aria-pressed="${k===d}" class="${k===t?'now':''}" aria-label="${dName(k)}، ${egp(v)}">${WD[day(k).getDay()]}<b>${day(k).getDate()}</b><i>${v?fmt(Math.round(v)):'–'}</i></button>`}).join('');
  $('items').innerHTML=a.map(x=>{
    return `<li data-id="${esc(x.id)}"><button class="tick" role="checkbox" aria-checked="${!!x.b}" aria-label="${esc(x.n)} اتشترى"></button>${itemPic(x)}<div><div class="t">${esc(x.n)}</div><small>${fmt(x.q)} ${esc(x.u)}${x.t?` × ${fmt(uPrice(x))}`:''} ${change(x,1)}</small></div><div><div class="m">${x.t?fmt(x.t):'–'}</div><div class="ed"><button data-a="e" aria-label="عدّل ${esc(x.n)}">عدّل</button><button data-a="x" aria-label="امسح ${esc(x.n)}">امسح</button></div></div></li>`}).join('')
    ||`<li class="empty"><img src="img/${ready?'veg':'other'}.webp" alt=""><b>${ready?'لسه مفيش طلبات في اليوم ده':'بنفتح الدفتر…'}</b><small>${ready?'اختار القسم واكتب أول طلب بسعره':''}</small></li>`;
  const w=a.filter(x=>!x.b);$('copyList').hidden=!w.length;
  $('dayFoot').textContent=w.length?`لسه ناقص ${w.length===1?'طلب واحد':w.length===2?'طلبين':w.length+(w.length<11?' طلبات':' طلب')}${sum(w,x=>x.t)?'، حوالي '+egp(sum(w,x=>x.t)):''}`:'';
  const late=d===t?all('home').filter(x=>!x.b&&x.d<t):[];
  $('late').hidden=!late.length;$('late').innerHTML=late.length?`فيه طلبات من أيام فاتت لسه ما اتشترتش: ${esc(late.slice(0,4).map(x=>x.n).join('، '))}${late.length>4?'…':''} <button id="pull">انقلها للنهارده</button>`:'';
  if(document.activeElement!==$('iName'))chips();
}
function rMonth(){
  const m=V.month,n=daysIn(m),a=all('home',m).filter(x=>x.b),tot=spent(a),per=Array.from({length:n},(_,i)=>spent(list('home',m+'-'+pad(i+1)))),mx=Math.max(...per);
  $$('.mTitle').forEach(e=>e.textContent=mName(m));
  let topped=false;
  $('bars').innerHTML=per.map((v,i)=>{const h=mx?v/mx*84:0,top=v&&v===mx&&!topped&&(topped=true);
    return `<button data-d="${m}-${pad(i+1)}" ${top?`class="top" data-v="${fmt(v)}" style="--h:${h}%"`:''} aria-label="${dName(m+'-'+pad(i+1))}، ${egp(v)}"><i style="height:${h}%"></i></button>`}).join('');
  $('ticks').innerHTML=per.map((_,i)=>`<span>${i===0||(i+1)%5===0?i+1:''}</span>`).join('');
  $('barTip').textContent=mx?'':'مفيش مصروف متسجل في الشهر ده';
  const used=per.filter(Boolean).length,now=today(),span=m===now.slice(0,7)?+now.slice(8):n;
  $('mStats').innerHTML=[['متوسط اليوم',egp(Math.round(tot/span))],['أيام اتصرف فيها',used],['عدد الطلبات',a.length]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  if(document.activeElement!==$('budget'))$('budget').value=S.budget?fmt(S.budget):'';
  $('budgetBar').hidden=$('budgetSay').hidden=!S.budget;
  if(S.budget){const l=S.budget-tot;$('budgetBar').firstElementChild.style.cssText=`width:${Math.min(100,tot/S.budget*100)}%`+(l<0?';background:#a8001f':'');$('budgetSay').textContent=l<0?`عديت الميزانية بـ ${egp(-l)}`:`فاضل ${egp(l)} من الميزانية`}
  const cs=CATS.map(c=>[c,spent(a.filter(x=>cat(x.c).id===c[0]))]).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]);
  $('catBars').innerHTML=cs.map(([c,v])=>`<li>${pic(c[0])}<span>${c[1]}</span><b>${egp(v)}</b><div class="track"><i style="width:${v/cs[0][1]*100}%"></i></div></li>`).join('')||'<li style="display:block">الأقسام هتظهر هنا أول ما تسجّل طلبات</li>';
  const ms=[...new Set([...days('home'),...days('work')].map(d=>d.slice(0,7)))].sort().reverse().slice(0,12).map(k=>[k,spent(all('home',k)),work(k)]).filter(x=>x[1]||x[2].a.length),mm=Math.max(1,...ms.map(x=>x[1]));
  $('monthBars').innerHTML=ms.map(([k,v,w])=>`<li><button data-m="${k}"><span>${mName(k)}</span><b>${egp(v)}</b><div class="track"><i style="width:${v/mm*100}%"></i></div>${w.a.length?`<small>صافي الشغل ${egp(w.net)}</small>`:''}</button></li>`).join('')||'<li>كل شهر هيظهر هنا بمصروفه</li>';
  prices(a);
  $('dayList').innerHTML=days('home',m).reverse().map(d=>[d,list('home',d)]).filter(x=>x[1].length).map(([d,l])=>`<li><button data-d="${d}"><div><div class="t">${dName(d)}</div><small>${esc(l.slice(0,6).map(x=>x.n).join('، '))}${l.length>6?'…':''}</small></div><div class="m">${fmt(spent(l))}</div></button></li>`).join('')||'<li style="padding:12px 0">مفيش أيام متسجلة في الشهر ده</li>';
}
function prices(a=all('home',V.month).filter(x=>x.b)){
  const g=new Map();for(const x of a){const k=norm(x.n)+'|'+x.u,o=g.get(k)||{x,q:0,t:0};o.q+=+x.q;o.t+=+x.t;if(x.t>0)o.x=x;g.set(k,o)}
  const f=norm($('find').value);
  $('prices').tBodies[0].innerHTML=[...g.values()].filter(o=>norm(o.x.n).includes(f)).sort((p,q)=>q.t-p.t).map(o=>`<tr><td>${esc(o.x.n)}</td><td>${fmt(o.q)} ${esc(o.x.u)}</td><td>${fmt(uPrice(o.x))}<small>${change(o.x)}</small></td><td>${fmt(o.t)}</td></tr>`).join('')||`<tr><td colspan="4">${f?'مفيش صنف بالاسم ده في الشهر ده':'أسعار الأصناف هتتجمع هنا'}</td></tr>`;
}
function rWork(){
  const w=work(V.month);$$('.mTitle').forEach(e=>e.textContent=mName(V.month));
  $('wStats').innerHTML=[['شغل بكام',w.job],['وصلك',w.got],['لسه ليك',w.owe],['مصاريف الشغل',w.exp]].map(([k,v])=>`<div><dt>${k}</dt><dd>${egp(v)}</dd></div>`).join('');
  $('wItems').innerHTML=w.a.sort((x,y)=>y.d.localeCompare(x.d)||y.at-x.at).map(x=>{const e=x.k==='exp',o=r2(x.a-(x.r||0));
    return `<li data-id="${esc(x.id)}" data-day="${x.d}">${pic(e?'coins':'work')}<div><div class="t">${esc(x.n)}</div><small>${dName(x.d)}${x.who?'، '+esc(x.who):''}${x.note?'<br>'+esc(x.note):''}</small><small>${e?'مصروف شغل':o<=0?'<span class="ok">وصل كله</span>':`<span class="up">لسه ${egp(o)}</span>`}</small></div><div><div class="m">${fmt(e?-x.a:x.a)}</div><div class="ed">${!e&&o>0?'<button data-a="p">وصل</button>':''}<button data-a="e" aria-label="عدّل ${esc(x.n)}">عدّل</button><button data-a="x" aria-label="امسح ${esc(x.n)}">امسح</button></div></div></li>`}).join('')
    ||'<li class="empty"><img src="img/work.webp" alt=""><b>لسه مفيش شغل متسجل في الشهر ده</b><small>سجّل الخدمة وسعرها، والحساب هيتجمع لوحده</small></li>';
  const by=new Map();for(const x of all('work'))if(x.k!=='exp'&&x.a-(x.r||0)>.004){const k=norm(x.who),o=by.get(k)||{n:x.who||'من غير اسم',v:0};o.v+=x.a-(x.r||0);by.set(k,o)}
  $('oweBox').hidden=!by.size;$('owe').innerHTML=[...by.values()].sort((a,b)=>b.v-a.v).map(o=>`<li><span>${esc(o.n)}</span><span>${egp(o.v)}</span></li>`).join('');
}

/* ---------- item form ---------- */
$('cats').innerHTML=CATS.map(c=>`<button type="button" role="radio" data-c="${c[0]}">${pic(c[0])}${c[1]}</button>`).join('');
$('iUnit').innerHTML=UNITS.map(u=>`<option>${u}</option>`).join('');
function setCat(c,unit=true){V.cat=c;$$('#cats button').forEach(b=>b.setAttribute('aria-checked',b.dataset.c===c));if(unit)$('iUnit').value=cat(c).unit;chips();calc()}
const known=n=>{n=norm(n);if(!n)return null;const h=all('home').filter(x=>norm(x.n)===n).pop();if(h)return{c:cat(h.c).id,u:h.u};const p=CATS.find(c=>c[3].some(s=>norm(s)===n));return p&&{c:p[0],u:p[2]}};
function chips(){
  const q=norm($('iName').value),seen=new Map(),h=all('home');
  for(const x of h){const k=norm(x.n),o=seen.get(k)||{n:x.n,c:cat(x.c).id,s:0};o.s++;o.c=cat(x.c).id;seen.set(k,o)}
  for(const c of CATS)for(const n of c[3])if(!seen.has(norm(n)))seen.set(norm(n),{n,c:c[0],s:0});
  const l=[...seen].filter(([k,o])=>q?k.includes(q)&&k!==q:o.c===V.cat).map(x=>x[1]).sort((a,b)=>b.s-a.s).slice(0,q?6:9);
  $('chips').innerHTML=l.map(o=>`<button type="button">${esc(o.n)}</button>`).join('');
}
const editing=()=>V.edit&&S.home[V.edit.d]?.[V.edit.id];
function calc(){
  const q=num($('iQty').value),p=num($('iPrice').value),u=$('iUnit').value,n=$('iName').value.trim();
  $('calc').textContent=q>0&&p>=0?($('iPer').value==='u'?`${fmt(q)} ${u} × ${fmt(p)} = ${egp(q*p)}`:`${egp(p)}، يعني ال${u} بـ ${fmt(p/q)}`):'';
  const l=n&&prevBuy({id:V.edit?.id,n,u,d:V.day,at:editing()?.at});
  $('lastPrice').hidden=!l;if(l){$('lastPrice').innerHTML=`آخر مرة: ال${esc(u)} بـ ${egp(uPrice(l))}، ${dName(l.d)} <button type="button">نفس السعر</button>`;$('lastPrice').lastElementChild.onclick=()=>{$('iPrice').value=r2(uPrice(l));$('iPer').value='u';calc()}}
}
const setR=(n,v)=>$$(`input[name=${n}]`).forEach(r=>r.checked=r.value===v), getR=n=>$$(`input[name=${n}]`).find(r=>r.checked).value;
function resetItem(){V.edit=null;for(const [i,v] of [['iName',''],['iQty','1'],['iPrice',''],['iPer','u']])$(i).value=v;$('iUnit').value=cat(V.cat).unit;$('iErr').textContent='';itemUi();chips();calc()}
function itemUi(){$('itemFormTitle').textContent=V.edit?'عدّل الطلب':'اكتب طلب جديد';$('iSave').textContent=V.edit?'احفظ التعديل':'ضيف الطلب';$('iCancel').hidden=!V.edit}
function editItem(x,bought){V.edit={d:x.d,id:x.id};setCat(cat(x.c).id,false);if(![...$('iUnit').options].some(o=>o.value===x.u))$('iUnit').add(new Option(x.u));
  $('iName').value=x.n;$('iQty').value=x.q;$('iUnit').value=x.u;$('iPer').value=x.pm||'u';$('iPrice').value=x.t||x.b?r2(x.pm==='t'?x.t:uPrice(x)):'';setR('iB',bought||x.b?'1':'0');$('iErr').textContent='';itemUi();chips();calc();
  $('itemForm').scrollIntoView({block:'start'});$(bought?'iPrice':'iName').focus({preventScroll:true})}
$('cats').onclick=e=>{const b=e.target.closest('button');if(b)setCat(b.dataset.c)};
const pick=()=>{const k=known($('iName').value);if(k){setCat(k.c,false);$('iUnit').value=k.u}chips();calc()};
$('chips').onclick=e=>{if(e.target.tagName==='BUTTON'){$('iName').value=e.target.textContent;pick();$('iPrice').focus()}};
$('iName').oninput=pick;for(const i of ['iQty','iPrice'])$(i).oninput=calc;for(const i of ['iUnit','iPer'])$(i).onchange=calc;
$('iCancel').onclick=resetItem;
const fail=(e,t,f)=>{$(e).textContent=t;$(f).focus()};
$('itemForm').onsubmit=async e=>{
  e.preventDefault();if(!ready)return;
  const n=$('iName').value.trim(),q=num($('iQty').value),b=getR('iB')==='1',ps=$('iPrice').value.trim(),p=ps?num(ps):0,pm=$('iPer').value;
  if(!n)return fail('iErr','اكتب اسم الطلب','iName');if(!(q>0))return fail('iErr','اكتب الكمية رقم أكبر من صفر','iQty');
  if(isNaN(p))return fail('iErr','السعر لازم يكون رقم','iPrice');if(b&&!ps)return fail('iErr','اكتب السعر علشان يتحسب، أو اختار «لسه هيتشترى»','iPrice');
  const ed=V.edit,o=editing(),d=ed?ed.d:V.day,id=ed?ed.id:uid();
  const v={n,c:V.cat,q,u:$('iUnit').value,t:r2(pm==='u'?p*q:p),pm,b,at:o?.at||Date.now()};
  resetItem();try{await put('home',d,id,v)}catch{}
};
$('items').onclick=e=>{
  const li=e.target.closest('li[data-id]'),b=e.target.closest('button');if(!li||!b||!ready)return;
  const id=li.dataset.id,d=V.day,x={id,d,...S.home[d][id]},{id:_,d:__,...raw}=x;
  if(b.className==='tick'){if(!x.b&&!x.t){editItem(x,true);return}put('home',d,id,{...raw,b:!x.b}).catch(()=>{})}
  else if(b.dataset.a==='e')editItem(x);
  else{if(V.edit?.id===id)resetItem();put('home',d,id,null).then(()=>toast(`اتمسح: ${x.n}`,'رجّعه',()=>put('home',d,id,raw).catch(()=>{}))).catch(()=>{})}
};
$('late').onclick=async e=>{if(e.target.id!=='pull')return;const t=today();
  for(const x of all('home').filter(x=>!x.b&&x.d<t)){const{id,d,...raw}=x;try{await put('home',t,id,raw);await put('home',d,id,null)}catch{break}}};
$('copyList').onclick=async()=>{const t=list('home',V.day).filter(x=>!x.b).map(x=>`- ${x.n}: ${fmt(x.q)} ${x.u}`).join('\n');
  try{if(window.MaryamApp)MaryamApp.copy(t);else await navigator.clipboard.writeText(t);toast('القايمة اتنسخت، ابعتها على واتساب')}catch{toast('النسخ مش متاح هنا')}};

/* ---------- work form ---------- */
function wUi(){const e=getR('wK')==='exp';$('wWhoBox').hidden=$('wPaidBox').hidden=$('paidChips').hidden=e;$('wNameL').textContent=e?'المصروف':'الخدمة';$('wName').placeholder=e?'مثلًا: اشتراك برنامج':'مثلًا: مونتاج فيديو';$('wAmtL').textContent=e?'المبلغ':'السعر المتفق عليه';
  $('workFormTitle').textContent=V.wEdit?'عدّل التسجيل':'سجّل شغل جديد';$('wSave').textContent=V.wEdit?'احفظ التعديل':'سجّل';$('wCancel').hidden=!V.wEdit}
let wDateTouched=false;
function resetWork(){V.wEdit=null;wDateTouched=false;for(const i of ['wName','wWho','wAmt','wPaid','wNote'])$(i).value='';$('wDate').value=today();$('wErr').textContent='';wUi()}
$$('input[name=wK]').forEach(r=>r.onchange=wUi);$('wCancel').onclick=resetWork;$('wDate').onchange=()=>wDateTouched=true;
$('paidChips').onclick=e=>{const p=e.target.dataset.p;if(p==null)return;const a=num($('wAmt').value);if(isNaN(a))return fail('wErr','اكتب السعر الأول','wAmt');$('wErr').textContent='';$('wPaid').value=r2(a*p)};
$('workForm').onsubmit=async e=>{
  e.preventDefault();if(!ready)return;
  const k=getR('wK'),n=$('wName').value.trim(),a=num($('wAmt').value),rs=$('wPaid').value.trim(),r=k==='exp'?0:rs?num(rs):0;
  const d=wDateTouched||V.wEdit?$('wDate').value:today();
  if(!n)return fail('wErr',k==='exp'?'اكتب المصروف كان على إيه':'اكتب الخدمة','wName');if(!(a>0))return fail('wErr','اكتب المبلغ رقم أكبر من صفر','wAmt');
  if(isNaN(r)||r>a)return fail('wErr','اللي وصلك لازم يكون رقم مش أكبر من السعر','wPaid');if(!isDay(d))return fail('wErr','اختار التاريخ','wDate');
  const ed=V.wEdit,o=ed&&S.work[ed.d]?.[ed.id],id=ed?ed.id:uid(),v={k,n,who:k==='exp'?'':$('wWho').value.trim(),a:r2(a),r:r2(r),note:$('wNote').value.trim(),at:o?.at||Date.now()};
  resetWork();V.month=d.slice(0,7);
  try{await put('work',d,id,v);if(ed&&ed.d!==d)await put('work',ed.d,id,null)}catch{}
};
$('wItems').onclick=e=>{
  const li=e.target.closest('li[data-id]'),b=e.target.closest('button');if(!li||!b||!ready)return;
  const id=li.dataset.id,d=li.dataset.day,x=S.work[d][id];
  if(b.dataset.a==='p')put('work',d,id,{...x,r:x.a}).then(()=>toast('اتسجّل إنه وصل كله','تراجع',()=>put('work',d,id,x).catch(()=>{}))).catch(()=>{});
  else if(b.dataset.a==='x'){if(V.wEdit?.id===id)resetWork();put('work',d,id,null).then(()=>toast(`اتمسح: ${x.n}`,'رجّعه',()=>put('work',d,id,x).catch(()=>{}))).catch(()=>{})}
  else{V.wEdit={d,id};setR('wK',x.k==='exp'?'exp':'job');for(const [i,v] of [['wName',x.n],['wWho',x.who||''],['wAmt',x.a],['wPaid',x.r||''],['wNote',x.note||''],['wDate',d]])$(i).value=v;$('wErr').textContent='';wUi();$('workForm').scrollIntoView({block:'start'});$('wName').focus({preventScroll:true})}
};

/* ---------- navigation ---------- */
const goDay=d=>{if(!isDay(d))return;if(V.edit&&V.edit.d!==d)resetItem();V.day=d;if(V.tab!=='day')go('day');else{render();calc()}};
function go(t){V.tab=t;if(location.hash.slice(1)!==t)history.replaceState(null,'','#'+t);render();if(t==='month')loadXls().catch(()=>{})}
$$('nav button').forEach(b=>b.onclick=()=>go(b.dataset.tab));
addEventListener('hashchange',()=>{const t=location.hash.slice(1);if(TABS.includes(t)&&t!==V.tab)go(t)});
$('week').onclick=e=>{const b=e.target.closest('button');if(b)goDay(b.dataset.d)};
$('weekPrev').onclick=()=>goDay(addD(V.day,-7));$('weekNext').onclick=()=>goDay(addD(V.day,7));$('goToday').onclick=()=>goDay(today());
$('dayPick').onchange=e=>goDay(e.target.value);$('dayPick').onclick=e=>{try{e.target.showPicker()}catch{}};
$$('[data-mv]').forEach(b=>b.onclick=()=>{V.month=addM(V.month,+b.dataset.mv);render()});
const openDay=e=>{const b=e.target.closest('[data-d]');if(b){goDay(b.dataset.d);$('day').scrollIntoView()}};
$('bars').onclick=$('dayList').onclick=openDay;
const tip=e=>{const b=e.target.closest('[data-d]');if(b)$('barTip').textContent=b.getAttribute('aria-label')};
$('bars').onpointerover=$('bars').onfocusin=tip;$('bars').addEventListener('focusin',tip);$('bars').onpointerleave=()=>$('barTip').textContent='';
$('monthBars').onclick=e=>{const b=e.target.closest('[data-m]');if(b){V.month=b.dataset.m;render();$('month').scrollIntoView()}};
$('find').oninput=()=>prices();
$('budget').onchange=e=>{const s=e.target.value.trim(),v=s?num(s):0;if(isNaN(v)){toast('الميزانية لازم تكون رقم');e.target.value=S.budget?fmt(S.budget):'';return}if(ready&&v!==S.budget)setBudget(v)};
let tt;function toast(m,a,fn){const t=$('toast');t.firstElementChild.textContent=m;const b=t.lastElementChild;b.textContent=a||'';b.onclick=()=>{t.hidden=true;fn?.()};t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,a?8000:4500)}
setInterval(()=>{const t=today();if(t===lastToday)return;if(V.day===lastToday&&!V.edit)V.day=t;if(V.month===lastToday.slice(0,7))V.month=t.slice(0,7);if(!wDateTouched&&!V.wEdit)$('wDate').value=t;lastToday=t;render()},30000);

/* ---------- Excel ---------- */
let xl;const loadXls=()=>xl??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='exceljs.min.js';s.onload=()=>ok(window.ExcelJS);s.onerror=()=>{xl=null;s.remove();no()};document.head.append(s)});
function book(X,m){
  const wb=new X.Workbook(),H='طلبات البيت',W='شغلي',D='يوم بيوم',MF='#,##0.00';
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}});
  const f=(formula,result)=>({formula,result});
  const sheet=(name,cols,frozen)=>{const s=wb.addWorksheet(name,{views:[{rightToLeft:true,state:frozen?'frozen':'normal',ySplit:frozen||0,showGridLines:!frozen}],pageSetup:{orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0}});s.columns=cols.map(width=>({width}));s.properties.defaultRowHeight=19;return s};
  const headRow=r=>{r.height=24;r.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill=fill('FFD3165F');c.alignment={horizontal:'center',vertical:'middle'}})};
  const totRow=r=>r.eachCell(c=>{c.font={bold:true};c.fill=fill('FFFFD3E4')});
  const xd=k=>{const [y,mo,d]=k.split('-').map(Number);return new Date(Date.UTC(y,mo-1,d))};
  const sum0=sheet('ملخص الشهر',[34,20]);
  const h=all('home',m),wk=work(m),s1=sheet(H,[13,11,24,16,10,10,13,14,15],1);
  headRow(s1.addRow(['التاريخ','اليوم','الطلب','القسم','الكمية','الوحدة','سعر الوحدة','الإجمالي','الحالة']));
  h.forEach((x,i)=>{const r=i+2;s1.addRow([xd(x.d),WD[day(x.d).getDay()],x.n,cat(x.c).name,x.q,x.u,uPrice(x),f(`ROUND(E${r}*G${r},2)`,r2(x.t)),x.b?'اتشترى':'لسه'])});
  const e1=Math.max(2,h.length+1),R=c=>`'${H}'!$${c}$2:$${c}$${e1}`,tot=spent(h);
  s1.getColumn(1).numFmt='yyyy-mm-dd';s1.getColumn(7).numFmt=s1.getColumn(8).numFmt=MF;
  if(h.length){s1.autoFilter=`A1:I${e1}`;totRow(s1.addRow(['المجموع','','','','','','',f(`SUMIF(I2:I${e1},"اتشترى",H2:H${e1})`,tot),'اللي اتشترى بس']))}
  const s2=sheet(D,[14,12,14,16],1);headRow(s2.addRow(['التاريخ','اليوم','عدد الطلبات','المصروف']));const n=daysIn(m);
  for(let i=1;i<=n;i++){const k=m+'-'+pad(i),l=list('home',k).filter(x=>x.b),r=i+1;s2.addRow([xd(k),WD[day(k).getDay()],f(`COUNTIFS(${R('A')},A${r},${R('I')},"اتشترى")`,l.length),f(`SUMIFS(${R('H')},${R('A')},A${r},${R('I')},"اتشترى")`,spent(l))])}
  totRow(s2.addRow(['المجموع','',f(`SUM(C2:C${n+1})`,h.filter(x=>x.b).length),f(`SUM(D2:D${n+1})`,tot)]));s2.getColumn(1).numFmt='yyyy-mm-dd';s2.getColumn(4).numFmt=MF;
  const s3=sheet(W,[13,14,30,20,14,14,14,30],1);headRow(s3.addRow(['التاريخ','النوع','البيان','العميل','المبلغ','وصل منه','لسه','ملاحظة']));
  wk.a.forEach((x,i)=>{const j=x.k!=='exp',r=i+2;s3.addRow([xd(x.d),j?'خدمة':'مصروف',x.n,x.who||'',x.a,j?x.r||0:null,j?f(`E${r}-F${r}`,r2(x.a-(x.r||0))):null,x.note||''])});
  s3.getColumn(1).numFmt='yyyy-mm-dd';for(const c of [5,6,7])s3.getColumn(c).numFmt=MF;
  const e3=Math.max(2,wk.a.length+1),Q=c=>`'${W}'!$${c}$2:$${c}$${e3}`;if(wk.a.length)s3.autoFilter=`A1:H${e3}`;
  const t=sum0.addRow(['طلبات مريم، '+mName(m)]);t.font={bold:true,size:18,color:{argb:'FFD3165F'}};t.height=32;sum0.addRow([]);
  const line=(a,b,big)=>{const r=sum0.addRow([a,b]);r.getCell(2).numFmt=MF;if(big)totRow(r);return r.number};
  const start=()=>sum0.rowCount+1;
  headRow(sum0.addRow(['مصروف البيت','جنيه']));const a0=start();
  CATS.forEach(c=>line(c[1],f(`SUMIFS(${R('H')},${R('D')},A${start()},${R('I')},"اتشترى")`,spent(h.filter(x=>cat(x.c).id===c[0])))));
  const hT=line('إجمالي البيت',f(`SUM(B${a0}:B${sum0.rowCount})`,tot),1);sum0.addRow([]);
  headRow(sum0.addRow(['شغلي','جنيه']));
  line('شغل بكام',f(`SUMIF(${Q('B')},"خدمة",${Q('E')})`,wk.job));const g=line('وصلني',f(`SUM(${Q('F')})`,wk.got));line('لسه ليا',f(`SUM(${Q('G')})`,wk.owe));const x=line('مصاريف الشغل',f(`SUMIF(${Q('B')},"مصروف",${Q('E')})`,wk.exp));
  const nT=line('صافي الشغل',f(`B${g}-B${x}`,wk.net),1);sum0.addRow([]);
  line('صافي الشغل بعد مصروف البيت',f(`B${nT}-B${hT}`,wk.net-tot),1);
  return wb;
}
const b64=buf=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(new Blob([buf]))});
let nativeDone=null;window.onNativeSave=s=>{nativeDone?.(s);nativeDone=null}; // called by MainActivity
async function saveFile(filename,mime,buf){ // resolves true when saved, false when the person backed out
  if(window.MaryamApp){const data=await b64(buf);const s=await new Promise(ok=>{nativeDone?.('declined');nativeDone=ok;MaryamApp.save(filename,mime,data)});if(s==='error')throw Error('native save');return s==='saved'}
  if(window.claude?.use){const dl=await claude.use('downloads');if(!dl){toast('التنزيل مش متاح هنا. افتح التطبيق من المتصفح وإنت مسجّل دخول');return false}await dl.save({filename,data:new Blob([buf])});return true}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:mime}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return true}
async function exportXls(){
  const m=V.month,bs=$$('.xls');if(!all('home',m).length&&!all('work',m).length)return toast('مفيش حاجة متسجلة في الشهر ده');
  bs.forEach(b=>{b.disabled=true;b.textContent='بنجهّز الشيت…'});
  try{
    const X=await loadXls(),buf=await book(X,m).xlsx.writeBuffer(),filename=`طلبات مريم ${mName(m)}.xlsx`;
    if(await saveFile(filename,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buf))toast('الشيت اتحفظ');
  }catch(e){console.error(e);if(e?.code!=='declined')toast(e?.code==='host_unavailable'?'التطبيق ده مش بيحفظ ملفات. افتح الصفحة من المتصفح':'الشيت ما نزلش. جرّب تاني')}
  finally{bs.forEach(b=>{b.disabled=false;b.textContent='نزّل شيت Excel'})}
}
$$('.xls').forEach(b=>b.onclick=exportXls);

/* ---------- backup file, only where data lives on this device ---------- */
$('bkSave').onclick=async()=>{try{if(await saveFile(`طلبات مريم نسخة ${today()}.json`,'application/json',new TextEncoder().encode(JSON.stringify({app:LS,home:S.home,work:S.work,budget:S.budget}))))toast('النسخة الاحتياطية اتحفظت')}catch(e){console.error(e);toast('النسخة ما اتحفظتش. جرّب تاني')}};
$('bkOpen').onclick=()=>$('bkFile').click();
$('bkFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;let j;
  try{j=JSON.parse(await f.text())}catch{}
  if(j?.app!==LS)return toast('الملف ده مش نسخة احتياطية من طلبات مريم');
  const before=JSON.stringify(S),str=v=>String(v??'').slice(0,200),n=v=>Number.isFinite(+v)?+v:0;let c=0;
  const add=(col,make)=>{for(const [d,its] of Object.entries(j[col]||{}))if(isDay(d))for(const [id,x] of Object.entries(its||{}))if(x&&typeof x==='object'){(S[col][d]??={})[str(id)]=make(x);c++}};
  add('home',x=>({n:str(x.n),c:cat(x.c).id,q:n(x.q)||1,u:str(x.u),t:n(x.t),pm:x.pm==='t'?'t':'u',b:!!x.b,at:n(x.at)}));
  add('work',x=>({k:x.k==='exp'?'exp':'job',n:str(x.n),who:str(x.who),a:n(x.a),r:n(x.r),note:str(x.note),at:n(x.at)}));
  if(!S.budget)S.budget=n(j.budget);
  const undo=()=>{Object.assign(S,JSON.parse(before))};
  try{saveLocal()}catch{undo();render();return toast('المساحة مش كفاية، والنسخة ما رجعتش')}
  render();toast(`رجع ${c} تسجيل`,'تراجع',()=>{undo();saveLocal();render()})};

/* Android back button: leave an edit, then go to the first tab, then close */
window.onNativeBack=()=>{if(!$('login').hidden){if(mode==='local'){login(false);return true}return false}if(V.edit){resetItem();return true}if(V.wEdit){resetWork();return true}if(V.tab!=='day'){go('day');return true}return false};

/* ---------- start; keep typed text across republishes ---------- */
const FI=['iName','iQty','iUnit','iPrice','iPer','wName','wWho','wDate','wAmt','wPaid','wNote'];
function start(p){
  p=p||{};const h=location.hash.slice(1);if(TABS.includes(h))V.tab=h;
  setCat('veg');resetWork();
  if(p.v){for(const k of ['tab','day','month','edit','wEdit'])if(p.v[k]!==undefined)V[k]=p.v[k];if(CAT[p.v.cat])setCat(p.v.cat);for(const i of FI)if(p.f?.[i]!=null)$(i).value=p.f[i];setR('iB',p.b||'1');setR('wK',p.k||'job');wDateTouched=!!p.w;itemUi();wUi()}
  render();calc();if(V.tab==='month')loadXls().catch(()=>{});boot();
}
window.claude?.hot?.snapshot(()=>({v:{...V},f:Object.fromEntries(FI.map(i=>[i,$(i).value])),b:getR('iB'),k:getR('wK'),w:wDateTouched}));
if(window.claude?.hot?.ready)window.claude.hot.ready(start);else start(window.claude?.hot?.data);
}
