import { createRequire } from 'module';
// Yalnızca derlemede: sanal telefonda uygulamayı açar, güncelleme ekranına kadar gider.
import { execSync } from 'child_process';
const sh = c => { try { return execSync(c, { encoding: 'utf8' }).trim(); } catch (e) { return 'HATA ' + (e.stdout || e.message); } }, wait = ms => new Promise(r => setTimeout(r, ms));
const P = 'com.irgat.asistan';
console.log('KUR', sh('adb install -r Irgat.apk')); sh(`adb shell appops set ${P} REQUEST_INSTALL_PACKAGES allow`);
sh(`adb shell am start -W -n ${P}/.MainActivity`); await wait(8000);
const pid = sh(`adb shell pidof ${P}`); console.log('PID', pid); sh(`adb forward tcp:9333 localabstract:webview_devtools_remote_${pid}`);
const pg = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page'), ws = new WebSocket(pg.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r); let id = 0;
const js = e => new Promise(r => { const n = ++id; ws.addEventListener('message', m => { const d = JSON.parse(m.data); if (d.id === n) r(d.result?.result?.value ?? JSON.stringify(d)); }); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true } })); });
const info = await js(`(async()=>JSON.stringify({ekran:document.querySelector('#hi h1').innerText,gizli:document.getElementById('hi').hidden,surum:document.getElementById('ver').textContent,guvenli:isSecureContext,gemini:await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',{headers:{'x-goog-api-key':'gecersiz'}}).then(r=>r.status,e=>'HATA '+e)}))()`);
console.log('TELEFON', info);
const t = await js(`(async()=>{let o=[];for(const [n,a] of [['hava_durumu',{yer:'İstanbul'}],['haberler',{konu:'Galatasaray'}],['haberler',{}],['doviz_kuru',{kaynak:'USD',hedef:'TRY'}],['vikipedi',{konu:'Kapadokya'}],['link_oku',{adres:'https://example.com'}]]){const r=await irgatArac(n,a,'bak https://example.com');o.push(n+' '+JSON.stringify(r.data).slice(0,230))}return o.join('\\nARAC ')})()`); const d = await js(createRequire(import.meta.url)('../electron/ornek.cjs')); console.log('ARAC ' + t + '\nARAC ' + d, sh('adb shell ls -la /sdcard/Download/Irgat'));
// Notlar: gerçek kalem girdisi
const dbq = `(async()=>{const d=await new Promise(r=>{const q=indexedDB.open('irgat-not');q.onsuccess=()=>r(q.result)});const g=await new Promise(r=>{const q=d.transaction('sayfa').objectStore('sayfa').getAll();q.onsuccess=()=>r(q.result)});return JSON.stringify(g.map(n=>n.map(p=>p.items.map(i=>i.t+(i.p?i.p.length/3+(i.r?'kalem':''):'')))))})()`;
await js(`(async()=>{const w=t=>new Promise(r=>setTimeout(r,t));hi.hidden=true;document.querySelector('#app [data-go=notlar]').click();await w(500);nNew.click();await w(300);document.querySelector('[data-ok]').click();await w(800);document.querySelector('#nTools [data-t=dolma]').click()})()`);
const r = JSON.parse(await js(`(()=>{const b=document.querySelector('.pg').getBoundingClientRect(),k=devicePixelRatio;return JSON.stringify([b.left*k,b.top*k,b.width*k,innerHeight*k])})()`)), P1 = (a, b) => `${Math.round(r[0] + r[2] * a)} ${Math.round(r[3] * b)}`;
await js(`window.LG=[];for(const t of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','touchstart','touchmove','touchcancel'])window.addEventListener(t,e=>{const c=e.getCoalescedEvents?.()||[];LG.push([t.replace('pointer','p'),e.pointerType,e.pointerId,Math.round(e.clientX),Math.round(e.clientY),e.buttons,e.button,e.pressure&&+e.pressure.toFixed(2),c.length,c[0]&&Math.round(c[0].clientX)].join('/'))},true);navigator.userAgent`).then(u => console.log('NOT ua', u));
console.log('NOT cizim', sh(`adb shell input stylus swipe ${P1(.2, .4)} ${P1(.7, .5)} 900`)); await wait(600); sh(`adb shell input stylus swipe ${P1(.2, .55)} ${P1(.7, .6)} 900`); await wait(600);
const y0 = await js('nScroll.scrollTop'); sh(`adb shell input touchscreen swipe ${P1(.5, .6)} ${P1(.5, .35)} 300`); await wait(1800);
console.log('NOT olay', await js('LG.length+" "+LG.slice(0,14).join(" ")+" ... "+LG.slice(-6).join(" ")'));
const not = await js(dbq), y1 = await js('nScroll.scrollTop'); console.log('NOT kayit', not, 'parmak kaydirma', y0, y1); sh('adb exec-out screencap -p > not.png');
const pdf = await js(`(async()=>{nPdf.click();for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,500));const o=document.querySelector('#nDlg p');if(nDlg.open&&o)return o.textContent}return 'HATA '+toast.textContent})()`); console.log('NOT pdf', pdf);
// Planlar: gerçek hatırlatma bildirimi zamanında geliyor mu?
sh(`adb shell pm grant ${P} android.permission.POST_NOTIFICATIONS`);
const ne = await js(`(async()=>{const w=t=>new Promise(r=>setTimeout(r,t));nDlg.close();nBack.click();await w(1200);document.querySelector('#nLib [data-go=planlar]').click();await w(600);const d=new Date(Date.now()+100000),s=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');pQi.value=s+' ilac denemesi';pQ.requestSubmit();await w(1500);return s+' | '+pList.innerText.replace(/\\n/g,' ')+' | simdi '+new Date().toTimeString().slice(0,8)+' yukseklik '+Math.round(pGrid.getBoundingClientRect().height)})()`); console.log('PLAN', ne);
sh('adb shell input keyevent HOME'); let geldi = ''; for (let i = 0; i < 26 && !geldi; i++) { await wait(5000); if (/ilac denemesi/.test(sh('adb shell dumpsys notification --noredact'))) geldi = sh('adb shell date +%H:%M:%S'); }
console.log('PLAN bildirim', geldi || 'GELMEDI'); sh(`adb shell am start -n ${P}/.MainActivity`); await wait(1500);
const kur = await js(`Capacitor.Plugins.Guncelle.kur().then(()=>'acildi',e=>'RED '+e.message)`); await wait(4000);
const top = sh('adb shell dumpsys activity activities').match(/(topResumedActivity|mResumedActivity|ResumedActivity).*/)?.[0] || '';
console.log('GUNCELLE', kur, top); console.log('COKME', sh('adb logcat -d -b crash').split('\n').slice(0, 15).join('\n'));
process.exit(kur === 'acildi' && /packageinstaller/i.test(top) && /"gemini":4\d\d/.test(info) && !/"hata"/.test(d) && /pptx/.test(d) && (not.match(/k(\d+)kalem/g) || []).length === 2 && [...not.matchAll(/k(\d+)kalem/g)].every(m => +m[1] > 8) && /pdf/.test(pdf) && geldi ? 0 : 1);
