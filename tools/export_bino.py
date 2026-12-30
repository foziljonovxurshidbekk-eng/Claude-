"""Maketdagi binoni (Blok) va brend yozuvlarini chiqaradi (moslash.py: chizma o'lchami, 5 qavat), hamda derazalar ko'rinishi va soya (AO) xaritasini."""
import bpy,sys,json,base64,collections,re,os,math
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from moslash import adapt, street, extra
SRC,OUT=sys.argv[1:3]; W=set(sys.argv[3].split(','))
bpy.ops.wm.open_mainfile(filepath=SRC,use_scripts=False); sc=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get()
def tris(o):
    ev=o.evaluated_get(dg) if o.name in sc.objects else o; me=ev.to_mesh(); me.calc_loop_triangles(); n=len(me.vertices)
    v=np.empty(n*3,'f'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); m=np.array(o.matrix_world); v=v@m[:3,:3].T+m[:3,3]
    t=np.empty(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3); mi=np.empty(len(t),'i'); me.loop_triangles.foreach_get('material_index',mi)
    if np.linalg.det(m[:3,:3])<0: t=t[:,::-1]
    return v,t.copy(),mi,[x.name if x else '-' for x in o.data.materials] or ['-']
def pack(v,t):
    v=np.stack([v[:,0],v[:,2],-v[:,1]],1); q=np.round(v*2000)/2000; u,inv=np.unique(q,axis=0,return_inverse=True); t=inv.reshape(-1)[t]
    t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; lo,hi=u.min(0),u.max(0); s=np.maximum(hi-lo,1e-6)
    p=np.round((u-lo)/s*65535).astype('<u2'); i=t.astype('<u4' if len(u)>65535 else '<u2'); b=lambda a:base64.b64encode(a.tobytes()).decode()
    return {'lo':[round(float(x),4) for x in lo],'s':[round(float(x),5) for x in s],'p':b(p),'i':b(i),'w':4 if i.dtype.itemsize==4 else 2,'n':len(t)}
B=bpy.data.collections['Blok']
if 'geo' in W:
    g=collections.defaultdict(lambda:[[],[],0]); objs=[o for o in B.all_objects if o.type=='MESH']+[o for o in sc.objects if o.name.startswith('belgi_') and o.type in('MESH','FONT')]
    n=0; OY=[]
    for o in objs:
        v,t,mi,nm=tris(o)
        if o.name.startswith('belgi_') and v[:,0].mean()<-30: continue
        src=v; v,keep,old=adapt(o.name,v,t); ok=keep[t[:,0]]; t,mi=t[ok],mi[ok]
        if o.name.startswith('belgi_') and src[:,0].mean()<-30: continue
        if not len(t): n+=o.name.startswith('belgi_'); continue
        parts=[(np.arange(len(t)),v)] if o.name.startswith(('belgi_','dokon')) else street(o.name,v.copy(),t)
        if o.name.startswith('belgi_') and v[:,1].mean()>0:
            c=(v[:,0].min()+v[:,0].max())/2
            if 10<abs(c)<15: s=12.515*np.sign(c); v[:,0]=s+(v[:,0]-s)*.72; v[:,2]=3.15+(v[:,2]-3.42)*.72
        T0,M0,X0=t,mi,v[:,0]
        if not parts: continue
        t=np.concatenate([T0[a]+q*len(v) for q,(a,_) in enumerate(parts)]); mi=np.concatenate([M0[a] for a,_ in parts])
        old=np.tile(old,len(parts)); oldx=np.tile(X0,len(parts)); v=np.concatenate([b for _,b in parts])
        if any(m=='oyna' for m in nm):
            sel=t[[nm[min(k,len(nm)-1)]=='oyna' for k in mi]]
            OY.extend([[round(float(f),3) for f in (a.min(),a.max(),b.min(),b.max())] for a,b in zip(old[sel].reshape(-1,36),oldx[sel].reshape(-1,36))])
        n+=o.name.startswith('belgi_')
        for k in np.unique(mi):
            tt=t[mi==k]; use,inv=np.unique(tt,return_inverse=True); key=nm[min(k,len(nm)-1)]
            e=g[key]; e[1].append(inv.reshape(-1,3)+e[2]); e[0].append(v[use]); e[2]+=len(use)
    for key,v,t in extra(): e=g[key]; e[1].append(t+e[2]); e[0].append(v); e[2]+=len(v)
    out={k:pack(np.concatenate(a),np.concatenate(b)) for k,(a,b,_) in g.items()}; out['oyna']['v']=OY; assert len(OY)*12==out['oyna']['n']; json.dump(out,open(OUT+'/bino.json','w'),separators=(',',':')); print('belgi',n,{k:v['n'] for k,v in out.items()})
    print('chiroqlar',[(o.name,o.data.type,o.data.energy) for o in B.all_objects if o.type=='LIGHT'])
def setup(w,h):
    s=bpy.data.scenes.new('r'); bpy.context.window.scene=s; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.use_adaptive_sampling=False; s.render.image_settings.file_format='PNG'; s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    s.render.resolution_x=w; s.render.resolution_y=h; c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); c.data.type='ORTHO'; c.data.clip_end=500; s.collection.objects.link(c); s.camera=c; return s,c
VIEWS={'old':((0,-60,10.75),(math.pi/2,0,0),52.6,21.5),'orqa':((0,60,10.75),(math.pi/2,0,math.pi),52.6,21.5),'yon':((60,0,10.75),(math.pi/2,0,math.pi/2),12.8,21.5)}
if 'oyna' in W:
    s,c=setup(100,100); s.cycles.samples=24; s.cycles.use_denoising=False; wd=bpy.data.worlds.new('w'); s.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.8
    for o in B.all_objects:
        if o.type=='MESH' and any(m and m.name=='oyna' for m in o.data.materials): s.collection.objects.link(o)
    for k,(p,r,w,h) in VIEWS.items():
        px=88 if k!='yon' else 60; s.render.resolution_x=int(w*px); s.render.resolution_y=int(h*px); c.location=p; c.rotation_euler=r; c.data.ortho_scale=max(w,h); s.render.filepath=f'{OUT}/oyna-{k}.png'; s.render.film_transparent=True; bpy.ops.render.render(write_still=True)
if 'ao' in W:
    s,c=setup(100,100); s.cycles.samples=48; s.cycles.use_denoising=False; s.view_settings.view_transform='Raw'; hide=re.compile(r'^(oyna|rom|impost|tabaqa|rezina|balkon|tutqich|panjara|yon_(tut|pan|oyna|rom|imp|tab|rez)|fin|soyabon|kirish_soy|dokon_(rom|tut|shi|chi)|tokcha|zina|shamol)')
    m=bpy.data.materials.new('ao'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); a=nt.nodes.new('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value=2.2; a.samples=4; e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(a.outputs['AO'],e.inputs[0]); nt.links.new(e.outputs[0],o.inputs[0]); s.view_layers[0].material_override=m
    for o in B.all_objects:
        if o.type=='MESH': s.collection.objects.link(o); o.visible_camera=not hide.match(o.name)
    for k in ('old','orqa'):
        p,r,w,h=VIEWS[k]; s.render.resolution_x=int(w*30); s.render.resolution_y=int(h*30); c.location=p; c.rotation_euler=r; c.data.ortho_scale=w; s.render.filepath=f'{OUT}/ao-{k}.png'; bpy.ops.render.render(write_still=True)
