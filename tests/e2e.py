from pathlib import Path
import json,os,sys,subprocess
from PIL import Image,ImageChops
HERE=Path(__file__).resolve().parents[1]
os.chdir(HERE)
work=HERE/'_verification';work.mkdir(exist_ok=True); sample=work/'demo'
from uuid import uuid4
if sample.exists():sample=work/('demo-'+uuid4().hex[:8])
def cli(*args):return json.loads(subprocess.check_output([sys.executable,'manga.py',*map(str,args)]))
def probe(out):
 return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',out]))
def jsonfile(name,obj):
 p=work/name;p.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8');return p
cli('init',sample,'--title','夜ふかし / 1コマテスト')
p=cli('add-panel',sample,'examples/source/original.png','--title','夜ふかし、バレた？')
pid=p['panels'][0]['id']
cfg=jsonfile('fixture-adapter.json',{'command':[sys.executable,str(HERE/'tests/fixture_extract.py')]})
p=cli('extract',sample,pid,'--config',cfg)
q=p['panels'][0]
assert [l['role'] for l in q['layers']]==['background','character','prop','bubble']
canvas=Image.new('RGBA',(720,720))
for l in q['layers']:
 im=Image.open(sample/'assets'/l['asset'])
 if l['role']!='background':assert im.getchannel('A').getextrema()==(0,255)
 canvas.alpha_composite(im,(l['x'],l['y']))
assert ImageChops.difference(canvas.convert('RGB'),Image.open('examples/source/original.png').convert('RGB')).getbbox() is None
q['strength']=1.18
q['layers'][2]['rotation']=-1.8
a=cli('asset',sample,'examples/source/bgm.wav')
p['bgm']={'asset':a['asset'],'at':0,'volume':.6}
a=cli('asset',sample,'examples/source/paper.wav')
q['sounds']=[{'asset':a['asset'],'at':.12,'volume':.5}]
q['dialogue']=[{'text':'夜ふかし、バレた？','speaker':'夜ふかしの子','at':.7,'volume':1,'asset':None}]
p=cli('put',sample,jsonfile('edit.json',p))
out=work/'one-panel-square.mp4'
stats=cli('render',sample,out)
assert stats['frames']==72 and stats['audioTracks']==2 and stats['seconds']==3
pr=probe(out)
assert {(s['codec_type'],s['codec_name']) for s in pr['streams']}=={('video','h264'),('audio','aac')}
assert (pr['streams'][0]['width'],pr['streams'][0]['height'])==(720,720)
def still(t):
 return subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(out),'-frames:v','1','-f','image2pipe','-vcodec','png','pipe:'])
assert still(.2)!=still(1.6)
import io
ims=[Image.open(io.BytesIO(still(x))).convert('RGB') for x in (.2,1.6)]
assert ImageChops.difference(ims[0],ims[1]).getbbox() is not None
sys.path.insert(0,str(HERE))
from manga import frame, movement
b=q['layers'][-1]
assert movement(q,b,1.4,720,720)==(0,0,1,0)
a=frame(sample,p,q,.2,{},(720,720));b=frame(sample,p,q,1.6,{},(720,720))
assert ImageChops.difference(a.crop((450,102,606,127)),b.crop((450,102,606,127))).getbbox() is None

# Exercise the local Irodori command contract without claiming model inference.
cfg2=jsonfile('fixture-voice.json',{'command':[sys.executable,str(HERE/'tests/fake_irodori.py'),'--fixture',str(HERE/'examples/source/paper.wav')]})
p=cli('voice',sample,pid,'--config',cfg2)
assert p['panels'][0]['dialogue'][0]['asset']
# Save a clean, working square demo (the fake voice is never presented as human voice).
p['panels'][0]['dialogue'][0]['asset']=None
p=cli('put',sample,jsonfile('demo-final.json',p))
# Separate multi-panel project, with vertical & both transition types verified.
r=work/('multi-'+uuid4().hex[:8])
cli('init',r)
p=cli('import-layers',r,'examples/extracted/layers.json')
p=cli('import-layers',r,'examples/extracted/layers.json')
p=cli('import-layers',r,'examples/extracted/layers.json')
p['format']='vertical'
for i,(q,fx) in enumerate(zip(p['panels'],('page','dissolve','cut'))):
 q['seconds']=.75;q['transition']=fx;q['transitionSeconds']=.25
 q['layers'][1]['x']+=i*32
p=cli('put',r,jsonfile('multi-edit.json',p))
out2=work/'multi-vertical.mp4'
stats2=cli('render',r,out2)
assert stats2['frames']==42
pv=probe(out2)['streams'][0];assert (pv['width'],pv['height'])==(720,1280)
report={'demo':str(sample),'square':stats,'vertical':stats2,'checks':['PNG alpha verified; original recomposed pixel-for-pixel before animation','actual MP4 streams verified with ffprobe','72 moving frames, mixed BGM + SE','multi-panel page+dissolve 42 frames','Irodori command contract via WAV test double; real synthesis not run']}
jsonfile('result.json',report)
print(json.dumps(report,ensure_ascii=False,indent=2))
