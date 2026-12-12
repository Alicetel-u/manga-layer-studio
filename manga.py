#!/usr/bin/env python3
"""Manga Motion: local project, extraction interchange, and deterministic video."""
import argparse, base64, contextlib, hashlib, io, json, math, mimetypes, os, re
import secrets, shutil, subprocess, sys, tempfile, urllib.parse, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image, ImageDraw

WEB = Path(__file__).resolve().parent / 'web'
SIZE = {'square':(720,720), 'vertical':(720,1280)}
ROLE = {'background':(.08,-100), 'character':(.66,0), 'prop':(.85,15), 'bubble':(0,100), 'effect':(1,50), 'other':(.45,10)}
AUDIO = {'.wav','.mp3','.m4a','.aac','.ogg','.flac','.opus'}
MODES = ('still','sway','float','zoom','pan','auto')
TRANSITIONS = ('cut','dissolve','page')
MAX_BYTES = 64*1024*1024
Image.MAX_IMAGE_PIXELS = 10_000_000

def encoded(o):
    return json.dumps(o, ensure_ascii=False, indent=2).encode('utf-8')
def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))
def uid():
    return secrets.token_hex(6)
def write(path,data):
    path=Path(path)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as tmp:
        tmp.write(data)
        name=tmp.name
    try: os.replace(name,path)
    finally: Path(name).unlink(missing_ok=True)

@contextlib.contextmanager
def lock(path):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('a+b') as f:
        f.seek(0,2)
        if not f.tell(): f.write(b'0');f.flush()
        f.seek(0)
        try:
            if os.name=='nt':
                import msvcrt
                msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1)
            else:
                import fcntl
                fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except OSError as e:
            raise RuntimeError('別の処理を実行中です。終了後に再試行してください。') from e
        try: yield
        finally:
            f.seek(0)
            if os.name=='nt': msvcrt.locking(f.fileno(),msvcrt.LK_UNLCK,1)
            else: fcntl.flock(f,fcntl.LOCK_UN)

def heavy():
    return lock(Path(tempfile.gettempdir())/'manga-motion-worker.lock')
def num(x, low, high, key):
    if isinstance(x,bool) or not isinstance(x,(int,float)) or not math.isfinite(x) or not low<=x<=high:
        raise ValueError(f'{key}: {low}〜{high} の数値が必要です')
    return x
def text(x, size):
    if not isinstance(x,str) or len(x)>size: raise ValueError(f'文字数は {size} 以下にしてください')
    return x
def rgb(v):
    if not isinstance(v,str) or not re.fullmatch('#[a-fA-F0-9]{6}', v): raise ValueError('背景色は #RRGGBB')
    return tuple(int(v[i:i+2],16) for i in (1,3,5))
def asset_path(root, ref):
    if not isinstance(ref,str) or not re.fullmatch(r'[0-9a-f]{24}\.[a-z0-9]{2,5}',ref): raise ValueError('不正な素材ID')
    p=root/'assets'/ref
    if not p.is_file() or p.is_symlink(): raise ValueError('素材が見つかりません: '+ref)
    return p
def audio(root, a, max_at=120):
    if a is None: return
    if asset_path(root,a['asset']).suffix not in AUDIO: raise ValueError('音声ファイルが必要です')
    num(a.get('volume',1),0,2,'volume')
    num(a.get('at',0),0,max_at,'at')
def add_asset(root, name, data):
    if not data or len(data)>MAX_BYTES: raise ValueError('空の素材、または64MiBを超える素材')
    ext=Path(name).suffix.lower()
    w=h=None
    if ext in {'.png','.jpg','.jpeg','.webp'}:
        with Image.open(io.BytesIO(data)) as im:
            if im.format not in ('PNG','JPEG','WEBP'): raise ValueError('PNG、JPEG、WebPのみ')
            w,h=im.size; im.load()
            if not (1<=w<=4096 and 1<=h<=4096): raise ValueError('画像の最大辺は4096px')
            normalized=io.BytesIO(); im.convert('RGBA').save(normalized,format='PNG'); data=normalized.getvalue(); ext='.png'
    elif ext not in AUDIO:
        raise ValueError('対応外の素材形式')
    aid=hashlib.sha256(data).hexdigest()[:24]+ext
    root.mkdir(parents=True,exist_ok=True)
    (root/'assets').mkdir(exist_ok=True)
    if not (root/'assets'/aid).is_file(): write(root/'assets'/aid,data)
    return {'asset':aid,'width':w,'height':h}
def initial(title='新しい漫画'):
    return {'version':1,'revision':0,'title':title,'format':'square','fps':24,'matte':'#181321','bgm':None,'panels':[]}
def new_panel(title='コマ', canvas=(720,720), seconds=3):
    return {'id':uid(),'title':title,'canvas':list(canvas),'seconds':seconds,'mode':'auto','strength':.85,'transition':'cut',
            'transitionSeconds':.28,'seed':17,'source':None,'layers':[],'sounds':[],'dialogue':[]}
def layer(meta, role='character', name=None, **kwargs):
    depth,z=ROLE[role]
    info={'id':uid(),'asset':meta['asset'],'name':name or role,'role':role,'x':0,'y':0,'scale':1,'rotation':0,
          'z':z,'depth':depth,'opacity':1,'visible':True,'overscan':role=='background'}
    info.update(kwargs)
    return info
def validate(root,p):
    if p.get('version')!=1 or p.get('format') not in SIZE or p.get('fps') not in (24,30): raise ValueError('プロジェクト形式、画角またはFPSが無効')
    text(p['title'],120); rgb(p['matte'])
    audio(root,p.get('bgm'),900)
    panels=p['panels']
    if not isinstance(panels,list) or len(panels)>100: raise ValueError('コマは最大100')
    seen=set()
    for q in panels:
        if q['id'] in seen: raise ValueError('コマIDが重複しています')
        seen.add(q['id']); text(q['id'],64); text(q['title'],120)
        if len(q['canvas'])!=2: raise ValueError('canvasには幅と高さを指定')
        for d in q['canvas']: num(d,1,4096,'canvas size')
        sec=num(q['seconds'],.25,120,'seconds')
        if q['mode'] not in MODES or q['transition'] not in TRANSITIONS: raise ValueError('動き・切替効果が無効')
        num(q['strength'],0,2,'strength'); num(q['transitionSeconds'],0,3,'transitionSeconds'); num(q['seed'],0,100000,'seed')
        if q.get('source') and asset_path(root,q['source']).suffix!='.png': raise ValueError('元絵は画像')
        if len(q['layers'])>64 or len(q['sounds'])>16 or len(q['dialogue'])>16: raise ValueError('レイヤーまたは音の上限を超えています')
        ids=set()
        for v in q['layers']:
            if v['id'] in ids: raise ValueError('レイヤーIDが重複しています')
            ids.add(v['id']); text(v['id'],64)
            if asset_path(root,v['asset']).suffix!='.png' or v['role'] not in ROLE: raise ValueError('レイヤー画像・種類が無効')
            text(v['name'],120)
            for k,lo,hi in [('x',-8192,8192),('y',-8192,8192),('scale',.05,8),('rotation',-360,360),
                            ('z',-10000,10000),('opacity',0,1),('depth',0,1)]:
                num(v[k],lo,hi,k)
        for a in q['sounds']: audio(root,a)
        for d in q['dialogue']:
            text(d['text'],3000); text(d.get('speaker',''),100)
            num(d.get('volume',1),0,2,'volume'); num(d.get('at',0),0,120,'at')
            if d.get('asset'): audio(root,d)
    if sum(q['seconds'] for q in panels)>900: raise ValueError('動画は15分まで')
    return p
def load(root):
    return read(root/'project.json')
def save(root, p, create=False):
    root.mkdir(parents=True,exist_ok=True)
    with lock(root/'.write.lock'):
        path=root/'project.json'
        if create:
            if path.exists(): raise ValueError('既存プロジェクトは上書きしません')
            rev=-1
        else:
            rev=load(root)['revision']
            if p.get('revision')!=rev: raise ValueError('保存前に別操作で更新されました。再読み込みしてから編集してください。')
        validate(root,p)
        p['revision']=rev+1
        write(path,encoded(p))
    return p
def from_flat(root,path,title=None):
    p=load(root); m=add_asset(root,path.name,path.read_bytes())
    if not m['width']: raise ValueError('コマに画像を指定してください')
    q=new_panel(title or path.stem,(m['width'],m['height']));q['source']=m['asset']
    q['layers']=[layer(m,'other','元絵',depth=0)];p['panels'].append(q);return save(root,p)

def import_layers(root, manifest, lookup, target=None):
    p=load(root)
    if manifest.get('version')!=1: raise ValueError('分解マニフェストの version は1')
    cw,ch=manifest['canvas']; num(cw,1,4096,'canvas width');num(ch,1,4096,'canvas height')
    q=next((q for q in p['panels'] if q['id']==target),None) if target else new_panel(manifest.get('title','分解コマ'),(cw,ch))
    if q is None: raise ValueError('コマIDが見つかりません')
    result=[]
    if not 1<=len(manifest['layers'])<=64: raise ValueError('分解素材は1〜64枚')
    for entry in manifest['layers']:
        fn=entry['file']; role=entry.get('role','other')
        if role not in ROLE: raise ValueError('未対応の種類: '+str(role))
        data=lookup(fn)
        with Image.open(io.BytesIO(data)) as image:
            if image.format!='PNG': raise ValueError('分解レイヤーはPNG: '+fn)
            if role!='background' and image.convert('RGBA').getchannel('A').getextrema()[0]==255:
                raise ValueError('透過チャンネルを確認できません: '+fn+'（不透明なレイヤーは背景に指定）')
        m=add_asset(root,fn,data)
        # Same-canvas PNG locates itself; cropped PNGs must come with x/y.
        if (m['width'],m['height'])!=(cw,ch) and ('x' not in entry or 'y' not in entry):
            raise ValueError('切り抜きPNGには x と y が必要: '+fn)
        overrides={k:entry[k] for k in ('x','y','scale','rotation','z','depth','opacity','visible','overscan') if k in entry}
        result.append(layer(m,role,entry.get('name'),**overrides))
    q['canvas']=[cw,ch];q['layers']=result
    if not target: p['panels'].append(q)
    return save(root,p)
def local_lookup(directory):
    def get(name):
        f=(directory/name).resolve()
        if not f.is_relative_to(directory.resolve()) or not f.is_file() or f.stat().st_size>MAX_BYTES:
            raise ValueError('分解素材が見つからないかサイズ超過: '+name)
        return f.read_bytes()
    return get

def movement(q, v, t, w, h):
    b=q['strength']; f=q['seed']*.19; d=v['depth']
    if q['mode']=='still' or not b: return (0,0,1,0)
    # Incommensurate periods keep the camera from repeating a conspicuous cycle.
    def wave(a,p): return math.sin(t*a+p)-math.sin(p)
    x=(wave(1.53,f)*8+wave(2.87,f*.57)*3.8)*b*d
    y=(wave(1.08,f*.8)*5+wave(2.21,f*1.2)*2.4)*b*d
    scale=1; angle=0
    if q['mode'] in ('auto','pan'):
        x+=wave(.81,f*.3)*16*b*d;y+=wave(.66,f*.3)*9*b*d
    if q['mode'] in ('auto','zoom'):
        scale+=min(1,t/q['seconds'])*.055*b*d
    if q['mode'] in ('auto','float') and v['role'] in ('character','prop','effect'):
        y+=wave(2.67,f+.8)*6*b*d
    if q['mode'] in ('auto','sway') and v['role'] in ('prop','effect'):
        angle+=wave(1.62,f+.5)*1.55*b*d
    if v.get('overscan') and v['role']=='background':
        scale+=.055*b
    return x*w/720,y*w/720,scale,angle

def frame(root, p, q, t, cache, size):
    dest=Image.new('RGBA',size,(*rgb(p['matte']),255));w,h=size;cw,ch=q['canvas']
    fit=min(w/cw,h/ch); ox=(w-cw*fit)/2;oy=(h-ch*fit)/2
    clip=Image.new('RGBA',(round(cw*fit),round(ch*fit)),(0,0,0,0))
    for v in sorted(q['layers'],key=lambda l:l['z']):
        if not v.get('visible',True) or v['opacity']==0: continue
        ref=v['asset']
        if ref not in cache:
            if len(cache)>50: cache.clear()
            with Image.open(asset_path(root,ref)) as im: cache[ref]=im.convert('RGBA')
        im=cache[ref]
        x,y,s,r=movement(q,v,t,w,h)
        x*=fit/(w/720);y*=fit/(w/720)
        s*=v['scale']*fit
        # Direct inverse-affine into stage avoids growing giant intermediate textures.
        deg=math.radians(v['rotation']+r); cs=math.cos(deg)/s; sn=math.sin(deg)/s
        cx=(v['x']+im.width/2)*fit+x;cy=(v['y']+im.height/2)*fit+y
        data=(cs,sn,im.width/2-cs*cx-sn*cy,-sn,cs,im.height/2+sn*cx-cs*cy)
        src=im.transform(clip.size,Image.Transform.AFFINE,data,Image.Resampling.BICUBIC)
        if v['opacity']<1: src.putalpha(src.getchannel('A').point(lambda a:round(a*v['opacity'])))
        clip.alpha_composite(src)
    dest.alpha_composite(clip,(round(ox),round(oy)))
    return dest.convert('RGB')

def timeline(p):
    fps=p['fps']; counts=[max(1,round(q['seconds']*fps)) for q in p['panels']]
    overlaps=[min(round(q['transitionSeconds']*fps),counts[i]//2,counts[i+1]//2)
        if i+1<len(counts) and q['transition']!='cut' else 0 for i,q in enumerate(p['panels'])]
    starts=[];n=0
    for c,o in zip(counts,overlaps):
        starts.append(n);n+=c-o
    return counts,overlaps,starts,n
def transition(a,b,u,style):
    if style=='dissolve': return Image.blend(a,b,u)
    if style=='page':
        x=round(a.width*(1-u))
        if x<a.width: a.paste(b.crop((x,0,a.width,a.height)),(x,0))
        if 0<x<a.width:
            draw=ImageDraw.Draw(a)
            for k in range(1,min(x,18)+1):
                # A small moving fold shadow; the manga pixels remain otherwise unchanged.
                shade=(1-k/19)*.28
                strip=a.crop((x-k,0,x-k+1,a.height))
                strip=Image.blend(strip,Image.new('RGB',strip.size,(20,14,29)),shade)
                a.paste(strip,(x-k,0))
            draw.line((x,0,x,a.height),fill=(246,230,244),width=2)
    return a

def ffmpeg():
    val=os.environ.get('MANGA_FFMPEG','ffmpeg')
    if not shutil.which(val): raise RuntimeError('FFmpegが見つかりません。PATHに追加するか MANGA_FFMPEG を設定してください。')
    return val
def render(root, out, p=None):
    p=validate(root,p or load(root))
    if not p['panels'] or any(not q['layers'] for q in p['panels']): raise ValueError('各コマにレイヤーを1枚以上入れてください')
    out=Path(out).resolve()
    if out.suffix.lower()!='.mp4':raise ValueError('書き出し拡張子は .mp4')
    out.parent.mkdir(parents=True,exist_ok=True)
    fps=p['fps']; size=SIZE[p['format']]
    counts,overlap,starts,total=timeline(p); dur=total/fps
    source=ffmpeg()
    with heavy(), tempfile.TemporaryDirectory(dir=out.parent,prefix='.render-') as work:
        work=Path(work); silent=work/'video.mp4'; final=work/'audio.mp4'; err=work/'err.log'
        command=[source,'-v','error','-nostdin','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{size[0]}x{size[1]}',
                 '-r',str(fps),'-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','18',
                 '-pix_fmt','yuv420p','-movflags','+faststart',str(silent)]
        with err.open('wb') as log:
            proc=subprocess.Popen(command,stdin=subprocess.PIPE,stderr=log)
            try:
                cache={}
                for i,q in enumerate(p['panels']):
                    skip=overlap[i-1] if i else 0
                    for j in range(skip,counts[i]):
                        im=frame(root,p,q,j/fps,cache,size)
                        if overlap[i] and j>=counts[i]-overlap[i]:
                            k=j-(counts[i]-overlap[i])
                            nxt=frame(root,p,p['panels'][i+1],k/fps,cache,size)
                            im=transition(im,nxt,(k+1)/(overlap[i]+1),q['transition'])
                        proc.stdin.write(im.tobytes())
                proc.stdin.close()
                status=proc.wait()
            except BrokenPipeError:
                status=proc.wait()
            except BaseException:
                proc.kill();proc.wait();raise
        if status: raise RuntimeError(err.read_text(errors='replace')[-2200:] or '動画エンコードに失敗')
        tracks=[]
        if p.get('bgm'): tracks.append((p['bgm'],0,dur,True))
        for q,start,count in zip(p['panels'],starts,counts):
            for a in q['sounds']+[d for d in q['dialogue'] if d.get('asset')]:
                at=a.get('at',0)
                if at<count/fps: tracks.append((a,start/fps,count/fps-at,False))
        if tracks:
            cmd=[source,'-v','error','-nostdin','-y','-i',str(silent)]
            filters=[]
            for i,(a,start,budget,loop) in enumerate(tracks,1):
                if loop: cmd+=['-stream_loop','-1']
                cmd+=['-i',str(asset_path(root,a['asset']))]
                delay=round((start+a.get('at',0))*1000)
                filters.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration={max(.001,budget-a.get("at",0) if loop else budget):.6f},asetpts=PTS-STARTPTS,volume={a.get("volume",1)},adelay={delay}:all=1[a{i}]')
            filters.append(''.join(f'[a{i}]' for i in range(1,len(tracks)+1))+f'amix=inputs={len(tracks)}:normalize=0,alimiter=limit=0.96:level=0,apad[a]')
            cmd+=['-filter_complex_threads','1','-filter_complex',';'.join(filters),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-t',str(dur),'-movflags','+faststart',str(final)]
            subprocess.run(cmd,check=True,capture_output=True)
        os.replace(final if tracks else silent,out)
    return {'path':str(out),'width':size[0],'height':size[1],'frames':total,'seconds':dur,'audioTracks':len(tracks)}

def irodori(root, panel_id, index, command, reference=None):
    p=load(root);q=next(x for x in p['panels'] if x['id']==panel_id);d=q['dialogue'][index]
    if not d['text'].strip(): raise ValueError('空の台詞')
    with heavy(), tempfile.TemporaryDirectory() as td:
        out=Path(td)/'voice.wav'
        argv=command+['--text',d['text'],'--output-wav',str(out)]
        if reference: argv+=['--ref-wav',str(Path(reference).resolve())]
        subprocess.run(argv,check=True,timeout=900)
        if not out.is_file() or out.stat().st_size<44: raise RuntimeError('IrodoriのWAVが見つかりません')
        d['asset']=add_asset(root,'voice.wav',out.read_bytes())['asset']
        return save(root,p)

def extract_adapter(root, panel_id, config):
    p=load(root);q=next(x for x in p['panels'] if x['id']==panel_id)
    if not q.get('source'): raise ValueError('コマに元絵を読み込んでください')
    cmd=read(config)['command']
    if not isinstance(cmd,list) or not cmd or not all(isinstance(v,str) and v for v in cmd):
        raise ValueError('アダプター設定には実行引数配列 command が必要')
    with heavy(),tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'layers.json'
        subprocess.run(cmd+['--input',str(asset_path(root,q['source'])),'--manifest',str(path)],check=True,timeout=900)
        return import_layers(root,read(path),local_lookup(path.parent),panel_id)

def serve(root, port, launch):
    token=secrets.token_urlsafe(26)
    routes={'/':('index.html','text/html;charset=utf-8'),'/app.js':('app.js','text/javascript;charset=utf-8'),'/style.css':('style.css','text/css;charset=utf-8')}
    allowed={f'127.0.0.1:{port}',f'localhost:{port}'}
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_): pass
        def reply(self,status,data,mime='application/json; charset=utf-8',extra=None):
            self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)))
            self.send_header('X-Content-Type-Options','nosniff');self.send_header('Cache-Control','no-store')
            self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; connect-src 'self'; style-src 'self'; script-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
            for k,v in (extra or {}).items(): self.send_header(k,v)
            self.end_headers();self.wfile.write(data)
        def error(self,status,e):
            self.reply(status,encoded({'error':str(e)}))
        def check(self, mutate=False):
            if self.headers.get('Host') not in allowed:
                raise PermissionError('ローカル接続専用')
            origin=self.headers.get('Origin')
            if origin and origin not in {'http://'+h for h in allowed}: raise PermissionError('同じローカルページから操作してください')
            if mutate and not secrets.compare_digest(self.headers.get('X-Manga-Token',''),token): raise PermissionError('セッショントークンが必要です')
        def body(self):
            if self.headers.get('Content-Type','').split(';')[0]!='application/json': raise ValueError('application/json が必要です')
            length=int(self.headers.get('Content-Length',0))
            if not 0<length<=92*1024*1024: raise ValueError('リクエストサイズが無効')
            return json.loads(self.rfile.read(length))
        def media(self,file,mime,attachment=False):
            with file.open('rb') as stream:
                size=file.stat().st_size; start=0; end=size-1; status=200; headers={}
                req=self.headers.get('Range')
                if req:
                    m=re.fullmatch(r'bytes=(\d+)-(\d*)',req)
                    if not m: return self.error(416,'無効な範囲')
                    start=int(m[1]);end=min(end,int(m[2])) if m[2] else end
                    if end<start: return self.error(416,'無効な範囲')
                    status=206;headers['Content-Range']=f'bytes {start}-{end}/{size}'
                self.send_response(status)
                self.send_header('Content-Type',mime);self.send_header('Content-Length',str(end-start+1))
                self.send_header('Accept-Ranges','bytes');self.send_header('X-Content-Type-Options','nosniff')
                if attachment:self.send_header('Content-Disposition','attachment; filename="manga.mp4"')
                for k,v in headers.items():self.send_header(k,v)
                self.end_headers();stream.seek(start)
                left=end-start+1
                while left:
                    b=stream.read(min(64*1024,left))
                    if not b:break
                    self.wfile.write(b);left-=len(b)
        def do_GET(self):
            try:
                self.check();u=urllib.parse.urlsplit(self.path);p=u.path
                if p in routes:
                    f,mime=routes[p];return self.reply(200,(WEB/f).read_bytes(),mime)
                if p=='/api/session':return self.reply(200,encoded({'token':token,'version':1}))
                if p=='/api/project':return self.reply(200,encoded(load(root)))
                if p=='/api/exports/latest':
                    f=root/'exports'/'latest.mp4'
                    if not f.is_file():return self.error(404,'まだ書き出されていません')
                    return self.media(f,'video/mp4',True)
                if p.startswith('/asset/'):
                    f=asset_path(root,p.split('/')[-1])
                    return self.media(f,mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
                return self.error(404,'ページが見つかりません')
            except PermissionError as e: return self.error(403,e)
            except (ValueError,OSError) as e:
                if not isinstance(e,(BrokenPipeError,ConnectionResetError)): return self.error(400,e)
        def do_POST(self): self.change()
        def do_PUT(self): self.change()
        def change(self):
            try:
                self.check(True);p=urllib.parse.urlsplit(self.path).path;b=self.body()
                if self.command=='PUT' and p=='/api/project':out=save(root,b)
                elif self.command=='POST' and p=='/api/assets':out=add_asset(root,b['name'],base64.b64decode(b['data'],validate=True))
                elif self.command=='POST' and p=='/api/layers/import':
                    out=import_layers(root,b['manifest'],lambda x:base64.b64decode(b['files'][x],validate=True),b.get('panel'))
                elif self.command=='POST' and p=='/api/render':
                    out=render(root,root/'exports'/'latest.mp4')
                    out['path']='/api/exports/latest'
                else:return self.error(404,'APIが見つかりません')
                return self.reply(200,encoded(out))
            except PermissionError as e: return self.error(403,e)
            except subprocess.CalledProcessError as e:
                detail=(e.stderr or b'').decode(errors='replace') if not isinstance(e.stderr,str) else e.stderr
                return self.error(422,detail[-1800:] or '外部コマンドが失敗しました')
            except (KeyError,IndexError,ValueError,AttributeError,TypeError,RuntimeError,OSError,Image.DecompressionBombError) as e:
                if not isinstance(e,(BrokenPipeError,ConnectionResetError)): return self.error(400,e)
    with ThreadingHTTPServer(('127.0.0.1',port),Handler) as server:
        url=f'http://127.0.0.1:{port}/'
        print(url,flush=True)
        if launch: webbrowser.open(url)
        try: server.serve_forever()
        except KeyboardInterrupt: pass

def main(argv=None):
    parser=argparse.ArgumentParser(description='Manga Motion / ローカル漫画動画制作')
    tools=parser.add_subparsers(dest='cmd',required=True)
    names={'init':'作成','get':'JSONを取得','put':'JSONで更新','add-panel':'平面のコマを追加','asset':'素材を追加',
      'import-layers':'分解済みPNGを配置','render':'MP4書き出し','serve':'画面とREST API','extract':'外部の分解アダプターを実行','voice':'Irodoriで台詞を生成して割り当て'}
    c={}
    for k,v in names.items():
        c[k]=tools.add_parser(k,help=v);c[k].add_argument('project',type=Path)
    c['init'].add_argument('--title',default='新しい漫画')
    for k,f in [('put','json'),('asset','file'),('add-panel','file'),('import-layers','manifest'),('render','output')]:
        c[k].add_argument(f,type=Path)
    c['import-layers'].add_argument('--panel')
    c['add-panel'].add_argument('--title')
    c['serve'].add_argument('--port',type=int,default=8765)
    c['serve'].add_argument('--open',action='store_true')
    c['voice'].add_argument('--reference',type=Path)
    c['voice'].add_argument('--index',type=int,default=0)
    for k in ['extract','voice']:
        c[k].add_argument('panel');c[k].add_argument('--config',type=Path,required=True)
    args=parser.parse_args(argv);r=args.project.resolve();k=args.cmd
    if k=='init':ans=save(r,initial(args.title),True)
    elif k=='get':ans=load(r)
    elif k=='put':ans=save(r,read(args.json))
    elif k=='add-panel':ans=from_flat(r,args.file,args.title)
    elif k=='asset':ans=add_asset(r,args.file.name,args.file.read_bytes())
    elif k=='import-layers':ans=import_layers(r,read(args.manifest),local_lookup(args.manifest.parent),args.panel)
    elif k=='render':ans=render(r,args.output)
    elif k=='serve':
        load(r);return serve(r,args.port,args.open)
    elif k=='extract':ans=extract_adapter(r,args.panel,args.config)
    elif k=='voice':
        if args.index<0:raise ValueError('indexは0以上')
        cmd=read(args.config)['command']
        if not isinstance(cmd,list) or not cmd or not all(isinstance(x,str) and x for x in cmd):raise ValueError('commandには引数配列が必要')
        ans=irodori(r,args.panel,args.index,cmd,args.reference)
    sys.stdout.buffer.write(encoded(ans)+b'\n')
if __name__=='__main__':
    try: main()
    except subprocess.CalledProcessError as e:
        print((e.stderr or b'').decode(errors='replace')[-2000:] or str(e),file=sys.stderr);sys.exit(1)
    except (OSError,ValueError,TypeError,AttributeError,RuntimeError,KeyError,IndexError,StopIteration,Image.DecompressionBombError) as e:
        print(str(e) or '対象が見つかりません',file=sys.stderr);sys.exit(1)
