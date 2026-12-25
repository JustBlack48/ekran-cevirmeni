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
const t = await js(`(async()=>{let o=[];for(const [n,a] of [['hava_durumu',{yer:'İstanbul'}],['haberler',{konu:'Galatasaray'}],['haberler',{}],['doviz_kuru',{kaynak:'USD',hedef:'TRY'}],['vikipedi',{konu:'Kapadokya'}],['link_oku',{adres:'https://example.com'}]]){const r=await irgatArac(n,a,'bak https://example.com');o.push(n+' '+JSON.stringify(r.data).slice(0,230))}return o.join('\\nARAC ')})()`); const d = await js(`(async()=>{const o=[];for(const a of [{tur:'xlsx',ad:'Deneme',sayfalar:[{basliklar:['A','B'],satirlar:[['x','1,5'],['Toplam','=SUM(B2:B2)']]}]},{tur:'docx',ad:'Deneme',icerik:'# Şğı'},{tur:'pptx',ad:'Deneme',slaytlar:[{baslik:'Şğı',maddeler:['a']}]},{tur:'pdf',ad:'Deneme',icerik:'# Şğı'}])o.push(JSON.stringify((await irgatArac('dosya_olustur',a,'')).data));return 'dosya '+o.join(' ')})()`); console.log('ARAC ' + t + '\nARAC ' + d, sh('adb shell ls -la /sdcard/Download/Irgat'));
const kur = await js(`Capacitor.Plugins.Guncelle.kur().then(()=>'acildi',e=>'RED '+e.message)`); await wait(4000);
const top = sh('adb shell dumpsys activity activities').match(/(topResumedActivity|mResumedActivity|ResumedActivity).*/)?.[0] || '';
console.log('GUNCELLE', kur, top); console.log('COKME', sh('adb logcat -d -b crash').split('\n').slice(0, 15).join('\n'));
process.exit(kur === 'acildi' && /packageinstaller/i.test(top) && /"gemini":4\d\d/.test(info) && !/"hata"/.test(t + d) && /pptx/.test(d) ? 0 : 1);
