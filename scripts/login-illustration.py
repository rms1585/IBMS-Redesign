# Draws src/assets/login-port-illustration.svg, a flat illustration of the Benapole cargo yard for the login page.
# Run: python3 scripts/login-illustration.py src/assets/login-port-illustration.svg (seeded, so the output repeats).
import random, sys
random.seed(7)
W,H=1600,900
C=dict(sky='#DDE5EA',hill='#A9BDB1',tree1='#7E9C88',tree2='#5F8069',ground='#CDB79B',patch='#C2AA8C',track='#BBA184',
 wall='#B7C5D6',wall2='#9FB0C6',roof='#E8ECF0',door='#7F91A8',shedRoof='#3F72B5',shedEdge='#2F5A96',shedIn='#5E6470',post='#8C949E',
 yel='#F2C12E',yel2='#D9A91F',win='#2E3D52',blue='#2C5BA6',blue2='#4E7EC4',tyre='#2A2C30',hub='#A3A9B0',
 sack='#C98E6B',sack2='#B57A59',tarpG='#5DA16B',tarpR='#D8665C',tarpB='#3E86C9',tarpO='#E58A3A',
 skin='#8A5A44',shirt=['#F4F4F4','#3E6FB0','#D8665C','#4A4A4A','#E2B33C'],build='#9AA3AC',build2='#7C858F',bRoof='#5C646D',white='#FFFFFF')
out=[]
P=out.append
def rect(x,y,w,h,f,rx=0): P(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{f}"/>')
def poly(pts,f): P('<polygon points="%s" fill="%s"/>'%(' '.join(f'{a:.1f},{b:.1f}' for a,b in pts),f))
def line(x1,y1,x2,y2,c,w): P(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{c}" stroke-width="{w}" stroke-linecap="round"/>')
def circ(x,y,r,f): P(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{f}"/>')

# sky + haze hills + tree line
rect(0,0,W,H,C['sky'])
P(f'<path d="M0 250 Q200 200 420 235 T860 220 T1300 230 T1600 215 V420 H0Z" fill="{C["hill"]}"/>')
d='M0 330 '
x=0
while x<W:
    r=random.uniform(28,60); d+=f'A{r:.0f} {r*0.8:.0f} 0 0 1 {x+r*1.6:.0f} {330-random.uniform(-10,30):.0f} '; x+=r*1.6
P(f'<path d="{d} V440 H0Z" fill="{C["tree1"]}"/>')
d='M0 370 '; x=0
while x<W:
    r=random.uniform(22,45); d+=f'A{r:.0f} {r*0.8:.0f} 0 0 1 {x+r*1.5:.0f} {372-random.uniform(-6,22):.0f} '; x+=r*1.5
P(f'<path d="{d} V460 H0Z" fill="{C["tree2"]}"/>')
# lattice tower (right) and pole (left)
for (tx,top,bot,wd) in [(1530,150,560,34),(700,60,330,10)]:
    line(tx-wd/2,bot,tx-3,top,C['post'],3); line(tx+wd/2,bot,tx+3,top,C['post'],3)
    y=bot
    while y>top+20:
        f=(y-top)/(bot-top); a=wd/2*f+3
        line(tx-a,y,tx+a,y-30,C['post'],1.6); line(tx+a,y,tx-a,y-30,C['post'],1.6); y-=30
    rect(tx-14,top-14,28,14,C['post'])

# ground
rect(0,440,W,H-440,C['ground'])
for i in range(14):
    P(f'<ellipse cx="{random.uniform(0,W):.0f}" cy="{random.uniform(520,890):.0f}" rx="{random.uniform(60,180):.0f}" ry="{random.uniform(8,20):.0f}" fill="{C["patch"]}"/>')

# warehouses
def warehouse(x,y,w,h):
    rect(x,y,w,h,C['wall'])
    poly([(x-8,y),(x+w+8,y),(x+w,y-22),(x,y-22)],C['roof'])
    for i in range(int(w//90)):
        rect(x+30+i*90,y+h*0.45,44,h*0.55,C['door'])
    line(x,y+10,x+w,y+10,C['wall2'],3)
warehouse(-20,330,640,120); warehouse(1000,300,640,140)

def sacks(x,y,w,h,col=None):
    col=col or C['sack']
    P(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{h*0.35:.1f}" fill="{col}"/>')
    for i in range(1,int(w//14)):
        line(x+i*14,y+3,x+i*14-3,y+h-3,C['sack2'] if col==C['sack'] else C['white'],1.2)

def truck(x,y,s,face=1,load=None):
    # y = ground line under wheels; drawn facing right, mirrored for face=-1
    g=[]
    P(f'<g transform="translate({x:.1f} {y:.1f}) scale({s*face:.3f} {s:.3f})">')
    # cargo body
    rect(-170,-78,150,56,C['blue'],3)
    for i in range(1,6): line(-170+i*25,-74,-170+i*25,-26,C['blue2'],2)
    line(-168,-58,-22,-58,C['blue2'],2)
    rect(-174,-24,160,8,C['tyre'])
    if load=='tarp': P(f'<path d="M-170 -78 Q-168 -112 -140 -114 H-48 Q-22 -112 -20 -78Z" fill="{random.choice([C["tarpG"],C["tarpR"],C["tarpB"],C["tarpO"]])}"/>'); line(-150,-104,-150,-80,C['white'],1.4); line(-95,-110,-95,-80,C['white'],1.4)
    elif load=='sacks':
        for r in range(2): sacks(-168+r*6,-96-r*16,140-r*12,18)
    # cab
    P(f'<path d="M-18 -16 V-84 Q-18 -92 -10 -92 H18 Q30 -92 34 -78 L40 -40 V-16Z" fill="{C["yel"]}"/>')
    P(f'<path d="M0 -84 H18 Q26 -84 29 -74 L33 -56 H0Z" fill="{C["win"]}"/>')
    rect(-18,-30,58,6,C['yel2'])
    rect(36,-36,6,10,C['white'],2)
    # wheels
    for wx in (-145,-110,15):
        circ(wx,-8,13,C['tyre']); circ(wx,-8,5,C['hub'])
    P('</g>')

def person(x,y,s=1):
    sh=random.choice(C['shirt'])
    P(f'<g transform="translate({x:.1f} {y:.1f}) scale({s:.2f})">')
    line(-2,-2,-2,-14,C['win'],3.4); line(2,-2,3,-14,C['win'],3.4)
    rect(-4.5,-27,9,14,sh,3)
    circ(0,-31,3.8,C['skin'])
    P('</g>')

# far trucks by the warehouses
for i,(tx,f) in enumerate([(130,1),(290,1),(1120,-1),(1260,-1),(1400,-1),(1540,-1),(470,1)]):
    truck(tx,455+ (i%2)*6,0.55,f,random.choice(['tarp','tarp','sacks',None]))

# open loading shed (centre)
poly([(280,470),(1060,470),(1060,560),(280,560)],C['shedIn'])
for k in range(6): sacks(300+k*120,505,100,22)
for k in range(5): sacks(330+k*130,485,90,20,C['tarpG'] if k%2 else C['sack'])
for px in (330,560,800,1030): rect(px-4,470,8,100,C['post'])
poly([(230,330),(1000,360),(1110,470),(290,455)],C['shedRoof'])
poly([(290,455),(1110,470),(1110,492),(290,476)],C['shedEdge'])
for k in range(1,12):
    t=k/12; line(230+770*t,330+30*t,290+820*t,455+15*t,'#5A8BCB',1.6)
# trucks at the shed
truck(520,600,0.8,1,'sacks'); truck(760,608,0.8,1,'tarp'); truck(1000,618,0.85,-1,None)
# right cluster
for (tx,ty,s,f) in [(1180,560,0.7,-1),(1340,560,0.7,-1),(1250,640,0.8,-1),(1480,620,0.75,-1)]:
    truck(tx,ty,s,f,random.choice(['tarp','sacks','tarp']))
# left cluster
for (tx,ty,s,f) in [(200,560,0.7,1),(330,610,0.75,1),(150,660,0.8,1)]:
    truck(tx,ty,s,f,random.choice(['tarp','sacks']))
# foreground trucks
truck(250,820,1.25,1,None); truck(420,900,1.4,1,'tarp'); truck(130,760,1.1,1,None)
# foreground building (bottom right)
poly([(1180,760),(1600,700),(1600,900),(1180,900)],C['build'])
poly([(1160,760),(1600,690),(1600,712),(1180,780)],C['bRoof'])
for k in range(3): rect(1230+k*110,800-k*14,46,60,C['build2'])
# people
for _ in range(10):
    px=random.uniform(150,1450); py=random.uniform(560,800)
    if 1180<px and py>740: continue
    person(px,py,random.uniform(0.9,1.3))
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration of a land port cargo yard">'+''.join(out)+'</svg>'
open(sys.argv[1],'w').write(svg)
print(len(svg))
