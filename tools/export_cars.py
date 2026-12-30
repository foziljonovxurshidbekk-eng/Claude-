# Mashinalarni maketdagi asl shakli va teksturasi bilan GLB ga chiqaradi (ichki salon olinmaydi)
import bpy,sys,re
bpy.ops.wm.open_mainfile(filepath=sys.argv[1],use_scripts=False)
i=sys.argv[3]; c=bpy.data.collections['Mashina'+i]
HIDE=re.compile(r'mat_salon|leather|gauges|inside|seat|carpet|button|lcd|belt|steer|mat_brakes|chassis',re.I)
print('MATS',sorted({(m.name if m else '-') for o in c.objects if o.type=='MESH' for m in o.data.materials}))
sc=bpy.data.scenes.new('x'); bpy.context.window.scene=sc
for o in list(c.objects):
    if o.type=='MESH' and all(m and HIDE.search(m.name) for m in o.data.materials) : continue
    if o.name not in sc.collection.objects: sc.collection.objects.link(o)
bpy.ops.export_scene.gltf(filepath=sys.argv[2]+f'/car{i}.glb',use_active_scene=True,export_yup=True,export_animations=False,export_apply=True,export_image_format='AUTO')
