"""Renders the glass plates that readme.js lays text over. Only needed to change the 3D itself;
the finished plates are kept in scripts/readme/plates.
blender -b --factory-startup -P "Glass Scenes.py" -- OUTDIR WIDTH SAMPLES THREADS JOB [JOB ...] [set=DIR] [frames=A-B]
JOB is one of hero, swing, bars, empty, stores, followed by dark or light: hero-dark, bars-light ...
swing is the hero's turning H, one picture per frame.
set= is the folder with the trailer's "Build Scenes.py" (materials, studio, geometry)."""
import sys, os, math, time, importlib.util
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)); args = sys.argv[sys.argv.index('--') + 1:]
opt = dict(a.split('=', 1) for a in args if '=' in a)
SET = opt.get('set', os.path.join(HERE, '..', '..', 'Trailer', 'Blender'))
sp = importlib.util.spec_from_file_location('build', os.path.join(SET, 'Build Scenes.py')); B = importlib.util.module_from_spec(sp); sp.loader.exec_module(B)
PX, R = B.PX, B.R
FRAMES = 32                       # one swing of the H, played there and back
YAW = (-52, -14)
SWING = (90, 790, -372, 460)       # the part of the hero that moves
first, last = (int(x) for x in opt.get('frames', f'0-{FRAMES - 1}').split('-'))

_studio = B.studio
def lit(dark):
    B.studio = lambda _=False, fstop=.5, focus=12: _studio(dark, fstop, focus)

def crop(x0, x1, z0, z1):
    """Render only this part of the layout (px from the centre, z up)."""
    r = bpy.context.scene.render; h = 1920*r.resolution_y/r.resolution_x; r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x = .5 + x0/1920, .5 + x1/1920; r.border_min_y, r.border_max_y = .5 + z0/h, .5 + z1/h

def night():
    """Clearer panes and a warm light behind the amber one, so it glows with the lights off."""
    for n in B.M['pane'].node_tree.nodes:
        if n.type == 'MIX_SHADER' and not n.inputs[0].is_linked: n.inputs[0].default_value = .045
def glow(x, z, size, power): B.S['area']((x*PX, 3.2, z*PX), (x*PX, 0, z*PX), size, power, (1, .74, .28))

def bars(dark, panes=True):
    B.studio(fstop=.3)
    # With the lights off the text is white, so the phone moves up, clear of it.
    B.phone((.25, 2.3, 1.2), (0, 6, -14), .84) if dark else B.phone((.25, 2.3, .28), (0, 6, -14), 1.12)
    if not panes: return
    if dark: night(); glow(-790, -100, (3.4, 4.2), 100)
    for x, v, m in ((-600, 2600, 'amber'), (-200, 1927, 'pane'), (200, 1967, 'pane'), (600, 2033, 'pane')):
        h = v/2600*600; B.slab(330*PX, h*PX, .62, .1, B.M[m], (x*PX, .31, (h/2 - 390)*PX), .045)

def empty(dark): bars(dark, False)   # the same set before the panes arrive

def stores(dark):
    B.shot('4')
    if not dark: return
    night(); bpy.data.materials['table'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.012, .012, .013, 1)
    tile = next(o for o in bpy.data.objects if o.type == 'CURVE' and o.data.materials[0] == B.M['amber'])
    B.slab(.8, .8, .02, .18, B.mat('lamp', (1, .62, .06, 1), 1, emit=2.2), (tile.location.x, .2, tile.location.z), .005, tile.parent)

def hero(dark):
    """The H over four slabs that become the buttons. 1920 x 1240, so the slabs stand in the front."""
    B.studio(fstop=2); r = bpy.context.scene.render; r.resolution_y = r.resolution_x*1240//1920
    near = 1.5; y = 12/near - 12   # at this depth everything looks 1.5 times as big
    for i in range(4): B.slab(400/near*PX, 176/near*PX, .3, .1, B.M['pane' if i else 'amber'], ((i - 1.5)*480/near*PX, y, -1.755 + 88/near*PX), .03)
    if dark:
        night(); B.S['area']((3.5, 4, 1), (1, 0, 0), (3, 3), 80, (1, .74, .28)); B.S['area']((-1, 4.5, 2.5), (1.5, 0, 0), (1, 4), 90, (1, .8, .4))
        B.S['area']((-3.2, -2.4, -1.2), (-2.16, y, -1.5), (1.4, .7), 60, (1, .74, .28))
    g = B.group((1.95, .3, .3), (0, 0, -33), 3.0); B.solid(B.H, .3, B.M['amber'], edge=.035, parent=g, seg=6); return g

def render(name):
    bpy.context.scene.render.filepath = os.path.join(B.OUT, name + '.png'); t = time.time(); bpy.ops.render.render(write_still=True); print(f'JOB {name} {time.time() - t:.1f}s', flush=True)

if __name__ == '__main__':
    os.makedirs(B.OUT, exist_ok=True)
    for job in (a for a in args[4:] if '=' not in a):
        kind, theme = job.split('-'); swing = kind == 'swing'; lit(theme == 'dark'); made = globals()['hero' if swing else kind](theme == 'dark')
        bpy.context.scene.render.use_persistent_data = True
        if not swing: render(job); continue
        crop(*SWING)
        for i in range(first, last + 1):
            if os.path.exists(os.path.join(B.OUT, f'{job}-{i:02d}.png')): continue
            made.rotation_euler = (0, 0, R(YAW[0] + (YAW[1] - YAW[0])*i/(FRAMES - 1))); render(f'{job}-{i:02d}')
