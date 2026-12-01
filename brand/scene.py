# qlock photography: a safecracker's bench, rendered in Cycles from CC0 Poly Haven models.
#   blender -b --python scene.py -- <shot> <out.png> [preview]
import bpy, os, sys, math, mathutils
argv = sys.argv[sys.argv.index('--') + 1:]
SHOT, OUT, PREVIEW = argv[0], argv[1], len(argv) > 2
PH = 'D:/cooks/plaintext/brand/ph'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def imp(name, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, ground=True):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{PH}/{name}/{name}.gltf')
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name + '_root', None); S.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    root.scale = (scale,) * 3; root.rotation_euler = [math.radians(a) for a in rot]
    bpy.context.view_layer.update()
    if ground:
        zs = [(o.matrix_world @ mathutils.Vector(c)).z for o in new if o.type == 'MESH' for c in o.bound_box]
        root.location.z -= min(zs)
    root.location.x += loc[0]; root.location.y += loc[1]; root.location.z += loc[2]
    return root, new

def mat_tex(name, folder, scale=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    def tex(file, cs):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{PH}/tex/{folder}/{file}'); t.image.colorspace_settings.name = cs; nt.links.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    d = tex('Diffuse.jpg', 'sRGB'); hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0.62; hs.inputs['Value'].default_value = 0.42
    nt.links.new(d.outputs['Color'], hs.inputs['Color']); nt.links.new(hs.outputs['Color'], b.inputs['Base Color'])
    r = tex('Rough.jpg', 'Non-Color'); nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
    n = tex('nor_gl.jpg', 'Non-Color'); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m

def plane(name, size, loc, rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=[math.radians(a) for a in rot]); o = bpy.context.object; o.name = name; o.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(scale=True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(); bpy.ops.object.mode_set(mode='OBJECT')
    if mat: o.data.materials.append(mat)
    return o

def flat(name, color, rough=0.6, emit=None, strength=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m

def light(kind, loc, energy, color=(1, 1, 1), size=0.2, aim=None, spot=None):
    d = bpy.data.lights.new('L', kind); d.energy = energy; d.color = color
    if kind in ('AREA',): d.size = size
    if kind == 'SPOT': d.spot_size = math.radians(spot or 60); d.spot_blend = 0.6; d.shadow_soft_size = size
    if kind == 'POINT': d.shadow_soft_size = size
    o = bpy.data.objects.new('L', d); S.collection.objects.link(o); o.location = loc
    if aim: o.rotation_euler = (mathutils.Vector(aim) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o

def world(hdri, strength):
    w = bpy.data.worlds.new('W'); S.world = w; w.use_nodes = True; nt = w.node_tree
    e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(f'{PH}/hdri/{hdri}.hdr')
    bg = nt.nodes['Background']; bg.inputs['Strength'].default_value = strength; nt.links.new(e.outputs['Color'], bg.inputs['Color'])

def camera(loc, aim, lens, focus=None, fstop=2.8):
    c = bpy.data.cameras.new('C'); c.lens = lens; o = bpy.data.objects.new('C', c); S.collection.objects.link(o); S.camera = o; o.location = loc
    o.rotation_euler = (mathutils.Vector(aim) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if focus: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = fstop
    return o


def recolor(objs, sat, val):
    # pull a model's colours toward graphite so the only colour in a shot is the amber light
    for o in objs:
        if o.type != 'MESH': continue
        for ms in o.material_slots:
            m = ms.material
            if not m or not m.use_nodes or m.get('rc'): continue
            nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
            hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val
            if src: nt.links.new(src, hs.inputs['Color'])
            else: hs.inputs['Color'].default_value = b.inputs['Base Color'].default_value
            nt.links.new(hs.outputs['Color'], b.inputs['Base Color']); m['rc'] = 1

def padlock(loc=(0, 0, 0), s=1.0):
    # the qlock mark: an open padlock in clear glass. The shackle is one bent tube (a curve with a round bevel):
    # the long leg sinks into the body, the short leg stands free above it. The keyhole glows amber inside.
    glass = bpy.data.materials.new('glass'); glass.use_nodes = True; b = glass.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.94, 0.96, 1.0, 1); b.inputs['Roughness'].default_value = 0.04; b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = 1.5
    bpy.ops.mesh.primitive_cube_add(size=1, location=(loc[0], loc[1], loc[2] + 0.36 * s)); body = bpy.context.object; body.scale = (0.8 * s, 0.34 * s, 0.64 * s)
    bpy.ops.object.transform_apply(scale=True); bv = body.modifiers.new('b', 'BEVEL'); bv.width = 0.12 * s; bv.segments = 16; bv.limit_method = 'NONE'
    body.data.materials.append(glass); bpy.ops.object.shade_smooth()
    r, lx, rx, top = 0.25 * s, -0.25 * s, 0.25 * s, 1.0 * s
    cu = bpy.data.curves.new('shackle', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.058 * s; cu.bevel_resolution = 10; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); pts = [(lx, 0, 0.55 * s)]
    for i in range(0, 33): t = math.pi * i / 32; pts.append((-r * math.cos(t), 0, top + r * math.sin(t) - r))
    pts = [(lx, 0, 0.55 * s), (lx, 0, top - r)] + pts[2:] + [(rx, 0, 0.8 * s)]
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts): p.co = (c[0] + loc[0] + 0.0, c[1] + loc[1], c[2] + loc[2], 1)
    so = bpy.data.objects.new('shackle', cu); S.collection.objects.link(so); cu.materials.append(glass)
    so.location.x += 0.0; so.rotation_euler.z = math.radians(-16)
    amber = flat('key', (0.02, 0.02, 0.02), 0.3, (1.0, 0.42, 0.06), 3.6)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.075 * s, depth=0.12 * s, vertices=64, location=(loc[0], loc[1] - 0.13 * s, loc[2] + 0.43 * s), rotation=(math.radians(90), 0, 0)); bpy.context.object.data.materials.append(amber)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(loc[0], loc[1] - 0.13 * s, loc[2] + 0.32 * s)); k = bpy.context.object; k.scale = (0.05 * s, 0.06 * s, 0.17 * s); k.data.materials.append(amber)
    return body

WARM = (1.0, 0.72, 0.42)
wood = mat_tex('wood', 'dark_wood', 1.6)
wall = flat('wall', (0.035, 0.04, 0.055), 0.9)
screen_img = f'D:/cooks/plaintext/brand/screen.png'

def laptop_screen(objs):
    # the screen glass: the mesh with the most emissive-looking or darkest face material gets an amber terminal
    for o in objs:
        if o.type != 'MESH': continue
        for i, ms in enumerate(o.material_slots):
            if ms.material and 'screen' in ms.material.name.lower():
                m = bpy.data.materials.new('term'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
                b.inputs['Base Color'].default_value = (0.01, 0.01, 0.01, 1); b.inputs['Roughness'].default_value = 0.15
                if os.path.exists(screen_img):
                    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(screen_img); nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
                else: b.inputs['Emission Color'].default_value = (1, 0.6, 0.2, 1)
                b.inputs['Emission Strength'].default_value = 0.9; o.material_slots[i].material = m
                print('SCREEN', o.name, ms.name)

if SHOT in ('hero', 'herotall'):
    plane('table', (6, 4), (0, 0.2, 0), mat=wood); plane('wall', (12, 8), (0, 1.9, 3.0), rot=(90, 0, 0), mat=wall)
    _, lap = imp('classic_laptop', (-0.98, 0.3, 0), (0, 0, 26)); laptop_screen(lap)
    lr, lamp = imp('desk_lamp_arm_01', (-1.5, 0.62, 0), (0, 0, -35)); recolor(lamp, 0.12, 0.35)
    imp('circuit_board', (-0.5, -0.22, 0), (0, 0, 14))
    imp('screwdrivers_02', (-0.62, -0.7, 0), (0, 0, 64))
    _, ch = imp('metal_tool_chest', (1.06, 0.4, 0), (0, 0, -22)); recolor(ch, 0.08, 0.32)
    imp('bolt_cutters_01', (0.55, -0.3, 0), (90, 0, 112))
    imp('cigarette_case', (0.42, -0.72, 0), (0, 0, -14))
    light('SPOT', (-1.22, 0.56, 0.92), 55, WARM, 0.06, aim=(-0.55, -0.05, 0.05), spot=80)
    light('AREA', (1.4, -1.0, 1.3), 22, (1.0, 0.8, 0.6), 1.0, aim=(1.0, 0.35, 0.25))
    light('AREA', (0, 1.7, 1.5), 30, (0.5, 0.62, 1.0), 3.5, aim=(0, 0, 0))
    world('studio_small_08', 0.03)
    if SHOT == 'hero':
        camera((0, -1.95, 0.42), (0, 0.3, 0.2), 32, focus=2.2, fstop=2.0); S.render.resolution_x, S.render.resolution_y = (2400, 1160)
    else:
        camera((0, -2.15, 0.5), (0, 0.3, 0.52), 24, focus=2.3, fstop=2.2); S.render.resolution_x, S.render.resolution_y = (2400, 1700)


if SHOT == 'board':        # lattice track: the circuit board, macro, amber raking light
    plane('table', (3, 3), (0, 0, 0), mat=wood); plane('wall', (6, 3), (0, 1.4, 1), rot=(90, 0, 0), mat=wall)
    imp('circuit_board', (0, 0, 0), (0, 0, 18), 1.0)
    light('SPOT', (-0.7, 0.4, 0.35), 18, WARM, 0.04, aim=(0, 0, 0.02), spot=60)
    light('AREA', (0.6, -0.6, 0.8), 6, (0.6, 0.7, 1.0), 0.8, aim=(0, 0, 0))
    world('studio_small_08', 0.02)
    camera((0.32, -0.42, 0.24), (0.0, 0.03, 0.02), 60, focus=0.56, fstop=1.8)
    S.render.resolution_x, S.render.resolution_y = (1400, 1000)

if SHOT == 'screen':       # rsa track: the laptop terminal, close, from the side
    plane('table', (3, 3), (0, 0.2, 0), mat=wood); plane('wall', (6, 3), (0, 1.4, 1), rot=(90, 0, 0), mat=wall)
    _, lap = imp('classic_laptop', (0, 0, 0), (0, 0, -18)); laptop_screen(lap)
    light('SPOT', (-0.8, -0.2, 0.9), 30, WARM, 0.06, aim=(0, 0, 0.1), spot=70)
    world('studio_small_08', 0.02)
    camera((0.55, -0.78, 0.38), (-0.02, 0.05, 0.24), 50, focus=0.92, fstop=2.0)
    S.render.resolution_x, S.render.resolution_y = (1400, 1000)

if SHOT == 'chest':        # elliptic track: bolt cutters in front of the closed tool chest
    plane('table', (3, 3), (0, 0.2, 0), mat=wood); plane('wall', (6, 3), (0, 1.4, 1), rot=(90, 0, 0), mat=wall)
    _, ch = imp('metal_tool_chest', (0.1, 0.25, 0), (0, 0, -12)); recolor(ch, 0.08, 0.32)
    imp('bolt_cutters_01', (-0.18, -0.25, 0), (90, 0, 128))
    light('SPOT', (-0.9, -0.4, 1.0), 40, WARM, 0.06, aim=(0, 0.1, 0.25), spot=65)
    light('AREA', (0.9, 0.9, 1.0), 12, (0.55, 0.65, 1.0), 1.5, aim=(0, 0, 0.3))
    world('studio_small_08', 0.02)
    camera((-0.35, -1.25, 0.55), (0.05, 0.15, 0.25), 45, focus=1.3, fstop=2.2)
    S.render.resolution_x, S.render.resolution_y = (1400, 1000)

if SHOT == 'top':          # closing banner: the whole bench from above
    plane('table', (6, 4), (0, 0, 0), mat=wood)
    _, lap = imp('classic_laptop', (-0.9, 0.12, 0), (0, 0, 8)); laptop_screen(lap)
    imp('circuit_board', (-0.25, -0.2, 0), (0, 0, 24)); imp('screwdrivers_02', (0.15, 0.25, 0), (0, 0, 40))
    _, ch = imp('metal_tool_chest', (1.05, 0.15, 0), (0, 0, -6)); recolor(ch, 0.08, 0.32)
    imp('bolt_cutters_01', (0.45, -0.32, 0), (90, 0, 150)); imp('cigarette_case', (0.2, -0.1, 0), (0, 0, 30)); imp('binder_notebook', (-0.3, 0.38, 0), (0, 0, -8))
    light('SPOT', (-1.0, 0.2, 1.3), 90, WARM, 0.1, aim=(-0.4, 0, 0), spot=90)
    light('AREA', (0.8, -0.5, 1.6), 25, (0.6, 0.7, 1.0), 2.0, aim=(0.5, 0, 0))
    world('studio_small_08', 0.02)
    camera((0.05, -0.55, 2.3), (0.05, 0.02, 0), 28, focus=2.3, fstop=4)
    S.render.resolution_x, S.render.resolution_y = (2400, 1100)

if SHOT == 'logo':         # the mark: glass open padlock on black, amber keyhole, soft rim
    padlock((0, 0, 0), 1.0)
    light('AREA', (-1.6, -1.2, 2.0), 260, (1, 1, 1), 2.5, aim=(0, 0, 0.5))
    light('AREA', (1.8, 1.2, 1.2), 160, (1.0, 0.7, 0.42), 1.5, aim=(0, 0, 0.6))
    light('AREA', (0, 2.0, 0.6), 90, (0.55, 0.65, 1.0), 2.0, aim=(0, 0, 0.6))
    world('studio_small_08', 0.25)
    w = S.world.node_tree; mix = w.nodes.new('ShaderNodeMixShader'); lp = w.nodes.new('ShaderNodeLightPath'); bk = w.nodes.new('ShaderNodeBackground'); bk.inputs['Color'].default_value = (0.004, 0.005, 0.008, 1)
    out = w.nodes['World Output']; bg = w.nodes['Background']; w.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac']); w.links.new(bg.outputs['Background'], mix.inputs[1]); w.links.new(bk.outputs['Background'], mix.inputs[2]); w.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    camera((1.15, -2.6, 1.15), (0.06, 0, 0.6), 70)
    S.render.resolution_x, S.render.resolution_y = (1500, 1500)

S.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('GPU?', e)
S.cycles.samples = 24 if PREVIEW else 160; S.cycles.use_denoising = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
if PREVIEW: S.render.resolution_percentage = 40
S.render.filepath = OUT; S.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)
