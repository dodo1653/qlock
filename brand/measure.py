import bpy, os, glob, mathutils
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in sorted(glob.glob(os.path.join(os.path.dirname(bpy.data.filepath) or 'D:/cooks/plaintext/brand/ph', '*', '*.gltf'))):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    pts = [o.matrix_world @ mathutils.Vector(c) for o in new for c in o.bound_box]
    mn = [min(p[i] for p in pts) for i in range(3)]; mx = [max(p[i] for p in pts) for i in range(3)]
    print('DIM', os.path.basename(f)[:-5], ['%.3f' % (mx[i]-mn[i]) for i in range(3)], 'min', ['%.3f' % v for v in mn], len(new))
    for o in new: o.select_set(True)
    bpy.ops.object.delete()
