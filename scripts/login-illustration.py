# Draws src/assets/login-port-illustration.svg: the green border-gate scene behind the login page.
# Run: python3 scripts/login-illustration.py src/assets/login-port-illustration.svg (seeded, so the output repeats).
# The scene is 1920x1080 and anchored to the bottom (xMidYMax slice), so the trucks and ground always show.
import math, random, sys
random.seed(11)
W, H = 1920, 1080
# Depth palette, far (pale, hazy) to near (deep). Kept inside the brand green family.
# The scene is drawn at full size, then scaled about the bottom centre so the title above has open sky.
# Bands that run edge to edge are drawn wider (XL..XR) so they still reach both edges after scaling.
SCALE = 0.8
XL, XR = 960 - 960 / SCALE - 20, 960 + 960 / SCALE + 20
G = ['#CFE6D3', '#B4D9BD', '#8CC69D', '#5FAE78', '#3A9A5E', '#25834A', '#1A6B3B', '#11532D']
SUN, SUN_HALO, FLAG_RED, FLAG_GREEN, LAMP = '#F4D36B', '#F3E3A0', '#E2343F', '#0B6B3A', '#F2D35A'
out = []
P = out.append

def rect(x, y, w, h, f, rx=0, extra=''): P(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{f}" {extra}/>')
def poly(pts, f): P('<polygon points="%s" fill="%s"/>' % (' '.join(f'{a:.1f},{b:.1f}' for a, b in pts), f))
def line(x1, y1, x2, y2, c, w, extra=''): P(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{c}" stroke-width="{w}" stroke-linecap="round" {extra}/>')
def circ(x, y, r, f, extra=''): P(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{f}" {extra}/>')

def treeline(y, amp, rmin, rmax, colour, seed):
    rnd = random.Random(seed)
    d, x = f'M{XL:.0f} {y} ', XL
    while x < XR:
        r = rnd.uniform(rmin, rmax)
        d += f'A{r:.0f} {r * 0.75:.0f} 0 0 1 {x + r * 1.5:.0f} {y - rnd.uniform(-amp, amp):.0f} '
        x += r * 1.5
    P(f'<path d="{d} V{H} H{XL:.0f}Z" fill="{colour}"/>')

def palm(bx, by, cx, cy, s, colour):
    # Curved trunk, then fronds radiating like a star; each frond is a rib with spiky leaflets angled forward.
    mx, my = (bx + cx) / 2 + 30 * s, (by + cy) / 2
    P(f'<path d="M{bx} {by} Q{mx:.0f} {my:.0f} {cx} {cy}" stroke="{colour}" stroke-width="{9 * s:.1f}" fill="none" stroke-linecap="round"/>')
    for ang in range(-200, 25, 20):
        a = math.radians(ang + random.uniform(-7, 7))
        length = random.uniform(115, 150) * s
        droop = length * 0.35 * abs(math.cos(a))
        ex, ey = cx + math.cos(a) * length, cy + math.sin(a) * length * 0.8 + droop
        qx, qy = cx + math.cos(a) * length * 0.6, cy + math.sin(a) * length * 0.6
        P(f'<path d="M{cx} {cy} Q{qx:.0f} {qy:.0f} {ex:.0f} {ey:.0f}" stroke="{colour}" stroke-width="{3 * s:.1f}" fill="none" stroke-linecap="round"/>')
        for i in range(2, 13):
            t = i / 13
            px = (1 - t) ** 2 * cx + 2 * (1 - t) * t * qx + t * t * ex
            py = (1 - t) ** 2 * cy + 2 * (1 - t) * t * qy + t * t * ey
            dx = 2 * (1 - t) * (qx - cx) + 2 * t * (ex - qx); dy = 2 * (1 - t) * (qy - cy) + 2 * t * (ey - qy)
            d = math.atan2(dy, dx)
            leaf = (1 - t * 0.55) * 30 * s
            for side in (-1, 1):
                la = d + side * 0.75 + 0.25
                line(px, py, px + math.cos(la) * leaf, py + math.sin(la) * leaf, colour, 1.8 * s)

def lamp(x, top, bottom, colour, s=1):
    line(x, bottom, x, top, colour, 5 * s)
    line(x - 26 * s, top + 6 * s, x + 26 * s, top + 6 * s, colour, 5 * s)
    for k in (-20, -10, 0, 10, 20):
        rect(x + k * s - 3 * s, top - 4 * s, 6 * s, 10 * s, colour, 1)

def lattice(x, top, bottom, colour):
    w = 30
    line(x - w, bottom, x - 4, top, colour, 3); line(x + w, bottom, x + 4, top, colour, 3)
    y = bottom
    while y > top + 24:
        f = (y - top) / (bottom - top); a = w * f + 4
        line(x - a, y, x + a, y - 26, colour, 1.6); line(x + a, y, x - a, y - 26, colour, 1.6); y -= 26
    line(x, top, x, top - 40, colour, 2.5)
    circ(x - 10, top + 40, 4, colour)

def small_truck(x, y, s, body, cab, tarp):
    P(f'<g transform="translate({x:.1f} {y:.1f}) scale({s:.2f})">')
    P(f'<path d="M-150 -62 Q-150 -98 -120 -96 Q-95 -104 -70 -94 Q-45 -102 -22 -92 V-62Z" fill="{tarp}"/>')
    rect(-152, -66, 132, 50, body, 3)
    P(f'<path d="M-16 -16 V-80 H18 Q28 -80 32 -66 L38 -38 V-16Z" fill="{cab}"/>')
    rect(0, -74, 24, 22, G[0], 2)
    for wx in (-128, -96, 14):
        circ(wx, -8, 12, G[7]); circ(wx, -8, 4, G[2])
    P('</g>')

def big_truck(x, s, tarp, rope):
    # Facing right, wheels on the road at y=1010.
    P(f'<g transform="translate({x:.1f} 1010) scale({s:.2f})">')
    # Load under a tarp, lumpy on top, roped down.
    P(f'<path d="M-300 -110 Q-305 -170 -270 -172 Q-245 -192 -210 -176 Q-180 -196 -150 -178 Q-120 -190 -96 -168 Q-80 -150 -84 -110Z" fill="{tarp}"/>')
    for k in range(6):
        xx = -290 + k * 40
        line(xx, -176 + (k % 2) * 8, xx + 10, -40, rope, 1.6)
    line(-300, -140, -84, -140, rope, 1.4)
    # Body.
    rect(-306, -118, 228, 84, G[6], 3)
    for k in range(1, 8): line(-306 + k * 28, -112, -306 + k * 28, -40, G[5], 2.4)
    rect(-312, -36, 252, 12, G[7])
    # Cab.
    P(f'<path d="M-74 -26 V-150 Q-74 -160 -64 -160 H6 Q22 -160 28 -142 L40 -76 V-26Z" fill="{G[6]}"/>')
    rect(-80, -162, 92, 10, G[7], 2)
    P(f'<path d="M-40 -144 H2 Q12 -144 16 -132 L24 -100 H-40Z" fill="{G[0]}"/>')
    rect(-66, -144, 20, 44, G[0], 2)
    line(-74, -74, 40, -74, G[7], 2)
    rect(30, -50, 16, 20, G[7], 2)
    circ(34, -66, 5.5, LAMP)
    line(46, -150, 56, -140, G[7], 3); rect(52, -142, 8, 22, G[7], 2)
    for wx in (-268, -220, -16):
        circ(wx, -14, 26, G[7]); circ(wx, -14, 10, G[4]); circ(wx, -14, 4, G[7])
    P('</g>')

P(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration of a land port: a border gate flying the Bangladesh flag, palm trees, a warehouse and loaded trucks">')
P('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DDEDE6"/><stop offset="0.65" stop-color="#EEF1DD"/></linearGradient>'
  '<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs>')
rect(0, 0, W, H, 'url(#sky)')
# Thin streaks of cloud.
for (x, y, w) in [(540, 462, 380), (1000, 518, 220)]:
    rect(x, y, w, 7, '#FFFFFF', 4, 'opacity="0.7"')
P(f'<g transform="translate(960 1080) scale({SCALE}) translate(-960 -1080)">')
# Sun with a soft halo.
circ(860, 650, 470, SUN_HALO, 'opacity="0.6"')
circ(860, 650, 410, SUN)
# Far layer: hazy trees, small palms, lamps, the tower.
treeline(720, 18, 30, 60, G[0], 1)
for (bx, cx, cy, s) in [(240, 232, 505, 0.45), (275, 268, 520, 0.42), (455, 450, 560, 0.5)]:
    palm(bx, 760, cx, cy, s, G[1])
lamp(195, 438, 700, G[2], 0.8)
lattice(1318, 350, 800, G[2])  # its foot stands behind the nearer tree line, never above it
lamp(1245, 350, 780, G[2])
lamp(370, 410, 760, G[3])
treeline(790, 14, 26, 50, G[1], 2)
# Warehouse on the left, seen from its front corner: a narrow gable end facing us and a long side running back to
# the right, getting slightly lower with distance. Gable 220 wide with a 70 rise; side 390 long.
poly([(120, 620), (520, 634), (625, 706), (230, 690)], G[3])           # roof plane, ridge to eave
poly([(230, 690), (625, 706), (625, 836), (230, 840)], G[5])           # long side wall, in shade
poly([(230, 690), (625, 706), (625, 712), (230, 698)], G[6])           # eave shadow
for k in range(7):                                                    # high windows, smaller with distance
    wx = 256 + k * 52; wy = 714 + k * 2.2
    rect(wx, wy, 30 - k * 1.2, 11 - k * 0.5, G[3], 1.5)
for k in range(1, 4): line(230 + k * 98, 700 + k * 4, 230 + k * 98, 838, G[6], 2)  # wall bays
poly([(10, 690), (120, 620), (230, 690), (230, 840), (10, 840)], G[4]) # gable end, in light
poly([(-4, 692), (120, 610), (244, 692), (244, 704), (120, 624), (-4, 704)], G[2])  # roof trim over the gable
for k in range(3): line(106, 652 + k * 7, 134, 652 + k * 7, G[2], 2.4) # vent
rect(42, 744, 156, 9, G[2], 2)                                         # door canopy
rect(52, 753, 136, 87, G[6])                                           # loading door
for k in range(1, 8): line(52, 753 + k * 11, 188, 753 + k * 11, G[5], 1.6)
for (x, s) in [(210, 0.55), (350, 0.55), (490, 0.55), (620, 0.5)]:
    small_truck(x, 860, s, G[2], G[3], G[1])
# The border gate with the flag.
gx = 860
line(gx, 492, gx, 372, G[7], 4); circ(gx, 370, 5, G[7])
P(f'<path d="M{gx} 378 Q{gx + 46} 366 {gx + 92} 380 L{gx + 92} 432 Q{gx + 46} 420 {gx} 432Z" fill="{FLAG_GREEN}"/>')
circ(gx + 42, 406, 18, FLAG_RED)
rect(gx - 86, 490, 172, 8, G[5])
rect(gx - 80, 497, 160, 18, G[5])
rect(gx - 140, 514, 280, 18, G[4])
rect(gx - 250, 532, 500, 18, G[5])
rect(gx - 200, 550, 400, 85, G[4])
for k in range(-5, 6): rect(gx + k * 32 - 9, 560, 18, 7, G[2], 2)
rect(gx - 200, 628, 400, 10, G[5])
P(f'<path d="M{gx - 140} 638 Q{gx} 568 {gx + 140} 638Z" fill="{G[1]}"/>')
for px in (gx - 200, gx + 140):
    rect(px, 635, 60, 225, G[4])
    rect(px + 18, 652, 24, 180, G[3], 3)
    rect(px - 6, 830, 72, 30, G[5])
# Guard booth.
rect(1090, 790, 70, 70, G[4]); rect(1082, 780, 86, 12, G[5]); rect(1102, 808, 44, 24, G[2])
# Nearer palms either side of the gate.
palm(560, 860, 545, 520, 0.85, G[3])
palm(1185, 870, 1170, 545, 0.85, G[3])
palm(95, 900, 80, 450, 1.15, G[5])
palm(-150, 900, -175, 420, 1.1, G[5])
palm(2100, 900, 2060, 470, 1.0, G[4])
palm(1905, 880, 1860, 300, 1.25, G[5])
palm(1880, 900, 1830, 540, 0.8, G[4])
palm(1600, 880, 1590, 640, 0.6, G[3])
# Ground, road and foreground trucks.
treeline(845, 10, 20, 40, G[2], 3)
rect(XL, 860, XR - XL, 220, G[3])
rect(XL, 955, XR - XL, 70, G[4])
tarps = [(G[5], G[2]), (G[3], G[1]), (G[7], G[4]), (G[4], G[1]), ('#DCE3B0', G[3]), (G[5], G[2])]
for i, x in enumerate([-360, 100, 560, 1020, 1480, 1940, 2400]):  # ~90 px of road between trucks
    tarp, rope = tarps[i % len(tarps)]
    big_truck(x, 1.0, tarp, rope)
rect(XL, 1030, XR - XL, 50, G[7])
rnd = random.Random(5)
for x in range(int(XL), int(XR), 7):
    line(x, 1032, x + rnd.uniform(-4, 4), 1032 - rnd.uniform(6, 22), G[6], 2)
P('</g>')
# Paper grain over everything, very light.
rect(0, 0, W, H, '#FFFFFF', 0, 'filter="url(#grain)" opacity="0.12" style="mix-blend-mode:multiply"')
P('</svg>')
open(sys.argv[1], 'w').write(''.join(out))
print(len(''.join(out)))
