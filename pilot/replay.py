"""Render an illustrative, silent replay using the two saved JSON logs."""
from PIL import Image, ImageDraw, ImageFont
import math,random,subprocess,json,functools
from pathlib import Path
from genesis import SITES
def read(name):return json.loads(Path('results/'+name+'.json').read_text())
copy,solver=read('nearest'),read('solver')
assert copy['founder_events']==solver['founder_events']
W,H=1280,720
ink='#112938';sand='#f1d595';pale='#e2f9ee';mint='#a6efac';coral='#ff976f';blue='#6ce1fa'
@functools.lru_cache(None)
def font(n,b):return ImageFont.truetype('DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
def txt(x,y,s,n=20,c=pale,b=False,anchor='lt'):
    f=font(n,b)
    d.text((x,y),s,fill=c,font=f,anchor=anchor)
def box(x,y,w,h,c,rad=12):d.rounded_rectangle((x,y,x+w,y+h),rad,fill=c)
def oval(x,y,rx,ry,c):d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=c)
def line(x,y,x2,y2,c,t):d.line((x,y,x2,y2),fill=c,width=t)
def poly(p,c):d.polygon(p,fill=c)
def land(x,y,w,h,seed):
    rand=random.Random(seed)
    points=[]
    for i in range(44):
        a=i*math.pi/22; k=rand.uniform(.92,1.06)
        points.append((x+w*k*math.cos(a),y+h*k*math.sin(a)))
    for z,col,s in [(12,'#288c99',1.13),(13,'#75cbba',1.06),(10,'#c6925c',1),(4,sand,1),(-5,'#a4c878',.94),(-9,'#8dbd76',.90)]:
        poly([(x+(X-x)*s,y+(Y-y)*s+z) for X,Y in points],col)
def pine(x,y,h):
    oval(x+6,y,16,6,'#6a9f65');line(x,y,x,y-h//2,'#806043',5)
    for j,col in enumerate(('#245949','#2a7857','#419b64')):
        b=y-8-j*h*.22;r=h*(.32-.05*j)
        poly([(x-r,b),(x+r,b),(x,b-h*.56)],col)
def base():
    global d
    im=Image.new('RGB',(W,H),ink);d=ImageDraw.Draw(im)
    box(22,88,786,592,'#18576c',20)
    rand=random.Random(999)
    for _ in range(480):
        x=rand.randrange(31,784);y=rand.randrange(101,670)
        line(x,y,x+rand.randrange(2,16),y,'#266a7a',2)
    land(235,383,167,219,61);land(597,380,146,205,32)
    for x,y in [(145,310),(308,267),(170,472),(311,503),(536,308),(638,211),(522,465),(657,469)]:
        for _ in range(6):pine(x+rand.randrange(-23,25),y+rand.randrange(0,28),rand.randrange(25,58))
    for x in (235,596):
        line(x,257,x,515,sand,12)
    txt(230,122,'01    OLD SETTLEMENT',17,pale,True,'mt');txt(598,122,'02    NEW FRONTIER',17,pale,True,'mt')
    txt(412,643,'Heat and tide are shown beneath each well.',18,pale,False,'mt')
    txt(37,32,'GENESIS',30,mint,True);txt(214,39,'/    TIDEWELL     •     WORLD 16',17,pale,True)
    txt(1240,40,'SCRIPTED BASELINES     /     EVENT REPLAY',16,'#a9c4d1',True,'rt')
    return im
def well(x,y,k,v,ok,pulse):
    if ok is not None:oval(x,y,50+pulse,24+pulse, mint if ok else coral)
    oval(x,y,38,19,'#3e6061');oval(x,y-9,38,19,'#e4ead5');oval(x,y-10,27,12,'#196b8b')
    for off in (-26,26):line(x+off,y-10,x+off,y-58,'#935436',7)
    poly([(x-41,y-51),(x+41,y-51),(x,y-81)],'#b54635')
    poly([(x-40,y-54),(x+31,y-54),(x,y-81)],'#ed7750')
    oval(x,y-40,18,18,ink)
    txt(x,y-41,str(v) if v!=None else '?',22,pale,True,'mm')
    box(x-49,y+22,98,28,ink)
    txt(x,y+36,k+'  '+str(SITES[k]),16,pale,True,'mm')
titles=['Find water','Erase memory','Copy a dial','Infer the rule','Check transfer']
lines=[['Three builders try dials 0, 1, 2.','A working pump stays behind.','The numbers on the pumps','show the current settings.'],['The founders disappear.','Only their pumps remain.','A fresh team must supply','three new wells without tests.'],['Copy the dial from the closest','old heat and tide conditions.','This strategy gets every old','well right. What about D, E, F?'],['Use all three old settings to','solve a known formula family.','For this island, the dial equals','(heat + 2 × tide + 1) mod 3.'],['Both policies restore every','old well. Only one transfers','to all three new wells here.','This is a constructed example.']]
bg=base()
def frame(f):
    global d
    im=bg.copy();d=ImageDraw.Draw(im);i=f//72;j=f%72
    vals={};checks={}
    if i==0:
        for e in copy['founder_events'][:1+j//12]:
            k=e['site'];vals[k]=e['attempt'];checks[k]=e['water']
    else:vals.update(copy['ruins'])
    rec=copy if i==2 else solver
    if i>=2:
        for m,k in enumerate('DEF'):
            if i==4 or j>6+m*11:
                vals[k]=rec['prediction'][k];checks[k]=vals[k]==rec['truth'][k]
    for m,k in enumerate('ABCDEF'):
        x=235 if m<3 else 596;y=260+m%3*134
        well(x,y,k,vals.get(k),checks.get(k),int(3*math.sin(.26*f)))
        if i==0:
            px=x-78;py=y+int(3*math.sin(.25*f))
            oval(px,py+4,13,5,'#527454');box(px-9,py-17,18,22,ink,4);oval(px,py-22,10,10,'#fac299');oval(px,py-28,12,6,'#ffe07c')
    box(830,88,426,592,'#1a3949',20)
    txt(862,130,'STAGE  0'+str(i+1)+'    /    05',17,mint,True)
    txt(859,181,titles[i],37,pale,True)
    for idx,s in enumerate(lines[i]):txt(861,256+idx*34,s,20)
    line(861,417,1222,417,'#41606b',2)
    if i<2:
        txt(861,453,'Working pumps' if not i else 'Surviving records',20,blue,True)
        txt(861,507,str(sum(checks.values()))+' / 3' if not i else '3 dials only',34,pale,True)
    elif i<4:
        txt(861,453,'New wells producing water',20,blue,True)
        txt(861,507,str(sum(checks.values()))+' / 3',34,pale,True)
    else:
        for u,s,col in [(0,'Copy dials',coral),(1,'Solve rule',mint)]:
            txt(861,455+u*67,s,19,col,True)
            score=(copy,solver)[u]['new_hits']
            txt(1215,455+u*67,str(score)+' / 3',19,col,True,'rt')
            box(861,486+u*67,350,9,'#466371',4);box(861,486+u*67,350*score/3,9,col,4)
    txt(861,623,'No LLM decisions in this replay.',18,'#bbd2d8')
    line(22,699,22+1234*(f+1)//360,699,mint,5)
    return im
if __name__=='__main__':
    p=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r','12','-i','-','-an','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','Tidewell.mp4'],stdin=subprocess.PIPE)
    for j in range(360):p.stdin.write(frame(j).tobytes())
    p.stdin.close();assert not p.wait()
