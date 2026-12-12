"""Paint a synthetic cel-art panel. The app only receives the flattened output."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import argparse,math,wave,struct,random
N=720
def background():
    im=Image.new('RGB',(N,N));d=ImageDraw.Draw(im)
    for y in range(N):
        mix=y/N
        d.line((0,y,N,y),fill=(int(40+26*mix),int(37+12*mix),int(72+17*mix)))
    d.rectangle((33,75,355,482),fill=(26,24,52),outline=(138,102,155),width=8)
    d.rectangle((52,94,336,461),fill=(50,72,118))
    for y in range(96,460):
        d.line((53,y,335,y),fill=(int(44+.07*y),int(56+.09*y),int(101+.13*y)))
    stars=[(84,144),(193,139),(291,183),(249,125),(117,255),(204,275),(76,347),(290,303),(236,371)]
    for x,y in stars: d.polygon([(x-4,y),(x,y-6),(x+4,y),(x,y+6)],fill=(181,195,224))
    d.ellipse((142,163,223,246),fill=(247,219,179));d.ellipse((161,150,226,217),fill=(58,76,124))
    d.line((195,92,195,460),fill=(92,73,121),width=5)
    d.line((52,323,336,323),fill=(92,73,121),width=5)
    d.rectangle((24,474,370,493),fill=(112,75,126))
    d.polygon([(0,545),(720,483),(720,720),(0,720)],fill=(83,58,101))
    for y in (570,612,659,712): d.line((0,y,720,y-68),fill=(105,72,121),width=4)
    for x in (25,225,455,685): d.line((x,545,x-100,720),fill=(111,76,123),width=3)
    for i in range(6): d.line((420+i*43,50,530+i*34,116),fill=(88,60,109),width=2)
    d.rectangle((5,5,714,714),outline=(29,20,47),width=11)
    return im

# Restricted palettes give a known, pixel-exact extraction fixture, not a detector for arbitrary input.
CHAR={'ink':(44,25,47),'shadow':(88,45,84),'hair':(133,67,116),'light':(186,106,149),
      'skin':(255,201,190),'skinshade':(226,143,152),'shirt':(127,93,193),'shirtshade':(87,58,153),
      'trim':(213,181,247),'eye':(72,36,126),'glint':(255,250,224),'blush':(247,163,171)}
PROP={'gold':(255,217,89),'warm':(240,156,75),'edge':(107,54,69),'glass':(255,237,153)}
BUB={'paper':(254,247,243),'edge':(53,31,60),'type':(64,43,72)}
def foreground(im):
    d=ImageDraw.Draw(im);c=CHAR
    def poly(points,col,outline='ink',width=5):
        d.polygon(points,fill=c[col]);d.line(points+[points[0]],fill=c[outline],width=width,joint='curve')
    def ell(box,col,outline='ink',width=5):d.ellipse(box,fill=c[col],outline=c[outline],width=width)
    poly([(311,259),(313,174),(351,202),(366,224),(439,216),(511,166),(529,251),(571,291),
          (596,406),(631,466),(606,518),(553,503),(527,548),(423,538),(340,569),(277,492),(296,454),(263,413),(290,342)],'shadow')
    poly([(325,249),(322,192),(369,246)],'light',width=4)
    poly([(457,231),(505,183),(515,245)],'light',width=4)
    poly([(367,539),(369,469),(352,443),(302,460),(270,535),(221,656),(263,694),(367,655),(401,685),(548,683),
          (582,655),(657,682),(635,576),(600,490),(552,447),(488,465),(472,545)],'shirtshade',width=7)
    poly([(389,438),(445,440),(474,490),(450,552),(390,531),(371,488)],'skinshade',width=5)
    poly([(268,573),(300,495),(342,472),(355,522),(338,587),(306,638),(373,673),(340,696),(263,685),(237,651)],'shirt')
    poly([(548,470),(584,479),(618,539),(638,624),(596,657),(559,608),(526,535)],'shirt')
    poly([(351,521),(397,544),(451,549),(508,516),(552,558),(574,650),(511,683),(351,687),(315,635)],'shirt')
    poly([(365,500),(408,530),(408,554),(367,580),(342,544)],'trim',width=4)
    poly([(495,502),(448,534),(445,555),(500,580),(524,539)],'trim',width=4)
    poly([(418,544),(446,544),(470,576),(458,638),(430,612),(405,643),(397,566)],'shadow')
    poly([(337,296),(355,273),(437,250),(509,296),(537,335),(522,394),(519,436),(471,480),(417,490),(360,463),(323,422),(318,382)],'skin',width=6)
    poly([(347,429),(370,451),(420,472),(472,466),(505,435),(496,459),(474,482),(420,490),(366,467)],'skinshade',outline='skinshade',width=1)
    poly([(290,356),(294,298),(325,254),(368,228),(419,218),(470,224),(518,246),(544,273),(557,320),
          (554,362),(528,395),(524,330),(496,321),(501,350),(461,331),(436,300),(433,327),(400,316),
          (368,334),(352,363),(338,339),(311,383)],'hair',width=7)
    poly([(301,307),(326,261),(368,240),(422,232),(474,241),(501,250),(465,249),(427,248),(405,260),(385,268),(357,276),(323,296)],'light',outline='light',width=1)
    for x,y,flip in [(369,373,-1),(471,364,1)]:
        ell((x-23,y-13,x+25,y+15),'glint',width=3)
        ell((x-9,y-13,x+16,y+15),'eye',width=2)
        d.ellipse((x-2,y-9,x+6,y-1),fill=c['glint']);d.ellipse((x+8,y+4,x+13,y+9),fill=c['light'])
        d.line((x-26,y-11,x-11,y-18,x+12,y-17,x+25,y-7),fill=c['ink'],width=5,joint='curve')
        d.ellipse((x-23,y+27,x+18,y+40),fill=c['blush'])
    d.arc((413,412,460,446),10,170,fill=c['ink'],width=4)
    d.line((425,394,420,406,427,407),fill=c['skinshade'],width=4)
    poly([(305,344),(325,356),(318,423),(343,474),(319,519),(278,484),(273,435)],'hair',width=5)
    poly([(532,334),(552,324),(573,384),(575,421),(609,468),(574,493),(539,461),(525,406)],'hair',width=5)
    for x,y in [(311,348),(312,364),(548,350),(554,364)]:d.rounded_rectangle((x-5,y-4,x+10,y+3),4,fill=c['glint'])
def props(im):
    d=ImageDraw.Draw(im);p=PROP
    d.polygon([(107,638),(126,564),(171,550),(202,604),(193,660)],fill=p['gold'],outline=p['edge'],width=5)
    d.polygon([(125,628),(138,574),(168,568),(178,623)],fill=p['glass'])
    d.polygon([(116,625),(190,603),(193,664),(108,671)],fill=p['warm'],outline=p['edge'],width=4)
    for x,y,s in [(113,497,15),(200,552,10),(68,572,10),(641,379,16),(643,433,10),(597,291,10)]:
        d.polygon([(x-s,y),(x-3,y-3),(x,y-s),(x+3,y-3),(x+s,y),(x+3,y+3),(x,y+s),(x-3,y+3)],fill=p['gold'])
def bubble(im):
    d=ImageDraw.Draw(im);b=BUB
    d.polygon([(530,164),(568,199),(589,157)],fill=b['paper'],outline=b['edge'],width=6)
    d.rounded_rectangle((386,57,670,171),radius=42,fill=b['paper'],outline=b['edge'],width=6)
    d.polygon([(534,163),(560,189),(583,162)],fill=b['paper'])
    fp='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
    try: font=ImageFont.truetype(fp,29,index=0);line='夜ふかし、バレた？'
    except OSError: font=ImageFont.load_default(size=29);line='Still awake?'
    mask=Image.new('1',im.size);ImageDraw.Draw(mask).text((527,114),line,fill=1,font=font,anchor='mm',stroke_width=0)
    im.paste(b['type'],(0,0),mask)
def clip_audio(out,name,duration,freqs):
    sr=24000
    with wave.open(str(out/name),'wb') as f:
        f.setparams((1,2,sr,0,'NONE','not compressed'))
        a=bytearray();r=random.Random(18)
        for i in range(round(sr*duration)):
            t=i/sr
            if freqs:
                note=freqs[int(t/.36)%len(freqs)]
                env=min(1,(t%.36)*45)*math.exp(-7*(t%.36))
                x=.12*env*(math.sin(2*math.pi*note*t)+.18*math.sin(4*math.pi*note*t))
            else: x=.18*(r.random()*2-1)*min(1,t*32)*math.exp(-22*t)*math.sin(2*math.pi*(420*t+420*t*t))
            a+=struct.pack('<h',int(x*32767))
        f.writeframes(a)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('out',type=Path);a=ap.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    im=background();foreground(im);props(im);bubble(im);im.save(a.out/'original.png')
    clip_audio(a.out,'bgm.wav',3,[261.6,329.6,392,440,392,329.6,293.7,261.6])
    clip_audio(a.out,'paper.wav',.22,[])
