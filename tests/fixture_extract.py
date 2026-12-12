"""Demo-only palette extraction of one flattened panel; never claims general AI extraction."""
from PIL import Image
from pathlib import Path
import argparse,json
from fixture_source import CHAR, PROP, BUB, background
ap=argparse.ArgumentParser();ap.add_argument('--input',type=Path,required=True);ap.add_argument('--manifest',type=Path,required=True)
a=ap.parse_args()
flat=Image.open(a.input).convert('RGB'); size=flat.size
if size!=(720,720):raise SystemExit('Sample extractor only accepts the 720px demo')
base=background().convert('RGBA')
colors=[set(p.values()) for p in (CHAR,PROP,BUB)]
parts=[Image.new('RGBA',size) for _ in colors]
pixels=flat.load();bp=base.load(); dst=[p.load() for p in parts]
for y in range(size[1]):
    for x in range(size[0]):
        c=pixels[x,y]
        if c==bp[x,y][:3]: continue
        found=next((i for i,r in enumerate(colors) if c in r),None)
        if found is None:raise SystemExit('Sample extractor: input is not the supplied sample')
        dst[found][x,y]=(*c,255)
manifest={'version':1,'title':'夜ふかし','canvas':list(size),'layers':[]}
for role,name,im in [('background','窓辺の背景',base),('character','夜ふかしの子',parts[0]),
                     ('prop','ランタンと火の粉',parts[1]),('bubble','吹き出し',parts[2])]:
    b=im.getbbox()
    if not b:raise SystemExit('Palette sample missing expected layer '+role)
    im.crop(b).save(a.manifest.parent/(role+'.png'))
    manifest['layers'].append({'file':role+'.png','role':role,'name':name,'x':b[0],'y':b[1]})
a.manifest.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
