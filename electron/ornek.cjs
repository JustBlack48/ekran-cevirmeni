// Derleme denemelerinde her Office özelliğini kullanan dosyaları üretir ve düzenler. Sayfa içinde çalışır.
const O = JSON.stringify(require('./ornek.json')).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
module.exports = `(async()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.fillStyle='#3e7cb1';x.fillRect(0,0,400,300);const photos=[c.toDataURL('image/jpeg')],o=[],J=JSON.parse(\`${O}\`),B={};
for(const a of J){o.push(a.ad+'.'+a.tur+' '+JSON.stringify((await irgatArac('dosya_olustur',a,'',{photos})).data));B[a.ad+'.'+a.tur]=(await IrgatUret({...a,_fotolar:photos})).bytes}
delete B['Ornek.pdf'];const E={'Yatay.docx':[{islem:'bul_degistir',eski:'Yatay',yeni:'Değişti'},{islem:'sona_ekle',deger:'Eklenen satır'}],'Ornek.pptx':[{islem:'bul_degistir',eski:'Örnek sunum',yeni:'Yeni ad'}]};
const duz=(await IrgatUret({...J[0],sayfalar:J[0].sayfalar.map(s=>({...s,grafikler:[]}))})).bytes;
const ed=async(n,raw,islemler)=>o.push('duzenle '+JSON.stringify((await irgatArac('dosya_duzenle',{islemler},'',{files:[{name:n,raw}]})).data));
for(const n in E)await ed(n,B[n],E[n]);await ed('Tablo.xlsx',duz,[{islem:'hucre_yaz',hucre:'B2',deger:'2.000'},{islem:'satir_ekle',degerler:['Nisan','5','6','Tamam']},{islem:'bul_degistir',eski:'Bekliyor',yeni:'Tamam'}]);return o.join('\\nARAC ')})()`;
