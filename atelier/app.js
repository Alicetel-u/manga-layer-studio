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
function back(){if(!undo.length)return;motionReset(false);redo.push(clone(doc));doc=undo.pop();sync();status('1つ戻しました')}
function forward(){if(!redo.length)return;motionReset(false);undo.push(clone(doc));doc=redo.pop();sync();status('やり直しました')}
function getImage(a){if(!a)return;const k=a.src;if(!images.has(k)){const i=new Image();images.set(k,i);i.onload=()=>draw();i.src=a.src}return images.get(k)}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function defaultImage(a,x,y){
 const full=a.role==='background'||a.role==='positioned';
 const factor=(full?720:Math.min(340,Math.max(a.w,a.h)))/(a.role==='background'?Math.min(a.w,a.h):Math.max(a.w,a.h));
 const w=Math.round(a.w*factor),h=Math.round(a.h*factor);
 const used=layers().filter(l=>l.kind==='image'&&['中景','前景'].includes(l.depth)).length;
 const preset=[[253,480],[495,500],[520,304],[214,317],[382,428]][used%5];
 const direct=Number.isFinite(x)&&Number.isFinite(y)&&!full;
 return {id:uid(),kind:'image',asset:a.id,name:a.name,depth:a.role==='background'?'背景':(/吹き出し/.test(a.name)?'画面固定':(used===0&&!full?'前景':'中景')),x:full?360:(direct?x:preset[0]),y:full?360:(direct?y:preset[1]),w,h,angle:0,opacity:1,visible:true,layout:direct?'manual':'recommended',motion:'auto'}
}
function defaultText(kind,text=''){
 return {id:uid(),kind,name:kind==='speech'?'吹き出し':'漫画文字',text,speaker:'',shape:kind==='speech'?'round':'impact',color:'#ffcc47',x:kind==='speech'?490:365,y:kind==='speech'?125:390,w:kind==='speech'?240:350,h:kind==='speech'?124:105,angle:kind==='speech'?0:-8,opacity:1,visible:true,depth:'画面固定'}
}
function addAsset(id,x,y){const a=doc.assets[id];if(!a)return;change(()=>{const l=defaultImage(a,x,y);selected=l.id;if(a.role==='background')layers().unshift(l);else layers().push(l)},a.name+'を追加')}
function addText(kind,text){change(()=>{const l=defaultText(kind,text);if(kind==='speech'){const a=layers().findLast(v=>v.kind==='image'&&v.depth==='前景'); if(a)l.x=clamp(a.x+55,145,575);}if(kind==='effect')l.color=({'ドォォン!!':'#ff813f','めまい!!':'#fb79ad','睡眠!!':'#b49bff','麻痺!!':'#f8dc43','ザシュッ!!':'#ff6b5c','ゴゴゴ…':'#be9eff'}[text]||l.color);layers().push(l);selected=l.id},'文字を追加しました');$('#prop-text')?.focus();$('#prop-text')?.select()}
function pathBurst(g,w,h){g.beginPath();for(let i=0;i<28;i++){const a=(i/28)*Math.PI*2;const r=i%2?0.82:1;const x=Math.cos(a)*w*.5*r,y=Math.sin(a)*h*.5*r;i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath()}
function effectiveFont(g,l,lines){
 let f=Math.min(l.kind==='effect'?103:50,l.h*.72/Math.max(1,lines.length*.84));
 const weight=l.kind==='effect'?950:800, percent=l.kind==='speech'?.79:.91;
 for(;f>9;f--){g.font=weight+' '+f+'px system-ui, "Yu Gothic", Meiryo, sans-serif';if(Math.max(...lines.map(q=>g.measureText(q).width))<=l.w*percent)return f}return 9;
}
function paint(g,overlay,set=layers(),paper=true){
 g.clearRect(0,0,g.canvas.width,g.canvas.height);if(paper){g.fillStyle='#fff8ed';g.fillRect(0,0,g.canvas.width,g.canvas.height)}
 for(const l of set){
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
function draw(){if(preview)drawMotion(ctx,previewT);else paint(ctx,true)}
function hit(x,y){
 return [...layers()].reverse().find(l=>{if(!l.visible)return false;const a=-l.angle*Math.PI/180,dx=x-l.x,dy=y-l.y,rx=dx*Math.cos(a)-dy*Math.sin(a),ry=dx*Math.sin(a)+dy*Math.cos(a);
 if(Math.abs(rx)>l.w/2+7||Math.abs(ry)>l.h/2+7)return false;
 if(l.kind==='image'&&l.depth!=='背景'){const im=getImage(doc.assets[l.asset]);if(im?.complete&&im.naturalWidth){const cg=document.createElement('canvas');cg.width=cg.height=1;const p=cg.getContext('2d',{willReadFrequently:true});p.drawImage(im,clamp((rx/l.w+.5)*im.naturalWidth,0,im.naturalWidth-1),clamp((ry/l.h+.5)*im.naturalHeight,0,im.naturalHeight-1),1,1,0,0,1,1);return p.getImageData(0,0,1,1).data[3]>20}}return true});
}
function pos(e){let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*720/r.width,(e.clientY-r.top)*720/r.height]}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;if(preview)motionReset(false);let [x,y]=pos(e),current=find(),handle=false;
 if(current&&current.visible&&current.depth!=='背景'){
  const a=-current.angle*Math.PI/180,dx=x-current.x,dy=y-current.y;
  const rx=dx*Math.cos(a)-dy*Math.sin(a),ry=dx*Math.sin(a)+dy*Math.cos(a);
  handle=Math.abs(Math.abs(rx)-current.w*.5)<13&&Math.abs(Math.abs(ry)-current.h*.5)<13;
 }
 let l=handle?current:hit(x,y);selected=l?.id??null;sync();if(!l||l.depth==='背景')return;
 moving={id:l.id,x,y,j:l.x,k:l.y,w:l.w,h:l.h,angle:l.angle,saved:false,resize:handle||e.shiftKey};canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{if(!moving)return;let [x,y]=pos(e),m=moving,l=find();if(!l||Math.hypot(x-m.x,y-m.y)<1)return;
 if(!m.saved){snapshot();m.saved=true;l.layout='manual'}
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
 const el=$('#panels');el.replaceChildren(...doc.panels.map((p,i)=>btn('コマ '+String(i+1).padStart(2,'0'),()=>{motionReset(false);doc.active=i;selected=null;sync()},i===doc.active?'active':'')));
 $('#layers').replaceChildren(...[...layers()].reverse().map(l=>{let p=mk('div',null,'layer'),b=btn(null,()=>{selected=l.id;sync()},l.id===selected?'active':''),ic=mk('i',l.kind==='image'?'▣':l.kind==='speech'?'◯':'✶');b.append(ic,document.createTextNode(l.kind==='image'?l.name:l.text.replaceAll('\n',' ')||l.name));b.title=l.name;p.append(b,btn(l.visible?'表示':'非表示',()=>change(()=>l.visible=!l.visible)));return p}));
 drawAssets();editor();refreshMotionUI();draw();
}
function readURL(f){return new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)})}
function size(src){return new Promise((res,rej)=>{let im=new Image();im.onload=()=>res([im.naturalWidth,im.naturalHeight]);im.onerror=rej;im.src=src})}
async function importFiles(files, point=[]){
 const added=[];for(const f of files){if(!/^(image\/(png|jpeg|webp))$/.test(f.type)||f.size>12e6)continue;try{let src=await readURL(f),[w,h]=await size(src);if(w*h<=1.7e7)added.push({src,w,h,name:f.name.slice(0,80),id:uid(),role:/配置付き/.test(f.name)&&w===h?'positioned':'object'})}catch{}}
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
editor=function(){
 baseEditor();const l=find();if(!l)return;
 const c=$('#selection .selected'),actions=mk('div',null,'layer-export row');
 const material=btn('素材PNGを保存',()=>saveLayer(l,false)); material.id='save-asset-png';
 const placed=btn('配置付きPNG',()=>saveLayer(l,true)); placed.id='save-positioned-png';
 material.title='このレイヤーだけ。画像は元のサイズのまま保存';
 placed.title='720×720の透明なキャンバスに、今の位置・大きさ・回転で保存';
 actions.append(material,placed);c.append(actions);
 if(l.kind==='image'&&l.depth!=='背景'&&l.depth!=='画面固定'){
  const area=mk('div',null,'object-controls');
  area.append(field('この素材だけの動き','layer-motion','text',OBJ[l.motion||'auto']||OBJ.auto,v=>l.motion=Object.keys(OBJ).find(k=>OBJ[k]===v),Object.values(OBJ)));
  if((l.motion||'auto')==='auto')area.append(mk('p','おすすめ：'+OBJ[layerPreset(page(),l)]));
  const adv=mk('details');adv.append(mk('summary','強さ・動き出しの調整'));
  adv.append(field('強さ（％）','layer-strength','number',norm(l.motionStrength,100),v=>l.motionStrength=clamp(v,25,160),null,{min:25,max:160}));
  adv.append(field('動き出し（コマの何％）','layer-start','number',norm(l.motionAt,.22)*100,v=>l.motionAt=clamp(v,0,90)/100,null,{min:0,max:90}));
  area.append(adv);c.append(area);
 }
 if(l.kind==='image')c.append(btn(doc.assets[l.asset].favorite?'★ 登録を解除':'☆ よく使う素材に登録',favorite));
};
const assetOK=a=>a&&typeof a.name==='string'&&Number.isFinite(a.w)&&a.w>0&&a.w<=7000&&Number.isFinite(a.h)&&a.h>0&&a.h<=7000&&typeof a.src==='string'&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(a.src);
const numeric={x:[-360,1080],y:[-360,1080],w:[20,1440],h:[20,1440],angle:[-360,360],opacity:[0,1]};
function okayLayer(l,assets,ids){
 if(!l||typeof l.id!=='string'||ids.has(l.id)||!['image','speech','effect'].includes(l.kind)||typeof l.name!=='string'||typeof l.visible!=='boolean'||!['背景','中景','前景','画面固定'].includes(l.depth))throw Error('レイヤー形式が不正です');
 ids.add(l.id);
 for(const [k,[a,b]] of Object.entries(numeric))if(!Number.isFinite(l[k])||l[k]<a||l[k]>b)throw Error('範囲外: '+k);
 if(l.motion!==undefined&&!Object.hasOwn(OBJ,l.motion))throw Error('個別モーションが不正です');
 if(l.kind==='image'&&!Object.hasOwn(assets,l.asset))throw Error('使える画像素材がありません');
 if(l.kind!=='image'&&(typeof l.text!=='string'||l.text.length>300||typeof l.speaker!=='string'||l.speaker.length>50||!/^#[0-9a-f]{6}$/i.test(l.color)||!['round','burst','impact'].includes(l.shape)))throw Error('文字設定が不正です');
}
function validate(d){
 if(!d||d.version!==1||typeof d.title!=='string'||d.title.length>70||!d.assets||Array.isArray(d.assets)||Object.keys(d.assets).length>200||!Array.isArray(d.panels)||d.panels.length<1||d.panels.length>60||!Number.isInteger(d.active)||!d.panels[d.active])throw Error('対応していない作品ファイルです');
 for(const [id,a] of Object.entries(d.assets))if(!assetOK(a)||a.id!==id||!/^[\w-]{1,65}$/.test(id)||['__proto__','constructor','prototype'].includes(id))throw Error('素材形式が不正です');
 for(const p of d.panels){if(p.camera!==undefined&&!Object.hasOwn(CAM,p.camera))throw Error('カメラ設定が不正です');if(p.seconds!==undefined&&(!Number.isFinite(p.seconds)||p.seconds<1||p.seconds>30))throw Error('コマの尺が不正です');if(!Array.isArray(p.layers)||p.layers.length>180)throw Error('レイヤー数が上限を超えました');let ids=new Set();for(const l of p.layers)okayLayer(l,d.assets,ids)}
 return d;
}
function download(name,value){const u=URL.createObjectURL(value);let a=mk('a');a.href=u;a.download=name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
async function saveLayer(layer,positioned){
 try{
  const l={...layer,visible:true},asset=l.kind==='image'?doc.assets[l.asset]:null,im=asset?getImage(asset):null;
  if(im)await im.decode();
  const c=mk('canvas');
  if(positioned){
   c.width=c.height=720;paint(c.getContext('2d'),false,[l],false);
  }else if(im){
   c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);
  }else{
   const size=Math.ceil(Math.hypot(l.w,l.h*1.4)+110);c.width=c.height=size;
   const g=c.getContext('2d',{willReadFrequently:true});paint(g,false,[{...l,x:size/2,y:size/2,angle:0,opacity:1}],false);
   const data=g.getImageData(0,0,size,size).data;let x0=size,y0=size,x1=-1,y1=-1;
   for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(data[(y*size+x)*4+3]){
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
   }
   if(x1<0)throw Error('空の文字は保存できません');
   const crop=g.getImageData(x0,y0,x1-x0+1,y1-y0+1);
   c.width=crop.width;c.height=crop.height;c.getContext('2d').putImageData(crop,0,0);
  }
  const blob=await new Promise(res=>c.toBlob(res,'image/png'));if(!blob)throw Error('PNGに変換できませんでした');
  const label=(l.kind==='image'?l.name:l.text||l.name).replace(/[.](png|webp|jpe?g)$/i,'').slice(0,64);
  download(label+(positioned?'_配置付き':'_素材')+'.png',blob);
  status(positioned?'このレイヤーを720×720・元の配置で保存しました':'このレイヤーだけをPNGで保存しました');
 }catch(e){status(e.message||'レイヤーの保存に失敗しました')}
}
$('#save').onclick=()=>{download(doc.title+'.koma.json',new Blob([JSON.stringify(doc)],{type:'application/json'}));status('作品ファイルを保存しました')};
$('#export').onclick=async()=>{const out=mk('canvas');out.width=out.height=720;await Promise.all(layers().filter(l=>l.kind==='image'&&l.visible).map(l=>getImage(doc.assets[l.asset])?.decode().catch(()=>{})));paint(out.getContext('2d'),false);out.toBlob(b=>{if(b)download(doc.title+'_'+String(doc.active+1).padStart(2,'0')+'.png',b);status('720×720 PNGを書き出しました')},'image/png')};
$('#title').onchange=e=>{let v=e.target.value.trim()||'無題の漫画';change(()=>doc.title=v)};
$('#open').onclick=()=>$('#project-file').click();
$('#project-file').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>80e6)throw Error('80MBを超える作品は開けません');const d=validate(JSON.parse(await f.text()));change(()=>{motionReset(false);doc=d;selected=null},'作品を開きました')}catch(e){status(e.message)}};
$('#add-image').onclick=()=>$('#image-file').click();$('#image-file').onchange=e=>{importFiles(Array.from(e.target.files));e.target.value=''};
$('#aligned-import').onclick=()=>$('#aligned-file').click();
$('#aligned-file').onchange=async e=>{
 const list=[...e.target.files].sort((a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true}));e.target.value='';
 if(!list.length)return;const prepared=[];
 try{
  for(const f of list){
   if(f.type!=='image/png'||f.size>12e6)throw Error('同じ正方形キャンバスからのPNGだけを選択してください');
   const src=await readURL(f),[w,h]=await size(src);
   if(w!==h||w<1||w>4096||(prepared.length&&prepared[0].w!==w))throw Error('全て同じサイズの正方形PNGにしてください');
   prepared.push({id:uid(),name:f.name.slice(0,80),src,w,h,role:'positioned'});
  }
  change(()=>{for(const a of prepared){doc.assets[a.id]=a;const l=defaultImage(a);
   if(/背景|background|(^|[_.-])bg/i.test(a.name))l.depth='背景';
   l.layout='original';layers().push(l);selected=l.id;}
  },prepared.length+'枚を元の位置で重ねました');
 }catch(e){status(e.message)}
};
$('#filter').onchange=drawAssets;$('#speech').onclick=()=>addText('speech','セリフを書く');$('#effect').onclick=()=>addText('effect','ドン!!');$('#stamps').replaceChildren(...stamps.map(s=>btn(s,()=>addText('effect',s))));
$('#undo').onclick=back;$('#redo').onclick=forward;
$('#duplicate').onclick=()=>{if(doc.panels.length>=60)return;change(()=>{motionReset(false);doc.panels.splice(doc.active+1,0,clone(page()));doc.active++;selected=null},'コマを複製しました')};
$('#new').onclick=()=>{if(doc.panels.length>=60)return;change(()=>{motionReset(false);doc.panels.push({layers:[]});doc.active=doc.panels.length-1;selected=null},'空のコマを追加しました')};
window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)||$('dialog[open]'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?forward():back()}
 else if(e.key==='Delete')deleteLayer();else if(e.key.startsWith('Arrow')&&find()&&find().depth!=='背景'){e.preventDefault();const l=find(),d=e.shiftKey?10:1;change(()=>{if(e.key==='ArrowLeft')l.x=clamp(l.x-d,-360,1080);if(e.key==='ArrowRight')l.x=clamp(l.x+d,-360,1080);if(e.key==='ArrowUp')l.y=clamp(l.y-d,-360,1080);if(e.key==='ArrowDown')l.y=clamp(l.y+d,-360,1080)})}else if(e.key==='Escape'){selected=null;sync()}});
function propose(p){
 if(!p||!Array.isArray(p.ops)||p.ops.length<1||p.ops.length>35)throw Error('opsに1〜35件の修正を指定してください');
 if(p.panel!==undefined&&p.panel!==doc.active+1)throw Error('開いているコマと修正対象が違います');
 const d=clone(doc), a=d.panels[d.active].layers,names=[];
 for(const op of p.ops){
  const props=['x','y','w','h','angle','opacity','depth','text','speaker','shape','color','visible','motion','motionStrength','motionAt'];
  if(op.op==='update'){
   let i=a.findIndex(x=>x.id===op.layerId);if(i<0)throw Error('存在しないレイヤー: '+op.layerId);
   const ks=Object.keys(op.set||{});if(!ks.length||ks.some(x=>!props.includes(x)))throw Error('変更できない項目が含まれています');
   for(const k of ks)a[i][k]=op.set[k];names.push(a[i].name+'：'+ks.map(k=>({x:'横位置',y:'縦位置',w:'幅',h:'高さ',angle:'回転',text:'文字',speaker:'話者',depth:'奥行き'}[k]||k)).join('・'));
  }else if(op.op==='place'||op.op==='speech'||op.op==='effect'){
   let l;if(op.op==='place'){if(!Object.hasOwn(d.assets,op.assetId))throw Error('存在しない素材');l=defaultImage(d.assets[op.assetId])}
   else l=defaultText(op.op,typeof op.text==='string'?op.text:'');
   for(const [k,v] of Object.entries(op.set||{})){if(!props.includes(k))throw Error('変更できない項目 '+k);l[k]=v}
   if(l.depth==='背景')a.unshift(l);else a.push(l);names.push(l.name+'を追加');
  }else if(op.op==='camera'){
   if(!Object.hasOwn(CAM,op.preset))throw Error('カメラプリセットが不正です');
   d.panels[d.active].camera=op.preset;names.push('カメラ：'+CAM[op.preset]);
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
$('#context').onclick=()=>{const data={panel:doc.active+1,canvas:[720,720],layers:layers().map((v,i)=>({...v,index:i})),assets:Object.values(doc.assets).map(({id,name,w,h})=>({id,name,w,h})),instructions:'JSONのみ返す。例 {panel:1,ops:[{op:"update",layerId:"ID",set:{x:360,y:360,depth:"前景"}}]}。座標はレイヤー中心。背面から昇順。update,place(assetId),speech(text),effect(text),order(layerId,index),camera(preset:auto/push/slide/pull/hold)が可能。個別モーションはmotion:auto/none/pop/flinch/float。'};$('#context-text').value=JSON.stringify(data,null,2);$('#context-dialog').showModal();$('#context-text').select()};
const CAM={'auto':'おまかせ','push':'寄る','slide':'横に流す','pull':'引く','hold':'固定'};
const OBJ={'auto':'おまかせ','none':'動かさない','pop':'飛び出す','flinch':'ビクッ','float':'ふわっと'};
let playing=false, preview=false, previewT=0, startAt=0, raf=0, recording=false;
const norm=(n,defaultValue)=>Number.isFinite(n)?n:defaultValue;
const duration=(p=page())=>clamp(norm(p.seconds,3),1,30);
const ease=x=>{let t=clamp(x,0,1);return t*t*(3-2*t)};
function motionActors(p){return p.layers.filter(l=>l.kind==='image'&&l.visible&&['前景','中景'].includes(l.depth))}
function autoCamera(p){
 const a=motionActors(p);if(!a.length)return 'hold';
 const speech=p.layers.filter(l=>l.visible&&(l.kind==='speech'||(l.kind==='image'&&/吹き出し/.test(l.name))));
 if(speech.length>1)return 'hold';
 const front=a.some(l=>l.depth==='前景'), far=a.some(l=>l.depth==='中景');
 if(a.length>=3&&front&&far)return 'slide';
 if(a.length>=3)return 'pull';
 if(a.length===2&&front&&far)return 'slide';
 return 'push';
}
const resolvedCamera=p=>(CAM[p.camera]&&p.camera!=='auto'?p.camera:autoCamera(p));
function layerPreset(p,l){
 if(l.motion&&OBJ[l.motion]&&l.motion!=='auto')return l.motion;
 const words=p.layers.some(x=>x.visible&&((x.kind==='effect'&&/[!！]|ドン|ゴゴ/.test(x.text))||(x.kind==='image'&&/吹き出し/.test(x.name))));
 return words&&/(びっくり|驚き|リアクション)/.test(l.name)?'flinch':'none';
}
function motionLayers(p,t){
 const u=clamp(t/duration(p),0,1), e=ease((u-.05)/.85), mode=resolvedCamera(p);
 const actors=motionActors(p), focus=actors.find(l=>l.id===p.focusId)||actors.find(l=>l.depth==='前景')||actors[0];
 const gx=focus?clamp(focus.x,165,555):360,gy=focus?clamp(focus.y-focus.h*.20,145,495):360;
 let cx=0,cy=0,cz=0;const s=clamp(norm(p.camStrength,100)/100,.25,1.6);
 if(mode==='push'){cz=.16*e*s; cy=-.018*e*s}
 if(mode==='pull'){cz=.18*(1-e)*s; cy=-.015*(1-e)*s}
 if(mode==='slide'){cx=(-.105+.212*e)*s;cz=(.02+.12*e)*s;cy=-.018*e*s}
 return p.layers.map(l=>{
  if(l.kind!=='image'||l.depth==='画面固定')return l;
  // Each layer is placed at a distinct distance from one perspective camera.
  const Z=l.depth==='背景'?3.9:l.depth==='前景'?1.38:clamp(2.17+(240-l.w)*.003,1.85,3.20);
  let z=Z/(Z-cz), dx=-440*cx/(Z-cz),dy=-440*cy/(Z-cz);
  if(l.depth==='背景'&&mode!=='hold'){z*=1+Math.min(.15,Math.abs(dx)/300+.035)}
  // Keep the likely face area comfortably in view in automatic mode.
  if(focus===l&&(p.camera??'auto')==='auto'){
    let atx=gx+(l.x-gx)*z+dx,atY=gy+(l.y-l.h*.2-gy)*z+dy;
    dx+=clamp(atx,104,616)-atx;dy+=clamp(atY,76,650)-atY;
  }
  let localY=0,localX=0,tilt=0,scale=1;
  if(l.depth!=='背景'){
   const amp=clamp(norm(l.motionStrength,100)/100,.25,1.6);
   const at=clamp(norm(l.motionAt,.22),0,.9);
   const q=clamp((u-at)/.25,0,1);
   const pulse=Math.sin(q*Math.PI);
   switch(layerPreset(p,l)){
    case 'pop': localY=-Math.sin(Math.PI*ease(q))*31*amp;scale=1+.05*pulse*amp;break;
    case 'flinch': localY=-pulse*15*amp;localX=pulse*7*amp;tilt=-pulse*4*amp;break;
    case 'float': localY=-Math.sin(Math.PI*u)*17*amp;break;
   }
  }
  return {...l,x:gx+(l.x-gx)*z+dx+localX*z,y:gy+(l.y-gy)*z+dy+localY*z,w:l.w*z*scale,h:l.h*z*scale,angle:l.angle+tilt};
 });
}
function drawMotion(g,t,p=page()){paint(g,false,motionLayers(p,t),true)}
function refreshMotionUI(){
 const p=page();$('#camera-preset').value=p.camera||'auto';
 $('#cam-strength').value=norm(p.camStrength,100);
 $('#clip-duration').value=duration(p);
 $('#motion-note').textContent=(p.camera??'auto')==='auto'?'おすすめ：'+CAM[resolvedCamera(p)]:'手動：'+CAM[resolvedCamera(p)];
 $('#clip-time').max=duration(p);
 $('#clip-time').value=previewT;
 $('#motion-clock').textContent=previewT.toFixed(1)+' / '+duration(p).toFixed(1)+' 秒';
 $('#play-motion').textContent=playing?'⏸ 一時停止':'▶ 動きを見る';
 $('#exit-preview').hidden=!preview;
}
function motionReset(withDraw=true){
 cancelAnimationFrame(raf);playing=false;preview=false;previewT=0;
 if(withDraw){refreshMotionUI();draw()}
}
function tick(now){
 if(!playing)return;
 previewT=Math.min(duration(),(now-startAt)/1000);draw();refreshMotionUI();
 if(previewT<duration())raf=requestAnimationFrame(tick);
 else{playing=false;refreshMotionUI()}
}
function motionSetup(){
 for(const [v,label] of Object.entries(CAM)){const o=mk('option',label);o.value=v;$('#camera-preset').append(o)}
 $('#camera-preset').onchange=e=>{const v=e.target.value;change(()=>page().camera=v,'このコマのカメラを変更しました')};
 $('#clip-duration').onchange=e=>{const v=clamp(Number(e.target.value)||3,1,30);change(()=>page().seconds=v,'このコマの尺を変更しました')};
 $('#cam-strength').onchange=e=>{const v=clamp(Number(e.target.value)||100,25,160);change(()=>page().camStrength=v,'カメラの強さを変更しました')};
 $('#play-motion').onclick=()=>{
  if(playing){playing=false;cancelAnimationFrame(raf);refreshMotionUI();return}
  if(previewT>=duration())previewT=0;preview=true;playing=true;startAt=performance.now()-previewT*1000;refreshMotionUI();raf=requestAnimationFrame(tick);
 };
 $('#clip-time').oninput=e=>{playing=false;cancelAnimationFrame(raf);preview=true;previewT=Number(e.target.value);draw();refreshMotionUI()};
 $('#exit-preview').onclick=()=>motionReset();
 $('#export-motion').onclick=exportMotion;
}
async function exportMotion(){
 if(recording)return;
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){status('動画保存はChromeまたはEdgeで試してください');return}
 const p=clone(page()), name=doc.title, n=doc.active+1, secs=duration(p);
 const canvas=mk('canvas');canvas.width=canvas.height=720;
 const g=canvas.getContext('2d');
 const types=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
 const mimeType=types.find(x=>MediaRecorder.isTypeSupported(x));if(!mimeType){status('WebM動画に対応していないブラウザです');return}
 recording=true;$('#export-motion').disabled=true;
 let stream,rec;
 try{
  await Promise.all(p.layers.filter(l=>l.kind==='image'&&l.visible).map(l=>getImage(doc.assets[l.asset])?.decode()));
  let frameAssets=doc.assets;
  drawMotion(g,0,p);stream=canvas.captureStream(30);
  rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:6500000});
  const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const stopped=new Promise((resolve,reject)=>{rec.onstop=resolve;rec.onerror=e=>reject(e.error||Error('動画の書き出しに失敗'))});
  const start=performance.now();rec.start();status('このコマを動画にしています…');
  await new Promise(res=>{const play=now=>{const t=(now-start)/1000;
    if(frameAssets!==doc.assets){res();return}
    drawMotion(g,Math.min(t,secs),p);if(t<secs)requestAnimationFrame(play);else res()};
   requestAnimationFrame(play)});
  rec.stop();await stopped;
  if(frameAssets!==doc.assets)throw Error('書き出し中に素材が変わったため中止しました');
  if(!chunks.length)throw Error('動画のデータを保存できませんでした');
  download(name+'_'+String(n).padStart(2,'0')+'_モーション.webm',new Blob(chunks,{type:'video/webm'}));
  status('このコマのWebM（音声なし）を保存しました');
 }catch(e){if(rec?.state==='recording')rec.stop();status(e.message||'動画書き出しに失敗しました')}
 finally{stream?.getTracks().forEach(t=>t.stop());recording=false;$('#export-motion').disabled=false}
}

validate(doc);motionSetup();sync();
