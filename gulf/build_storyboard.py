"""Authoring source for the pre-render timeline. No video frames are generated."""
import json, wave
from pathlib import Path
P=Path(__file__).resolve().parent
words=json.loads((P/'words.json').read_text(encoding='utf-8'))
with wave.open(str(P/'voice.wav'),'rb') as f: duration=f.getnframes()/f.getframerate()

def actor(id,type,x,y,scale=1,pose='stand',expr='neutral',**more):
    return dict(id=id,type=type,x=x,y=y,scale=scale,z=1.,pose=pose,expr=expr,**more)
def key(w,frame):return dict(w=w,frame=frame)
def act(w,who,**kw):return dict(w=w,who=who,**kw)
def scene(id,start,kind,mood,keys,cast=None,acts=None,calm=False):
    return dict(id=id,start_word=start,set='gulf_freeze',set_args=dict(kind=kind,version='gulf-v1'),mood=mood,keys=keys,cast=cast or [],acts=acts or [],calm=calm)

scenes=[
    scene('01-window-reveal',0,'window','interior',[key(0,[540,700,820]),key(3,[540,1000,1700]),key(5,'hero:face'),key(11,[540,780,1450]),key(18,'hero')],
          [actor('hero','hajji',650,1680,1.16,expr='neutral',face=-.35,dir=-1)],[act(3,'hero',pose='point',expr='shocked'),act(10,'hero',pose='shrug'),act(18,'hero',expr='scared')]),
    scene('02-frozen-dubai',24,'dubai','day',[key(24,[540,840,1850]),key(26,[540,590,1220])]),
    scene('03-riyadh-ice',28,'riyadh','day',[key(28,[540,1020,1900]),key(31,[540,1230,1250])], [actor('citizen','student',790,1780,.68,'walk','shocked',torso='#6a8094',dir=-1)],[act(29,'citizen',x=630,dur=2.5)]),
    scene('04-camel-snow',34,'desert','day',[key(34,[540,1150,1760]),key(40,'camel:full')],[actor('camel','camel',490,1620,.85,'walk','shocked',dir=1),actor('herder','fallah',825,1740,.83,'walk','scared',dir=-1,torso='#9c755d')],[act(34,'camel',x=680,dur=4.0),act(35,'herder',x=750,dur=2.7)]),
    scene('05-viral-snow-day',44,'crowd','day',[key(44,'two'),key(47,[540,1370,1580]),key(54,'mom:face'),key(57,[560,1340,1500])],[actor('mom','mom',300,1730,.95,'hold','happy',face=.3),actor('student','student',700,1750,.97,'cheer','laughing',face=-.3),actor('hajji','hajji',570,1490,.67,'wave','happy',face=.2)],[act(47,'mom',hold='phone'),act(54,'student',pose='wave'),act(57,'mom',pose='point')]),
    scene('06-storm-gridlock',61,'traffic','night',[key(61,[540,1000,1920]),key(65,'driver:face'),key(70,[540,1390,1450]),key(74,[300,1450,900])],[actor('driver','hajji',600,1760,.9,'shrug','shocked',face=.15),actor('officer','cop',910,1630,.75,'point','scared',dir=-1)],[act(65,'driver',expr='scared'),act(71,'officer',pose='point')]),
    scene('07-airport-stopped',76,'airport','night',[key(76,[540,1240,1750]),key(78,[480,1400,1250])]),
    scene('08-houses-not-ready',80,'adapt','night',[key(80,[520,1200,1820]),key(84,'resident'),key(89,[230,1280,1100])],[actor('resident','hajji',450,1740,.98,'arms_crossed','scared',face=.1,torso='#c2c5d0')],[act(85,'resident',pose='shrug'),act(89,'resident',expr='sad')]),
    scene('09-burst-pipes',92,'utility','night',[key(92,[540,800,1680]),key(95,[710,860,850])]),
    scene('10-energy-network',97,'power','night',[key(97,[540,990,1850]),key(100,[540,1270,1060])]),
    scene('11-heating-demand',103,'window','interior',[key(103,[875,1360,1050]),key(106,'hero:face'),key(110,[540,1260,1500])],[actor('hero','hajji',560,1660,1.05,'arms_crossed','scared',face=.1,dir=1,torso='#91a6bd')],[act(105,'hero',pose='hold',hold='tea',expr='sad')]),
    scene('12-oil-facility',113,'oil','night',[key(113,[540,1130,1840]),key(117,[300,1250,1050]),key(119,[540,1260,1680]),key(123,'worker')],[actor('worker','worker',570,1730,.8,'point','shocked',face=.1,torso='#bf996a')],[act(120,'worker',pose='shrug'),act(124,'worker',expr='scared')]),
    scene('13-global-energy',126,'trade','night',[key(126,[540,850,1680]),key(130,[540,1350,980]),key(134,[540,800,1550])],calm=True),
    scene('14-frost-farm',139,'farm','dawn',[key(139,[540,1280,1830]),key(142,'camel:full'),key(145,'farmer'),key(149,[540,1350,1400])],[actor('camel','camel',260,1680,.68,'walk','shocked',dir=1),actor('farmer','fallah',730,1770,1,'think','sad',face=-.35,dir=-1)],[act(140,'camel',x=380,dur=3.0),act(145,'farmer',pose='point'),act(149,'farmer',expr='scared')],True),
    scene('15-white-empty-quarter',152,'white_desert','dawn',[key(152,[540,1020,1920]),key(155,[540,1320,1560]),key(160,[540,1200,1850])],calm=True),
    scene('16-adapted-neighborhood',165,'adapt','dawn',[key(165,[540,1120,1920]),key(169,'hero'),key(175,[230,1290,1150]),key(178,[690,1580,1200]),key(182,'hero:face')],[actor('hero','hajji',520,1760,1.1,'walk','neutral',torso='#8b9eb5',accent='#a47165',face=.2,dir=1)],[act(165,'hero',x=650,dur=4.0),act(182,'hero',pose='wave',expr='happy')]),
    scene('17-snowy-commute',187,'traffic','dawn',[key(187,[540,1260,1850]),key(190,[780,1460,1100])],[actor('hero','hajji',880,1690,.8,'walk','neutral',dir=-1,torso='#7993ae')],[act(187,'hero',x=650,dur=3.5)]),
    scene('18-arabic-coffee',193,'coffee','golden',[key(193,[237,1380,820]),key(196,[540,900,1650]),key(201,'hero:face'),key(204,[540,1030,1600]),key(207,[540,800,1180]),key(211,'hero:face'),key(213,[540,1040,1750])],[actor('hero','hajji',720,1720,1.15,'hold','happy',face=-.25,dir=-1)],[act(193,'hero',hold='tea',pose='hold'),act(201,'hero',pose='shrug',expr='neutral'),act(204,'hero',pose='point'),act(207,'hero',expr='shocked'),act(211,'hero',expr='happy',pose='wave')],True),
]

story=dict(title='لو صار؟ | الخليج تحت الثلج',fps=30,lowercase=False,end_pad=round(max(0,duration-words[-1]['e']),3),scenes=scenes)
(P/'storyboard.json').write_text(json.dumps(story,ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Storyboard: {len(scenes)} scenes; source PCM {duration:.3f} seconds; end pad {story["end_pad"]:.3f} seconds')
