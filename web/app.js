'use strict';
const $=id=>document.getElementById(id);
const canvas=$('canvas'),ctx=canvas.getContext('2d');
const scratch=[document.createElement('canvas'),document.createElement('canvas')];
let frameDirty=true;
let token='',project=null,panelId=null,layerId=null,tab='panel',t=0,playing=false,previous=0,dirty=false,busy=false,drag=null,audioTarget=null;
const images=new Map(), requestHeaders={'Content-Type':'application/json'};
const ranks={background:[.08,-100],character:[.66,0],prop:[.85,15],bubble:[0,100],effect:[1,50],other:[.45,10]};
const roles={background:'背景',character:'キャラ',prop:'小物',bubble:'吹き出し',effect:'効果',other:'その他'};
const motion={auto:'おまかせ',still:'静止',sway:'揺れ',float:'浮遊',zoom:'ズーム',pan:'パン'};
const cuts={cut:'カット',dissolve:'クロスフェード',page:'ページめくり風'};
const panel=()=>project?.panels.find(p=>p.id===panelId);
const active=()=>panel()?.layers.find(l=>l.id===layerId);
const id=()=>crypto.randomUUID();
const sec=v=>Number(v).toFixed(2);
function el(tag,s='',cl=''){const e=document.createElement(tag);if(s)e.textContent=s;if(cl)e.className=cl;return e;}
function button(s,cb,cl=''){const a=el('button',s,cl);a.type='button';a.onclick=cb;return a;}
function msg(s,error=false){$('status').textContent=s;$('status').classList.toggle('error',error);}
async function api(path,method='GET',value){
 const headers={...requestHeaders,'X-Manga-Token':token};const r=await fetch(path,{method,headers,body:value===undefined?undefined:JSON.stringify(value)});
 const data=await r.json();if(!r.ok)throw Error(data.error||r.status);return data;
}
async function run(fn){
 if(busy)return;busy=true;
 try{await fn();}catch(e){msg(e.message,true);}finally{busy=false;sync();}
}
function mark(){dirty=true;frameDirty=true;msg('未保存の変更');}
async function save(show=true){
 project=await api('/api/project','PUT',project);dirty=false;if(show)msg('保存済み');
}
function readFile(f){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(r.error);r.readAsDataURL(f);});}
async function upload(f){return api('/api/assets','POST',{name:f.name,data:await readFile(f)});}
function loadImage(asset){
 if(!asset)return null;
 if(!images.has(asset)){const im=new Image();im.onload=()=>{frameDirty=true;};im.src='/asset/'+asset;images.set(asset,im);}
 return images.get(asset);
}
function makePanel(title='新しいコマ',canvas=[720,720],source=null){
 return {id:id(),title,canvas,source,seconds:3,strength:.85,mode:'auto',transition:'cut',transitionSeconds:.28,seed:17,layers:[],sounds:[],dialogue:[]};
}
function makeLayer(a,role='character',name='レイヤー'){
 const [depth,z]=ranks[role];return {id:id(),asset:a.asset,name,role,x:0,y:0,depth,z,scale:1,rotation:0,opacity:1,visible:true,overscan:role==='background'};
}
function setPanel(q){panelId=q?.id??null;layerId=q?.layers.at(-1)?.id??null;playing=false;t=0;sync();}
function sortLayers(q){return [...q.layers].sort((a,b)=>a.z-b.z);}
function setVal(obj,key,val){obj[key]=val;mark();}
function field(label,obj,key,opts={}){
 const lab=el('label',label);let i;
 if(opts.choices){
   i=el('select');for(const [v,name] of Object.entries(opts.choices)){const o=el('option',name);o.value=v;i.append(o);}
 }else if(opts.area){i=el('textarea');i.rows=2;}else{
   i=el('input');i.type=opts.type??(typeof obj[key]==='number'?'number':'text');
   if(opts.min!==undefined)i.min=opts.min;if(opts.max!==undefined)i.max=opts.max;if(opts.step!==undefined)i.step=opts.step;
 }
 i.setAttribute('aria-label',label);i.value=obj[key]??'';
 i.onchange=()=>{
  let x=i.value;
  if(i.type==='number'||i.type==='range'){
   if(x===''||!Number.isFinite(Number(x))){i.value=obj[key];return;}
   x=Math.max(opts.min??-Infinity,Math.min(opts.max??Infinity,Number(x)));i.value=x;
  }
  setVal(obj,key,x);if(opts.after)opts.after(x);
 };
 lab.append(i);return lab;
}
function fields(...args){const g=el('div','','fields');g.append(...args);return g;}
function checkbox(label,obj,key){
 const w=el('label',label+' ');const inp=el('input');inp.type='checkbox';inp.checked=obj[key]!==false;
 inp.onchange=()=>setVal(obj,key,inp.checked);w.append(inp);return w;
}
function drawPanels(){
 const list=$('panels');list.replaceChildren();
 if(!project.panels.length)list.append(el('div','コマ画像を追加すると、ここに並びます。','muted'));
 project.panels.forEach((q,i)=>{
   const b=button('',()=>setPanel(q),'panel-card'+(q.id===panelId?' active':''));
   const thumb=q.source||q.layers[0]?.asset;if(thumb){const img=el('img');img.src='/asset/'+thumb;img.alt='';b.append(img);}
   const label=el('div');label.append(el('strong',String(i+1).padStart(2,'0')+'  '+q.title),el('small',sec(q.seconds)+' 秒 / '+q.layers.length+' 枚'));b.append(label);list.append(b);
 });
}
function doLayerOrder(delta){
 const q=panel(), l=active();if(!q||!l)return;
 const ordered=sortLayers(q),i=ordered.indexOf(l),j=i+delta;if(j<0||j>=ordered.length)return;
 [ordered[i],ordered[j]]=[ordered[j],ordered[i]];ordered.forEach((v,k)=>v.z=k);mark();sync();
}
function insPanel(box,q){
 box.append(fields(field('コマ名',q,'title',{after:drawPanels}),field('表示秒数',q,'seconds',{min:.25,max:120,step:.05,after:sync}),
 field('自動モーション',q,'mode',{choices:motion}),field('動きの強さ',q,'strength',{min:0,max:2,step:.05}),
 field('次のコマへの切替',q,'transition',{choices:cuts,after:sync}),
 field('切替時間（秒）',q,'transitionSeconds',{min:0,max:3,step:.05,after:sync}),
 field('揺れのパターン番号',q,'seed',{min:0,max:100000,step:1}),
 field('余白色',project,'matte',{type:'color'})));
 box.append(el('p','正方形の原稿を9:16にすると、上下に余白を足して文字や絵を切らずに収めます。最後のコマには切替が入りません。','help'));
 const row=el('div','','row');
 row.append(button('このコマを複製',()=>{const dup=structuredClone(q);dup.id=id();dup.title=(q.title+' コピー').slice(0,120);project.panels.splice(project.panels.indexOf(q)+1,0,dup);mark();setPanel(dup);}),
 button('コマを削除',()=>{if(!confirm('選択中のコマを消しますか？'))return;project.panels.splice(project.panels.indexOf(q),1);mark();setPanel(project.panels[0]);},'danger'));
 box.append(row);
}
function insLayers(box,q){
 const bar=el('div','','row');
 bar.append(button('＋ 画像レイヤー',()=>$('layerFile').click()),button('分解PNG＋JSONを取込',()=>$('bundleFiles').click()));
 box.append(bar,el('p','Flowなどの透過PNGを読み込めます。位置情報付きの束は JSON と対応するPNGをまとめて選択。','help'));
 const list=el('div','','layer-list');
 [...sortLayers(q)].reverse().forEach(l=>{
   const b=button('',()=>{layerId=l.id;sync();},'layer-item'+(l.id===layerId?' active':''));
   b.append(el('span',l.name),el('small',roles[l.role]+(l.visible===false?' / 非表示':'')));list.append(b);
 });box.append(list);
 const l=active();if(!l)return;
 box.append(fields(field('レイヤー名',l,'name',{after:sync}),field('種類',l,'role',{choices:roles,after:(v)=>{
   l.depth=ranks[v][0];l.overscan=v==='background';sync();
 }}),field('X（左端）',l,'x',{min:-8192,max:8192,step:1}),field('Y（上端）',l,'y',{min:-8192,max:8192,step:1}),
 field('倍率',l,'scale',{min:.05,max:8,step:.01}),field('回転（度）',l,'rotation',{min:-360,max:360,step:.5}),
 field('奥行き',l,'depth',{min:0,max:1,step:.01}),field('不透明度',l,'opacity',{min:0,max:1,step:.05})));
 const books=el('div','','row');books.append(checkbox('表示',l,'visible'),checkbox('背景の余白補正',l,'overscan'));box.append(books);
 const ops=el('div','','row');ops.append(button('前へ',()=>doLayerOrder(1)),button('後ろへ',()=>doLayerOrder(-1)),
 button('削除',()=>{q.layers=q.layers.filter(x=>x.id!==l.id);layerId=q.layers.at(-1)?.id??null;mark();sync();},'danger'));box.append(ops);
}
function insAudio(box,q){
 const picker=(dest,ref)=>{audioTarget={dest,ref};$('audioFile').click();};
 function renderAudio(a,cb,options={}){
  const item=el('div','','audio-item');
  if(a.asset){const player=el('audio');player.controls=true;player.preload='none';player.src='/asset/'+a.asset;item.append(player);}
  item.append(fields(field('音量',a,'volume',{min:0,max:2,step:.05}),field('開始位置（秒）',a,'at',{min:0,max:options.bgm?900:120,step:.05})),button('外す',cb,'danger'));return item;
 }
 box.append(el('h3','BGM / 全体'),button('BGMを選択',()=>picker('bgm')));
 if(project.bgm)box.append(renderAudio(project.bgm,()=>{project.bgm=null;mark();sync();},{bgm:true}));
 if(!q)return;
 box.append(el('h3','効果音 / このコマ'),button('＋ SEを追加',()=>picker('se',q.id)));
 q.sounds.forEach((a,i)=>box.append(renderAudio(a,()=>{q.sounds.splice(i,1);mark();sync();})));
 box.append(el('h3','台詞 / このコマ'),button('＋ 台詞',()=>{q.dialogue.push({speaker:'',text:'',asset:null,at:0,volume:1});mark();sync();}));
 q.dialogue.forEach((a,i)=>{
   const d=el('div','','audio-item');d.append(fields(field('話者',a,'speaker'),field('台詞',a,'text',{area:true})),button('音声を割り当て',()=>picker('voice',{q:q.id,i})),
     renderAudio(a,()=>{q.dialogue.splice(i,1);mark();sync();}));box.append(d);
 });box.append(el('p','Irodoriを設定したPCでは CLI の voice で台詞を生成・割り当てできます。画面からはWAVなどを選択できます。','help'));
}
function sync(){
 if(!project)return;
 frameDirty=true; $('play').textContent=playing?'Ⅱ 停止':'▶ 再生';
 if(document.activeElement!==$('title'))$('title').value=project.title;
 $('format').value=project.format;const q=panel();
 $('scrub').max=q?.seconds??0;
 const dims=project.format==='square'?[720,720]:[720,1280];
 if(canvas.width!==dims[0]||canvas.height!==dims[1]) {canvas.width=dims[0];canvas.height=dims[1];}
 const box=$('inspector');box.replaceChildren();drawPanels();
 if(tab==='audio')insAudio(box,q);
 else if(!q)box.append(el('p','先にコマ画像を追加してください。','muted'));
 else if(tab==='panel')insPanel(box,q);
 else insLayers(box,q);
 for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
 $('moveLeft').disabled=!q||project.panels.indexOf(q)===0;
 $('moveRight').disabled=!q||project.panels.indexOf(q)===project.panels.length-1;
 $('export').disabled=busy||!project.panels.length;
}
function projectNext(delta){
 const q=panel(),i=project.panels.indexOf(q),j=i+delta;
 if(i<0||j<0||j>=project.panels.length)return;
 [project.panels[i],project.panels[j]]=[project.panels[j],project.panels[i]];mark();sync();
}
function motionAt(q,v,t){
 const b=q.strength,f=q.seed*.19,d=v.depth;if(q.mode==='still'||!b)return [0,0,1,0];
 const wave=(a,p)=>Math.sin(t*a+p)-Math.sin(p);
 let x=(wave(1.53,f)*8+wave(2.87,f*.57)*3.8)*b*d, y=(wave(1.08,f*.8)*5+wave(2.21,f*1.2)*2.4)*b*d, scale=1,angle=0;
 if(['auto','pan'].includes(q.mode)){x+=wave(.81,f*.3)*16*b*d;y+=wave(.66,f*.3)*9*b*d;}
 if(['auto','zoom'].includes(q.mode))scale+=Math.min(1,t/q.seconds)*.055*b*d;
 if(['auto','float'].includes(q.mode)&&['character','prop','effect'].includes(v.role))y+=wave(2.67,f+.8)*6*b*d;
 if(['auto','sway'].includes(q.mode)&&['prop','effect'].includes(v.role))angle+=wave(1.62,f+.5)*1.55*b*d;
 if(v.overscan&&v.role==='background')scale+=.055*b;
 return [x,y,scale,angle];
}
function fit(q){
 const k=Math.min(canvas.width/q.canvas[0],canvas.height/q.canvas[1]);
 return [k,(canvas.width-q.canvas[0]*k)/2,(canvas.height-q.canvas[1]*k)/2];
}
function composite(dest,q,time){
 const g=dest.getContext('2d');
 g.globalAlpha=1;g.fillStyle=project.matte;g.fillRect(0,0,dest.width,dest.height);
 const [k,x,y]=fit(q);
 g.save();g.beginPath();g.rect(x,y,q.canvas[0]*k,q.canvas[1]*k);g.clip();
 for(const l of sortLayers(q)){
  const im=loadImage(l.asset);if(!im.complete||!im.naturalWidth||l.visible===false||!l.opacity)continue;
  const [dx,dy,s,r]=motionAt(q,l,time);
  g.save();g.globalAlpha=l.opacity;g.translate(x+(l.x+im.naturalWidth/2+dx)*k,y+(l.y+im.naturalHeight/2+dy)*k);
  g.scale(s*l.scale*k,s*l.scale*k);g.rotate((l.rotation+r)*Math.PI/180);
  g.drawImage(im,-im.naturalWidth/2,-im.naturalHeight/2);g.restore();
 }
 g.restore();
}
function draw(now){
 requestAnimationFrame(draw);if(!project)return;
 const q=panel();if(playing&&q&&previous)t=(t+Math.min((now-previous)/1000,.07))%q.seconds;previous=now;
 if(!playing&&!frameDirty)return;
 frameDirty=false;
 if(q){
  t=Math.min(t,q.seconds); composite(canvas,q,t);
  const next=project.panels[project.panels.indexOf(q)+1];
  const overlap=next&&q.transition!=='cut'?Math.min(q.transitionSeconds,q.seconds/2,next.seconds/2):0;
  if(overlap>0&&t>q.seconds-overlap){
   const a=(t-q.seconds+overlap)/overlap, temp=scratch[0];
   if(temp.width!==canvas.width||temp.height!==canvas.height){temp.width=canvas.width;temp.height=canvas.height;}
   composite(temp,next,t-(q.seconds-overlap));
   ctx.save();
   if(q.transition==='dissolve')ctx.globalAlpha=a;
   else{ctx.beginPath();ctx.rect(canvas.width*(1-a),0,canvas.width*a,canvas.height);ctx.clip();}
   ctx.drawImage(temp,0,0);ctx.restore();
  }
 }else{ctx.fillStyle=project.matte;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.font='24px sans-serif';ctx.fillStyle='#e7d6ec';ctx.textAlign='center';ctx.fillText('コマ画像を追加',canvas.width/2,canvas.height/2);}
 $('clock').value=sec(t)+' / '+sec(q?.seconds??0);if(document.activeElement!==$('scrub'))$('scrub').value=t;
}
function point(e){
 const r=canvas.getBoundingClientRect(),k=Math.min(r.width/canvas.width,r.height/canvas.height);
 return [(e.clientX-r.left-(r.width-canvas.width*k)/2)/k,(e.clientY-r.top-(r.height-canvas.height*k)/2)/k];
}
canvas.onpointerdown=e=>{
 const q=panel();if(tab!=='layers'||!q)return;
 const [px,py]=point(e),[k,ox,oy]=fit(q);
 const hit=[...sortLayers(q)].reverse().filter(l=>l.role!=='background').find(l=>{
   const im=loadImage(l.asset);if(!im?.naturalWidth||l.visible===false)return false;
   const [dx,dy,s,r]=motionAt(q,l,t),a=(l.rotation+r)*Math.PI/180;
   const x=(px-ox)/k-l.x-im.naturalWidth/2-dx,y=(py-oy)/k-l.y-im.naturalHeight/2-dy;
   return Math.abs(x*Math.cos(a)+y*Math.sin(a))<=im.naturalWidth*l.scale*s/2&&Math.abs(-x*Math.sin(a)+y*Math.cos(a))<=im.naturalHeight*l.scale*s/2;
 });
 if(!hit&&!active())return;
 const l=hit||active();layerId=l.id;playing=false;drag={l,sx:px,sy:py,x:l.x,y:l.y,k};canvas.setPointerCapture(e.pointerId);sync();
};
canvas.onpointermove=e=>{if(!drag)return;const [x,y]=point(e);drag.l.x=Math.round(drag.x+(x-drag.sx)/drag.k);drag.l.y=Math.round(drag.y+(y-drag.sy)/drag.k);mark();};
canvas.onpointerup=canvas.onpointercancel=()=>{if(drag){drag=null;sync();}};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;sync();};
$('addPanel').onclick=()=>$('panelFile').click();
$('addEmpty').onclick=()=>{const q=makePanel('コマ '+(project.panels.length+1));project.panels.push(q);mark();setPanel(q);};
$('panelFile').onchange=e=>run(async()=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 const a=await upload(f);const q=makePanel(f.name.replace(/\.[^.]+$/,'').slice(0,120),[a.width,a.height],a.asset);
 q.layers=[makeLayer(a,'other','元絵')];q.layers[0].depth=0;
 project.panels.push(q);mark();setPanel(q);
});
$('layerFile').onchange=e=>run(async()=>{
 const list=[...e.target.files];e.target.value='';const q=panel();if(!q)return;
 for(const f of list){const a=await upload(f);const l=makeLayer(a,'character',f.name.slice(0,120));q.layers.push(l);layerId=l.id;mark();}
});
$('bundleFiles').onchange=e=>run(async()=>{
 const list=[...e.target.files];e.target.value='';if(!list.length)return;
 const js=list.filter(f=>f.name.toLowerCase().endsWith('.json'));
 if(js.length!==1)throw Error('JSONを1つと、必要なPNGを同時に選択してください');
 const manifest=JSON.parse(await js[0].text()),files={};
 for(const f of list.filter(f=>f!==js[0]))files[f.name]=await readFile(f);
 if(panel()?.layers.length&&!confirm('このコマのレイヤーを分解結果に置き換えますか？'))return;
 if(dirty)await save(false);
 project=await api('/api/layers/import','POST',{manifest,files,panel:panelId});
 setPanel(panel()||project.panels.at(-1));tab='layers';msg('分解素材を配置し保存しました');
});
$('audioFile').onchange=e=>run(async()=>{
 const f=e.target.files[0];e.target.value='';if(!f||!audioTarget)return;
 const a=await upload(f),{dest,ref}=audioTarget;audioTarget=null;
 if(dest==='bgm')project.bgm={asset:a.asset,volume:.6,at:0};
 else if(dest==='se'){const q=project.panels.find(x=>x.id===ref);q?.sounds.push({asset:a.asset,volume:1,at:0});}
 else {const q=project.panels.find(x=>x.id===ref.q);if(q?.dialogue[ref.i])q.dialogue[ref.i].asset=a.asset;}
 mark();
});
$('title').onchange=e=>setVal(project,'title',e.target.value);
$('format').onchange=e=>{setVal(project,'format',e.target.value);sync();};
$('moveLeft').onclick=()=>projectNext(-1);$('moveRight').onclick=()=>projectNext(1);
$('save').onclick=()=>run(()=>save());
$('reload').onclick=()=>run(async()=>{if(dirty&&!confirm('未保存の変更を破棄して読み直しますか？'))return;project=await api('/api/project');dirty=false;setPanel(panel()||project.panels[0]);msg('再読み込み済み');});
$('play').onclick=e=>{if(!panel())return;playing=!playing;e.target.textContent=playing?'Ⅱ 停止':'▶ 再生';};
$('scrub').oninput=e=>{t=Number(e.target.value);frameDirty=true;playing=false;$('play').textContent='▶ 再生';};
$('export').onclick=()=>run(async()=>{
 $('export').disabled=true;if(dirty)await save(false);$('download').hidden=true;msg('MP4を書き出しています。1本ずつ処理します…');
 const a=await api('/api/render','POST',{});$('download').href=a.path;$('download').hidden=false;
 msg(`完了：${a.width}×${a.height} / ${sec(a.seconds)} 秒`);
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
run(async()=>{token=(await api('/api/session')).token;project=await api('/api/project');setPanel(project.panels[0]);msg('ローカルで編集中');requestAnimationFrame(draw);});
