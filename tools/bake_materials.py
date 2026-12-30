"""Maketdagi protsedura materiallarini teksturaga chiqaradi: rang, g'adir-budurlik, normal. python mat.py maket.blend chiqish m1,m2.. [v|h]"""
import bpy,sys,math,os
SRC,OUT,NAMES=sys.argv[1:4]; bpy.ops.wm.open_mainfile(filepath=SRC,use_scripts=False)
mats={}
for spec in NAMES.split(','):
    n,ax,size,px=spec.split(':'); mats[n]=(ax,float(size),int(px))
sc=bpy.data.scenes.new('mat'); bpy.context.window.scene=sc; sc.render.engine='CYCLES'; sc.cycles.samples=int(os.environ.get('SPP','12')); sc.cycles.use_denoising=False; sc.cycles.device='CPU'; sc.cycles.max_bounces=0; sc.cycles.use_adaptive_sampling=False; sc.cycles.pixel_filter_type='BOX'
sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.display_settings.display_device='sRGB'; sc.render.image_settings.file_format='PNG'; sc.world=bpy.data.worlds.new('w')
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); cam.data.type='ORTHO'; sc.collection.objects.link(cam); sc.camera=cam
for n,(ax,size,px) in mats.items():
    me=bpy.data.meshes.new(n); h=size/2; zc=10
    if ax=='v': vs=[(-h,-6.4,zc-h),(h,-6.4,zc-h),(h,-6.4,zc+h),(-h,-6.4,zc+h)]; cam.location=(0,-16.4,zc); cam.rotation_euler=(math.pi/2,0,0)
    else: vs=[(-h,-h,.02),(h,-h,.02),(h,h,.02),(-h,h,.02)]; cam.location=(0,0,10); cam.rotation_euler=(0,0,0)
    me.from_pydata(vs,[],[(0,1,2,3)]); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); m=bpy.data.materials[n].copy(); me.materials.append(m)
    cam.data.ortho_scale=size; sc.render.resolution_x=sc.render.resolution_y=px; nt=m.node_tree; out=next(x for x in nt.nodes if x.type=='OUTPUT_MATERIAL' and x.is_active_output); p=next((x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'),None)
    if not p: print('YOQ',n); continue
    em=nt.nodes.new('ShaderNodeEmission'); nt.links.new(em.outputs[0],out.inputs['Surface'])
    def shot(kind,src=None,val=None):
        for l in list(em.inputs[0].links): nt.links.remove(l)
        if src is not None: nt.links.new(src,em.inputs[0])
        elif val is not None: em.inputs[0].default_value=val
        sc.view_settings.view_transform='Standard' if kind=='c' else 'Raw'; sc.render.filepath=f'{OUT}/{n}-{kind}.png'; bpy.ops.render.render(write_still=True)
    s=p.inputs['Base Color']; shot('c',s.links[0].from_socket if s.links else None,tuple(s.default_value))
    s=p.inputs['Roughness']; v=s.default_value; shot('r',s.links[0].from_socket if s.links else None,(v,v,v,1))
    s=p.inputs['Normal']
    if s.links:
        a=nt.nodes.new('ShaderNodeVectorMath'); a.operation='MULTIPLY_ADD'
        nt.links.new(s.links[0].from_socket,a.inputs[0]); a.inputs[1].default_value=(.5,.5,.5); a.inputs[2].default_value=(.5,.5,.5); shot('n',a.outputs[0])
    print('OK',n,'metal',p.inputs['Metallic'].default_value,'coat',p.inputs['Coat Weight'].default_value); bpy.data.objects.remove(o)
