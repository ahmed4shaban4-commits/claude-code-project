const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
// home, month and work pages in a browser: local saving, a mock of the online store, and the Excel file
const A=path.join(__dirname,'../app'),S=fs.mkdtempSync(path.join(os.tmpdir(),'maryam-'))+'/';console.log('screenshots',S);
const T={html:'text/html',css:'text/css',js:'text/javascript',webp:'image/webp'};
(async()=>{
 const sv=http.createServer((q,r)=>{const f=path.join(A,decodeURIComponent(q.url.split('?')[0].replace(/^\/$/,'/index.html')));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[f.split('.').pop()]});r.end(fs.readFileSync(f))}).listen(0);
 const U='http://localhost:'+sv.address().port+'/',b=await chromium.launch();const errs=[];
 const seed=()=>{if(localStorage['talabat-maryam-v1'])return;const L=[['طماطم','veg','كيلو',2,18],['بطاطس','veg','كيلو',3,15],['بصل','veg','كيلو',2,14],['موز','fruit','كيلو',1,32],['فراخ','meat','كيلو',2,110],['لبن','dairy','علبة',2,42],['عيش بلدي','bread','رغيف',20,1.5],['رز','pantry','كيس',2,34],['زيت','pantry','زجاجة',1,85],['مسحوق غسيل','clean','كيس',1,130]];
  const pad=n=>String(n).padStart(2,'0'),now=new Date(),home={},work={};let id=0;
  for(let k=0;k<60;k++){if(k%4===3)continue;const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-k),key=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());home[key]={};for(let i=0;i<(k%3)+3;i++){const x=L[(k*3+i)%10],p=x[4]+(k%5)-1;home[key]['a'+id]={n:x[0],c:x[1],u:x[2],q:x[3],t:Math.round(x[3]*p*100)/100,pm:'u',b:!(k===0&&i===1)&&!(k===2&&i===0),at:d.getTime()+i};id++}
   if(k%9===0)work[key]={['w'+k]:{k:'job',n:'مونتاج فيديو ريلز',who:['أستاذ محمود','مكتب النور'][k/9%2],a:1500+k*20,r:k%2?0:1500,note:'',at:d.getTime()},['e'+k]:{k:'exp',n:'اشتراك برنامج',who:'',a:200,r:0,note:'',at:d.getTime()}}}
  localStorage['talabat-maryam-v1']=JSON.stringify({home,work,budget:6000})};
 for(const [n,w,h] of [['m',390,844],['d',1180,900]]){
  const c=await b.newContext({viewport:{width:w,height:h},acceptDownloads:true});const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' '+e));p.on('console',m=>m.type()==='error'&&!/fonts|ERR_/.test(m.text())&&errs.push(n+' '+m.text()));
  await p.goto(U);await p.screenshot({path:S+n+'-empty.png'});await p.evaluate(seed);await p.reload();
  for(const t of ['day','month','work']){await p.click('#tab-'+t);await p.waitForTimeout(150);await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:S+n+'-'+t+'.png',fullPage:true});const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)errs.push(n+t+' overflow '+o)}
  if(n==='m'){
   const hero=()=>p.textContent('#heroNum');await p.click('#tab-day');const h0=await hero();
   await p.click('#cats [data-c=veg]');await p.fill('#iName','خيار');await p.fill('#iQty','١٫٥');await p.fill('#iPrice','٢٠');console.log('calc',await p.textContent('#calc'));await p.click('#iSave');console.log('hero',h0,'->',await hero(),'(+30)');
   const li=p.locator('#items li',{hasText:'خيار'});await li.locator('[data-a=e]').click();console.log('edit price',await p.inputValue('#iPrice'));await p.fill('#iPrice','60');await p.selectOption('#iPer','t');console.log('calc',await p.textContent('#calc'));await p.click('#iSave');console.log('hero',await hero());
   await li.locator('[data-a=x]').click();console.log('deleted',await hero(),await li.count());await p.click('#toast button');console.log('undo',await hero(),await li.count());
   await p.click('#iSave');console.log('err',await p.textContent('#iErr'));
   await p.fill('#iName','ليمون');await p.click('.seg:has(#iB0) label:nth-child(2)');await p.click('#iSave');const l2=p.locator('#items li',{hasText:'ليمون'});await l2.locator('.tick').click();console.log('tick unpriced -> form',await p.inputValue('#iName'),await p.isChecked('#iB1'));await p.fill('#iPrice','10');await p.click('#iSave');console.log('lemon',await l2.locator('.tick').getAttribute('aria-checked'),await hero());
   await p.click('#pull');console.log('late hidden',await p.isHidden('#late'));
   await p.fill('#iName','طماطم');console.log('last',await p.textContent('#lastPrice'));await p.screenshot({path:S+'m-form.png'});await p.fill('#iName','');
   await p.click('#tab-work');await p.fill('#wName','تصميم لوجو');await p.fill('#wWho','<b>سارة</b>');await p.fill('#wAmt','1000');await p.click('[data-p=".5"]');console.log('wh',await hero(),await p.textContent('#heroSub'));await p.click('#wSave');console.log('wh',await hero(),await p.textContent('#heroSub'));console.log('inj',await p.locator('#work b:text("سارة")').count());
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('#work .xls')]);await d.saveAs(S+'out.xlsx');console.log('file',d.suggestedFilename());
   await p.reload();console.log('persist',await hero());
  }
  await c.close()}
 // db-mode with a mock following the documented contract
 const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage();p.on('pageerror',e=>errs.push('db '+e));
 await p.addInitScript(()=>{const D={},L=[];window.D=D;const mg=(a,b)=>{for(const k in b)b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?mg(a[k]&&typeof a[k]==='object'?a[k]:(a[k]={}),b[k]):a[k]=b[k]};const cp=x=>JSON.parse(JSON.stringify(x));
  const sn=(id,v)=>({id,exists:!!v,data:()=>v&&Object.freeze(cp(v)),metadata:{fromCache:false}});const emit=()=>L.forEach(f=>f());
  const doc=q=>({get:async()=>sn(q.split('/').pop(),D[q]),set:async v=>{if(window.FAIL)throw{code:'quota_exceeded'};D[q]=cp(v);emit()},update:async v=>{if(window.FAIL)throw{code:'quota_exceeded'};if(!D[q])throw{code:'invalid_argument'};mg(D[q],cp(v));emit()},onSnapshot:f=>{const g=()=>f(sn(q,D[q]));L.push(g);setTimeout(g,20)}});
  const db={doc,collection:n=>({onSnapshot:f=>{const g=()=>f({docs:Object.keys(D).filter(k=>k.startsWith(n+'/')).map(k=>sn(k.split('/')[1],D[k])),metadata:{fromCache:false}});L.push(g);setTimeout(g,20)}})};
  const saves=[];window.saves=saves;window.claude={use:async n=>n==='db'?db:n==='downloads'?{save:async r=>{saves.push([r.filename,r.data.size]);return{status:'saved'}}}:null}});
 await p.goto(U);await p.waitForTimeout(200);
 for(const [n,q] of [['موز','30'],['لبن','42']]){await p.fill('#iName',n);await p.fill('#iPrice',q);await p.click('#iSave')}
 await p.waitForTimeout(100);console.log('db',await p.textContent('#heroNum'),await p.locator('#items li').count());await p.locator('#items [data-a=x]').first().click();await p.waitForTimeout(50);console.log('db del',await p.textContent('#heroNum'),JSON.stringify(await p.evaluate(()=>D)).slice(0,200));
 await p.evaluate(()=>FAIL=true);await p.fill('#iName','رز');await p.fill('#iPrice','5');await p.click('#iSave');await p.waitForTimeout(100);console.log('fail',await p.textContent('#toast span'),await p.textContent('#heroNum'));
 await p.click('#tab-month');await p.click('#month .xls');await p.waitForTimeout(1500);console.log('dl',JSON.stringify(await p.evaluate(()=>saves)));
 console.log('ERRS',errs);await b.close();sv.close()
})();
