"""Original Cairo heat sets for the «ماذا لو» Cairo +5 film.

Hand-drawn vector scenery on Maven's 1080x1920 stage. Nothing is copied from
another show: every shape below is built here from primitives. Colours are
painted for daylight and the engine's mood grade does the light.
"""
from __future__ import annotations
import math
import random
import skia
from engine.paint import fill, stroke, lin_grad, path_poly, path_smooth, rrect, ellipse, C
from engine.scene import Layer

SAND = '#d9b98d'
SAND_D = '#b9906a'
WALL = '#e0c49b'
WALL_D = '#bf9a72'
TEAL = '#7fb3b3'
NILE = '#4f8f9c'
NILE_D = '#2f6472'
ROAD = '#8a8276'
ROAD_D = '#6d675d'
INKC = '#3a2f3c'
SUN = '#f7c987'
GOLD = '#f0b56a'
GREEN = '#7f9a5c'
GREEN_D = '#5c7444'
GREY = '#9a968c'


# ---------------------------------------------------------------- primitives
def rect(cv, x, y, w, h, c, a=1):
    cv.drawRect(skia.Rect.MakeXYWH(x, y, w, h), fill(c, a))


def poly(cv, pts, c, outline=None, w=3):
    cv.drawPath(path_poly(pts), fill(c))
    if outline:
        cv.drawPath(path_poly(pts), stroke(outline, w))


def line(cv, x, y, x2, y2, c, w=3, a=1):
    cv.drawLine(x, y, x2, y2, stroke(c, w, a))


def oval(cv, x, y, rx, ry, c, a=1):
    cv.drawPath(ellipse(x, y, rx, ry), fill(c, a))


def rounded(cv, x, y, w, h, r, c, edge=None, ew=3):
    p = rrect(x, y, w, h, r)
    cv.drawPath(p, fill(c))
    if edge:
        cv.drawPath(p, stroke(edge, ew))


def grad(cv, x, y, w, h, c1, c2):
    cv.drawRect(skia.Rect.MakeXYWH(x, y, w, h), fill(c1, shader=lin_grad((x, y), (x, y + h), [c1, c2])))


def smooth(cv, pts, c, w=3, a=1, close=False, tension=.7):
    cv.drawPath(path_smooth(pts, close, tension), stroke(c, w, a))


def haze_sky(cv, mood):
    """Dusty Cairo sky: pale at the horizon, warmer overhead."""
    night = mood == 'night'
    dusk = mood in ('sunset', 'dawn', 'golden')
    top = '#2b2a4a' if night else ('#b48a7e' if dusk else '#a8bfc4')
    bot = '#4a4460' if night else ('#f2c08a' if dusk else '#ecdfc6')
    grad(cv, -600, -800, 2300, 3400, top, bot)
    if not night:
        oval(cv, 790, 360, 150, 150, SUN, .55 if dusk else .35)
        oval(cv, 790, 360, 92, 92, '#fde6bd', .5)
    else:
        oval(cv, 800, 340, 96, 96, '#e8e6d8', .5)
        r = random.Random(11)
        for _ in range(70):
            oval(cv, r.randrange(-300, 1400), r.randrange(-400, 700), r.uniform(1, 2.6), r.uniform(1, 2.6), '#ffffff', .5)
    r = random.Random(7)
    for _ in range(9):
        x, y = r.randrange(-400, 1300), r.randrange(-200, 700)
        w = r.randrange(160, 420)
        oval(cv, x, y, w, w * .22, '#ffffff', .10 if night else .22)
        oval(cv, x + w * .2, y - w * .1, w * .6, w * .18, '#ffffff', .10 if night else .2)


def minaret(cv, x, base, h=520, s=1.0, col='#c9a97c'):
    """Slender mosque minaret: shaft, balcony, dome cap, finial."""
    w = 30 * s
    rect(cv, x - w / 2, base - h, w, h, col)
    rect(cv, x - w / 2 - 5 * s, base - h * .55, w + 10 * s, 12 * s, '#b3916a')
    rect(cv, x - w * .72, base - h * .78, w * 1.44, 14 * s, '#b3916a')
    oval(cv, x, base - h, w * .62, w * .5, '#b3916a')
    poly(cv, [(x, base - h - 34 * s), (x + 8 * s, base - h - 6 * s), (x - 8 * s, base - h - 6 * s)], GOLD)
    line(cv, x, base - h - 60 * s, x, base - h - 34 * s, '#8a7350', 4 * s)


def dome(cv, x, base, w, col='#c9a97c'):
    oval(cv, x, base, w, w * .78, col)
    rect(cv, x - w, base, w * 2, 26, col)
    line(cv, x, base - w * .9, x, base - w * 1.25, GOLD, 6)
    oval(cv, x, base - w * 1.28, 10, 10, GOLD)


def block(cv, x, base, w, h, col=WALL, seed=0, balconies=True, ac=True, lit=False, laundry=True, shade_side=True):
    """A Cairo apartment block: flat roof, balconies, AC boxes, laundry, shutters."""
    r = random.Random(seed)
    rect(cv, x - w / 2, base - h, w, h, col)
    if shade_side:
        rect(cv, x + w * .28, base - h, w * .22, h, '#00000022')
    rect(cv, x - w / 2 - 4, base - h - 12, w + 8, 14, WALL_D)          # parapet
    floors = max(2, int(h / 96))
    for f in range(floors):
        y = base - h + 40 + f * (h - 60) / floors
        # windows / shutters
        for k in range(max(2, int(w / 62))):
            wx = x - w / 2 + 16 + k * (w - 26) / max(2, int(w / 62))
            lit_win = lit and r.random() < .5
            rect(cv, wx, y, 30, 34, '#f6d79b' if lit_win else '#4d4657')
            rect(cv, wx - 3, y - 4, 36, 5, WALL_D)
        if balconies and f % 2 == 0:
            bx = x - w * .34
            rect(cv, bx, y + 26, w * .5, 8, WALL_D)
            for k in range(int(w * .5 / 14)):
                line(cv, bx + 6 + k * 14, y + 34, bx + 6 + k * 14, y + 58, WALL_D, 2)
            rect(cv, bx, y + 56, w * .5, 6, WALL_D)
            if laundry:
                for k in range(3):
                    cx = bx + 14 + k * 34
                    rect(cv, cx, y + 36, 20, 26, r.choice(['#d8dfe4', '#c9b7d6', '#dfd0a8', '#a9c4c0']))
        if ac and f % 2 == 1 and r.random() < .75:
            rounded(cv, x + w * .16, y + 44, 46, 30, 5, '#cfc7b8', '#8d8677')


def palm(cv, x, y, s=1.0, col='#5f7a4a'):
    line(cv, x, y, x - 14 * s, y - 300 * s, '#7a5a3c', 22 * s)
    for k in range(8):
        a = -math.pi + k * math.pi / 7
        ex = x - 14 * s + math.cos(a) * 175 * s
        ey = y - 300 * s + math.sin(a) * 90 * s
        p = path_smooth([(x - 14 * s, y - 300 * s), ((x + ex) / 2, min(y - 350 * s, ey - 18 * s)), (ex, ey)], False, .85)
        cv.drawPath(p, stroke(col, 12 * s))


def car(cv, x, y, s=1.0, c='#c9c2b0', taxi=False, dusty=0.0):
    cv.save()
    cv.translate(x, y)
    cv.scale(s, s)
    oval(cv, 0, 14, 150, 24, '#00000033')
    rounded(cv, -150, -88, 300, 96, 20, c, INKC)
    poly(cv, [(-100, -89), (-56, -150), (54, -150), (106, -89)], '#6f7d8a', INKC)
    poly(cv, [(-96, -91), (-54, -145), (-4, -145), (-4, -91)], '#a9c8d4')
    poly(cv, [(4, -91), (4, -145), (50, -145), (94, -91)], '#93b4c1')
    for xx in (-92, 92):
        oval(cv, xx, 6, 30, 31, INKC)
        oval(cv, xx, 6, 14, 14, '#b9b4a6')
    rounded(cv, -148, -56, 26, 26, 4, '#f6dfae')
    rounded(cv, 118, -56, 26, 26, 4, '#f6dfae')
    if taxi:
        rounded(cv, -34, -186, 70, 34, 8, '#f2c65c', INKC)
    if dusty:
        rect(cv, -150, -88, 300, 96, '#cbbfa9', .35 * dusty)
    cv.restore()


def microbus(cv, x, y, s=1.0, c='#dcd6c6'):
    cv.save()
    cv.translate(x, y)
    cv.scale(s, s)
    oval(cv, 0, 16, 165, 22, '#00000033')
    rounded(cv, -170, -120, 340, 128, 18, c, INKC)
    for k in range(3):
        rect(cv, -140 + k * 92, -108, 66, 46, '#8fb3c0')
    rect(cv, -170, -66, 340, 8, '#b6ab95')
    for xx in (-104, 104):
        oval(cv, xx, 8, 27, 27, INKC)
        oval(cv, xx, 8, 12, 12, '#b9b4a6')
    cv.restore()


def street_ground(cv, road=True, tint=ROAD):
    grad(cv, -600, 1100, 2300, 1600, tint, ROAD_D)
    if road:
        poly(cv, [(300, 1120), (780, 1120), (1650, 2600), (-560, 2600)], '#9a9184')
        poly(cv, [(268, 1120), (302, 1120), (-560, 2600), (-640, 2600)], '#d8cdb6')
        poly(cv, [(778, 1120), (820, 1120), (1700, 2600), (1650, 2600)], '#d8cdb6')
        for i in range(9):
            y = 1160 + i * i * 20
            w = 5 + i * 4
            l = 14 + i * 15
            poly(cv, [(540 - w / 2, y), (540 + w / 2, y), (540 + w, y + l), (540 - w, y + l)], '#efe6cf')
        # heat cracks in the asphalt
        r = random.Random(31)
        for _ in range(14):
            x = r.randrange(-400, 1400)
            y = r.randrange(1400, 2400)
            smooth(cv, [(x, y), (x + 40, y + 22), (x + 70, y + 12)], '#7d7568', 2, .5)
    else:
        for i in range(12):
            oval(cv, (i * 197) % 1400 - 100, 1260 + i * 82, 190, 30, '#e8dfc9', .8)


def skyline(cv, mood, seed=41, dense=True):
    r = random.Random(seed)
    base = 1180
    for x in range(-500, 1620, 96 if dense else 150):
        w = r.randrange(70, 140)
        h = r.randrange(180, 620)
        block(cv, x, base + r.randrange(-20, 20), w, h, r.choice([WALL, '#d3b48d', '#cdb193', '#c8a982']),
              seed=r.randrange(9999), balconies=False, ac=False, laundry=False, shade_side=False)
    minaret(cv, 250, base - 10, 560, .95)
    minaret(cv, 880, base - 30, 470, .8)
    dome(cv, 620, base - 40, 90)
    for _ in range(40):
        x, y = r.randrange(-400, 1500), r.randrange(700, 1150)
        rect(cv, x, y, 10, 6, '#f6d79b', .5)


def foreground_wall(cv, side='left'):
    if side == 'left':
        rounded(cv, -420, 1500, 520, 800, 30, '#6d5a54')
        rect(cv, -420, 1500, 520, 26, '#8b7166')
    else:
        rounded(cv, 960, 1460, 560, 840, 30, '#6d5a54')
        rect(cv, 960, 1460, 560, 26, '#8b7166')


# ---------------------------------------------------------------- kinds
def k_window(cv, mood):
    """Apartment interior, window onto a blazing Cairo skyline."""
    grad(cv, -600, -800, 2300, 2600, '#6b564f', '#c8a184')            # back wall
    rect(cv, -600, 1240, 2300, 1400, '#8a6f5f')                       # floor
    for x in range(-600, 1700, 120):                                  # floorboards
        line(cv, x, 1240, x - 40, 2600, '#7a6152', 3, .6)
    rounded(cv, 90, 210, 900, 1010, 30, '#4a3c40', INKC, 5)           # window frame
    cv.save()
    cv.clipRect(skia.Rect.MakeXYWH(120, 240, 840, 950))
    grad(cv, 120, 240, 840, 950, '#f8cb90', '#e8d9b8')
    oval(cv, 700, 440, 132, 132, '#ffeec8', .9)
    r = random.Random(5)
    for x in range(110, 990, 88):
        block(cv, x, 1190, r.randrange(58, 92), r.randrange(240, 640), r.choice([WALL, '#cfae86', '#c3a07a']),
              seed=x, balconies=False, ac=False, laundry=False, shade_side=False)
    minaret(cv, 330, 1180, 430, .7)
    cv.restore()
    line(cv, 540, 240, 540, 1190, '#4a3c40', 22)                      # mullion
    line(cv, 120, 680, 960, 680, '#4a3c40', 16)
    rect(cv, 60, 1200, 960, 34, '#b28c6d')                            # sill
    cv.drawPath(path_smooth([(60, 210), (150, 210), (120, 1200), (40, 1200)], True, .2), fill('#c8a98c', .9))
    cv.drawPath(path_smooth([(960, 210), (1050, 210), (1070, 1200), (990, 1200)], True, .2), fill('#c8a98c', .9))
    rounded(cv, 700, 1140, 92, 64, 10, '#3b3a45', '#20202a')          # phone on the sill
    rect(cv, 706, 1148, 80, 42, '#9fd0d8', .9)
    # wall furniture: calendar, framed photo, ceiling fan
    rect(cv, 60, 300, 150, 190, '#efe6d2')
    cv.drawRect(skia.Rect.MakeXYWH(60, 300, 150, 190), stroke('#8a7358', 3))
    rect(cv, 60, 300, 150, 40, '#b9563f')
    for k in range(4):
        line(cv, 74, 360 + k * 32, 196, 360 + k * 32, '#a89a80', 3)
    rounded(cv, 860, 330, 170, 130, 8, '#a0703a', '#6d4c28')
    rect(cv, 872, 342, 146, 106, '#cdd8d2')
    oval(cv, 945, 380, 26, 26, '#8fa8a0')
    line(cv, 540, -40, 540, 120, '#6d5a52', 10)                       # fan rod
    oval(cv, 540, 140, 150, 26, '#8d8377')
    for k in range(3):
        a = k * 2.1
        line(cv, 540, 140, 540 + math.cos(a) * 130, 140 + math.sin(a) * 60, '#a49a8c', 14)
    # sofa + table + rug in the lower half
    rounded(cv, 90, 1360, 900, 240, 26, '#8d6a58', '#5d463a')
    rounded(cv, 130, 1400, 820, 150, 20, '#a37f68', '#5d463a')
    for k in range(3):
        rounded(cv, 190 + k * 270, 1400, 210, 96, 14, '#c0a58c')
    rounded(cv, 300, 1620, 520, 60, 14, '#6d4f3f', '#463229')
    rect(cv, 330, 1680, 26, 110, '#5b4133')
    rect(cv, 766, 1680, 26, 110, '#5b4133')
    oval(cv, 540, 1800, 470, 90, '#a8765f', .55)

def k_street(cv, mood, traffic=False):
    street_ground(cv, True)
    skyline(cv, mood, 41)
    # kiosk and palms on the near pavement
    palm(cv, 900, 1420, .62)
    palm(cv, 150, 1380, .5)
    rounded(cv, 60, 1260, 170, 130, 10, '#9aa89a', '#5f6a60')
    rect(cv, 70, 1272, 150, 40, '#cfe0d8', .8)
    for k in range(4):
        rect(cv, 76 + k * 36, 1322, 28, 54, '#e2c98d')
    if traffic:
        car(cv, 300, 1700, .95, '#c8b9a0', dusty=.6)
        car(cv, 760, 1560, .62, '#b7c3c8')
        microbus(cv, 520, 1900, .9)
    else:
        car(cv, 720, 1620, .7, '#c9c2b0')
        car(cv, 220, 1820, 1.0, '#a9b6bd')
    line(cv, 60, 1200, 60, 1000, '#5d6a5f', 9)
    oval(cv, 60, 1000, 34, 16, GOLD, .8)


def k_asphalt(cv, mood):
    """Low, wide view: cracked asphalt, kerb, a shoe, shimmering air."""
    grad(cv, -600, -800, 2300, 1900, '#e8d3ae', '#f2dcb4')
    grad(cv, -600, 900, 2300, 1500, '#8d857a', '#6a635a')
    rect(cv, -600, 860, 2300, 60, '#d9cdb4')                          # kerb
    rect(cv, -600, 900, 2300, 14, '#b8ab90')
    r = random.Random(23)
    for _ in range(40):                                               # cracks
        x, y = r.randrange(-500, 1500), r.randrange(960, 2300)
        smooth(cv, [(x, y), (x + r.randrange(30, 90), y + r.randrange(-20, 40)),
                    (x + r.randrange(90, 180), y + r.randrange(-30, 60))], '#5e5851', r.uniform(2, 4), .7)
    oval(cv, 720, 1560, 120, 34, '#5b5550')                            # manhole
    oval(cv, 720, 1560, 96, 24, '#736c64')
    for k in range(6):
        line(cv, 640 + k * 28, 1548, 640 + k * 28, 1576, '#4f4a45', 3)
    car(cv, 240, 1150, .8, '#c2b6a2', dusty=.4)
    # a shoe in the near foreground
    rounded(cv, 760, 1980, 190, 90, 40, '#4d4450', INKC)
    rounded(cv, 900, 2010, 120, 60, 26, '#5d5460', INKC)


def k_hospital(cv, mood):
    grad(cv, -600, -800, 2300, 3400, '#5d6f72', '#c8d6cf')
    rect(cv, -600, 1300, 2300, 1300, '#8a9a94')
    for k in range(6):
        rect(cv, -600 + k * 320, 1300, 4, 1300, '#75857f')
    rounded(cv, 700, 300, 420, 420, 16, '#3f4a4c', INKC, 4)            # window
    cv.save()
    cv.clipRect(skia.Rect.MakeXYWH(716, 316, 388, 388))
    grad(cv, 716, 316, 388, 388, '#f4d39a', '#cfe0d8')
    oval(cv, 950, 430, 70, 70, '#ffe9c0', .8)
    for k in range(7):
        rect(cv, 716, 316 + k * 56, 388, 22, '#5d6f72', .5)            # blinds
    cv.restore()
    for k in range(2):                                                 # beds
        x = 210 + k * 430
        rounded(cv, x, 1420, 300, 40, 10, '#cfd8d4', '#8a9a94')
        rect(cv, x + 10, 1460, 12, 120, '#7f8d88')
        rect(cv, x + 278, 1460, 12, 120, '#7f8d88')
        rounded(cv, x + 30, 1370, 240, 56, 18, '#e8eee9')
        rounded(cv, x + 200, 1352, 80, 40, 12, '#dfe6e1')
    line(cv, 620, 1180, 620, 1500, '#8a9a94', 7)                        # IV stand
    line(cv, 620, 1180, 680, 1180, '#8a9a94', 7)
    rounded(cv, 676, 1160, 34, 44, 8, '#cfe0d8', '#8a9a94')
    oval(cv, 540, 700, 120, 22, '#8a9a94', .5)                          # fan
    line(cv, 540, 300, 540, 690, '#6d7b76', 6)
    line(cv, 460, 700, 620, 700, '#6d7b76', 5)
    line(cv, 500, 660, 580, 740, '#6d7b76', 5)


def k_grid(cv, mood):
    haze_sky(cv, mood)
    for x, y, s in ((160, 1330, .95), (860, 1280, .72), (520, 1180, .48)):
        for dx in (-86, 86):
            line(cv, x + dx * s, y, x, y - 600 * s, '#4a4a58', 12 * s)
        for h in (120, 240, 360, 480):
            w = (1 - h / 660) * 100 * s
            line(cv, x - w, y - h * s, x + w, y - h * s, '#4a4a58', 9 * s)
        line(cv, x - 170 * s, y - 430 * s, x + 170 * s, y - 430 * s, '#4a4a58', 11 * s)
        line(cv, x - 150 * s, y - 530 * s, x + 150 * s, y - 530 * s, '#4a4a58', 11 * s)
    for yy in (800, 880, 950):
        smooth(cv, [(-600, yy), (160, yy + 70), (520, yy + 120), (860, yy + 40), (1600, yy)], '#3f3f4c', 4, .8)
    grad(cv, -600, 1250, 2300, 1400, '#c8b391', '#9a8a70')
    # substation: transformers, insulators
    for x in (250, 760):
        rounded(cv, x, 1120, 240, 240, 16, '#7c8a8a', INKC, 4)
        for k in range(4):
            rect(cv, x + 20 + k * 52, 1060, 26, 66, '#c8d2cc')
            oval(cv, x + 33 + k * 52, 1052, 16, 12, '#b7c4bd')
        rect(cv, x + 20, 1210, 200, 12, '#5e6a6a')
    for x in (330, 900):
        line(cv, x, 1360, x, 1290, '#5e6a6a', 8)


def k_nile(cv, mood):
    haze_sky(cv, mood)
    skyline(cv, mood, 53, dense=False)
    # far bank
    rect(cv, -600, 1140, 2300, 60, '#c0a887')
    grad(cv, -600, 1190, 2300, 900, NILE, NILE_D)                      # water
    r = random.Random(9)
    for _ in range(46):
        x, y = r.randrange(-500, 1500), r.randrange(1220, 1900)
        w = r.randrange(50, 180)
        line(cv, x, y, x + w, y, '#a9d3d8', r.uniform(2, 5), .55)
    # felucca
    cv.save()
    cv.translate(720, 1500)
    poly(cv, [(-190, 0), (190, 0), (130, 74), (-140, 74)], '#b98a5e', INKC, 4)
    line(cv, 0, 0, 0, -420, '#7a5a3c', 10)
    poly(cv, [(10, -400), (250, -120), (14, -90)], '#f2e6cf', INKC, 4)
    cv.restore()
    # corniche in the foreground
    rect(cv, -600, 1860, 2300, 600, '#b9ab92')
    for x in range(-560, 1600, 190):
        line(cv, x, 1860, x, 1780, '#7d7466', 8)
    line(cv, -600, 1780, 1600, 1780, '#8d8474', 12)
    line(cv, -600, 1690, 1600, 1690, '#8d8474', 10)
    palm(cv, 200, 1900, .8)
    palm(cv, 980, 1930, .7)


def k_farm(cv, mood):
    haze_sky(cv, mood)
    grad(cv, -600, 1000, 2300, 1000, '#d8c79c', '#c0a877')
    palm(cv, 940, 1180, .7)
    palm(cv, 160, 1140, .55)
    # cracked dry field with wilting rows
    grad(cv, -600, 1400, 2300, 1200, '#c9ab7c', '#a98a5f')
    for k in range(9):
        y = 1440 + k * 90
        smooth(cv, [(-600, y), (200, y - 30), (900, y + 20), (1600, y - 10)], '#b08d63', 5, .6)
    r = random.Random(17)
    for _ in range(30):
        x, y = r.randrange(-500, 1500), r.randrange(1450, 2300)
        smooth(cv, [(x, y), (x + 40, y + 20), (x + 90, y + 6)], '#8f7148', 3, .6)
    for k in range(7):                                                 # wilted stalks
        x = 120 + k * 150
        line(cv, x, 1700, x - 6, 1600, GREEN_D, 7)
        line(cv, x - 6, 1600, x - 40, 1570, GREEN_D, 5)
        line(cv, x - 6, 1600, x + 26, 1572, GREEN_D, 5)
    rect(cv, -600, 2080, 2300, 200, '#8f7550')                          # irrigation channel
    rect(cv, -600, 2060, 2300, 26, '#a58a63')


def k_rooftop(cv, mood):
    haze_sky(cv, mood)
    skyline(cv, mood, 61, dense=True)
    rect(cv, -600, 1300, 2300, 1200, '#b6a68c')                        # roof deck
    rect(cv, -600, 1300, 2300, 40, '#8e8069')
    for x in range(-560, 1600, 240):                                   # parapet blocks
        rounded(cv, x, 1240, 150, 70, 6, '#c2b096', '#8e8069')
    for x in (250, 700):                                               # water tanks
        rounded(cv, x, 1060, 160, 130, 26, '#9aa6a2', '#5f6a66')
        line(cv, x + 20, 1060, x + 20, 990, '#6d7874', 8)
        line(cv, x + 140, 1060, x + 140, 990, '#6d7874', 8)
        rect(cv, x + 10, 990, 140, 12, '#7d8884')
    rounded(cv, 940, 1180, 90, 70, 8, '#c9c2b0', '#6d7874')             # satellite dish
    oval(cv, 985, 1160, 62, 40, '#e2ddd0')
    line(cv, 985, 1200, 985, 1250, '#6d7874', 7)
    line(cv, 120, 1120, 640, 1080, '#6d5a52', 4)                        # laundry line
    for k in range(4):
        cx = 200 + k * 110
        rect(cv, cx, 1090 + k * 3, 46, 60, ['#dfe4e2', '#c9b7d6', '#dfd0a8', '#a9c4c0'][k])
    rounded(cv, 700, 1310, 300, 130, 12, '#8f7f6c', '#5f5548')          # stair hut


def k_empty(cv, mood):
    street_ground(cv, True, '#8d857a')
    skyline(cv, mood, 77)
    # shuttered shops along the near side
    for k in range(4):
        x = -400 + k * 420
        rounded(cv, x, 1180, 380, 260, 8, '#a89681', '#6f6252')
        for j in range(9):
            rect(cv, x + 12, 1190 + j * 28, 356, 12, '#8a7b68')
    car(cv, 520, 1780, 1.05, '#b3a894', dusty=1.0)
    r = random.Random(29)
    for _ in range(24):                                                 # litter
        x, y = r.randrange(-400, 1400), r.randrange(1500, 2300)
        oval(cv, x, y, r.uniform(6, 16), r.uniform(4, 9), '#cfc4ad', .8)
    for x in (140, 940):                                                # dead palms
        line(cv, x, 1560, x - 8, 1300, '#8a7458', 16)
        for k in range(5):
            a = -math.pi + k * math.pi / 4
            smooth(cv, [(x - 8, 1300), (x - 8 + math.cos(a) * 70, 1290 + math.sin(a) * 40)], '#9c8259', 6, .8)


def k_wide(cv, mood):
    haze_sky(cv, mood)
    skyline(cv, mood, 89, dense=True)
    dome(cv, 480, 900, 120, '#c4a077')
    minaret(cv, 700, 880, 620, 1.05)
    grad(cv, -600, 1150, 2300, 1200, '#cbb693', '#8f7d63')
    for k in range(3):                                                  # river band at the horizon
        rect(cv, -600, 1150 + k * 22, 2300, 12, '#9dbdc0', .5)
    for x in (120, 980):
        palm(cv, x, 1500, .6)


def k_room_dark(cv, mood):
    grad(cv, -600, -800, 2300, 2600, '#3b3242', '#6a5250')
    rect(cv, -600, 1250, 2300, 1400, '#4a3c42')
    for x in range(-600, 1700, 120):
        line(cv, x, 1250, x - 40, 2600, '#413440', 3, .6)
    rounded(cv, 640, 250, 470, 500, 14, '#2e2a36', INKC, 4)           # window, hot outside
    cv.save()
    cv.clipRect(skia.Rect.MakeXYWH(656, 266, 438, 468))
    grad(cv, 656, 266, 438, 468, '#f0b374', '#d9a06a')
    for x in range(656, 1120, 78):
        block(cv, x, 760, 60, 300, '#b98a63', seed=x, balconies=False, ac=False, laundry=False, shade_side=False)
    cv.restore()
    line(cv, 875, 266, 875, 740, '#2e2a36', 16)
    rounded(cv, 60, 1300, 780, 200, 24, '#413545', '#2b2230')          # sofa
    rounded(cv, 100, 1330, 700, 120, 18, '#514050')
    rounded(cv, 330, 1480, 430, 60, 14, '#3a2f3a')                     # table
    rect(cv, 360, 1540, 24, 110, '#332833')
    rect(cv, 710, 1540, 24, 110, '#332833')
    rounded(cv, 500, 1400, 56, 92, 8, '#e8dcc0', '#8a7350')            # candle
    oval(cv, 528, 1372, 24, 38, '#ffd79a', .95)
    oval(cv, 528, 1372, 78, 100, '#ffd79a', .16)
    for k in range(3):                                                 # stopped fan cords
        smooth(cv, [(760 + k * 70, 1100), (780 + k * 70, 800), (740 + k * 70, 520)], '#6a5a55', 4, .6)


KINDS = {
    'window': k_window,
    'street': k_street,
    'traffic': lambda cv, m: k_street(cv, m, traffic=True),
    'asphalt': k_asphalt,
    'hospital': k_hospital,
    'grid': k_grid,
    'nile': k_nile,
    'farm': k_farm,
    'rooftop': k_rooftop,
    'empty': k_empty,
    'wide': k_wide,
    'dark': k_room_dark,
}
INSIDE = ('window', 'hospital', 'dark')


def make_set(mood, kind='street', version='v1'):
    painter = KINDS.get(kind, k_street)

    def bg(cv):
        painter(cv, mood)

    def far(cv):
        if kind in ('street', 'traffic', 'empty', 'wide', 'rooftop'):
            return
        pass

    def near(cv):
        if kind in ('street', 'traffic', 'empty'):
            foreground_wall(cv, 'left' if kind != 'empty' else 'right')
        elif kind in ('nile', 'farm'):
            rounded(cv, -460, 1820, 470, 620, 30, '#5f5048')
            rect(cv, -460, 1820, 470, 22, '#7d6a5e')

    if kind in INSIDE:
        planes = [('cairo-bg', 25, bg, {}), ('cairo-near', .62, near, dict(blur=8))]
    else:
        planes = [
            ('cairo-bg', 25, bg, dict(grade=False)),
            ('cairo-haze', 6, far, dict(haze=.10)),
            ('cairo-near', .62, near, dict(blur=10)),
        ]
    return planes, dict(center=(540, 960))


def install():
    from engine import sets, render
    sets.REGISTRY['cairo_heat'] = make_set
    original = sets.build_set

    def build(name, mood, cache_dir, **kw):
        layers, meta = original(name, mood, cache_dir, **kw)
        kind = kw.get('kind', '')
        if name == 'cairo_heat' and kind in ('street', 'traffic', 'asphalt', 'empty', 'wide', 'nile', 'farm', 'rooftop', 'grid'):
            # rising heat shimmer: translucent bands that drift upward all the time
            rng = random.Random(311)
            bands = [(rng.uniform(-500, 1600), rng.uniform(900, 2200), rng.uniform(90, 260),
                      rng.uniform(.35, 1.0), rng.uniform(0, math.tau)) for _ in range(16)]

            def shimmer(cv, t, m, n=bands):
                for x, y, w, sp, ph in n:
                    yy = 2400 - ((y + t * 60 * sp) % 1900)
                    a = .10 + .05 * math.sin(t * 1.6 + ph)
                    oval(cv, x + 20 * math.sin(t * .9 + ph), yy, w, w * .10, '#fff2cf', a)

            layer = Layer('cairo-heat-shimmer', 1.6)
            layer.live.append(shimmer)
            layers.append(layer)
        return layers, meta

    render.build_set = build
