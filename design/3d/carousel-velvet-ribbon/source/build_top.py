"""Awora Carousel top, "Velvet Ribbon": scalloped-skirt tray with the exact V3 TE receiver.

Print frame (face-down): serving face on the bed at Z=0, skirt grows up (+Z).
Use frame: flip about X; y = distance below the plate = Z - T.
"""
import sys, json, numpy as np, trimesh
import manifold3d as mf

REF = '/private/tmp/claude-501/s/286547995660/scratchpad/refpack/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
LOWRES = '--low' in sys.argv

# ---------------- parameters (mm) ----------------
P = dict(
    Rp=105.0,     # plate radius (Ø210)
    T=5.0,        # plate thickness = receiver mounting datum T; entry plane E = T + 8
    Rb0=98.5,     # skirt base radius (recessed backing, outer surface) at the plate
    flare=2.0,    # extra radius at the skirt hem (gentle outward flare)
    t=1.8,        # skirt wall thickness (radial), uniform shell
    N=20,         # arches
    g=1.6,        # half-width of the groove between arches
    D=5.0,        # arch relief depth (outward bulge, hollow behind)
    y0=3.5,       # collar height above the arch apex
    H=30.0,       # skirt depth below the plate (at the grooves)
    sc=2.0,       # extra hem drop at each arch centre (scalloped hem)
    hb=1.0,       # piping bead height (replaces the gold line)
    wb=3.0,       # piping bead width
    ribs=10, rib_w=2.0, rib_h=7.0,   # underside radial ribs (stay below E)
    ring_r=66.0, ring_w=1.8, ring_h=5.0,
    hub_r=44.0, hub_h=7.0,            # conical gusset around the receiver
)
p = P
T = p['T']; E = T + 8.0
Rb_mid = p['Rb0']
W = 2 * np.pi * Rb_mid / p['N']        # arch pitch (arc length at Rb0)
a = W / 2 - p['g']                     # arch half-width
yc = p['y0'] + a                       # dome centre (distance below plate)
P.update(E=E, a=round(a, 3), pitch=round(W, 3))


def to_manifold(V, F):
    return mf.Manifold(mf.Mesh64(vert_properties=np.ascontiguousarray(V, dtype=np.float64),
                                 tri_verts=np.ascontiguousarray(F, dtype=np.uint64)))


def to_trimesh(m):
    g = m.simplify(2e-5).to_mesh64()
    t = trimesh.Trimesh(np.array(g.vert_properties)[:, :3], np.array(g.tri_verts), process=False)
    t.vertices = t.vertices.astype(np.float32).astype(np.float64)
    t.merge_vertices(digits_vertex=6)
    t.update_faces(t.nondegenerate_faces(height=1e-9))
    t.remove_unreferenced_vertices()
    assert t.is_watertight and t.is_winding_consistent and t.volume > 0
    return t


# ---------------- skirt surface field ----------------
def field(theta, y):
    """Outer radius of the skirt at angle theta, depth y below the plate."""
    per = 2 * np.pi / p['N']
    loc = (theta + per / 2) % per - per / 2          # angle from nearest arch centre
    s = loc * Rb_mid                                 # arc length from arch centre
    # signed distance to the arch outline (U-shape: half-disc top + straight sides)
    dy = np.where(y < yc, yc - y, 0.0)
    dist = np.sqrt(s ** 2 + dy ** 2)
    sd = dist - a
    # neighbouring arch (for the shared piping line in the groove)
    s2 = (np.abs(loc) - per) * Rb_mid
    sd2 = np.sqrt(s2 ** 2 + dy ** 2) - a
    sd_out = np.minimum(np.where(sd > 0, sd, np.inf), np.where(sd2 > 0, sd2, np.inf))
    rho = np.clip(dist / a, 0, 1)
    relief = np.where(sd < 0, p['D'] * (1 - rho ** 2), 0.0)
    # piping bead centred in the groove (offset g outside the outline)
    x = (sd_out - p['g']) / p['wb']
    bead = np.where(np.abs(x) < 0.5, p['hb'] * np.cos(np.pi * x) ** 2, 0.0)
    base = p['Rb0'] + p['flare'] * (y / p['H']) ** 2
    return base + relief + bead


def hem(theta):
    per = 2 * np.pi / p['N']
    loc = (theta + per / 2) % per - per / 2
    u = np.clip(np.abs(loc * Rb_mid) / a, 0, 1)
    return p['H'] + p['sc'] * (1 - u ** 2)


def build_skirt():
    n_th = (40 if LOWRES else 160) * p['N']
    th = np.linspace(0, 2 * np.pi, n_th, endpoint=False)
    dy_fine = 0.8 if LOWRES else 0.2
    y_split = yc + 1.0
    rows_top = np.arange(0, y_split, dy_fine)
    n_low = 8 if LOWRES else 24
    hm = hem(th)
    Y = [np.full_like(th, yv) for yv in rows_top]
    for k in range(n_low + 1):
        f = k / n_low
        Y.append(y_split + f * (hm - y_split))
    Y = np.array(Y)                                  # rows x cols
    TH = np.broadcast_to(th, Y.shape)
    Ro = field(TH, Y)
    Ri = Ro - p['t']
    Z = T + Y
    nr, nc = Y.shape
    outer = np.stack([Ro * np.cos(TH), Ro * np.sin(TH), Z], -1).reshape(-1, 3)
    inner = np.stack([Ri * np.cos(TH), Ri * np.sin(TH), Z], -1).reshape(-1, 3)
    V = np.vstack([outer, inner])
    off = nr * nc
    idx = lambda i, j: i * nc + (j % nc)
    F = []
    I, J = np.meshgrid(np.arange(nr - 1), np.arange(nc), indexing='ij')
    I = I.ravel(); J = J.ravel()
    a0, a1, b0, b1 = idx(I, J), idx(I, J + 1), idx(I + 1, J), idx(I + 1, J + 1)
    F += [np.stack([a0, b0, a1], 1), np.stack([a1, b0, b1], 1)]                       # outer
    F += [np.stack([a0 + off, a1 + off, b0 + off], 1), np.stack([a1 + off, b1 + off, b0 + off], 1)]  # inner
    j = np.arange(nc)
    t0, t1 = idx(0, j), idx(0, j + 1)
    F += [np.stack([t0, t1, t0 + off], 1), np.stack([t1, t1 + off, t0 + off], 1)]     # top (plate side)
    l0, l1 = idx(nr - 1, j), idx(nr - 1, j + 1)
    F += [np.stack([l0, l0 + off, l1], 1), np.stack([l1, l0 + off, l1 + off], 1)]     # hem
    F = np.vstack(F)
    m = trimesh.Trimesh(V, F, process=False)
    if m.volume < 0:
        F = F[:, ::-1]
    sk = to_manifold(V, F)
    assert sk.status() == mf.Error.NoError, sk.status()
    if not LOWRES:
        sk = sk.simplify(0.004)
    return sk


def revolve(poly, seg):
    return mf.Manifold.revolve(mf.CrossSection([poly]), seg)


def build():
    seg = 128 if LOWRES else 720
    Rp = p['Rp']
    plate = revolve([(0, 0), (Rp - 0.8, 0), (Rp, 0.8), (Rp, T - 1.2), (Rp - 1.2, T), (0, T)], seg)

    # exact receiver: rigid translation only
    fem = trimesh.load(REF + 'Awora_V3_Female_020_Tight_End_Test.stl')
    rec = to_manifold(fem.vertices + [0, 0, T], fem.faces)

    hub = revolve([(31.0, T), (p['hub_r'], T), (31.0, T + p["hub_h"])], seg)
    ring = revolve([(p['ring_r'] - p['ring_w'] / 2, T), (p['ring_r'] + p['ring_w'] / 2, T),
                    (p['ring_r'] + p['ring_w'] / 2, T + p['ring_h']),
                    (p['ring_r'] - p['ring_w'] / 2, T + p['ring_h'])], seg)
    r_in, r_out = 31.0, p['Rb0'] + 0.9          # rib tip ends inside the groove wall
    ribs = []
    for k in range(p['ribs']):
        ang = np.pi / p['N'] + k * 2 * np.pi / p['ribs']
        b = mf.Manifold.cube([r_out - r_in, p['rib_w'], p['rib_h']]).translate([r_in, -p['rib_w'] / 2, T])
        ribs.append(b.rotate([0, 0, np.degrees(ang)]))
    skirt = build_skirt()
    green = mf.Manifold.batch_boolean([skirt, hub, ring, *ribs, rec], mf.OpType.Add)
    return plate, green, rec, fem


if __name__ == '__main__':
    plate, green, rec, fem = build()
    whole = plate + green
    tag = '_lowres' if LOWRES else ''
    tp, tg, tw = to_trimesh(plate), to_trimesh(green), to_trimesh(whole)
    tp.export(f'{OUT}/plate{tag}.stl'); tg.export(f'{OUT}/green{tag}.stl'); tw.export(f'{OUT}/whole{tag}.stl')
    info = dict(params=P, plate_vol=plate.volume(), green_vol=green.volume(), whole_vol=whole.volume(),
                green_parts=len(green.decompose()), whole_parts=len(whole.decompose()),
                bounds=tw.bounds.tolist(), tris=dict(plate=len(tp.faces), green=len(tg.faces)))
    print(json.dumps(info, indent=1))
