const {chromium,devices}=require('playwright'),fs=require('fs');
// the pages as packaged in the APK, offline, with the Android bridge mocked. Usage: node apk.test.js <folder the APK was unzipped to>
const path=require('path'),os=require('os');const ROOT=path.join(__dirname,'..'),S=fs.mkdtempSync(path.join(os.tmpdir(),'maryam-'))+'/';const W=path.resolve(process.argv[2],'assets/www');
(async()=>{const b=await chromium.launch(),errs=[],out=[];
 const mk=async()=>{const c=await b.newContext({...devices['Pixel 7']});
  await c.route('**/*',r=>{const u=new URL(r.request().url());const f=W+u.pathname;if(u.host!=='appassets.androidplatform.net'){out.push(u.host);return r.abort()}if(!fs.existsSync(f)){errs.push('404 '+u.pathname);return r.fulfill({status:404})}const e=f.split('.').pop();r.fulfill({body:fs.readFileSync(f),contentType:{html:'text/html',css:'text/css',js:'text/javascript',webp:'image/webp',woff2:'font/woff2'}[e]})});
  await c.addInitScript(()=>{window.calls=[];window.RES='saved';window.MaryamApp={save:(n,t,d)=>{calls.push([n,t,d]);setTimeout(()=>onNativeSave(RES),30)},copy:t=>calls.push(['copy',t])}});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(''+e));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));await p.goto('https://appassets.androidplatform.net/index.html');await p.waitForTimeout(300);return p};
 const p=await mk();const num=()=>p.textContent('#heroNum'),t=()=>p.textContent('#toast span');
 console.log('fonts',await p.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').length),'back on home',await p.evaluate(()=>onNativeBack()));
 for(const [n,q] of [['طماطم','20'],['جزر','15']]){await p.fill('#iName',n);await p.fill('#iPrice',q);await p.click('#iSave')}
 await p.fill('#iName','عصير');await p.click('.seg:has(#iB0) label:nth-child(2)');await p.click('#iSave');await p.click('#copyList');console.log('copy',await p.evaluate(()=>calls.at(-1)));
 await p.screenshot({path:S+'apk.png'});
 await p.click('#tab-work');await p.fill('#wName','تصميم');await p.fill('#wAmt','500');await p.click('[data-p="1"]');await p.click('#wSave');console.log('work',await num());
 await p.click('#tab-month');await p.click('#month .xls');await p.waitForFunction(()=>calls.at(-1)?.[0].endsWith('.xlsx'));await p.waitForTimeout(100);const x=await p.evaluate(()=>calls.at(-1));fs.writeFileSync(S+'apk.xlsx',Buffer.from(x[2],'base64'));console.log('xlsx',x[0],x[1],await t());
 await p.evaluate(()=>RES='error');await p.click('#month .xls');await p.waitForTimeout(500);console.log('err toast',await t());await p.evaluate(()=>RES='saved');
 await p.click('#bkSave');await p.waitForTimeout(100);const k=await p.evaluate(()=>calls.at(-1));console.log('backup',k[0],await t());
 console.log('back from month',await p.evaluate(()=>[onNativeBack(),location.hash]));
 await p.reload();await p.waitForTimeout(200);console.log('persist',await num());
 const q=await mk();await q.click('#tab-month');await q.setInputFiles('#bkFile',{name:'b.json',mimeType:'application/json',buffer:Buffer.from('nope')});await q.waitForTimeout(100);console.log('bad file',await q.textContent('#toast span'));
 await q.setInputFiles('#bkFile',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(k[2],'base64')});await q.waitForTimeout(150);console.log('restore',await q.textContent('#toast span'),await q.textContent('#heroNum'));await q.click('#tab-work');console.log(await q.textContent('#heroNum'));await q.reload();await q.waitForTimeout(200);console.log('persist',await q.textContent('#heroNum'));
 console.log('OUTSIDE',out,'ERRS',errs);await b.close()})();
