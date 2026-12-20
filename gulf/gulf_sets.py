"""Original Gulf Freeze scenery extension; no assets from another show.

Vector scene descriptions and snow animation are evaluated only when the owner
chooses to render. All coordinates share Maven's 1080x1920 stage.
"""
from __future__ import annotations
import math
import random
import skia
from engine.paint import fill, stroke, lin_grad, path_poly, path_smooth, rrect, ellipse, C
from engine.scene import Layer

ICE = '#e4f3fa'
BLUE = '#829eb6'
SHADOW = '#5b7795'
INK = '#302b46'
GOLD = '#f2bb79'

def rect(cv,x,y,w,h,c,alpha=1):
    cv.drawRect(skia.Rect.MakeXYWH(x,y,w,h),fill(c,alpha))
def poly(cv,points,c,outline=None,width=3):
    p=path_poly(points); cv.drawPath(p,fill(c))
    if outline: cv.drawPath(p,stroke(outline,width))
def line(cv,x,y,x2,y2,c,w=3,a=1):
    cv.drawLine(x,y,x2,y2,stroke(c,w,a))
def oval(cv,x,y,rx,ry,c,a=1):
    cv.drawPath(ellipse(x,y,rx,ry),fill(c,a))
def rounded(cv,x,y,w,h,r,c,edge=None):
    p=rrect(x,y,w,h,r); cv.drawPath(p,fill(c))
    if edge: cv.drawPath(p,stroke(edge,3))
def grad(cv,x,y,w,h,c1,c2):
    cv.drawRect(skia.Rect.MakeXYWH(x,y,w,h),fill(c1,shader=lin_grad((x,y),(x,y+h),[c1,c2])))
def drift(cv,pts,color=ICE):
    cv.drawPath(path_smooth(pts,True,.75),fill(color))
def sky(cv,mood):
    night=mood=='night'; dawn=mood in ('dawn','sunset','golden')
    grad(cv,-500,-650,2080,3200,'#202d52' if night else '#758dad', '#7891b2' if night else ('#f2b8a0' if dawn else '#dce9f3'))
    oval(cv,855,375,132,132,'#e7e8ed' if night else '#fbe4bc',.65)
    rng=random.Random(461)
    for _ in range(28):
        x=rng.randrange(-430,1510); y=rng.randrange(-100,980); rx=rng.randrange(70,200)
        oval(cv,x,y,rx,rng.randrange(20,68),'#a6bfd3',.20 if night else .35)
    if night:
        for _ in range(90): oval(cv,rng.randrange(-400,1500),rng.randrange(-300,850),rng.uniform(1,3),rng.uniform(1,3),'#ffffff',.55)

def dunes(cv,seed=42,white=True):
    r=random.Random(seed)
    for i in range(4):
        y=1070+i*180
        pts=[(-500,2600),(-500,y)] + [(x,y+r.randint(-110,90)) for x in range(-400,1601,220)]+[(1600,2600)]
        drift(cv,pts,(['#9eb5ce','#b7ccde','#cedeea','#e7f1f6'] if white else ['#bb987e','#d8ae89','#dfbc94','#efcaa0'])[i])
    for _ in range(100):
        x=r.randrange(-400,1500); y=r.randrange(1400,2500)
        line(cv,x,y,x+r.randrange(18,90),y+r.randrange(-3,4),'#afc5d7' if white else '#cc9f71',r.uniform(1,3),.48)

def tower(cv,x,base,w,h,col='#597d99',style='plain',lit=True,seed=0):
    r=random.Random(seed)
    if style=='burj':
        # tiered, tapering tower silhouette with spire, distinct from generic skyline
        tiers=[(1,.28),(.76,.25),(.57,.20),(.37,.17),(.2,.1)]
        cur=base
        for frac,height in tiers:
            ww=w*frac; hh=h*height
            rect(cv,x-ww/2,cur-hh,ww,hh,col)
            poly(cv,[(x-ww/2,cur-hh),(x,cur-hh-12),(x+ww/2,cur-hh),(x+ww/2,cur-hh+10),(x-ww/2,cur-hh+10)],ICE)
            for a in range(4): line(cv,x-ww/2+a*ww/4,cur-hh+12,x-ww/2+a*ww/4,cur,'#abc7db',2,.65)
            cur-=hh
        line(cv,x,cur,x,cur-110,ICE,6)
        return
    if style=='kingdom':
        # Riyadh's distinctive inverted arch silhouette, stylized architectural landmark
        p=[(x-w/2,base),(x-w/2,base-h+80),(x-w*.32,base-h),(x-w*.18,base-h+115),(x+w*.18,base-h+115),(x+w*.32,base-h),(x+w/2,base-h+80),(x+w/2,base)]
        poly(cv,p,col,INK,3); line(cv,x-w*.32,base-h+25,x+w*.32,base-h+25,ICE,8)
    else:
        grad(cv,x-w/2,base-h,w,h,col,'#b0c6d5')
        poly(cv,[(x+w/2,base-h),(x+w/2+22,base-h+15),(x+w/2+22,base),(x+w/2,base)],'#455c79')
        rect(cv,x-w/2-3,base-h-9,w+6,12,ICE)
    for yy in range(int(base-h+150),int(base-10),47):
        for xx in range(int(x-w/2+11),int(x+w/2-9),30):
            rect(cv,xx,yy,14,22,GOLD if lit and r.random()<.23 else '#a7c3d3',.9)

def skyline(cv,kind,mood):
    r=random.Random(19 if kind=='dubai' else 37)
    for x in range(-450,1550,112):
        w=r.randrange(65,120); h=r.randrange(160,650)
        tower(cv,x,1180,w,h,'#7996af','plain',mood=='night',r.randrange(1000))
    if kind=='dubai': tower(cv,545,1200,250,950,'#456982','burj')
    elif kind=='riyadh': tower(cv,565,1210,232,700,'#50738e','kingdom',True,4)
    else:
        for x,h in ((260,430),(800,500)): tower(cv,x,1190,170,h,'#6d8aa3',seed=x)

def palm(cv,x,y,s=1,snow=True):
    line(cv,x,y,x-24*s,y-300*s,'#78684f',25*s)
    for k in range(9):
        ang=-math.pi+ k*math.pi/8; ex=x-24*s+math.cos(ang)*170*s; ey=y-300*s+math.sin(ang)*85*s
        p=path_smooth([(x-24*s,y-300*s),((x+ex)/2, min(y-360*s,ey-20*s)),(ex,ey)],False,.85)
        cv.drawPath(p,stroke('#587a77',13*s))
        if snow:cv.drawPath(p,stroke('#dbeaf1',5*s,.9))

def street_ground(cv,road=True):
    grad(cv,-500,1120,2080,1500,'#d4e4ed','#9db4c8')
    if road:
        poly(cv,[(434,1140),(650,1140),(1510,2600),(-430,2600)],'#55718c')
        poly(cv,[(405,1140),(435,1140),(-430,2600),(-500,2600)],ICE)
        poly(cv,[(650,1140),(690,1140),(1600,2600),(1510,2600)],ICE)
        for i in range(8):
            y=1175+i*i*21; w=5+i*4; l=12+i*13
            poly(cv,[(540-w/2,y),(540+w/2,y),(540+w,y+l),(540-w,y+l)],'#c6d4df')
        for y in (1350,1640,2000):
            line(cv,0,y,1080,y,'#a5c0d1',3,.35)
    else:
        for i in range(14):
            oval(cv,(i*193)%1400-100,1250+i*80,180,32,'#f3f7f9',.82)

def lamp(cv,x,y,s=1):
    line(cv,x,y,x,y-380*s,'#33465e',13*s)
    line(cv,x,y-380*s,x+75*s,y-395*s,'#33465e',10*s)
    oval(cv,x+76*s,y-383*s,41*s,20*s,GOLD,.62)
    line(cv,x+55*s,y-405*s,x+96*s,y-405*s,ICE,7*s)

def car(cv,x,y,s=1,c='#ad695b'):
    cv.save();cv.translate(x,y);cv.scale(s,s)
    oval(cv,0,13,145,25,'#394e68',.6)
    rounded(cv,-145,-89,290,98,22,c,INK)
    poly(cv,[(-98,-90),(-55,-149),(52,-149),(103,-90)],'#314c66',INK)
    poly(cv,[(-95,-92),(-54,-144),(-6,-144),(-6,-92)],'#a1c5d7')
    poly(cv,[(4,-92),(4,-144),(48,-144),(92,-92)],'#8daec1')
    drift(cv,[(-105,-125),(-65,-158),(50,-159),(98,-128),(70,-140),(-55,-142)],ICE)
    for xx in (-93,93): oval(cv,xx,5,29,30,INK);oval(cv,xx,5,14,14,'#9aabbb')
    rounded(cv,-142,-55,25,26,4,'#f2bf76');rounded(cv,117,-55,25,26,4,'#f2bf76')
    cv.restore()

def house(cv,x,y,s=1,insulated=False):
    cv.save();cv.translate(x,y);cv.scale(s,s)
    rounded(cv,-170,-265,340,265,8,'#d1b49d',INK)
    poly(cv,[(-200,-260),(0,-410),(200,-260)],'#617488',INK,4)
    poly(cv,[(-208,-259),(0,-426),(208,-259),(170,-250),(0,-391),(-170,-250)],ICE)
    rect(cv,-40,-142,80,142,'#644b4f');rect(cv,-133,-211,74,75,GOLD);rect(cv,59,-211,74,75,GOLD)
    for xx in (-96,96):line(cv,xx,-210,xx,-135,'#6e5960',4)
    if insulated:
        line(cv,-170,-264,-170,0,'#eab468',12);line(cv,170,-264,170,0,'#eab468',12)
        for yy in range(-240,0,36):line(cv,-166,yy,-146,yy+16,'#f6d29c',5)
    cv.restore()

def room(cv,ending=False):
    grad(cv,-500,-650,2080,3200,'#5e495d','#b99176')
    rounded(cv,100,260,880,950,36,'#523b45',INK)
    rounded(cv,130,290,820,890,20,'#a9c1d5')
    cv.save();cv.clipRect(skia.Rect.MakeXYWH(140,300,800,870))
    grad(cv,140,300,800,870,'#577f9b','#ddebf0')
    if ending:
        for i in range(3): drift(cv,[(80,1150),(80,820+i*100),(400,740+i*90),(700,865+i*85),(1000,785+i*100),(1000,1200)],['#9db5c7','#c5d9e5','#ecf5f7'][i])
    else:
        for i in range(7): tower(cv,180+i*120,1150,70,200+(i%4)*100,'#6b8da5',seed=i)
    rng=random.Random(77)
    for _ in range(100):oval(cv,rng.randint(140,940),rng.randint(300,1170),rng.uniform(2,7),rng.uniform(2,7),'#ffffff',.65)
    cv.restore()
    line(cv,540,282,540,1200,'#503f4a',26);line(cv,120,720,960,720,'#503f4a',24)
    rect(cv,70,1190,940,36,'#b58f74');rect(cv,-500,1430,2080,1200,'#77646a')
    for xx in range(-400,1600,150):line(cv,540,1430,xx,2550,'#554957',3,.7)
    # frost spreading from the window edges
    for i in range(16):
        x=145+(i%8)*105; y=312 if i<8 else 1161
        for k in (-1,0,1):line(cv,x,y,x+k*20,y+(42 if i<8 else -42),'#f2f9fb',3,.8)
    if ending:
        rounded(cv,-180,1470,670,260,30,'#765452',INK)
        oval(cv,240,1450,190,38,'#e4b985');rounded(cv,172,1330,130,112,23,'#c7d4d4',INK)
        oval(cv,237,1333,65,14,'#593c31');oval(cv,317,1377,29,35,'#c7d4d4')
    else:
        rect(cv,780,1450,330,100,'#a27254');rounded(cv,810,1280,250,152,10,'#e6dbbc',INK)
        for j in range(6):line(cv,830+j*38,1295,830+j*38,1415,'#77717c',7)

def airport(cv):
    grad(cv,-500,1160,2080,1400,'#b8cada','#7992aa')
    rect(cv,-250,850,950,320,'#8ca5b6');rect(cv,-250,850,950,20,ICE)
    for i in range(8):rect(cv,-200+i*110,910,80,125,'#dae8ed')
    tower(cv,884,1180,115,490,'#5d788d');rounded(cv,790,670,190,92,18,'#435d75',INK)
    # parked aircraft (three-quarter side silhouette)
    poly(cv,[(-70,1440),(110,1400),(770,1390),(945,1430),(890,1480),(100,1490)],'#e6eff4',INK,4)
    poly(cv,[(435,1440),(320,1660),(450,1680),(650,1460)],'#becfdd',INK,3)
    poly(cv,[(805,1399),(855,1260),(920,1260),(904,1420)],'#759cb6',INK,3)
    for x in range(150,780,45):rounded(cv,x,1420,22,17,6,'#5e839b')
    for x in (290,735):oval(cv,x,1510,28,24,INK)
    for y in (1570,1770,2010):line(cv,-400,y,1500,y,'#e8eff2',15,.6)

def utility(cv):
    grad(cv,-500,-650,2080,3200,'#4a5270','#b3c2d0')
    for y in range(220,1500,154):
        line(cv,-500,y,1500,y,'#405368',4,.6)
        for x in range(-400+(y%2)*80,1500,235):line(cv,x,y,x,y+154,'#405368',3,.4)
    # burst pipe and branching heating network
    for points in ([(-100,560),(360,560),(360,860),(710,860)],[(710,860),(710,1250),(1330,1250)]):
        p=path_poly(points,False);cv.drawPath(p,stroke(INK,77));cv.drawPath(p,stroke('#8eb2c8',65));cv.drawPath(p,stroke('#d5e8f1',19))
    for x,y in ((360,560),(360,860),(710,1250)):
        oval(cv,x,y,53,53,'#42596c');oval(cv,x,y,38,38,'#aec6d4')
    poly(cv,[(685,817),(737,835),(700,862),(755,883),(697,904),(668,870)],'#f6f9ff',INK,2)
    for k in range(13):
        a=k*math.pi/6.5; x=710+math.cos(a)*110;y=860+math.sin(a)*110
        line(cv,710,860,x,y,'#d9f3ff',7,.8)
    rect(cv,-500,1550,2080,1100,'#879caf')

def power(cv):
    grad(cv,-500,1280,2080,1400,'#b5c9d8','#718da4')
    for x,y,s in ((130,1360,.9),(870,1300,.7),(510,1180,.45)):
        for dx in (-80,80):line(cv,x+dx*s,y,x,y-570*s,'#314963',13*s)
        for h in (120,230,345,460):
            w=(1-h/650)*95*s;line(cv,x-w,y-h*s,x+w,y-h*s,'#314963',10*s)
        for h in (400,510):line(cv,x-150*s,y-h*s,x+150*s,y-h*s,'#314963',12*s)
    for y in (780,850):
        cv.drawPath(path_smooth([(-500,y),(125,y+70),(520,y+120),(890,y+40),(1500,y)],False),stroke('#465b72',4))
    rounded(cv,330,1150,420,310,22,'#5f7186',INK)
    rounded(cv,410,1205,260,175,14,'#202e4b');poly(cv,[(550,1222),(490,1303),(546,1303),(511,1360),(610,1260),(552,1260)],'#f5d17b')

def oil(cv):
    grad(cv,-500,1170,2080,1500,'#d1e1e9','#7896ac')
    for x in (-250,90,1060,1370):
        rounded(cv,x-100,1000,200,205,18,'#9ab4c4',INK);oval(cv,x,1002,100,22,ICE)
        line(cv,x,1000,x,930,'#496076',13)
    for x,y,s in ((300,1430,.75),(825,1460,.82)):
        cv.save();cv.translate(x,y);cv.scale(s,s)
        rect(cv,-220,-25,440,43,'#506579');poly(cv,[(-100,0),(15,-320),(130,0)],'#586e83',INK)
        for i in range(3):line(cv,-78+i*28,-50-i*75,100-i*37,-50-i*75,'#c1d1db',8)
        line(cv,-200,-322,200,-385,'#d9a66d',32);rounded(cv,155,-429,90,120,30,'#af7654',INK)
        line(cv,202,-330,202,0,'#526176',10);oval(cv,-200,-322,35,35,'#b18c6e')
        cv.restore()
    for y in (1600,1910,2180):line(cv,-400,y,1480,y,'#e2edf2',7,.55)

def trade(cv):
    grad(cv,-500,-650,2080,3200,'#32435d','#829eaf')
    # In-world circular atlas on a control-room wall, not a floating caption.
    oval(cv,540,800,415,415,'#1c3f5b');cv.drawPath(ellipse(540,800,415,415),stroke('#d3e3ed',13))
    cv.save();cv.clipPath(ellipse(540,800,400,400))
    for d in (-260,-130,0,130,260):cv.drawPath(ellipse(540,800,400-abs(d)*.65,400),stroke('#7896ad',2,.4));line(cv,140,800+d,940,800+d,'#7896ad',2,.45)
    for pts in ([(185,525),(375,475),(430,565),(360,690),(300,710),(345,820),(260,780)],[(470,577),(580,514),(701,560),(775,660),(735,723),(630,690),(602,810),(565,987),(490,923),(458,750)],[(680,924),(825,945),(868,1035),(745,1080)]):poly(cv,pts,'#88b8aa','#4d847f')
    for end in ((310,620),(690,630),(745,1000)):
        cv.drawPath(path_smooth([(590,782),(620,620),end],False),stroke('#f0be75',8))
        oval(cv,*end,11,11,'#f8dca0')
    oval(cv,590,782,20,20,'#f4b980');cv.restore()
    rounded(cv,60,1310,960,225,18,'#6f879a',INK)
    for i,h in enumerate((40,75,115,150,175)):rect(cv,155+i*145,1460-h,75,h,'#e5b477')

def foreground(cv,kind):
    if kind in ('window','coffee','utility','trade'):
        rounded(cv,-350,1710,455,550,40,'#493f55')
        rounded(cv,975,1700,480,650,30,'#564757')
    else:
        drift(cv,[(-500,2400),(-500,1860),(-150,1750),(60,1790),(130,2200),(1500,2400)],'#d6e6f0')
        drift(cv,[(940,2300),(960,1860),(1180,1780),(1500,1830),(1540,2500)],'#e7f3f8')

def make_set(mood,kind='riyadh',version='v1'):
    inside=kind in ('window','coffee','utility','trade')
    def bg(cv):
        if inside: (room(cv,kind=='coffee') if kind in ('window','coffee') else (utility(cv) if kind=='utility' else trade(cv)))
        else: sky(cv,mood)
    def far(cv):
        if kind in ('dubai','riyadh','crowd','traffic','adapt','power'):skyline(cv,'dubai' if kind=='dubai' else 'riyadh',mood)
        elif kind in ('desert','farm','white_desert'):dunes(cv,92 if kind=='white_desert' else 42)
    def ground(cv):
        if kind in ('dubai','riyadh','crowd','traffic','adapt'):street_ground(cv,kind!='crowd')
        elif kind=='airport':airport(cv)
        elif kind=='power':power(cv)
        elif kind=='oil':oil(cv)
        elif kind in ('desert','farm','white_desert'):
            # Ground plane gives camel and farmers an anchored perspective.
            drift(cv,[(-500,2600),(-500,1700),(0,1560),(450,1660),(900,1510),(1500,1700),(1500,2600)],'#e4eff6')
            if kind=='farm':
                for i in range(5):palm(cv,70+i*230,1550+i%2*70,.72)
                for y in range(1740,2150,80):line(cv,-300,y,1450,y,'#92adbf',4,.55)
    def middle(cv):
        if kind in ('riyadh','crowd','traffic','adapt'):
            lamp(cv,60,1580,.85);lamp(cv,1005,1510,.7)
            palm(cv,810,1380,.6)
        if kind=='traffic':car(cv,300,1660,.92,'#b36e68');car(cv,780,1510,.64,'#688aa2')
        if kind=='adapt':house(cv,230,1550,1,True);house(cv,850,1430,.8,True);car(cv,690,1770,.9,'#587a93')
        if kind=='crowd':
            for x,y in ((720,1670),(280,1500)):
                oval(cv,x,y,80,27,'#a9c3d5');oval(cv,x,y-65,52,57,ICE);oval(cv,x,y-138,36,39,ICE)
                for xx in (x-10,x+10):oval(cv,xx,y-145,3.5,4,INK)
                line(cv,x,y-129,x+20,y-124,'#b97c56',5)
    planes=[('gulf-background',25,bg,dict(grade=False) if not inside else {}),('gulf-horizon',6,far,dict(haze=.10)),('gulf-ground',1.25,ground,{}),('gulf-props',1.04,middle,{}),('gulf-near',.61,lambda cv:foreground(cv,kind),dict(blur=10))]
    return planes,dict(center=(540,960))

def install():
    from engine import sets, render
    sets.REGISTRY['gulf_freeze']=make_set
    original=sets.build_set
    def build(name, mood, cache_dir, **kw):
        layers,meta=original(name,mood,cache_dir,**kw)
        kind=kw.get('kind','')
        if name=='gulf_freeze' and kind not in ('window','coffee','utility','trade'):
            # seeded, continuous flakes travel between two depth layers.
            for z,count,rad,speed in ((2.0,90,3,48),(.82,54,7,115)):
                rng=random.Random(129+count)
                particles=[(rng.uniform(-500,1600),rng.uniform(-650,2550),rng.uniform(.45,1.4),rng.random()*math.tau) for _ in range(count)]
                def flurry(cv,t,m,n=particles,r=rad,v=speed):
                    for x,y,s,p in n:
                        xx=-500+(x+500+t*v*.43*s+25*math.sin(t*1.7+p))%2100
                        yy=-650+(y+650+t*v*s)%3200
                        oval(cv,xx,yy,r*s,r*s,'#f6fbff',.62 if r>4 else .44)
                layer=Layer('gulf-animated-snow',z);layer.live.append(flurry);layers.append(layer)
        return layers,meta
    render.build_set=build
