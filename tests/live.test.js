// Two devices and two accounts against the REAL Firebase project. Makes two throwaway accounts and deletes them, with their data, at the end.
// Usage: node live.test.js <folder an APK built with accounts was unzipped to>
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path');
const W=path.resolve(process.argv[2],'assets/www'),cfg=JSON.parse(fs.readFileSync(W+'/config.js','utf8').replace(/^[^{]*/,'').replace(/;?\s*$/,''));
const run=Date.now().toString(36)+Math.random().toString(36).slice(2,6),A=`test-a-${run}@example.com`,B=`test-b-${run}@example.com`,PW='t-'+Math.random().toString(36).slice(2,12);
const FS=`https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents`;
const idt=async(m,b)=>(await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${m}?key=${cfg.apiKey}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)})).json();
const rest=async(u,t,o={})=>fetch(FS+u,{...o,headers:{...(t&&{authorization:'Bearer '+t}),'content-type':'application/json'}});
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,x)};
(async()=>{
 const proxy=process.env.HTTPS_PROXY&&{server:process.env.HTTPS_PROXY},b=await chromium.launch({proxy}),errs=[];
 const device=async()=>{const c=await b.newContext({...devices['Pixel 7']});
  await c.route('https://appassets.androidplatform.net/**',r=>{const f=W+new URL(r.request().url()).pathname;if(!fs.existsSync(f))return r.abort();r.fulfill({body:fs.readFileSync(f),contentType:{html:'text/html',css:'text/css',js:'text/javascript',webp:'image/webp',woff2:'font/woff2'}[f.split('.').pop()]})});
  const p=await c.newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>errs.push(''+e));p.on('console',m=>m.type()==='error'&&!/ERR_INTERNET|ERR_FAILED|400/.test(m.text())&&errs.push(m.text().slice(0,200)));
  await p.goto('https://appassets.androidplatform.net/index.html');
  return {c,p,sign:async(m,up)=>{await p.waitForSelector('#login',{state:'visible'});if(up){await p.click('#lSwap');if(!/جديد/.test(await p.textContent('#lTitle')))throw Error('the sign-up button did not take the press')}await p.fill('#lMail',m);await p.fill('#lPass',PW);await p.click('#lGo');await p.waitForSelector('#login',{state:'hidden'}).catch(async e=>{throw Error((up?'sign-up ':'sign-in ')+m+': '+await p.textContent('#lErr'))})},
   add:async(n,q)=>{await p.fill('#iName',n);await p.fill('#iPrice',q);await p.click('#iSave')},
   sees:(sel,re,ms=12000)=>p.waitForFunction(([s,r])=>new RegExp(r).test(document.querySelector(s).textContent),[sel,re],{timeout:ms}).then(()=>true,()=>false)}};
 try{
  const [d1,d2,d3]=await Promise.all([device(),device(),device()]);
  await d1.sign(A,true);await d1.add('طماطم','20');
  await d1.p.waitForTimeout(300);ok('device 1 uploads',await d1.sees('#accState','كل حاجة محفوظة'),await d1.p.textContent('#accState'));
  await d2.sign(A);ok('device 2 gets it',await d2.sees('#items','طماطم'));
  await d2.add('جزر','15');ok('device 1 gets device 2\'s edit live',await d1.sees('#items','جزر'),await d1.p.textContent('#heroNum'));
  await d3.sign(B,true);await d3.p.waitForTimeout(1500);ok('account B sees nothing of A',!/طماطم|جزر/.test(await d3.p.textContent('#items')));
  await d3.add('موز','32');ok('B total is its own',await d3.sees('#heroNum','^\\s*32'),await d3.p.textContent('#heroNum'));
  await d1.c.setOffline(true);await d1.add('خيار','7');ok('offline edit shows on device 1',await d1.sees('#items','خيار',3000));
  const T=[];for(let i=0;i<8;i++){T.push(/أول ما النت/.test(await d1.p.textContent('#accState'))?'waiting':'saved');await d1.p.waitForTimeout(150)}ok('status says waiting while offline',T.at(-1)==='waiting',T.join());
  ok('device 2 has not got it yet',!await d2.sees('#items','خيار',2000));
  await d1.c.setOffline(false);ok('back online: it uploads by itself',await d2.sees('#items','خيار',25000),await d2.p.textContent('#heroNum'));
  await d2.p.locator('#items li',{hasText:'جزر'}).locator('[data-a=x]').click();
  ok('status says saved again',await d1.sees('#accState','كل حاجة محفوظة'));
  ok('delete reaches device 1',await d1.p.waitForFunction(()=>!/جزر/.test(document.querySelector('#items').textContent),null,{timeout:12000}).then(()=>true,()=>false));
  // the rules, asked directly and not through the app
  const [a,z]=await Promise.all([A,B].map(email=>idt('signInWithPassword',{email,password:PW,returnSecureToken:true})));
  const s=async(...x)=>(await rest(...x)).status,w={method:'PATCH',body:JSON.stringify({fields:{x:{stringValue:'x'}}})};
  ok('A reads own',await s(`/users/${a.localId}/home`,a.idToken)===200);
  ok('B cannot read A',await s(`/users/${a.localId}/home`,z.idToken)===403);
  ok('B cannot write A',await s(`/users/${a.localId}/home/probe`,z.idToken,w)===403);
  ok('stranger cannot read A',await s(`/users/${a.localId}/home`)===403);
  ok('nothing outside users/',await s('/other/probe',a.idToken,w)===403);
  ok('no page errors',!errs.length,errs.join(' | '));
 }catch(e){bad++;console.log('FAIL stopped:',e.message.split('\n')[0],errs.join(' | '))}
 await b.close();
 for(const email of [A,B]){const u=await idt('signInWithPassword',{email,password:PW,returnSecureToken:true});if(!u.idToken){console.log('cleanup: no account',email);continue}
  let n=0;for(const c of ['home','work','settings'])for(const d of (await (await rest(`/users/${u.localId}/${c}`,u.idToken)).json()).documents||[]){await rest(d.name.split('/documents')[1],u.idToken,{method:'DELETE'});n++}
  let left=0;for(const c of ['home','work','settings'])left+=((await (await rest(`/users/${u.localId}/${c}`,u.idToken)).json()).documents||[]).length;
  const r=await idt('delete',{idToken:u.idToken}),again=await idt('signInWithPassword',{email,password:PW});console.log('cleanup:',email,n,'docs deleted,',left,'left, account',r.error?r.error.message:'deleted','/',again.error?.message)}
 console.log(bad?bad+' FAILED':'ALL OK');process.exit(bad?1:0)})();
