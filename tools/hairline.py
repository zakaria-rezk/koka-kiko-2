import math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

INK = (10, 12, 26)
W = 255

def disk(r):
    y, x = np.ogrid[-r:r+1, -r:r+1]
    return (x*x + y*y) <= r*r

def comp_at(mask, pt, box=None, structure=None):
    m = mask
    if box is not None:
        x0, y0, x1, y1 = box
        m = np.zeros_like(mask); m[y0:y1, x0:x1] = mask[y0:y1, x0:x1]
    lab, _ = ndi.label(m, structure=structure if structure is not None else np.ones((3,3)))
    x, y = pt
    l = lab[y, x]
    if l == 0:
        return np.zeros_like(mask), 0
    return lab == l, int((lab == l).sum())

def snap(mask, pt, rad=60, want=True):
    x, y = pt
    for r in range(0, rad):
        for dy in range(-r, r+1):
            for dx in range(-r, r+1):
                if max(abs(dx), abs(dy)) != r:
                    continue
                xi, yi = x+dx, y+dy
                if 0 <= yi < mask.shape[0] and 0 <= xi < mask.shape[1] and mask[yi, xi] == want:
                    return (xi, yi)
    return pt

def run(name, specs, t=6, pen=5):
    im = Image.open(f'/tmp/solid-{name}.png').convert('RGB')
    ink = np.asarray(im).astype(int).mean(axis=2) < 190
    out = np.asarray(im).copy()


    info = []
    for sp in specs:
        solid = ndi.binary_erosion(ink, structure=disk(sp.get('core_r', 3)))
        hs = snap(solid, sp['hair_seed'], 60, True)
        fs = snap(~ink, sp['face_seed'], 50, True)
        if sp.get('all_cores'):
            cm = np.zeros_like(ink); cm[sp['box'][1]:sp['box'][3], sp['box'][0]:sp['box'][2]] = solid[sp['box'][1]:sp['box'][3], sp['box'][0]:sp['box'][2]]
            if sp.get('poly'):
                pm0 = Image.fromarray(np.zeros_like(ink).astype('uint8'))
                ImageDraw.Draw(pm0).polygon(sp['poly'], fill=255)
                cm = cm & (np.asarray(pm0) > 0)
            cl, cn = ndi.label(cm, structure=np.ones((3,3)))
            sizes0 = ndi.sum(cm, cl, range(1, cn+1))
            hair_core = np.isin(cl, [i+1 for i, sz in enumerate(sizes0) if sz >= 300])
            hsz = int(hair_core.sum())
        else:
            hair_core, hsz = comp_at(solid, hs, sp['box'])
        face_white, fsz = comp_at(~ink, fs, sp.get('facebox'), structure=np.ones((3,3)))
        face_protect = ndi.binary_dilation(ndi.binary_fill_holes(face_white), structure=disk(5))
        protect = face_protect.copy()
        for bs in sp.get('body_seeds', []):
            bp = snap(~ink, bs, 40, True)
            body_white, bsz = comp_at(~ink, bp, None, structure=np.ones((3,3)))
            protect |= ndi.binary_dilation(ndi.binary_fill_holes(body_white), structure=disk(6))
        for poly in sp.get('bows', []):
            pm = np.zeros_like(ink)
            pp = Image.fromarray((pm * 255).astype('uint8'))
            ImageDraw.Draw(pp).polygon(poly, fill=255)
            pm = np.asarray(pp) > 0
            protect |= ndi.binary_dilation(ink & pm, structure=disk(2))
        H = ndi.binary_fill_holes(ndi.binary_dilation(hair_core, structure=disk(sp.get('core_r', 3) + 1))) & ~protect
        if sp.get('poly'):
            pm2 = Image.fromarray(np.zeros_like(ink).astype('uint8'))
            ImageDraw.Draw(pm2).polygon(sp['poly'], fill=255)
            H = H & (np.asarray(pm2) > 0)
        lab3, n3 = ndi.label(H, structure=np.ones((3,3)))
        if n3:
            sizes = ndi.sum(H, lab3, range(1, n3+1))
            H = np.isin(lab3, [i+1 for i, s in enumerate(sizes) if s >= 300])
        info.append((name, hsz, fsz, int(H.sum()), hs, fs))
        sp['_H'] = H; sp['_protect'] = protect; sp['_facep'] = face_protect

    for sp in specs:
        H = sp['_H']; protect = sp['_protect']
        out[H] = (W, W, W)
        band = H & ~ndi.binary_erosion(H, structure=disk(t))
        band = band & ~ndi.binary_dilation(sp['_facep'], structure=disk(2))
        out[band] = INK
        sp['_safe'] = ndi.binary_erosion(H, structure=disk(t + 6)) & ~ndi.binary_dilation(protect, structure=disk(8))
        sp['_ok'] = ndi.binary_erosion(H, structure=disk(3)) & ~ndi.binary_dilation(protect, structure=disk(3))

    img = Image.fromarray(out)
    dr = ImageDraw.Draw(img)
    for sp in specs:
        if sp['style'] == 'curly':
            draw_spirals(dr, sp['_safe'], sp, pen, sp['_ok'])
        else:
            draw_waves(dr, sp['_safe'], sp, pen, sp['_ok'])

    b = np.asarray(img).astype(int)
    ink2 = b.mean(axis=2) < 190
    lab4, n4 = ndi.label(ink2, structure=np.ones((3,3)))
    if n4:
        sizes = ndi.sum(ink2, lab4, range(1, n4+1))
        small = [i+1 for i, s in enumerate(sizes) if s < 120]
        if small:
            arr = np.asarray(img).copy(); arr[np.isin(lab4, small)] = (W, W, W); img = Image.fromarray(arr)
    img.save(f'/tmp/hl-{name}.png')
    for r in info:
        print(r)

def inside(mask, x, y):
    xi, yi = int(round(x)), int(round(y))
    return 0 <= yi < mask.shape[0] and 0 <= xi < mask.shape[1] and mask[yi, xi]

def spread_pick(cands, box, n, cell=56):
    x0, y0, x1, y1 = box
    cells = {}
    for c in cands:
        key = ((c[0]-x0)//cell, (c[1]-y0)//cell)
        cur = cells.get(key)
        if cur is None or c[-1] > cur[-1]:
            cells[key] = c
    picks = list(cells.values())
    picks.sort(key=lambda c: (c[1], c[0]))
    if len(picks) > n:
        picks = [picks[i] for i in np.linspace(0, len(picks)-1, n).astype(int)]
    return picks

def farthest(cands, n):
    if not cands:
        return []
    cx = sum(c[0] for c in cands) / len(cands)
    cy = sum(c[1] for c in cands) / len(cands)
    first = min(cands, key=lambda c: (c[0]-cx)**2 + (c[1]-cy)**2)
    chosen = [first]
    while len(chosen) < n:
        best, bd = None, -1
        for c in cands:
            d = min((c[0]-p[0])**2 + (c[1]-p[1])**2 for p in chosen)
            if d > bd:
                bd, best = d, c
        if best is None or bd < 30**2:
            break
        chosen.append(best)
    return chosen

def draw_waves(dr, safe, sp, pen, ok=None):
    ok = safe if ok is None else ok
    x0, y0, x1, y1 = sp['box']
    cands = []
    for yy in range(y0, y1, 12):
        for xx in range(x0, x1, 12):
            if not inside(safe, xx, yy):
                continue
            rl = 0
            while rl < 400 and inside(ok, xx, yy + rl):
                rl += 1
            if rl >= 70:
                cands.append((xx, yy, rl))
    chosen = spread_pick(cands, sp['box'], sp.get('n', 7))
    for i, (xx, yy, rl) in enumerate(chosen):
        amp = 7.0 if i % 2 == 0 else 5.0
        per = 52.0 if i % 3 else 40.0
        pts = []
        for k in range(int(rl * 0.92)):
            px = xx + amp * math.sin(2 * math.pi * k / per + i * 1.7)
            py = yy + k
            if not inside(ok, px, py):
                break
            pts.append((px, py))
        if len(pts) > 12:
            dr.line(pts, fill=INK, width=pen, joint='curve')

def draw_spirals(dr, safe, sp, pen, ok=None):
    ok = safe if ok is None else ok
    x0, y0, x1, y1 = sp['box']
    dt = ndi.distance_transform_edt(sp['_H'])
    cands = [(xx, yy, dt[yy, xx]) for yy in range(y0, y1, 4) for xx in range(x0, x1, 4) if inside(safe, xx, yy)]
    chosen = [(c[0], c[1]) for c in spread_pick(cands, sp['box'], sp.get('n', 7))]
    base = sp.get('srad', 12)
    step = sp.get('sstep', 2)
    for i, (cx, cy) in enumerate(chosen):
        r = base + (i % 3) * step
        pts = []
        for k in range(90):
            th = k / 90 * 1.6 * 2 * math.pi + i
            rr = 2 + (r - 2) * (k / 90)
            px = cx + rr * math.cos(th); py = cy + rr * math.sin(th)
            if not inside(ok, px, py):
                if len(pts) > 25:
                    break
                pts = []; break
            pts.append((px, py))
        if len(pts) > 20:
            dr.line(pts, fill=INK, width=pen, joint='curve')

SPECS = {
 'koka': [dict(box=(120, 0, 660, 440), hair_seed=(150, 250), face_seed=(345, 180),
               bows=[[(340,4),(412,26),(466,64),(450,96),(400,82),(358,72),(330,46)]], style='wavy', n=7)],
 'kiko': [dict(box=(180, 0, 580, 340), hair_seed=(350, 90), face_seed=(350, 240),
               style='curly', n=6, srad=18, sstep=2)],
 'both': [dict(box=(60, 0, 400, 450), hair_seed=(150, 200), face_seed=(250, 160), core_r=3, all_cores=True,
               poly=[(95,335),(104,255),(118,190),(140,120),(168,62),(205,28),(248,14),(292,20),(330,50),(372,96),(396,152),(406,215),(408,272),(400,330),(385,348),(120,348)],
               bows=[[(288,4),(345,22),(392,52),(380,80),(338,68),(302,58),(280,40)]], style='wavy', n=6),
          dict(box=(410, 90, 660, 350), hair_seed=(500, 190), face_seed=(540, 280),
               style='curly', n=5, srad=16, sstep=2)],
}

if __name__ == '__main__':
    for n in (sys.argv[1:] or ['koka', 'kiko', 'both']):
        run(n, SPECS[n])
