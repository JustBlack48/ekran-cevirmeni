// Yalnızca derleme sırasında: gerçek Windows'ta açılıyor mu, Gemini'ye ulaşabiliyor mu?
const fs = require('fs');
module.exports = (win, app) => win.webContents.once('did-finish-load', async () => {
  const js = c => win.webContents.executeJavaScript(c); let code = 0;
  try {
    const r = await js(`(async()=>{const o={};const h=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:streamGenerateContent?alt=sse',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':'gecersiz'},body:'{}'}).then(async r=>r.status+' '+(await r.text()).slice(0,120),e=>'HATA '+e);o.gemini=h;
      o.secure=isSecureContext;o.pc=!!window.irgat;o.media=!!navigator.mediaDevices;o.notif=Notification.permission;o.voices=speechSynthesis.getVoices().map(v=>v.lang).join();o.login=await irgat.login();
      const s=await irgat.shot();o.shot=s.length;localStorage['irgat.v1']=JSON.stringify({key:'x'});return o})()`);
    console.log('SMOKE', JSON.stringify(r)); if (!/^4\d\d/.test(r.gemini) || !r.secure || !r.pc || r.shot < 1000) code = 1;
    win.reload(); await new Promise(r => setTimeout(r, 2500)); fs.writeFileSync('smoke.png', (await win.webContents.capturePage()).toPNG());
    console.log('SMOKE2', await js(`document.getElementById('app').hidden+' '+document.querySelector('.empty h2')?.innerText`));
    const t = await js(`(async()=>{let o=[];for(const [n,a] of [['hava_durumu',{yer:'İstanbul'}],['haberler',{konu:'Galatasaray'}],['haberler',{}],['doviz_kuru',{kaynak:'USD',hedef:'TRY'}],['vikipedi',{konu:'Kapadokya'}],['link_oku',{adres:'https://example.com'}]]){const r=await irgatArac(n,a,'bak https://example.com');o.push(n+' '+JSON.stringify(r.data).slice(0,230))}return o.join('\\nARAC ')})()`); const d = await js(`(async()=>{const o=[];for(const a of [{tur:'xlsx',ad:'Deneme',sayfalar:[{basliklar:['A','B'],satirlar:[['x','1,5'],['Toplam','=SUM(B2:B2)']]}]},{tur:'docx',ad:'Deneme',icerik:'# Şğı'},{tur:'pptx',ad:'Deneme',slaytlar:[{baslik:'Şğı',maddeler:['a']}]},{tur:'pdf',ad:'Deneme',icerik:'# Şğı'}])o.push(JSON.stringify((await irgatArac('dosya_olustur',a,'')).data));return 'dosya '+o.join(' ')})()`); console.log('ARAC ' + t + '\nARAC ' + d); if (/"hata"/.test(t + d)) code = 1;
  } catch (e) { console.log('SMOKE HATA', e); code = 1; }
  app.exit(code);
});
