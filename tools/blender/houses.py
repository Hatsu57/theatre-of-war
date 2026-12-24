# House kits for the ground-view towns. Every house is modelled part by part (recessed windows, shutters,
# doors, beams, balconies, eaves, rafters, ridge tiles) with scanned CC0 materials (Poly Haven), and baked
# with Cycles to one atlas per kit: colour with ambient occlusion, and a normal map. A light "far" version
# (walls and roofs only) gets its own small atlas, baked from the detailed house.
# usage: blender -b -P houses.py -- <byz|north|flat|urban> <texture dir> <public/data dir> [size] [preview.png]
import bpy, sys, os, math, json, base64, random
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; KIT, TEX, OUT = A[:3]; SIZE = int(A[3]) if len(A) > 3 else 2048; PREV = A[4] if len(A) > 4 else None
R = random.Random({'byz': 5, 'north': 11, 'flat': 23, 'urban': 37}[KIT])
V = lambda *a: np.array(a, float)
UP = V(0, 1, 0)

class House:
    def __init__(s, w, d): s.near, s.far, s.w, s.d = [], [], w, d
    def poly(s, o, u, v, pts, mat, far=False, share=None, dens=1.0, m0=(0, 0)):
        """Planar polygon: o + a·u + b·v for (a, b) in pts; anticlockwise seen from u × v."""
        P = [o + a * u + b * v for a, b in pts]; f = dict(P=P, uv=[(a + m0[0], b + m0[1]) for a, b in pts], mat=mat, share=share, dens=dens)
        if far != 'only': s.near.append(f)
        if far: s.far.append(dict(f))
    def box(s, c, size, mat, yaw=0., share=True, skip='', dens=.6, tilt=None, far=False):
        """Box with its centre at c; skip: faces left out (x X y Y z Z for −/+ sides)."""
        cx, cz = math.cos(yaw), math.sin(yaw); X, Y, Z = V(cx, 0, -cz), UP, V(cz, 0, cx)
        if tilt: # roll about local z (beams, braces)
            a = tilt; X, Y = X * math.cos(a) + Y * math.sin(a), Y * math.cos(a) - X * math.sin(a)
        sx, sy, sz = size; c = V(*c)
        for k, n, u, v, a, b, h in (('X', X, -Z, Y, sz, sy, sx), ('x', -X, Z, Y, sz, sy, sx), ('Y', Y, X, -Z, sx, sz, sy), ('y', -Y, X, Z, sx, sz, sy), ('Z', Z, X, Y, sx, sy, sz), ('z', -Z, -X, Y, sx, sy, sz)):
            if k in skip: continue
            s.poly(c + n * h / 2 - u * a / 2 - v * b / 2, u, v, [(0, 0), (a, 0), (a, b), (0, b)], mat, far, (mat, round(max(a, b), 1), round(min(a, b), 2), a >= b) if share else None, dens, (c[0] * 1.7 % 2, c[1] % 2))
    # ---- walls ----
    def wall(s, o, u, W, y0, y1, mat, holes=(), gable=None, far=True):
        """Wall of width W along u from y0 to y1, holes [(x, y, w, h, kind)], gable: apex height above y1."""
        n = np.cross(u, UP); o = V(*o)
        xs = sorted({0, W, *[h[0] for h in holes], *[h[0] + h[2] for h in holes]}); ys = sorted({y0, y1, *[h[1] for h in holes], *[h[1] + h[3] for h in holes]})
        s.poly(o, u, UP, [(0, y0), (W, y0), (W, y1), *([(W / 2, y1 + gable)] if gable else []), (0, y1)], mat, 'only')
        for i in range(len(xs) - 1):
            j = 0
            while j < len(ys) - 1:
                solid = lambda j: not any(h[0] - 1e-6 <= xs[i] and xs[i + 1] <= h[0] + h[2] + 1e-6 and h[1] - 1e-6 <= ys[j] and ys[j + 1] <= h[1] + h[3] + 1e-6 for h in holes)
                if not solid(j): j += 1; continue
                k = j
                while k < len(ys) - 1 and solid(k): k += 1
                s.poly(o, u, UP, [(xs[i], ys[j]), (xs[i + 1], ys[j]), (xs[i + 1], ys[k]), (xs[i], ys[k])], mat); j = k
        if gable: s.poly(o, u, UP, [(0, y1), (W, y1), (W / 2, y1 + gable)], mat)
        for x, y, w, h, kind in holes: s.opening(o + u * x + UP * y, u, n, w, h, kind)
    def opening(s, o, u, n, w, h, kind):
        dp = .24; fr = STY['frame']
        yaw = math.atan2(-u[2], u[0]); C = lambda a, b, c: o + u * a + UP * b + n * c
        for (oo, uu, vv, a, b) in ((o, -n, UP, dp, h), (o + u * w - n * dp, n, UP, dp, h), (o, u, -n, w, dp), (o + UP * h - n * dp, u, n, w, dp)): s.poly(oo, uu, vv, [(0, 0), (a, 0), (a, b), (0, b)], STY['reveal'], share=('rev', round(max(a, b), 1)), dens=.5)
        if kind == 'door':
            s.poly(o - n * dp, u, UP, [(0, 0), (w, 0), (w, h), (0, h)], 'door'); s.box(C(w / 2, h + .1, .02), (w + .5, .22, .16), STY['lintel'], yaw)
            s.box(C(w / 2, .06, .2), (w + .3, .16, .5), 'stone', yaw); s.box(C(w * .82, h * .5, -dp + .05), (.05, .12, .05), 'iron', yaw)
            return
        if kind == 'shop':
            s.poly(o - n * dp, u, UP, [(0, 0), (w, 0), (w, h), (0, h)], 'dark', share=('dk', round(w), round(h)), dens=.3)
            s.box(C(w / 2, .5, .12), (w, .1, .7), 'planks', yaw); s.box(C(w / 2, .22, -.05), (w, .45, .3), 'planks', yaw)
            for k in range(3): s.box(C(w * (.2 + .3 * k), .66, .15), (w * .2, .2, .34), R.choice(['clothred', 'clothoch', 'straw']), yaw)
            return
        s.poly(o - n * dp, u, UP, [(0, 0), (w, 0), (w, h), (0, h)], 'dark', share=('dk', round(w, 1), round(h, 1)), dens=.4)
        if kind == 'slit': return
        s.box(C(w / 2, -.05, .05), (w + .24, .1, .22), fr if KIT != 'flat' else 'stone', yaw)
        if kind == 'lattice':
            m = max(3, int(w / .16)); 
            for k in range(m): s.box(C(w * (k + .5) / m, h / 2, -.1), (.035, h, .035), 'beam', yaw, skip='yY')
            for k in range(max(3, int(h / .2))): s.box(C(w / 2, h * (k + .5) / max(3, int(h / .2)), -.1), (w, .035, .04), 'beam', yaw, skip='xX')
            return
        for a, b, x, y in ((w, .07, w / 2, .035), (w, .07, w / 2, h - .035), (.07, h, .035, h / 2), (.07, h, w - .035, h / 2), (.06, h, w / 2, h / 2), (w, .05, w / 2, h * .6)): s.box(C(x, y, -.13), (a, b, .07), fr, yaw)
        s.box(C(w / 2, h + .09, .015), (w + .3, .18, .1), STY['lintel'], yaw)
        if R.random() < STY['shutter']:
            c = R.choice(STY['shut'])
            for sd in (-1, 1):
                if R.random() < .12: continue
                a = R.uniform(.05, .5); e = V(*C(0 if sd < 0 else w, h / 2, .03)); s.box(e + (u * sd * math.cos(a) + n * math.sin(a)) * w * .25, (w * .5, h, .045), c, yaw - sd * a if sd > 0 else yaw + a, share=True)
    # ---- roofs ----
    def slope(s, a, b, c, d, mat):
        """Roof plane a→b along the eave, c, d above (a triangle when c is d); with thickness."""
        a, b, c, d = map(lambda p: V(*p), (a, b, c, d)); u = b - a; W = np.linalg.norm(u); u /= W; n = np.cross(u, (d + c) / 2 - (a + b) / 2); n /= np.linalg.norm(n); v = np.cross(n, u)
        q = [((p - a) @ u, (p - a) @ v) for p in ((a, b, c) if np.allclose(c, d) else (a, b, c, d))]
        s.poly(a, u, v, q, mat, True, m0=(R.random() * 2, 0)); t = .14
        s.poly(a - n * t, u, n, [(0, 0), (W, 0), (W, t), (0, t)], mat, share=('ed', mat, round(W)), dens=.5)
        s.near.append(dict(P=[p - n * t for p in ((c, b, a) if np.allclose(c, d) else (d, c, b, a))], uv=[(x, y) for x, y in reversed(q)], mat='planks', share=('und', round(W), round(q[-1][1])), dens=.3))
    def gable_roof(s, x0, x1, z0, z1, y, rise, mat, along='x', over=.45, side=.3, chim=0):
        if along == 'z':
            t = House(0, 0); t.gable_roof(-z1, -z0, x0, x1, y, rise, mat, 'x', over, side, chim)
            for L, T in ((s.near, t.near), (s.far, t.far)):
                for f in T: f['P'] = [V(p[2], p[1], -p[0]) for p in f['P']]; L.append(f)
            return
        zc = (z0 + z1) / 2; h = (z1 - z0) / 2; dr = rise / h * over; X0, X1 = x0 - side, x1 + side
        s.slope((X0, y - dr, z1 + over), (X1, y - dr, z1 + over), (X1, y + rise, zc), (X0, y + rise, zc), mat); s.slope((X1, y - dr, z0 - over), (X0, y - dr, z0 - over), (X0, y + rise, zc), (X1, y + rise, zc), mat)
        if mat != 'thatch':
            m = int((X1 - X0) / .4)
            for k in range(m): s.box((X0 + (k + .5) * (X1 - X0) / m, y + rise + .02 + .012 * (k % 2), zc), (.42, .14, .24), mat, skip='y')
        ang = math.atan2(rise, h)
        for sd in (1, -1):
            m = max(2, int((x1 - x0) / 1.1))
            for k in range(m): s.box((x0 + (k + .5) * (x1 - x0) / m, y - dr * .5 - .16, zc + sd * (h + over * .5)), (.11, .13, over + .25), 'beam', skip='Yy')
            for X in (X0 + .04, X1 - .04): # barge boards
                L = math.hypot(h + over, rise + dr); c = V(X, (y - dr + y + rise) / 2 - .1, zc + sd * (h + over) / 2); s.box(c, (L, .2, .06), 'beam', yaw=math.pi / 2, tilt=ang * sd, dens=.4)
        for k in range(chim): s.chimney(x0 + (.25 + .5 * k) * (x1 - x0), y + rise * .3, zc - h * .35, rise * .9 + .6)
    def hip_roof(s, x0, x1, z0, z1, y, rise, mat, over=.45):
        W, D = x1 - x0, z1 - z0; i = min(D, W) / 2; r = rise / i * over; a, b, c, d = x0 - over, x1 + over, z0 - over, z1 + over; e = i + over
        rx0, rx1, rz0, rz1 = (a + e, b - e, (c + d) / 2, (c + d) / 2) if W >= D else ((a + b) / 2, (a + b) / 2, c + e, d - e); yy = y - r; T = y + rise
        if W >= D: P = [((a, d), (b, d), (rx1, rz0), (rx0, rz0)), ((b, c), (a, c), (rx0, rz0), (rx1, rz0)), ((b, d), (b, c), (rx1, rz0), (rx1, rz0)), ((a, c), (a, d), (rx0, rz0), (rx0, rz0))]
        else: P = [((a, d), (b, d), (rx0, rz1), (rx0, rz1)), ((b, c), (a, c), (rx0, rz0), (rx0, rz0)), ((b, d), (b, c), (rx0, rz0), (rx0, rz1)), ((a, c), (a, d), (rx0, rz1), (rx0, rz0))]
        for q in P: s.slope(*[(p[0], yy if k < 2 else T, p[1]) for k, p in enumerate(q)], mat)
        for (px, pz), (qx, qz) in (((a, d), (rx0, rz1)), ((b, d), (rx1, rz1)), ((a, c), (rx0, rz0)), ((b, c), (rx1, rz0))):
            p, q = V(px, yy, pz), V(qx, T, qz); m = int(np.linalg.norm(q - p) / .42)
            for k in range(m): c0 = p + (q - p) * (k + .5) / m; s.box(c0 + UP * .03, (.42, .12, .22), mat, yaw=math.atan2(-(q - p)[2], (q - p)[0]), tilt=math.atan2(T - yy, math.hypot(qx - px, qz - pz)), skip='y')
    def shed_roof(s, x0, x1, z0, z1, yb, yf, mat, over=.35):
        k = (yb - yf) / (z1 - z0); s.slope((x0 - .15, yf - k * over, z1 + over), (x1 + .15, yf - k * over, z1 + over), (x1 + .15, yb, z0), (x0 - .15, yb, z0), mat)
    def chimney(s, x, y, z, h, w=.75):
        s.box((x, y + h / 2, z), (w, h, w), STY['chim'], share=False, skip='y', dens=.7, far=True); s.box((x, y + h + .06, z), (w + .16, .14, w + .16), 'stone', skip='y')
        for k in (-1, 1): s.box((x + k * .16, y + h + .3, z), (.2, .36, .2), 'tile2', skip='y')
    # ---- shelled buildings ----
    def ragged(s, o, u, W, y0, top, mat, inner, holes=(), th=.45):
        """A wall torn off along its top: top(x) is what still stands there. Openings are empty holes; both faces and the broken edge are modelled."""
        n = np.cross(u, UP); o = V(*o); xs = {0, W, *[h[0] for h in holes], *[h[0] + h[2] for h in holes]}; k = 0
        while k < W: xs.add(round(k, 2)); k += R.uniform(.5, 1.1)
        xs = sorted(xs); xs = [x for i, x in enumerate(xs) if i == 0 or x - xs[i - 1] > .04]; T = [max(y0 + .3, top(x) + R.uniform(-.45, .45)) for x in xs]
        for a, b, ta, tb in zip(xs, xs[1:], T, T[1:]):
            y = y0; m = (a + b) / 2; col = sorted((h for h in holes if h[0] < m < h[0] + h[2]), key=lambda h: h[1])
            seg = []
            for h in col:
                if min(ta, tb) <= h[1] + .1: break
                seg.append((y, h[1], h[1])); y = h[1] + h[3]
                s.poly(o + u * a + UP * h[1], u, -n, [(0, 0), (b - a, 0), (b - a, th), (0, th)], 'rubble', share=('sill', round(b - a, 1)), dens=.5)
            if min(ta, tb) > y + .05: seg.append((y, ta, tb))
            for y1, p, q in seg:
                s.poly(o, u, UP, [(a, y1), (b, y1), (b, q), (a, p)], mat, True); s.poly(o - n * th, -u, UP, [(-b, y1), (-a, y1), (-a, p), (-b, q)], inner, True)
            if seg and seg[-1][1:] == (ta, tb): e = V(*(u * (b - a) + UP * (tb - ta))); L = np.linalg.norm(e); s.poly(o + u * a + UP * ta, e / L, -n, [(0, 0), (L, 0), (L, th), (0, th)], 'rubble', True, share=('brk', round(L, 1)), dens=.6)
        for h in holes: # the cut sides of the openings
            for X, d in ((h[0], 1), (h[0] + h[2], -1)):
                if top(X) > h[1] + h[3]: s.poly(o + u * X + UP * h[1] - (n * th if d < 0 else 0), n * (-1 if d > 0 else 1), UP, [(0, 0), (th, 0), (th, h[3]), (0, h[3])], 'rubble', share=('jamb', round(h[3], 1)), dens=.5)
    def heap(s, x, z, rx, rz, h, n=22):
        """A mound of rubble with blocks, bricks and charred beams on it."""
        m, g = 9, 4; ph = [R.uniform(.75, 1.15) for _ in range(m)]
        P = lambda i, j: V(x + math.cos(2 * math.pi * i / m) * rx * (1 - j / g) * ph[i % m], h * (1 - (1 - j / g) ** 1.7) * (1 + .25 * math.sin(i * 2.4 + j)) - .05, z - math.sin(2 * math.pi * i / m) * rz * (1 - j / g) * ph[i % m])
        for i in range(m):
            for j in range(g):
                q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; tri = [(q[0], q[1], q[2])] + ([(q[0], q[2], q[3])] if j < g - 1 else [])
                for a, b, c in tri:
                    e = b - a; L = np.linalg.norm(e); e = e / L; nn = np.cross(e, c - a); nn /= np.linalg.norm(nn); v = np.cross(nn, e); s.poly(a, e, v, [(0, 0), (L, 0), ((c - a) @ e, (c - a) @ v)], 'rubble', True, dens=.7, m0=(R.random() * 2, R.random() * 2))
        for k in range(n):
            a, d = R.random() * 6.28, R.random() ** .6; b = R.uniform(.18, .6); s.box((x + math.cos(a) * rx * d, h * (1 - d) ** .8 * .9 + b * .15, z + math.sin(a) * rz * d), (b, b * .55, b * .8), R.choice(['rubble', 'stone', 'brick']), yaw=a * 3, tilt=R.uniform(-.5, .5))
        for k in range(4): a = R.random() * 6.28; s.box((x + math.cos(a) * rx * .4, h * .8, z + math.sin(a) * rz * .4), (R.uniform(2, 3.6), .18, .18), 'char', yaw=R.random() * 3, tilt=R.uniform(-.6, .6), dens=.4)
    # ---- a storeyed block ----
    def block(s, x0, x1, z0, z1, y0, y1, mats, floors, front=(), sides=(), back=(), gable=None, rise=0):
        """Four walls; mats: per floor; floors: storey boundaries; front/sides/back: holes by wall."""
        for wi, (o, u, W, H) in enumerate((((x0, 0, z1), V(1, 0, 0), x1 - x0, front), ((x1, 0, z1), V(0, 0, -1), z1 - z0, sides), ((x1, 0, z0), V(-1, 0, 0), x1 - x0, back), ((x0, 0, z0), V(0, 0, 1), z1 - z0, sides))):
            for f in range(len(floors) - 1):
                a, b = floors[f], floors[f + 1]; top = f == len(floors) - 2; g = rise if top and ((gable == 'z' and wi % 2 == 0) or (gable == 'x' and wi % 2 == 1)) else None
                s.wall(o, u, W, a, b, mats[min(f, len(mats) - 1)], [h for h in H if a - 1e-6 <= h[1] < b], g)
            if floors[0] < 1: s.poly(V(*o), u, UP, [(0, -2.6), (W, -2.6), (W, floors[0]), (0, floors[0])], 'stone', True, share=('pl', round(W)), dens=.35)
        if len(floors) > 2 and STY['string']:
            for f in floors[1:-1]: s.box(((x0 + x1) / 2, f, (z0 + z1) / 2), (x1 - x0 + .14, .14, z1 - z0 + .14), STY['string'], skip='yY', dens=.4)
        if STY['quoin'] and R.random() < .6 and s.w < 12.5 and y0 < 1:
            y = floors[0]
            while y < floors[min(1, len(floors) - 1)] - .3:
                for X in (x0, x1): s.box((X, y + .17, z1), (.5 if int(y * 3) % 2 else .34, .3, .34), 'stone', skip='yYz')
                y += .34
    def balcony(s, x0, x1, y, z, dp, h, roof):
        """Closed timber oriel on brackets, the 'solarium' of Byzantine and later Levantine streets."""
        W = x1 - x0; s.box(((x0 + x1) / 2, y, z + dp / 2), (W, .16, dp), 'planks', skip='z', far=True)
        m = max(3, int(W / .75)); H = [(k * W / m + .12, y + .95, W / m - .24, h - 1.25, 'lattice') for k in range(m)]
        s.wall((x0, 0, z + dp), V(1, 0, 0), W, y + .08, y + h, 'planks', H); s.wall((x1, 0, z + dp), V(0, 0, -1), dp, y + .08, y + h, 'planks', [(.2, y + .95, dp - .4, h - 1.25, 'lattice')]); s.wall((x0, 0, z), V(0, 0, 1), dp, y + .08, y + h, 'planks', [(.2, y + .95, dp - .4, h - 1.25, 'lattice')])
        for k in range(m + 1): s.box((x0 + k * W / m, y + h / 2, z + dp + .02), (.12, h, .1), 'beam', skip='yYz')
        for k in range(max(2, int(W / 1.3) + 1)): X = x0 + .2 + k * (W - .4) / max(1, int(W / 1.3)); s.box((X, y - .45, z + dp * .42), (.13, .13, dp * 1.25), 'beam', yaw=0, skip=''); s.box((X, y - .75, z + .16), (.13, .6, .2), 'beam', skip='z')
        s.shed_roof(x0, x1, z, z + dp, y + h + .55, y + h + .05, roof, .3)
    def frame_timber(s, o, u, W, y0, y1, gable=None):
        """Oak framing on a plastered wall: sills, posts, rails and braces."""
        n = np.cross(u, UP); o = V(*o); yaw = math.atan2(-u[2], u[0]); C = lambda a, y: o + u * a + UP * y + n * .03
        for y in (y0 + .1, y1 - .1): s.box(C(W / 2, y), (W, .2, .09), 'beam', yaw, skip='z')
        m = max(2, round(W / 1.25)); H = y1 - y0
        for k in range(m + 1): s.box(C(max(.1, min(W - .1, W * k / m)), (y0 + y1) / 2), (.19, H, .1), 'beam', yaw, skip='zyY')
        for k in (0, m - 1):
            t = math.atan2(H * .55, W / m) * (1 if k == 0 else -1); s.box(C(W * (k + .5) / m, y0 + H * .33), (math.hypot(W / m, H * .55), .15, .08), 'beam', yaw, tilt=t, skip='z')
        if gable:
            for f in (.36, .7): s.box(C(W / 2, y1 + gable * f), (W * (1 - f), .17, .09), 'beam', yaw, skip='z')
            s.box(C(W / 2, y1 + gable * .45), (.18, gable * .9, .1), 'beam', yaw, skip='zyY')

def rowwin(W, y, n, w=.9, h=1.25, kind='win', x0=.7):
    g = (W - 2 * x0 - n * w) / max(1, n - 1) if n > 1 else 0; x = x0 if n > 1 else (W - w) / 2
    return [(x + k * (w + g), y, w, h, kind) for k in range(n)]

STYLES = {
    'byz': dict(frame='beam', lintel='stone', reveal='plaster0', shutter=.65, shut=['shutg', 'planks', 'shutr'], string='brick', quoin=True, chim='brick'),
    'north': dict(frame='beam', lintel='beam', reveal='plaster0', shutter=.45, shut=['planks', 'shutg', 'shutr'], string='', quoin=False, chim='brick'),
    'flat': dict(frame='beam', lintel='stone', reveal='plaster0', shutter=.3, shut=['shutg', 'planks'], string='', quoin=True, chim='brick'),
    'urban': dict(frame='white', lintel='stone', reveal='plaster0', shutter=.4, shut=['shutg', 'white', 'shutr'], string='', quoin=False, chim='brick'),
}; STY = STYLES[KIT]
HS = []
def add(h, name, **k): HS.append((name, h, k)); return h

if KIT == 'byz':
    h = add(House(7, 9), 'gable2'); D = [(.8, .25, 1.15, 2.15, 'door'), (2.9, 1.2, .8, .95, 'win'), (5, 1.2, .8, .95, 'win')]
    h.block(-3.5, 3.5, -4.5, 4.5, .15, 6, ['band', 'plaster1'], [.15, 3.1, 6], D + rowwin(7, 4, 3), [(3.2, 1.4, .7, .8, 'win'), (2, 4.1, .8, 1.1, 'win'), (5.8, 4.1, .8, 1.1, 'win')], rowwin(7, 4, 2), 'x', 1.7); h.gable_roof(-3.5, 3.5, -4.5, 4.5, 6, 1.7, 'tile'); h.balcony(-.9, 2.9, 3.35, 4.5, .95, 2.35, 'tile')
    h = add(House(5.6, 9), 'tall3'); h.block(-2.8, 2.8, -4.5, 4.2, .15, 5.7, ['band', 'plaster2'], [.15, 3, 5.7], [(.6, .2, 1.1, 2.1, 'door'), (2.4, .7, 2.5, 1.8, 'shop')] + rowwin(5.6, 3.8, 2), [(3, 3.9, .8, 1.1, 'win')], rowwin(5.6, 3.8, 2)); h.block(-2.8, 2.8, -4.5, 4.95, 5.7, 8.5, ['planks'], [5.7, 8.5], rowwin(5.6, 6.5, 4, .8, 1.3, 'lattice', .4), [(1.2, 6.6, .8, 1.1, 'win'), (5.4, 6.6, .8, 1.1, 'win')], rowwin(5.6, 6.5, 2), 'x', 1.6)
    for k in range(5): h.box((-2.5 + k * 1.25, 5.5, 4.55), (.15, .2, .9), 'beam')
    h.box((0, 5.68, 4.55), (5.6, .08, .82), 'planks', far=True)
    h.gable_roof(-2.8, 2.8, -4.5, 4.95, 8.5, 1.6, 'tile')
    h = add(House(10, 8.5), 'hip'); h.block(-5, 5, -4.25, 4.25, .15, 6.3, ['stonew', 'plaster3'], [.15, 3.2, 6.3], [(4.3, .2, 1.4, 2.3, 'door'), (1, 1.2, .8, 1, 'win'), (2.6, 1.2, .8, 1, 'win'), (6.7, 1.2, .8, 1, 'win'), (8.3, 1.2, .8, 1, 'win')] + rowwin(10, 4.1, 5), rowwin(8.5, 4.1, 3) + rowwin(8.5, 1.4, 2, .7, .8), rowwin(10, 4.1, 4)); h.hip_roof(-5, 5, -4.25, 4.25, 6.3, 2, 'tile')
    h = add(House(12, 6.5), 'shops'); h.block(-6, 6, -3.25, 2.4, .1, 4.6, ['band', 'plaster1'], [.1, 3.1, 4.6], [(k * 3 + .4, .55, 2.2, 1.95, 'shop') for k in range(4)] + rowwin(12, 3.5, 6, .7, .7), [(2, 1.5, .8, .9, 'win')], [(1, .2, 1.1, 2.1, 'door'), (6, 1.2, .8, .9, 'win'), (9, 1.2, .8, .9, 'win')], 'x', 1.2); h.gable_roof(-6, 6, -3.25, 2.4, 4.6, 1.2, 'tile'); h.shed_roof(-6, 6, 2.4, 4.1, 3.2, 2.65, 'tile')
    for k in range(5): h.box((-5.8 + k * 2.9, 1.3, 3.95), (.18, 2.6, .18), 'beam', skip='yY')
    h = add(House(6.5, 7), 'low'); h.block(-3.25, 3.25, -3.5, 2.6, .1, 3.2, ['rough'], [.1, 3.2], [(.8, .15, 1.1, 2.1, 'door'), (3, 1.2, .8, .9, 'win'), (4.8, 1.2, .8, .9, 'win')], [(2.4, 1.3, .7, .8, 'win')], [(2.6, 1.3, .7, .8, 'win')], 'x', 1.4); h.gable_roof(-3.25, 3.25, -3.5, 2.6, 3.2, 1.4, 'tileold')
    h.box((2, .5, 3.1), (.9, .9, .9), 'planks'); h.box((-2.3, .35, 3.2), (.7, .7, .7), 'straw')
    h = add(House(13, 13), 'court'); h.block(-6.5, -.2, -6.5, 6.5, .15, 6.1, ['band', 'plaster3'], [.15, 3.1, 6.1], [(.8, 1.2, .8, 1, 'win'), (4.4, 1.2, .8, 1, 'win')] + rowwin(6.3, 4, 3), rowwin(13, 4, 5) + rowwin(13, 1.2, 4, .8, 1), rowwin(6.3, 4, 2), 'z', 1.5); h.gable_roof(-6.5, -.2, -6.5, 6.5, 6.1, 1.5, 'tile', 'z'); h.block(-.2, 6.5, -6.5, -1.6, .15, 3.6, ['rough'], [.15, 3.6], [(1, .2, 1.1, 2.1, 'door'), (3.2, 1.2, .8, 1, 'win'), (5, 1.2, .8, 1, 'win')], [(2, 1.3, .7, .8, 'win')], [], 'x', 1.2); h.gable_roof(-.2, 6.5, -6.5, -1.6, 3.6, 1.2, 'tileold')
    h.block(-.2, 6.5, 6.1, 6.5, .15, 2.7, ['stonew'], [.15, 2.7], [(2.5, .2, 1.6, 2.2, 'door')]); h.block(6.1, 6.5, -1.6, 6.1, .15, 2.7, ['stonew'], [.15, 2.7]); h.box((3.15, 2.76, 6.3), (6.9, .14, .6), 'tile'); h.box((6.3, 2.76, 2.2), (.6, .14, 7.9), 'tile')
    h.poly(V(-.2, .12, 6.1), V(1, 0, 0), V(0, 0, -1), [(0, 0), (6.3, 0), (6.3, 7.7), (0, 7.7)], 'cobble', True); h.box((4.6, .5, 1.5), (1.1, .9, 1.1), 'stone'); h.box((4.6, 1.02, 1.5), (.7, .1, .7), 'dark')
    h = add(House(14, 10.5), 'mansion'); h.block(-7, 7, -5.25, 3.4, .15, 7.6, ['band', 'band', 'plaster1'], [.15, 3.6, 7.6], [(6.2, .2, 1.6, 2.6, 'door'), (1.2, 1.3, .9, 1.2, 'win'), (3.6, 1.3, .9, 1.2, 'win'), (9.5, 1.3, .9, 1.2, 'win'), (11.9, 1.3, .9, 1.2, 'win')] + rowwin(14, 4.5, 7, .9, 1.7), rowwin(8.65, 4.6, 3, .9, 1.5) + rowwin(8.65, 1.4, 2, .7, .9), rowwin(14, 4.6, 5, .9, 1.5)); h.hip_roof(-7, 7, -5.25, 3.4, 7.6, 2.1, 'tile')
    for k in range(8): X = -6.7 + k * 1.914; h.box((X, 1.7, 5), (.36, 3.1, .36), 'marble', skip='yY'); h.box((X, 3.3, 5), (.56, .26, .56), 'marble')
    h.box((0, 3.55, 5), (14, .3, .5), 'brick', far=True); h.shed_roof(-7, 7, 3.4, 5.25, 4.35, 3.75, 'tile', .3)
    h = add(House(6, 8), 'shed2'); h.block(-3, 3, -4, 4, .1, 5.2, ['stonew', 'plaster2'], [.1, 2.8, 5.2], [(3.8, .15, 1.1, 2, 'door'), (1, 1.1, .8, .9, 'win'), (1, 3.5, .8, 1.1, 'win'), (4.1, 3.5, .8, 1.1, 'win')], [(3, 3.5, .8, 1, 'win')], [(2.5, 3.6, .8, .9, 'win')])
    h.shed_roof(-3, 3, -4, 4, 6.6, 5.2, 'tileold'); h.poly(V(3, 5.2, 4), V(0, 0, -1), UP, [(0, 0), (8, 0), (8, 1.4)], 'plaster2', True); h.poly(V(-3, 5.2, -4), V(0, 0, 1), UP, [(0, 0), (8, 0), (0, 1.4)], 'plaster2', True); h.poly(V(3, 5.2, -4), V(-1, 0, 0), UP, [(0, 0), (6, 0), (6, 1.4), (0, 1.4)], 'plaster2', True)
    # parish church, cross-in-square with a dome on a drum
    h = add(House(12, 17), 'church', church=1); h.block(-5.5, 5.5, -6, 6, .2, 6.6, ['band'], [.2, 6.6], [(4.6, .25, 1.8, 2.9, 'door'), (1.5, 2.6, .7, 2.2, 'slit'), (8.8, 2.6, .7, 2.2, 'slit')], [(2, 2.6, .7, 2.3, 'slit'), (5.6, 2.2, .8, 3, 'slit'), (9.2, 2.6, .7, 2.3, 'slit')], [], None); h.hip_roof(-5.5, 5.5, -6, 6, 6.6, 1.2, 'tile', .35)
    h.block(-2.2, 2.2, -6.3, 6.3, 6.4, 8.2, ['band'], [6.4, 8.2], [(1.8, 6.7, .8, 1.3, 'slit')], [], [], 'z', 1.1); h.gable_roof(-2.2, 2.2, -6.3, 6.3, 8.2, 1.1, 'tile', 'z', .3, .25); h.block(-5.8, 5.8, -2.2, 2.2, 6.4, 8.2, ['band'], [6.4, 8.2], [], [(1.8, 6.7, .8, 1.3, 'slit')], [], 'x', 1.1); h.gable_roof(-5.8, 5.8, -2.2, 2.2, 8.2, 1.1, 'tile', 'x', .3, .25)
    def cyl(h, x, z, r, y0, y1, mat, n=12, half=None, slit=True):
        for k in range(n):
            a0, a1 = [2 * math.pi * (k + j) / n for j in (0, 1)]
            if half and not (math.cos((a0 + a1) / 2) < 0): continue
            p, q = V(x + math.sin(a0) * r, 0, z + math.cos(a0) * r), V(x + math.sin(a1) * r, 0, z + math.cos(a1) * r); W = np.linalg.norm(q - p); h.wall(p, (q - p) / W, W, y0, y1, mat, [(W / 2 - .2, y0 + .5, .4, y1 - y0 - 1, 'slit')] if slit and y1 - y0 > 1.6 else [])
    def dome(h, x, z, r, y, mat, n=12, m=5, flat=.8, half=None):
        for k in range(n):
            a0, a1 = [2 * math.pi * (k + j) / n for j in (0, 1)]
            if half and not (math.cos((a0 + a1) / 2) < 0): continue
            for j in range(m):
                b0, b1 = [math.pi / 2 * (j + i) / m for i in (0, 1)]; pt = lambda a, b: V(x + math.sin(a) * math.cos(b) * r, y + math.sin(b) * r * flat, z + math.cos(a) * math.cos(b) * r)
                P = [pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1)]; u = P[1] - P[0]; W = np.linalg.norm(u); u /= W; nn = np.cross(u, (P[3] + P[2] - P[0] - P[1])); nn /= np.linalg.norm(nn); v = np.cross(nn, u); h.poly(P[0], u, v, [((p - P[0]) @ u, (p - P[0]) @ v) for p in (P if j < m - 1 else P[:3])], mat, True)
    cyl(h, 0, 0, 2.5, 8.6, 11.4, 'band'); dome(h, 0, 0, 2.8, 11.4, 'tile'); cyl(h, 0, -6, 2.4, .2, 5.6, 'band', 12, True); dome(h, 0, -6, 2.6, 5.6, 'tile', 12, 4, .7, True); h.box((0, 14.2, 0), (.12, 1.3, .12), 'iron'); h.box((0, 14.4, 0), (.7, .12, .12), 'iron')
    h.block(-5.5, 5.5, 6, 8.4, .2, 4.2, ['band'], [.2, 4.2], [(4.4, .25, 2.2, 2.8, 'door'), (1.3, 1.6, .9, 1.7, 'slit'), (8.8, 1.6, .9, 1.7, 'slit')]); h.shed_roof(-5.5, 5.5, 6, 8.4, 5.2, 4.2, 'tile')
elif KIT == 'north':
    def tf(name, w, d, fl, jet, rise, mats, roof, shop=False, nw=3, thatch=False):
        h = add(House(w, d), name); z1 = d / 2 - jet * (len(fl) - 2); y = .15
        for f in range(len(fl) - 1):
            top = f == len(fl) - 2; zz = z1 + jet * f; m = mats[min(f, len(mats) - 1)]; a, b = fl[f], fl[f + 1]
            F = ([(.5, a + .05, 1.1, 2.05, 'door')] + ([(2.1, a + .6, w - 2.7, 1.7, 'shop')] if shop else rowwin(w, a + 1.1, 1, .9, 1, x0=2.4))) if f == 0 else rowwin(w, a + .85, nw, .75, 1.15, 'win', .55)
            h.block(-w / 2, w / 2, -d / 2, zz, a, b, [m], [a, b], F, [(d * .3, a + .9, .7, 1, 'win'), (d * .65, a + .9, .7, 1, 'win')], rowwin(w, a + .9, 2, .7, 1), 'z' if top else None, rise)
            if m.startswith('plaster') and not (f == 0 and len(fl) > 2):
                h.frame_timber((-w / 2, 0, zz), V(1, 0, 0), w, a, b, rise if top else None); h.frame_timber((w / 2, 0, zz), V(0, 0, -1), zz + d / 2, a, b); h.frame_timber((-w / 2, 0, -d / 2), V(0, 0, 1), zz + d / 2, a, b)
            if f and jet:
                h.box((0, a + .03, zz - jet / 2 + .02), (w, .08, jet + .04), 'planks', far=True)
                for k in range(int(w / .8) + 1): h.box((-w / 2 + .1 + k * (w - .2) / int(w / .8), a - .08, zz - jet / 2 + .06), (.16, .2, jet + .2), 'beam')
        if rise: h.gable_roof(-w / 2, w / 2, -d / 2, zz, fl[-1], rise, roof, 'z', .35, .4, 0); h.chimney(w * .22, fl[-1] + rise * .2, -d * .2, rise + .5)
        return h
    tf('jetty3', 6, 10, [.15, 3, 5.7, 8.3], .45, 4.2, ['stonew', 'plaster1', 'plaster1'], 'tile2', True, 4)
    tf('jetty2', 6.6, 9.5, [.15, 2.9, 5.6], .5, 4.4, ['plaster2', 'plaster2'], 'tile2')
    tf('narrow', 5.2, 11, [.15, 3.1, 5.8, 8.4], .35, 3.9, ['rough', 'plaster3', 'plaster3'], 'slate', True)
    tf('stone', 7, 10, [.2, 3.3, 6.2], 0, 4.8, ['stonew', 'stonew'], 'slate')
    tf('brick', 7, 10.5, [.2, 3.4, 6.5, 9.2], 0, 4.2, ['brick', 'brick', 'brick'], 'tile2', True)
    h = add(House(11, 7.5), 'eaves'); h.block(-5.5, 5.5, -3.75, 3.75, .15, 5.6, ['stonew', 'plaster1'], [.15, 2.9, 5.6], [(1, .2, 1.1, 2.05, 'door'), (6.6, .2, 2.2, 2.3, 'door')] + rowwin(11, 3.8, 6, .75, 1.1) + [(3, 1.1, .8, 1, 'win'), (9.4, 1.1, .8, 1, 'win')], [(3, 3.8, .75, 1.1, 'win')], rowwin(11, 3.8, 4), 'x', 4); h.frame_timber((-5.5, 0, 3.75), V(1, 0, 0), 11, 2.9, 5.6); h.frame_timber((5.5, 0, 3.75), V(0, 0, -1), 7.5, 2.9, 5.6, 4); h.frame_timber((-5.5, 0, -3.75), V(0, 0, 1), 7.5, 2.9, 5.6, 4); h.gable_roof(-5.5, 5.5, -3.75, 3.75, 5.6, 4, 'tile2', chim=2)
    h = add(House(10, 6), 'thatch'); h.block(-5, 5, -3, 3, .1, 2.3, ['plaster2'], [.1, 2.3], [(4, .12, 1.1, 1.9, 'door'), (1.8, .9, .8, .8, 'win'), (7.4, .9, .8, .8, 'win')], [(2.6, .9, .7, .7, 'win')], [(4, .9, .8, .8, 'win')], 'x', 3.4); h.frame_timber((-5, 0, 3), V(1, 0, 0), 10, .1, 2.3); h.gable_roof(-5, 5, -3, 3, 2.3, 3.4, 'thatch', over=.6, side=.4)
    h = add(House(7, 8), 'thatch2'); h.block(-3.5, 3.5, -4, 4, .1, 2.6, ['rough'], [.1, 2.6], [(1, .12, 1.1, 1.95, 'door'), (4, 1, .8, .8, 'win')], [(2, 1, .7, .7, 'win'), (5, 1, .7, .7, 'win')], [], 'x', 3.9); h.gable_roof(-3.5, 3.5, -4, 4, 2.6, 3.9, 'thatch', over=.6, side=.35)
    h = add(House(12, 27), 'church', church=1); h.block(-4.5, 4.5, -9, 8, .2, 8, ['stonew'], [.2, 8], [], [(k * 4 + 2, 2.6, .9, 3.6, 'slit') for k in range(4)], [(4, 3, 1, 3.6, 'slit')], 'x' and 'z', 5.5); h.gable_roof(-4.5, 4.5, -9, 8, 8, 5.5, 'slate', 'z', .3, .3)
    h.block(-2.8, 2.8, 8, 13.4, .2, 17, ['stonew'], [.2, 17], [(1.9, .25, 1.8, 3, 'door'), (2.3, 12.5, 1, 2.6, 'slit'), (2.4, 7, .8, 1.8, 'slit')], [(2.2, 12.5, 1, 2.6, 'slit')], [(2.3, 12.8, 1, 2.6, 'slit')]); h.hip_roof(-2.8, 2.8, 8, 13.4, 17, 11, 'slate', .25)
    for sd in (-1, 1):
        for k in range(5): h.box((sd * 4.9, 3, -8.8 + k * 4), (1, 6, .8), 'stonew', skip='y'); h.box((sd * 4.8, 6.2, -8.8 + k * 4), (.7, .8, .7), 'stone', skip='y')
elif KIT == 'urban':
    # Europe from the seventeenth century to 1945: rendered town houses, tenements, brick terraces, farm buildings, log houses, works, and the shells of all these.
    def cornice(h, x0, x1, z0, z1, y, mat='stone', p=.28):
        h.box(((x0 + x1) / 2, y - .14, (z0 + z1) / 2), (x1 - x0 + 2 * p, .28, z1 - z0 + 2 * p), mat, dens=.4, far=True); h.box(((x0 + x1) / 2, y - .4, (z0 + z1) / 2), (x1 - x0 + p, .2, z1 - z0 + p), mat, skip='yY', dens=.4)
    def town(name, w, d, fl, mats, roof, rise, n, shop=False, ch=2, hip=False, win=(1., 1.75), **k):
        h = add(House(w, d), name, **k); x0, x1, z0, z1 = -w / 2, w / 2, -d / 2, d / 2; F = []; B = []; S = []
        for f, y in enumerate(fl[:-1]):
            H = min(win[1], fl[f + 1] - y - 1.25)
            if f == 0: F += [(.6, y + .1, 1.3, 2.5, 'door')] + ([(2.4 + i * 2.6, y + .5, 2.1, 2, 'shop') for i in range(int((w - 2.6) / 2.6))] if shop else [h_ for h_ in rowwin(w, y + .95, n, win[0], H, x0=.75) if h_[0] > 2.3])
            else: F += rowwin(w, y + .85, n, win[0], H, x0=.75)
            B += rowwin(w, y + .95, max(2, n - 1), .9, 1.4); S += [(d * .3, y + 1, .8, 1.3, 'win')] if f else []
        h.block(x0, x1, z0, z1, fl[0], fl[-1], mats, fl, F, S, B, None if hip else 'x', 0 if hip else rise)
        h.box((0, fl[1], z1 + .03), (w + .1, .2, .14), 'stone', skip='z', dens=.4, far=True); cornice(h, x0, x1, z0, z1, fl[-1] + .12)
        if hip: h.hip_roof(x0, x1, z0, z1, fl[-1] + .1, rise, roof, .4)
        else: h.gable_roof(x0, x1, z0, z1, fl[-1] + .1, rise, roof, over=.4, side=.12)
        for i in range(ch): h.chimney((-.32 + .64 * i) * w, fl[-1] + rise * .35, -d * .14, rise * .8 + .8, .9)
        for i in range(max(1, n // 2)): # dormers
            X = (-.5 + (i + .5) / max(1, n // 2)) * w * .8; Y = fl[-1] + rise * .2; Z = z1 * .72; h.block(X - .7, X + .7, 0, Z, Y, Y + 1.5, [mats[-1]], [Y, Y + 1.5], [(.3, Y + .3, .8, 1, 'win')], [], []); h.gable_roof(X - .7, X + .7, 0, Z, Y + 1.5, .6, roof, 'z', .15, .12)
        return h
    town('house3', 8.5, 11, [.3, 3.7, 7.1, 10], ['plaster1', 'plaster1', 'plaster1'], 'tile2', 3.6, 4)
    town('house3b', 11, 11, [.3, 3.8, 7.3, 10.2], ['plaster3', 'plaster3', 'plaster3'], 'slate', 3.4, 5, shop=True, hip=True)
    town('house2', 8, 9.5, [.25, 3.4, 6.4], ['plaster2', 'plaster2'], 'tile2', 3.8, 3)
    town('terrace', 6.2, 10, [.3, 3.4, 6.5, 9.2], ['brick', 'brick', 'brick'], 'slate', 2.8, 3, ch=1)
    town('tenement', 14, 12.5, [.4, 4.3, 7.8, 11.2, 14.6, 17.8], ['stonew', 'plaster3', 'plaster3', 'plaster3', 'plaster3'], 'slate', 2.8, 6, shop=True, hip=True)
    town('tenement2', 12, 12, [.4, 4.1, 7.5, 10.9, 14.2], ['brick', 'brick', 'brick', 'brick'], 'tile2', 3, 5, ch=2)
    def low(name, w, d, y, mat, roof, rise, ch=2, F=None, S=None, frame=False):
        h = add(House(w, d), name); h.block(-w / 2, w / 2, -d / 2, d / 2, .15, y, [mat], [.15, y], F or [(w * .42, .2, 1.1, 2.1, 'door')] + [(w * k, 1.05, .9, 1.2, 'win') for k in (.1, .26, .66, .82)], S or [(d * .4, 1.1, .8, 1.1, 'win')], [(w * .25, 1.1, .8, 1.1, 'win'), (w * .65, 1.1, .8, 1.1, 'win')], 'x', rise); h.gable_roof(-w / 2, w / 2, -d / 2, d / 2, y, rise, roof, over=.4, side=.25)
        for i in range(ch): h.chimney((-.4 + .8 * i) * w if ch > 1 else w * .2, y + rise * .35, 0, rise * .8 + .5)
        return h
    low('cottage', 11, 7, 3.2, 'plaster3', 'tile2', 3.6)
    low('cottage2', 9.5, 6.5, 3, 'brick', 'tile2', 3.3, 1)
    low('barn', 15, 8.5, 4.4, 'brick', 'tile2', 4.6, 0, [(5.8, .2, 3.2, 3.7, 'door'), (2, 2.4, .5, .8, 'slit'), (12.3, 2.4, .5, .8, 'slit')], [(4, 2.6, .5, .9, 'slit')])
    # log house of the Russian and Baltic plains, its beam ends crossing at the corners
    h = add(House(7, 9), 'izba'); h.block(-3.5, 3.5, -4.5, 4.5, .4, 3.4, ['logs'], [.4, 3.4], rowwin(7, 1.5, 3, .8, 1.1), [(2.2, 1.5, .8, 1.1, 'win'), (5.6, .45, 1.1, 2.1, 'door')], [], 'z', 3.2); h.gable_roof(-3.5, 3.5, -4.5, 4.5, 3.4, 3.2, 'planks', 'z', .5, .5); h.chimney(.9, 5, -1, 1.9)
    for X in (-3.5, 3.5):
        for Z in (-4.5, 4.5): h.box((X, 1.9, Z), (.5, 3, .5), 'logs', skip='yY', dens=.5, far=True)
    for k in range(3): c = -3.5 + rowwin(7, 1.5, 3, .8, 1.1)[k][0] + .4; h.box((c, 2.75, 4.55), (1.3, .25, .08), 'white'); h.box((c - .52, 2, 4.55), (.16, 1.3, .06), 'white'); h.box((c + .52, 2, 4.55), (.16, 1.3, .06), 'white')
    # a works of the industrial age, with its stack
    h = add(House(20, 13), 'works'); fw = [(k * 3.2 + .9, 1.2, 1.7, 3.6, 'win') for k in range(6)]; h.block(-10, 10, -6.5, 6.5, .2, 6.6, ['brick'], [.2, 6.6], fw[:2] + [(7, .25, 2.6, 3.6, 'door')] + fw[3:], [(k * 3.6 + 1.6, 1.2, 1.7, 3.6, 'win') for k in range(3)], fw, 'x', 2.8); h.gable_roof(-10, 10, -6.5, 6.5, 6.6, 2.8, 'slate', over=.25, side=.1)
    for k in range(7): h.box((-9.8 + k * 3.27, 3.3, 6.6), (.5, 6.4, .3), 'brick', skip='yz')
    for k in range(4): h.box((7.6, 2.75 + k * 5.5, -8.2), (2 - k * .22, 5.5, 2 - k * .22), 'brick', skip='yY', far=True)
    h.box((7.6, 22.1, -8.2), (1.75, .5, 1.75), 'stone', far=True)
    # ---- shells: ruin of a town house, of a tenement, and a farm burnt down to its chimney ----
    def shell(name, w, d, fl, mat, n, prof, floors=True):
        h = add(House(w, d), name, ruin=1); T = fl[-1]; x0, z0, z1 = -w / 2, -d / 2, d / 2; ho = lambda W, m, k=0: [q for f, y in enumerate(fl[:-1]) for q in rowwin(W, y + .85, m, 1, 1.75, 'x', .75)]
        f, r_, b, l = prof; walls = (((x0, 0, z1), V(1, 0, 0), w, n, f), ((-x0, 0, z1), V(0, 0, -1), d, 2, r_), ((-x0, 0, z0), V(-1, 0, 0), w, n, b), ((x0, 0, z0), V(0, 0, 1), d, 2, l))
        for o, u, W, m, t in walls: h.ragged(o, u, W, -1.5, lambda x, t=t, W=W: T * t(x / W), mat, 'plaster2', ho(W, m))
        if floors:
            for y in fl[1:-1]: # broken floors still hanging in the corner where the walls stand highest
                a = w * R.uniform(.25, .4); c = d * R.uniform(.35, .55); h.box((x0 + .45 + a / 2, y, z0 + .45 + c / 2), (a, .22, c), 'planks', far=True)
                for k in range(4): h.box((x0 + .45 + a + R.uniform(0, .6), y - .1, z0 + .8 + k * c / 4), (1.6, .18, .16), 'char', tilt=R.uniform(-.5, 0))
        h.heap(w * .12, d * .05, w * .4, d * .4, 1.9, 34); h.heap(w * .2, d * .62, w * .28, 2.2, .9, 16)
        for k in range(6): h.box((R.uniform(-.3, .3) * w, R.uniform(1.5, 2.6), R.uniform(-.3, .3) * d), (R.uniform(3, 5.5), .2, .2), 'char', yaw=R.random() * 3, tilt=R.uniform(-.7, .7), dens=.4)
    hi = lambda a, b, c=0: (lambda x: max(.12, a + (b - a) * x + c * math.sin(x * 9)))
    shell('ruin3', 9, 10.5, [.2, 3.6, 7, 9.9], 'plaster1', 4, (hi(.95, .3, .06), hi(.28, .5, .1), hi(.5, 1, .05), hi(1, .92, .04)))
    shell('ruin5', 13, 12, [.3, 4.1, 7.5, 10.9, 14.2], 'brick', 5, (hi(1, .55, .12), hi(.5, .2, .08), hi(.22, .85, .1), hi(.95, 1, .03)))
    shell('ruin2', 8.5, 9, [.2, 3.3, 6.2], 'brick', 3, (hi(.3, .85, .12), hi(.9, .6, .1), hi(.55, .2, .05), hi(.25, .35, .1)), False)
    h = add(House(9, 7), 'ruin1', ruin=1)
    for o, u, W, t in (((-4.5, 0, 3.5), V(1, 0, 0), 9, hi(.9, .3, .2)), ((4.5, 0, 3.5), V(0, 0, -1), 7, hi(.3, .5, .2)), ((4.5, 0, -3.5), V(-1, 0, 0), 9, hi(.5, 1.1, .2)), ((-4.5, 0, -3.5), V(0, 0, 1), 7, hi(1.1, 1, .1))): h.ragged(o, u, W, -1.2, lambda x, t=t, W=W: 2.9 * t(x / W), 'plaster3', 'plaster2', rowwin(W, 1, 3 if W > 8 else 1, .9, 1.2, 'x', 1))
    h.chimney(-1.2, .2, -.6, 6.2, 1.1); h.heap(.6, 0, 3.6, 2.7, 1.1, 30)
else:
    def cube(h, x0, x1, z0, z1, fl, mat, F, S, B, par=.7):
        h.block(x0, x1, z0, z1, fl[0], fl[-1], mat, fl, F, S, B); y = fl[-1]; h.poly(V(x0, y, z1), V(1, 0, 0), V(0, 0, -1), [(0, 0), (x1 - x0, 0), (x1 - x0, z1 - z0), (0, z1 - z0)], 'roofearth', True)
        for (cx, cz, sx, sz) in (((x0 + x1) / 2, z1 - .15, x1 - x0, .3), ((x0 + x1) / 2, z0 + .15, x1 - x0, .3), (x0 + .15, (z0 + z1) / 2, .3, z1 - z0 - .6), (x1 - .15, (z0 + z1) / 2, .3, z1 - z0 - .6)): h.box((cx, y + par / 2, cz), (sx, par, sz), mat[-1], share=False, skip='y', far=True)
        for k in range(int((x1 - x0) / 1.1)): h.box((x0 + .6 + k * 1.1, y - .25, z1 + .15), (.14, .14, .5), 'beam', skip='z')
    h = add(House(8, 9), 'cube2'); cube(h, -4, 4, -4.5, 4.5, [.1, 3.2, 6.2], ['stonew', 'plaster1'], [(1, .15, 1.1, 2.1, 'door'), (5, 1.7, .6, .7, 'slit')] + rowwin(8, 4.1, 3, .8, 1.1), [(3, 4.2, .7, .9, 'win'), (6, 4.2, .7, .9, 'win')], rowwin(8, 4.2, 2, .7, .9)); cube(h, -4, -.8, -4.5, -1.5, [6.2, 8.4], ['plaster1'], [(1, 6.3, .9, 1.8, 'door')], [], [], .3); h.balcony(.2, 3, 3.5, 4.5, .85, 2.3, 'planks')
    h = add(House(7, 7.5), 'cube1'); cube(h, -3.5, 3.5, -3.75, 3.75, [.1, 3.5], ['rough'], [(2.9, .15, 1.1, 2, 'door'), (1, 2, .5, .6, 'slit'), (5.3, 2, .5, .6, 'slit')], [(3, 2, .5, .6, 'slit')], []); h.box((2.2, 3.9, -1.5), (1.6, .8, 1.6), 'straw')
    h = add(House(9.5, 10), 'cube3'); cube(h, -4.75, 4.75, -5, 5, [.1, 3.3, 6.3, 9.1], ['stonew', 'plaster3', 'plaster3'], [(4, .15, 1.4, 2.4, 'door'), (1, 1.8, .6, .7, 'slit'), (7.8, 1.8, .6, .7, 'slit')] + rowwin(9.5, 4.2, 4, .8, 1.2) + rowwin(9.5, 7, 4, .8, 1.2), rowwin(10, 4.2, 3, .7, 1) + rowwin(10, 7, 3, .7, 1), rowwin(9.5, 4.2, 3, .7, 1)); h.balcony(-3.4, .4, 3.6, 5, .9, 2.35, 'planks')
    h = add(House(13, 12), 'courtyard'); cube(h, -6.5, 0, -6, 6, [.1, 3.3, 6.2], ['stonew', 'plaster2'], [(1.2, 1.8, .6, .7, 'slit')] + rowwin(6.5, 4.1, 3, .8, 1.1), rowwin(12, 4.1, 4, .7, 1), rowwin(6.5, 4.2, 2, .7, .9)); cube(h, 0, 6.5, -6, -1.5, [.1, 3.4], ['rough'], [(1, .15, 1.1, 2.1, 'door'), (3.5, 1.2, .8, 1, 'lattice')], [], [], .4); h.block(0, 6.5, 5.7, 6, .1, 2.8, ['rough'], [.1, 2.8], [(2.6, .15, 1.3, 2.1, 'door')]); h.block(6.2, 6.5, -1.5, 5.7, .1, 2.8, ['rough'], [.1, 2.8]); h.poly(V(0, .1, 5.7), V(1, 0, 0), V(0, 0, -1), [(0, 0), (6.2, 0), (6.2, 7.2), (0, 7.2)], 'cobble', True)
    h = add(House(12, 6), 'souk'); cube(h, -6, 6, -3, 2, [.1, 3.6], ['stonew'], [(k * 3 + .4, .5, 2.2, 2.1, 'shop') for k in range(4)], [], [(5, .15, 1.1, 2.1, 'door')], .5)
    for k in range(4): h.slope((-5.8 + k * 3, 2.5, 3.9), (-3.2 + k * 3, 2.5, 3.9), (-3.2 + k * 3, 3.1, 2), (-5.8 + k * 3, 3.1, 2), ['clothred', 'clothoch', 'straw', 'clothoch'][k])
    for k in range(5): h.box((-5.85 + k * 2.93, 1.2, 3.85), (.1, 2.5, .1), 'beam', skip='yY')

# ---------------------------------------------------------------- materials
TILE = {r[0]: r[1][0] / 1000 for r in json.load(open(f'{TEX}/got.json'))}
def material(key):
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; bs = N['Principled BSDF']; uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'm'
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0], sep.inputs[0])
    def math_(op, a, b=0., c=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, b) if c is None else (a, b, c)):
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    def tex(name, kind='d', rot=0, k=1.):
        mp = N.new('ShaderNodeMapping'); s = k / TILE[name]; mp.inputs['Scale'].default_value = (s, s, 1); mp.inputs['Rotation'].default_value = (0, 0, rot); L.new(uv.outputs[0], mp.inputs[0]); t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/{name}_{kind}.jpg', check_existing=True)
        if kind == 'n': t.image.colorspace_settings.name = 'Non-Color'
        L.new(mp.outputs[0], t.inputs[0]); return t.outputs[0]
    def mix(f, a, b, mode='MIX'):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        for i, x in ((0, f), (6, a), (7, b)):
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            elif isinstance(x, tuple): n.inputs[i].default_value = (*x, 1)
            else: L.new(x, n.inputs[i])
        return n.outputs[2]
    def hsv(c, s, v): n = N.new('ShaderNodeHueSaturation'); n.inputs['Saturation'].default_value = s; n.inputs['Value'].default_value = v; L.new(c, n.inputs['Color']); return n.outputs[0]
    def noise(sc, d=4., vec=None): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = d; g = N.new('ShaderNodeNewGeometry'); L.new(g.outputs['Position'], n.inputs[0]); return n.outputs[0]
    def ramp(x, a, b): n = N.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; L.new(x, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
    nm = None; pic = lambda name, rot=0, k=1.: (tex(name, 'd', rot, k), tex(name, 'n', rot, k))
    if key.startswith('plaster'):
        base = {'0': (.62, .55, .44), '1': (.70, .62, .48), '2': (.62, .45, .30), '3': (.74, .70, .62)}[key[-1]]
        if KIT == 'urban': base = {'0': (.62, .58, .5), '1': (.74, .64, .44), '2': (.66, .56, .46), '3': (.76, .73, .66)}[key[-1]]
        if KIT == 'north': base = {'0': (.6, .55, .46), '1': (.72, .67, .56), '2': (.64, .53, .36), '3': (.7, .64, .54)}[key[-1]]
        d, nm = pic('rough_plaster_03'); g = hsv(d, .2, 2.0); c = mix(.38, base, g, 'MULTIPLY'); c = hsv(c, 1, 1.12)
        c = mix(math_('MULTIPLY', ramp(noise(.55), .60, .66), .9), c, hsv(tex('brick_wall_09'), .9, .75)); c = mix(math_('MULTIPLY', ramp(noise(1.3, 6), .42, .72), .45), c, (.30, .25, .18), 'MULTIPLY')
        c = mix(math_('MULTIPLY', math_('SUBTRACT', 1., ramp(math_('ADD', sep.outputs[1], math_('MULTIPLY', noise(2.), .9)), .3, 1.5)), .55), c, (.35, .29, .21), 'MULTIPLY')
    elif key == 'band':
        b, st = tex('brick_wall_09'), tex('rustic_stone_wall'); per = math_('MODULO', math_('ADD', sep.outputs[1], 8.), 1.25); f = math_('LESS_THAN', per, .42); c = mix(f, hsv(st, .7, 1.45), hsv(b, 1.05, .9)); nm = mix(f, tex('rustic_stone_wall', 'n'), tex('brick_wall_09', 'n')); c = mix(math_('MULTIPLY', ramp(noise(1.1, 6), .45, .75), .4), c, (.32, .27, .2), 'MULTIPLY')
    elif key in ('stonew', 'stone'):
        d, nm = pic('rustic_stone_wall' if KIT != 'north' or key == 'stone' else 'stone_wall_04'); c = hsv(d, .7, 1.5 if KIT != 'north' or key == 'stone' else 1.0); c = mix(math_('MULTIPLY', ramp(noise(.9, 6), .45, .75), .35), c, (.35, .3, .22), 'MULTIPLY')
    elif key == 'rough': d, nm = pic('rough_plaster_03'); c = hsv(d, .8, 1.45)
    elif key == 'brick': d, nm = pic('brick_wall_09'); c = hsv(d, .95, .85)
    elif key == 'marble': d, nm = pic('plastered_wall_04'); c = hsv(d, .6, 1.5)
    elif key in ('tile', 'tileold', 'tile2'):
        n_ = {'tile': 'clay_roof_tiles_02', 'tileold': 'clay_roof_tiles_02', 'tile2': 'clay_roof_tiles_03'}[key]; d, nm = pic(n_); c = mix(.8, hsv(d, .62 if key != 'tileold' else .45, 1.14 if key != 'tileold' else .92), (1., .86, .70), 'MULTIPLY'); c = mix(math_('MULTIPLY', ramp(noise(.5, 7), .46, .7), .6), c, (.42, .36, .27), 'MULTIPLY'); c = mix(math_('MULTIPLY', ramp(noise(2.2, 5), .62, .72), .35), c, (.35, .34, .2))
    elif key == 'slate': d, nm = pic('roof_slates_02'); c = hsv(d, .6, .62); c = mix(math_('MULTIPLY', ramp(noise(.6, 7), .46, .7), .5), c, (.4, .4, .36), 'MULTIPLY')
    elif key == 'thatch': d, nm = pic('thatch_roof_angled', 0, .5); c = mix(.7, hsv(d, .8, 1.5), (.62, .5, .33), 'MULTIPLY'); c = hsv(c, 1, 1.9)
    elif key == 'straw': d, nm = pic('thatch_roof_angled', 0, .7); c = mix(.8, hsv(d, .5, 2.4), (.8, .62, .33), 'MULTIPLY'); c = hsv(c, 1, 1.5)
    elif key == 'white': d, nm = pic('old_planks_02'); c = mix(.8, hsv(d, .1, 2.2), (.72, .70, .64), 'MULTIPLY'); c = hsv(c, 1, 1.25)
    elif key == 'char': d, nm = pic('weathered_brown_planks'); c = hsv(d, .3, .13)
    elif key == 'logs':
        d, nm = pic('weathered_brown_planks', 0, .8); c = hsv(d, .75, .85); per = math_('MODULO', math_('ADD', sep.outputs[1], 8.), .3); c = mix(math_('MULTIPLY', math_('LESS_THAN', per, .06), .75), c, (.12, .1, .08), 'MULTIPLY')
    elif key == 'rubble':
        a_, nm = pic('rustic_stone_wall', .4, 1.6); c = mix(ramp(noise(1.6, 6), .42, .58), hsv(a_, .55, 1.15), hsv(tex('brick_wall_09', 'd', .9, 1.7), .85, .8)); c = mix(ramp(noise(.8, 7), .5, .75), c, (.5, .47, .43), 'MULTIPLY')
    elif key == 'planks': d, nm = pic('old_planks_02'); c = hsv(d, .9, .82)
    elif key == 'beam': d, nm = pic('weathered_brown_planks'); c = hsv(d, .7, .42)
    elif key == 'door': d, nm = pic('old_planks_02'); c = hsv(d, 1.1, .5)
    elif key == 'shutg': d, nm = pic('old_planks_02'); c = mix(.75, hsv(d, .2, 1.6), (.22, .33, .25), 'MULTIPLY')
    elif key == 'shutr': d, nm = pic('old_planks_02'); c = mix(.75, hsv(d, .2, 1.6), (.38, .17, .12), 'MULTIPLY')
    elif key == 'cobble': d, nm = pic('cobblestone_floor_08'); c = hsv(d, .8, .85)
    elif key == 'roofearth': d, nm = pic('rough_plaster_03', 0, .6); c = mix(.4, hsv(d, .6, 1.5), (.6, .5, .36))
    else: c = mix(0., {'dark': (.012, .011, .012), 'iron': (.05, .05, .055), 'clothred': (.42, .10, .07), 'clothoch': (.60, .42, .18)}[key], (0., 0., 0.))
    em = N.new('ShaderNodeEmission'); em.name = 'EMIT'; L.new(c, em.inputs[0]); L.new(c, bs.inputs['Base Color'])
    if nm is not None: n = N.new('ShaderNodeNormalMap'); n.uv_map = 'm'; n.inputs['Strength'].default_value = 1.; L.new(nm, n.inputs['Color']); L.new(n.outputs[0], bs.inputs['Normal'])
    bs.inputs['Roughness'].default_value = .9; m['c'] = 1; return m, c.node.name, c.name
MATS = {}
def mat(k):
    if k not in MATS: MATS[k] = material(k)
    return MATS[k][0]

# ---------------------------------------------------------------- atlas packing
def pack(sets, size, pad):
    """Shelf packing of all polygons (shared ones once); the scale is searched so that everything fits."""
    rects = {}
    for hi, F in enumerate(sets):
        for fi, f in enumerate(F):
            uv = np.array(f['uv']); lo, hi_ = uv.min(0), uv.max(0); w, h = np.maximum(hi_ - lo, .02); f['lo'], f['key'] = lo, ('s', *f['share']) if f['share'] else (hi, fi); rects.setdefault(f['key'], (w, h, f['dens'], f))
    K = sorted(rects, key=lambda k: -max(2, rects[k][1] * rects[k][2]))
    def attempt(s):
        x = y = pad; row = 0; pos = {}
        for k in K:
            w, h, d, _ = rects[k]; w = max(2, math.ceil(w * d * s)); h = max(2, math.ceil(h * d * s))
            if w > size - 2 * pad: w = size - 2 * pad
            if x + w + pad > size: x = pad; y += row + pad; row = 0
            if y + h + pad > size: return None
            pos[k] = (x, y, w, h); x += w + pad; row = max(row, h)
        return pos
    a, b = 2., 200.
    for _ in range(26):
        m = (a + b) / 2
        if attempt(m): a = m
        else: b = m
    print('ATLAS', size, 'px/m', round(a, 1), 'rects', len(K)); pos = attempt(a)
    for F in sets:
        for f in F:
            x, y, w, h = pos[f['key']]; W, H = rects[f['key']][:2]; uv = (np.array(f['uv']) - f['lo']) / np.maximum(np.array(f['uv']).max(0) - f['lo'], .02); f['at'] = [((x + a * w) / size, (y + b * h) / size) for a, b in uv]
def mesh(name, F, off=(0, 0)):
    vs, fs, um, ua, mi, slots = [], [], [], [], [], []
    for f in F:
        i = len(vs); vs += [(p[0] + off[0], -p[2] - off[1], p[1]) for p in f['P']]; fs.append(tuple(range(i, i + len(f['P'])))); um += f['uv']; ua += f['at']
        if f['mat'] not in slots: slots.append(f['mat'])
        mi.append(slots.index(f['mat']))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); 
    for nme, d in (('m', um), ('atlas', ua)): me.uv_layers.new(name=nme).data.foreach_set('uv', np.array(d, float).ravel())
    for s in slots: me.materials.append(mat(s))
    me.polygons.foreach_set('material_index', mi); me.uv_layers['atlas'].active = True; o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
w = bpy.data.worlds.new('w'); sc.world = w
near = [h.near for _, h, _ in HS]; far = [h.far for _, h, _ in HS]; FS = SIZE // 2; pack(near, SIZE, 3); pack(far, FS, 2)
NO = [mesh(f'n{i}', F, (i * 40, 0)) for i, F in enumerate(near)]; FO = [mesh(f'f{i}', F, (i * 40, 0)) for i, F in enumerate(far)]
def target(img, objs):
    for o in objs:
        for m in o.data.materials:
            nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img; nt.nodes.active = n
def emit(on):
    for m, node, sock in MATS.values(): nt = m.node_tree; nt.links.new(nt.nodes['EMIT' if on else 'Principled BSDF'].outputs[0], nt.nodes['Material Output'].inputs[0])
def sel(objs, act): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = act
def bake(img, objs, typ, samples, **k):
    sc.cycles.samples = samples; target(img, objs); sel(objs, objs[0]); bpy.ops.object.bake(type=typ, margin=4, use_clear=False, uv_layer='atlas', **k)
im = lambda n, s, d: bpy.data.images.new(n, s, s, float_buffer=False, is_data=d)
I = {n: im(n, SIZE, n != 'c') for n in 'cna'}; J = {n: im('f' + n, FS, n != 'c') for n in 'cna'}
for o in FO: o.hide_render = True
emit(True); bake(I['c'], NO, 'EMIT', 1); emit(False); bake(I['n'], NO, 'NORMAL', 1); w.light_settings.distance = 1.6; bake(I['a'], NO, 'AO', 24)
# far version: rays from the simple shell onto the detailed house
fm = bpy.data.materials.new('fm'); fm.use_nodes = True
for o in FO: o.hide_render = False; o.data.materials.clear(); o.data.materials.append(fm); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
for typ, k, smp in (('EMIT', 'c', 2), ('NORMAL', 'n', 2), ('AO', 'a', 12)):
    emit(typ == 'EMIT'); sc.cycles.samples = smp
    for a, b in zip(NO, FO): target(J[k], [b]); sel([a, b], b); bpy.ops.object.bake(type=typ, use_selected_to_active=True, cage_extrusion=.35, max_ray_distance=1.1, margin=3, use_clear=False, uv_layer='atlas')
def px(i): a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], 4)
os.makedirs(f'{OUT}/models', exist_ok=True); tmp = '/tmp/_h.jpg' if not PREV else PREV + '.tmp.jpg'; files = {}
def jpg(a, name, q):
    i = bpy.data.images.new('o', a.shape[1], a.shape[0]); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([a[..., :3], np.ones((*a.shape[:2], 1))], 2).astype(np.float32).ravel()); i.filepath_raw = tmp; i.file_format = 'JPEG'; sc.render.image_settings.quality = q; i.save(quality=q); d = open(tmp, 'rb').read(); print(name, len(d))
    open(f'{OUT}/models/{name}.js', 'w').write('(window.__TWA=window.__TWA||{})["models/%s"]="data:image/jpeg;base64,%s";' % (name, base64.b64encode(d).decode()))
def fill(a, ok):
    """Fills the unused parts of an atlas from their surroundings, so distant mipmaps do not go dark."""
    lv = [(a * ok, ok.astype(np.float32))]
    while lv[-1][0].shape[0] > 1: x, m = lv[-1]; f = lambda z: (z[::2, ::2] + z[1::2, ::2] + z[::2, 1::2] + z[1::2, 1::2]); lv.append((f(x), f(m)))
    out = lv[-1][0] / np.maximum(lv[-1][1], 1e-6)
    for x, m in reversed(lv[:-1]): up = out.repeat(2, 0).repeat(2, 1); out = np.where(m > 0, x / np.maximum(m, 1e-6), up)
    return out
srgb = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
for pre, T, q in (('', I, 86), ('-far', J, 84)):
    c, n, a = px(T['c']), px(T['n']), px(T['a'])[..., :1]; c = c[..., :3]; ok = ((c.sum(2) > .004) & (a[..., 0] > .03))[..., None]; c = fill(c * (.35 + .65 * a ** .9), ok); n = fill(n[..., :3], n[..., 2:3] > .05)
    jpg(np.clip(c, 0, 1), f'houses-{KIT}{pre}', q)
    jpg(n[..., :3], f'houses-{KIT}{pre}-n', q)

# ---------------------------------------------------------------- geometry for the page
def geo(F):
    P, U, Nn, Ix = [], [], [], []
    for f in F:
        i = len(P); p = [np.array(x) for x in f['P']]; n = np.cross(p[1] - p[0], p[-1] - p[0]); n /= max(np.linalg.norm(n), 1e-9); P += [np.round(x * 100) for x in p]; U += [(round(a * 65535), round(b * 65535)) for a, b in f['at']]; Nn += [np.round(n * 127)] * len(p); Ix += [j for k in range(1, len(p) - 1) for j in (i, i + k, i + k + 1)]
    b = np.array(P, np.int16).tobytes(); b += b'\0' * (-len(b) % 4); u = np.array(U, np.uint16).tobytes(); n = np.concatenate([np.array(Nn), np.zeros((len(Nn), 1))], 1).astype(np.int8).tobytes(); x = np.array(Ix, np.uint32).tobytes()
    return b, u, n, x, len(P), len(Ix)
blob, meta = b'', []
for (name, h, k), n, f in zip(HS, near, far):
    e = dict(name=name, w=h.w, d=h.d, **k)
    for key, F in (('near', n), ('far', f)):
        b, u, nn, x, nv, ni = geo(F); e[key] = dict(n=nv, t=ni, p=len(blob), u=len(blob) + len(b), q=len(blob) + len(b) + len(u), i=len(blob) + len(b) + len(u) + len(nn)); blob += b + u + nn + x
    e['h'] = round(max(p[1] for q in n for p in q['P']), 1); meta.append(e); print(name, 'tris', e['near']['t'] // 3, e['far']['t'] // 3, 'h', e['h'])
open(f'{OUT}/models/houses-{KIT}.geo.js', 'w').write('(window.__TWA=window.__TWA||{})["models/houses-%s.geo"]=%s;' % (KIT, json.dumps(dict(parts=meta, bin=base64.b64encode(blob).decode())))); print('GEO', len(blob))
if PREV:
    for o in NO: o.hide_render = True
    im2 = {}
    for pre, objs, T, row in (('n', NO, I, 0), ('f', FO, J, 1)):
        m = bpy.data.materials.new('v' + pre); m.use_nodes = True; nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = T['c']; u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'atlas'; nt.links.new(u.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], nt.nodes['Principled BSDF'].inputs[0]); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
        t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = T['n']; nt.links.new(u.outputs[0], t2.inputs[0]); nn = nt.nodes.new('ShaderNodeNormalMap'); nn.uv_map = 'atlas'; nt.links.new(t2.outputs[0], nn.inputs[1]); nt.links.new(nn.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal'])
        x = 0
        for o, (nm_, h, k) in zip(objs, HS): o.hide_render = False; o.data.materials.clear(); o.data.materials.append(m); o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons)); i = int(o.name[1:]); x += h.w / 2 + 1; o.location = (x - i * 40, row * 34, 0); x += h.w / 2 + 1
    bpy.ops.mesh.primitive_plane_add(size=400); sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (.75, .1, -.6); sc.collection.objects.link(sun); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .62, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = x + 6; cam.location = (x / 2 - 40, -90, 62); cam.rotation_euler = (math.radians(60), 0, math.radians(-24)); from mathutils import Vector; cam.location = Vector((x / 2, 14, 4)) + Vector((-.36, -.8, .5)).normalized() * 160; cam.rotation_euler = (Vector((x / 2, 14, 4)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1500, 800; sc.cycles.samples = 10; sc.render.filepath = PREV; sc.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
