'use strict';
const $=s=>document.querySelector(s), page=()=>doc.panels[doc.active], layers=()=>page().layers;
const clone=x=>JSON.parse(JSON.stringify(x)), uid=()=>Math.random().toString(36).slice(2,12);
const mk=(t,text,cls)=>{const e=document.createElement(t);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
const btn=(text,fn,cls)=>{const b=mk('button',text,cls);b.type='button';b.onclick=fn;return b};
const key='komaatelier-fav-v1';
let doc=JSON.parse($('#demo').textContent), undo=[],redo=[], selected=null, moving=null, patchPreview=null, sessionFavorites={};
try{sessionFavorites=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
for(const v of Object.values(sessionFavorites))if(/^data:image\/(png|jpeg|webp);base64,/.test(v.src))doc.assets[v.id]=v;
const canvas=$('#canvas'), ctx=canvas.getContext('2d'), images=new Map(), stamps=['ドォォン!!','めまい!!','睡眠!!','麻痺!!','ザシュッ!!','ゴゴゴ…'];
const find=()=>layers().find(v=>v.id===selected), status=s=>$('#status').textContent=s;
function snapshot(){undo.push(clone(doc));if(undo.length>36)undo.shift();redo=[]}
function change(fn,s){snapshot();fn();sync();if(s)status(s)}
function back(){if(!undo.length)return;redo.push(clone(doc));doc=undo.pop();sync();status('1つ戻しました')}
function forward(){if(!redo.length)return;undo.push(clone(doc));doc=redo.pop();sync();status('やり直しました')}
function getImage(a){if(!a)return;const k=a.src;if(!images.has(k)){const i=new Image();images.set(k,i);i.onload=()=>draw();i.src=a.src}return images.get(k)}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function defaultImage(a,x=360,y=360){
 let w=a.w,h=a.h;const factor=(a.role==='background'?720:Math.min(340,Math.max(w,h)))/Math.max(w,h);
 return {id:uid(),kind:'image',asset:a.id,name:a.name,depth:a.role==='background'?'背景':'中景',x,y,w:Math.round(w*factor),h:Math.round(h*factor),angle:0,opacity:1,visible:true}
}
function defaultText(kind,text=''){
 return {id:uid(),kind,name:kind==='speech'?'吹き出し':'漫画文字',text,speaker:'',shape:kind==='speech'?'round':'impact',color:'#ffcc47',x:kind==='speech'?490:365,y:kind==='speech'?125:390,w:kind==='speech'?240:350,h:kind==='speech'?124:105,angle:kind==='speech'?0:-8,opacity:1,visible:true,depth:'画面固定'}
}
function addAsset(id,x=360,y=360){const a=doc.assets[id];if(!a)return;change(()=>{const l=defaultImage(a,x,y);selected=l.id;if(a.role==='background')layers().unshift(l);else layers().push(l)},a.name+'を追加')}
function addText(kind,text){change(()=>{const l=defaultText(kind,text);if(kind==='effect')l.color=({'ドォォン!!':'#ff813f','めまい!!':'#fb79ad','睡眠!!':'#b49bff','麻痺!!':'#f8dc43','ザシュッ!!':'#ff6b5c','ゴゴゴ…':'#be9eff'}[text]||l.color);layers().push(l);selected=l.id},'文字を追加しました');$('#prop-text')?.focus();$('#prop-text')?.select()}
function pathBurst(g,w,h){g.beginPath();for(let i=0;i<28;i++){const a=(i/28)*Math.PI*2;const r=i%2?0.82:1;const x=Math.cos(a)*w*.5*r,y=Math.sin(a)*h*.5*r;i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath()}
function effectiveFont(g,l,lines){
 let f=Math.min(l.kind==='effect'?103:50,l.h*.72/Math.max(1,lines.length*.84));
 const weight=l.kind==='effect'?950:800, percent=l.kind==='speech'?.79:.91;
 for(;f>9;f--){g.font=weight+' '+f+'px system-ui, "Yu Gothic", Meiryo, sans-serif';if(Math.max(...lines.map(q=>g.measureText(q).width))<=l.w*percent)return f}return 9;
}
function paint(g,overlay){
 g.clearRect(0,0,720,720);g.fillStyle='#fff8ed';g.fillRect(0,0,720,720);
 for(const l of layers()){
  if(!l.visible)continue;
  g.save();g.translate(l.x,l.y);g.rotate(l.angle*Math.PI/180);g.globalAlpha=l.opacity;
  if(l.kind==='image'){const im=getImage(doc.assets[l.asset]);if(im?.complete&&im.naturalWidth)g.drawImage(im,-l.w/2,-l.h/2,l.w,l.h)}
  else {
   const lines=(l.text||'').split('\n').slice(0,10), f=effectiveFont(g,l,lines);
   g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
   if(l.kind==='speech'){
    let w=l.w,h=l.h;g.fillStyle='#fff';g.strokeStyle='#1d1521';g.lineWidth=4;
    const tri=()=>{g.beginPath();g.moveTo(-w*.30,h*.25);g.lineTo(-w*.37,h*.70);g.lineTo(-w*.10,h*.39);g.closePath()};
    tri();g.stroke();g.fill();
    if(l.shape==='burst')pathBurst(g,w,h);else {g.beginPath();g.ellipse(0,0,w*.5,h*.5,0,0,Math.PI*2)}
    g.stroke();g.fill();g.fillStyle='#191420';
   }else{g.fillStyle=l.color;g.strokeStyle='#fff7ed';g.lineWidth=Math.max(5,f*.20)}
   lines.forEach((x,i)=>{let y=(i-(lines.length-1)/2)*f*.99+f*.04;
    if(l.kind==='effect'){g.strokeStyle='#fff';g.lineWidth=Math.max(6,f*.25);g.strokeText(x,0,y);g.strokeStyle='#24192b';g.lineWidth=Math.max(3,f*.14);g.strokeText(x,0,y)}g.fillText(x,0,y);
   });
  }
  if(overlay&&l.id===selected){g.globalAlpha=1;g.strokeStyle='#9679ff';g.lineWidth=2.5;g.setLineDash([8,5]);g.strokeRect(-l.w/2,-l.h/2,l.w,l.h);g.setLineDash([]);g.fillStyle='#ad97ff';for(const x of [-l.w/2,l.w/2])for(const y of [-l.h/2,l.h/2])g.fillRect(x-5,y-5,10,10)}
  g.restore();
 }
}
function draw(){paint(ctx,true)}
function hit(x,y){
 return [...layers()].reverse().find(l=>{if(!l.visible)return false;const a=-l.angle*Math.PI/180,dx=x-l.x,dy=y-l.y,rx=dx*Math.cos(a)-dy*Math.sin(a),ry=dx*Math.sin(a)+dy*Math.cos(a);
 if(Math.abs(rx)>l.w/2+7||Math.abs(ry)>l.h/2+7)return false;
 if(l.kind==='image'&&l.depth!=='背景'){const im=getImage(doc.assets[l.asset]);if(im?.complete&&im.naturalWidth){const cg=document.createElement('canvas');cg.width=cg.height=1;const p=cg.getContext('2d',{willReadFrequently:true});p.drawImage(im,clamp((rx/l.w+.5)*im.naturalWidth,0,im.naturalWidth-1),clamp((ry/l.h+.5)*im.naturalHeight,0,im.naturalHeight-1),1,1,0,0,1,1);return p.getImageData(0,0,1,1).data[3]>20}}return true});
}
function pos(e){let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*720/r.width,(e.clientY-r.top)*720/r.height]}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;let [x,y]=pos(e),current=find(),handle=false;
 if(current&&current.visible&&current.depth!=='背景'){
  const a=-current.angle*Math.PI/180,dx=x-current.x,dy=y-current.y;
  const rx=dx*Math.cos(a)-dy*Math.sin(a),ry=dx*Math.sin(a)+dy*Math.cos(a);
  handle=Math.abs(Math.abs(rx)-current.w*.5)<13&&Math.abs(Math.abs(ry)-current.h*.5)<13;
 }
 let l=handle?current:hit(x,y);selected=l?.id??null;sync();if(!l||l.depth==='背景')return;
 moving={id:l.id,x,y,j:l.x,k:l.y,w:l.w,h:l.h,angle:l.angle,saved:false,resize:handle||e.shiftKey};canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{if(!moving)return;let [x,y]=pos(e),m=moving,l=find();if(!l||Math.hypot(x-m.x,y-m.y)<1)return;
 if(!m.saved){snapshot();m.saved=true}
 if(m.resize){let ratio=clamp(Math.hypot(x-m.j,y-m.k)/Math.max(12,Math.hypot(m.x-m.j,m.y-m.k)),.16,5);l.w=clamp(Math.round(m.w*ratio),20,1440);l.h=clamp(Math.round(m.h*ratio),20,1440)}
 else{l.x=clamp(Math.round(m.j+x-m.x),-360,1080);l.y=clamp(Math.round(m.k+y-m.y),-360,1080)}draw()
};
const endMove=()=>{if(moving){moving=null;sync()}};
canvas.onpointerup=endMove;canvas.onpointercancel=endMove;canvas.onlostpointercapture=endMove;
canvas.ondragover=e=>e.preventDefault();
canvas.ondrop=async e=>{e.preventDefault();const id=e.dataTransfer.getData('application/x-komaatelier');if(id&&doc.assets[id]){const [x,y]=pos(e);addAsset(id,Math.round(x),Math.round(y));return}await importFiles(e.dataTransfer.files,pos(e))};
function field(label,id,kind,value,cb,choices,opts={}){
 const wrap=mk('label',null,'field');wrap.append(mk('span',label));let el=mk(choices?'select':kind==='textarea'?'textarea':'input');el.id=id;
 if(choices){for(const v of choices){let opt=mk('option',v);opt.value=v;el.append(opt)}}else if(kind!=='textarea')el.type=kind;
 Object.assign(el,opts);el.value=value;el.onchange=()=>{const val=kind==='number'?Number(el.value):el.value;change(()=>cb(val))};wrap.append(el);return wrap;
}
function switchLayer(l,delta){
 let a=layers(),i=a.indexOf(l),j=i+delta;if(j<0||j>=a.length)return;
 change(()=>{[a[i],a[j]]=[a[j],a[i]]},'前後の順序を変更しました')
}
function deleteLayer(){let l=find();if(l)change(()=>{page().layers=layers().filter(v=>v.id!==l.id);selected=null},'レイヤーを削除しました')}
function editor(){
 const s=$('#selection');const old=s.querySelector('details');const wasOpen=old?.open&&old.dataset.layer===selected;s.replaceChildren();const l=find();if(!l){s.append(mk('p','コマの中かレイヤー一覧で、編集したいものを選んでください。'));return}
 const c=mk('div',null,'selected');c.append(mk('strong',l.name));
 if(l.kind!=='image'){c.append(field(l.kind==='speech'?'セリフ':'文字','prop-text','textarea',l.text,v=>l.text=v,null,{maxLength:300}));if(l.kind==='speech'){
 c.append(field('話すキャラ','speaker','text',l.speaker,v=>l.speaker=v,null,{maxLength:50,placeholder:'例：ミドリ'}));
 c.append(field('吹き出しの形','shape','text',l.shape==='burst'?'ギザギザ':'丸',v=>l.shape=v==='丸'?'round':'burst',['丸','ギザギザ']))}
 else c.append(field('文字の色','color','color',l.color,v=>l.color=v));}
 const quick=mk('div',null,'row');
 const resize=f=>change(()=>{l.w=clamp(Math.round(l.w*f),20,1440);l.h=clamp(Math.round(l.h*f),20,1440)});
 quick.append(btn('− 小さく',()=>resize(.88)),btn('＋ 大きく',()=>resize(1.13)),btn('⁝ 回転',()=>change(()=>l.angle=(l.angle+10)%360)));c.append(quick);
 const order=mk('div',null,'row');
 order.append(btn('↑ 手前へ',()=>switchLayer(l,1)),btn('↓ 奥へ',()=>switchLayer(l,-1)),btn('削除',deleteLayer));c.append(order);
 const more=mk('details');more.dataset.layer=l.id;more.open=Boolean(wasOpen);more.append(mk('summary','位置・サイズ・奥行き'));
 const row=mk('div',null,'row');for(const [key,L,min,max] of [['x','横位置',-360,1080],['y','縦位置',-360,1080],['w','幅',20,1440],['h','高さ',20,1440],['angle','回転',-360,360]])row.append(field(L,'prop-'+key,'number',l[key],v=>l[key]=clamp(v,min,max),null,{min,max}));
 more.append(row);
 if(l.kind==='image')more.append(field('奥行き','depth','text',l.depth,v=>l.depth=v,['背景','中景','前景','画面固定']),btn('背景として敷く',()=>change(()=>{const a=doc.assets[l.asset],f=720/Math.min(a.w,a.h);Object.assign(l,{w:Math.round(a.w*f),h:Math.round(a.h*f),x:360,y:360,angle:0,depth:'背景'});page().layers=[l,...layers().filter(v=>v.id!==l.id)]})));
 c.append(more);s.append(c);
}
function drawAssets(){
 const el=$('#assets');el.replaceChildren();
 for(const a of Object.values(doc.assets)){const f=$('#filter').value;if(f==='背景'&&a.role!=='background'||f==='キャラ・小物'&&a.role==='background')continue;
 let b=btn(null,()=>addAsset(a.id),'asset');b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('application/x-komaatelier',a.id);
 b.title=a.name;const im=mk('img');im.src=a.src;im.alt='';b.append(im,mk('span',a.name+(a.favorite?' ★':'')));el.append(b);}
}
function sync(){
 if(!find())selected=null;$('#title').value=doc.title;$('#panel-title').textContent='コマ '+String(doc.active+1).padStart(2,'0');
 $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length;
 const el=$('#panels');el.replaceChildren(...doc.panels.map((p,i)=>btn('コマ '+String(i+1).padStart(2,'0'),()=>{doc.active=i;selected=null;sync()},i===doc.active?'active':'')));
 $('#layers').replaceChildren(...[...layers()].reverse().map(l=>{let p=mk('div',null,'layer'),b=btn(null,()=>{selected=l.id;sync()},l.id===selected?'active':''),ic=mk('i',l.kind==='image'?'▣':l.kind==='speech'?'◯':'✶');b.append(ic,document.createTextNode(l.kind==='image'?l.name:l.text.replaceAll('\n',' ')||l.name));b.title=l.name;p.append(b,btn(l.visible?'表示':'非表示',()=>change(()=>l.visible=!l.visible)));return p}));
 drawAssets();editor();draw();
}
function readURL(f){return new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)})}
function size(src){return new Promise((res,rej)=>{let im=new Image();im.onload=()=>res([im.naturalWidth,im.naturalHeight]);im.onerror=rej;im.src=src})}
async function importFiles(files, point=[360,360]){
 const added=[];for(const f of files){if(!/^(image\/(png|jpeg|webp))$/.test(f.type)||f.size>12e6)continue;try{let src=await readURL(f),[w,h]=await size(src);if(w*h<=1.7e7)added.push({src,w,h,name:f.name.slice(0,80),id:uid(),role:'object'})}catch{}}
 if(!added.length){status('12MB以下のPNG・JPG・WebPを選んでください');return}
 change(()=>{added.forEach(a=>doc.assets[a.id]=a);const a=added.at(-1),l=defaultImage(a,...point.map(Math.round));layers().push(l);selected=l.id},added.length+'枚を素材箱に追加しました');
}
function favorite(){
 const l=find();if(!l||l.kind!=='image')return;
 const a=doc.assets[l.asset];
 const f={...sessionFavorites};if(f[a.id])delete f[a.id];else f[a.id]={...a,favorite:true};
 try{localStorage.setItem(key,JSON.stringify(f));sessionFavorites=f;change(()=>a.favorite=Boolean(f[a.id]),a.favorite?'素材の登録を解除':'よく使う素材に登録しました')}catch{status('ブラウザの保存枠がいっぱいです。作品ファイルに保存してください')}
}
const baseEditor=editor;
editor=function(){baseEditor();const l=find();if(l?.kind==='image')$('#selection .selected').append(btn(doc.assets[l.asset].favorite?'★ 登録を解除':'☆ よく使う素材に登録',favorite))};
const assetOK=a=>a&&typeof a.name==='string'&&Number.isFinite(a.w)&&a.w>0&&a.w<=7000&&Number.isFinite(a.h)&&a.h>0&&a.h<=7000&&typeof a.src==='string'&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(a.src);
const numeric={x:[-360,1080],y:[-360,1080],w:[20,1440],h:[20,1440],angle:[-360,360],opacity:[0,1]};
function okayLayer(l,assets,ids){
 if(!l||typeof l.id!=='string'||ids.has(l.id)||!['image','speech','effect'].includes(l.kind)||typeof l.name!=='string'||typeof l.visible!=='boolean'||!['背景','中景','前景','画面固定'].includes(l.depth))throw Error('レイヤー形式が不正です');
 ids.add(l.id);
 for(const [k,[a,b]] of Object.entries(numeric))if(!Number.isFinite(l[k])||l[k]<a||l[k]>b)throw Error('範囲外: '+k);
 if(l.kind==='image'&&!Object.hasOwn(assets,l.asset))throw Error('使える画像素材がありません');
 if(l.kind!=='image'&&(typeof l.text!=='string'||l.text.length>300||typeof l.speaker!=='string'||l.speaker.length>50||!/^#[0-9a-f]{6}$/i.test(l.color)||!['round','burst','impact'].includes(l.shape)))throw Error('文字設定が不正です');
}
function validate(d){
 if(!d||d.version!==1||typeof d.title!=='string'||d.title.length>70||!d.assets||Array.isArray(d.assets)||Object.keys(d.assets).length>200||!Array.isArray(d.panels)||d.panels.length<1||d.panels.length>60||!Number.isInteger(d.active)||!d.panels[d.active])throw Error('対応していない作品ファイルです');
 for(const [id,a] of Object.entries(d.assets))if(!assetOK(a)||a.id!==id||!/^[\w-]{1,65}$/.test(id)||['__proto__','constructor','prototype'].includes(id))throw Error('素材形式が不正です');
 for(const p of d.panels){if(!Array.isArray(p.layers)||p.layers.length>180)throw Error('レイヤー数が上限を超えました');let ids=new Set();for(const l of p.layers)okayLayer(l,d.assets,ids)}
 return d;
}
function download(name,value){const u=URL.createObjectURL(value);let a=mk('a');a.href=u;a.download=name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
$('#save').onclick=()=>{download(doc.title+'.koma.json',new Blob([JSON.stringify(doc)],{type:'application/json'}));status('作品ファイルを保存しました')};
$('#export').onclick=async()=>{const out=mk('canvas');out.width=out.height=720;await Promise.all(layers().filter(l=>l.kind==='image'&&l.visible).map(l=>getImage(doc.assets[l.asset])?.decode().catch(()=>{})));paint(out.getContext('2d'),false);out.toBlob(b=>{if(b)download(doc.title+'_'+String(doc.active+1).padStart(2,'0')+'.png',b);status('720×720 PNGを書き出しました')},'image/png')};
$('#title').onchange=e=>{let v=e.target.value.trim()||'無題の漫画';change(()=>doc.title=v)};
$('#open').onclick=()=>$('#project-file').click();
$('#project-file').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>80e6)throw Error('80MBを超える作品は開けません');const d=validate(JSON.parse(await f.text()));change(()=>{doc=d;selected=null},'作品を開きました')}catch(e){status(e.message)}};
$('#add-image').onclick=()=>$('#image-file').click();$('#image-file').onchange=e=>{importFiles(Array.from(e.target.files));e.target.value=''};
$('#filter').onchange=drawAssets;$('#speech').onclick=()=>addText('speech','セリフを書く');$('#effect').onclick=()=>addText('effect','ドン!!');$('#stamps').replaceChildren(...stamps.map(s=>btn(s,()=>addText('effect',s))));
$('#undo').onclick=back;$('#redo').onclick=forward;
$('#duplicate').onclick=()=>{if(doc.panels.length>=60)return;change(()=>{doc.panels.splice(doc.active+1,0,clone(page()));doc.active++;selected=null},'コマを複製しました')};
$('#new').onclick=()=>{if(doc.panels.length>=60)return;change(()=>{doc.panels.push({layers:[]});doc.active=doc.panels.length-1;selected=null},'空のコマを追加しました')};
window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||$('dialog[open]'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?forward():back()}
 else if(e.key==='Delete')deleteLayer();else if(e.key.startsWith('Arrow')&&find()&&find().depth!=='背景'){e.preventDefault();const l=find(),d=e.shiftKey?10:1;change(()=>{if(e.key==='ArrowLeft')l.x=clamp(l.x-d,-360,1080);if(e.key==='ArrowRight')l.x=clamp(l.x+d,-360,1080);if(e.key==='ArrowUp')l.y=clamp(l.y-d,-360,1080);if(e.key==='ArrowDown')l.y=clamp(l.y+d,-360,1080)})}else if(e.key==='Escape'){selected=null;sync()}});
function propose(p){
 if(!p||!Array.isArray(p.ops)||p.ops.length<1||p.ops.length>35)throw Error('opsに1〜35件の修正を指定してください');
 if(p.panel!==undefined&&p.panel!==doc.active+1)throw Error('開いているコマと修正対象が違います');
 const d=clone(doc), a=d.panels[d.active].layers,names=[];
 for(const op of p.ops){
  const props=['x','y','w','h','angle','opacity','depth','text','speaker','shape','color','visible'];
  if(op.op==='update'){
   let i=a.findIndex(x=>x.id===op.layerId);if(i<0)throw Error('存在しないレイヤー: '+op.layerId);
   const ks=Object.keys(op.set||{});if(!ks.length||ks.some(x=>!props.includes(x)))throw Error('変更できない項目が含まれています');
   for(const k of ks)a[i][k]=op.set[k];names.push(a[i].name+'：'+ks.map(k=>({x:'横位置',y:'縦位置',w:'幅',h:'高さ',angle:'回転',text:'文字',speaker:'話者',depth:'奥行き'}[k]||k)).join('・'));
  }else if(op.op==='place'||op.op==='speech'||op.op==='effect'){
   let l;if(op.op==='place'){if(!Object.hasOwn(d.assets,op.assetId))throw Error('存在しない素材');l=defaultImage(d.assets[op.assetId])}
   else l=defaultText(op.op,typeof op.text==='string'?op.text:'');
   for(const [k,v] of Object.entries(op.set||{})){if(!props.includes(k))throw Error('変更できない項目 '+k);l[k]=v}
   if(l.depth==='背景')a.unshift(l);else a.push(l);names.push(l.name+'を追加');
  }else if(op.op==='order'){
   let i=a.findIndex(x=>x.id===op.layerId),j=Number(op.index);if(i<0||!Number.isInteger(j)||j<0||j>=a.length)throw Error('順番の指定が不正です');
   const [l]=a.splice(i,1);a.splice(j,0,l);names.push(l.name+'の前後順を変更');
  }else throw Error('未対応の操作');
 }
 return {doc:validate(d),names};
}
$('#agent').onclick=()=>{$('#patch-result').textContent='';$('#patch-apply').disabled=true;patchPreview=null;$('#agent-dialog').showModal()};
$('#patch').oninput=()=>{patchPreview=null;$('#patch-apply').disabled=true;$('#patch-result').textContent=''};
$('#patch-check').onclick=()=>{try{patchPreview=propose(JSON.parse($('#patch').value));$('#patch-result').textContent=patchPreview.names.map(x=>'・'+x).join('\n');$('#patch-apply').disabled=false}catch(e){$('#patch-result').textContent=e.message}};
$('#patch-apply').onclick=()=>{if(!patchPreview)return;change(()=>{doc=patchPreview.doc},'AIの修正案を適用しました。「戻す」で取り消せます');$('#agent-dialog').close();patchPreview=null};
$('#context').onclick=()=>{const data={panel:doc.active+1,canvas:[720,720],layers:layers().map((v,i)=>({...v,index:i})),assets:Object.values(doc.assets).map(({id,name,w,h})=>({id,name,w,h})),instructions:'JSONのみ返す。例 {panel:1,ops:[{op:"update",layerId:"ID",set:{x:360,y:360,depth:"前景"}}]}。座標はレイヤー中心。背面から昇順。update,place(assetId),speech(text),effect(text),order(layerId,index)が可能。'};$('#context-text').value=JSON.stringify(data,null,2);$('#context-dialog').showModal();$('#context-text').select()};
validate(doc);sync();
