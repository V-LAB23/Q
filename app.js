const demo=!Q_CONFIG.api,base=Q_CONFIG.base.replace(/\/*$/,'/'),short=o=>base+o.slug;
$('arma').href=Q_CONFIG.arma;
$('prefix').textContent=base.replace(/^https:\/\//,'');
$('login').hidden=demo;$('mode').hidden=!demo;
$('drive').hidden=$('more').hidden=$('retry').hidden=demo;
$('qrheading').textContent=demo?'QR DEMO':'MATERI RAPAT';
$('nameInput').maxLength=160;
let operator='',busy=false;
if(!demo)data=[];
async function api(action,fields={}){
 if(!operator)throw Error('Isi kode operator terlebih dahulu.');
 const response=await fetch(Q_CONFIG.api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,key:operator,...fields})});
 const r=await response.json();
 if(r.error)throw Error(r.error);return r
}
function fail(e){return /fetch|JSON|Unexpected token/i.test(e.message)?'Periksa koneksi dan URL Apps Script. Cek Riwayat sebelum mencoba lagi.':e.message}
function lock(v){
 busy=v;
 document.querySelectorAll('button, input, select').forEach(el=>el.disabled=v);
 $('modal').oncancel=e=>{if(busy)e.preventDefault()};
}
async function refresh(){
 if(busy||demo)return;
 lock(true);$('sync').textContent='Memuat…';
 try{data=(await api('list')).items;render();$('sync').textContent='Tersambung';$('login').open=false}
 catch(e){operator='';data=[];render();$('sync').textContent='Masuk';$('login').open=true;msg(fail(e))}
 finally{lock(false)}
}
$('sync').onclick=()=>{operator=$('key').value.trim();refresh()};
$('reload').onclick=refresh;$('reload').hidden=demo;
$('oldBtn').onclick=()=>{historyView(true);if(!demo)refresh()};
$('files').onchange=e=>{selected.push(...e.target.files);e.target.value='';showFiles()};
function encode(file){return new Promise((resolve,reject)=>{
 const reader=new FileReader();
 reader.onload=()=>resolve({name:file.name,type:file.type,data:reader.result.split(',')[1]});
 reader.onerror=()=>reject(Error('File gagal dibaca.'));reader.readAsDataURL(file)
})}
async function pack(files){
 if(files.length>20||files.reduce((t,f)=>t+f.size,0)>18*1024*1024)throw Error('Maksimal 20 file dan 18 MiB per unggahan.');
 if(files.some(f=>!f.size||!(/\.(pdf|docx?|pptx?|xlsx?|png|jpe?g|csv|zip|txt|webp|ods|odp|odt)$/i.test(f.name))))throw Error('Periksa format dan ukuran file. Gunakan PDF, Office, gambar, teks atau ZIP.');
 return Promise.all(files.map(encode))
}
async function saveQr(o){
 const c=document.createElement('canvas');draw(c,o.url);
 Object.assign(o,await api('qr',{id:o.id,png:c.toDataURL().split(',')[1]}))
}
$('create').onclick=async()=>{
 if(busy)return;
 const unit=$('unit').value,name=$('nameInput').value.trim(),date=$('dateInput').value,slug=clean($('slug').value);
 if(!unit)return $('unit').reportValidity();
 if(!name||!date||!slug)return msg('Lengkapi nama, tanggal, dan link.');
 if(data.some(o=>o.slug===slug)){let i=2,s=slug.slice(0,49);while(data.some(o=>o.slug===s+'-'+i))i++;$('slug').value=s+'-'+i;return msg('Link sudah dipakai. Cek saran link baru.')}
 if(!demo&&!operator){$('login').open=true;$('key').focus();return msg('Masuk dengan kode operator.')}
 lock(true);$('progress').textContent='Menyiapkan materi…';
 try{
 let o={name,date,slug,unit,count:selected.length,access:$('share').checked?'Link':'Terbatas'};
 if(!demo){
 const files=await pack(selected);$('progress').textContent='Menyimpan materi ke Drive…';
 o=await api('create',{name,date,slug,unit,files,public:$('share').checked});
 $('progress').textContent='Menyimpan gambar QR…';try{await saveQr(o)}catch{}
 }
 data.unshift(o);if(demo)localStorage.qMeetings=JSON.stringify(data);created=true;openQR(o)
 }catch(e){msg(fail(e))}finally{lock(false);$('progress').textContent=''}
};
function openQR(o){
 current=o;styleUnit($('unitBadge'),o.unit);$('unitBadge').textContent=o.unit||'Belum tercatat';
 $('meeting').textContent=o.name;$('meta').textContent=fmt(o.date)+' · '+o.count+' file';
 $('url').textContent=short(o).replace(/^https:\/\//,'');
 draw($('code'),demo?'DEMO: '+short(o):o.url);
 $('access').textContent=demo?'Simulasi lokal · Link belum aktif':o.access==='Link'?'Siapa pun yang punya link bisa melihat materi.':'Hanya akun yang diberi izin Drive.';
 $('retry').hidden=demo||!!o.qrId;
 $('drive').href=o.url||'#';$('statusMsg').textContent=(!demo&&!o.qrId)?'Folder tersimpan. PNG belum tersimpan di Drive.':'';
 if(!$('modal').open)$('modal').showModal()
}
$('retry').onclick=async()=>{lock(true);try{await saveQr(current);openQR(current)}catch(e){$('statusMsg').textContent=fail(e)}finally{lock(false)}};
$('more').onclick=()=>$('extra').click();
$('extra').onchange=async e=>{
 if(!e.target.files.length)return;
 const files=[...e.target.files];e.target.value='';
 if(current.access==='Link'&&!confirm('Materi tambahan dapat dilihat siapa pun yang memiliki link. Lanjutkan?'))return;
 lock(true);$('statusMsg').textContent='Mengunggah…';
 try{Object.assign(current,await api('add',{id:current.id,files:await pack(files)}));openQR(current);render();$('statusMsg').textContent='Materi ditambahkan.'}
 catch(e){$('statusMsg').textContent=fail(e)}finally{lock(false)}
};
$('modal').addEventListener('close',()=>{$('share').checked=false});
