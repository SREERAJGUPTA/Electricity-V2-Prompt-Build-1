import bpy, math, os
from math import pi, sin, cos
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.render.resolution_x=s.render.resolution_y=400
s.render.resolution_percentage=100
s.render.film_transparent=True
s.world=bpy.data.worlds.new("Studio")
s.world.color=(.32,.34,.4)
m=bpy.data.materials.new("Blue enamel")
m.use_nodes=True
bs=m.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(0.013,0.027,0.057,1)
bs.inputs['Roughness'].default_value=.37
bs.inputs['Metallic'].default_value=.26
N=384
verts=[]
faces=[]
for row,(r,z) in enumerate([(.93,0),(.98,.04),(.98,.23),(.96,.265),(.88,.31),(.69,.34),(.52,.35),(.46,.35)]):
 for j in range(N):
  k=[1,1,1,1,1,.6,.1,0][row]
  a=2*pi*j/N
  radius=r-(.014+.014*cos(32*a))*k
  verts.append((radius*cos(a),radius*sin(a),z+k*.009*cos(32*a)))
  if row:
   p=(row-1)*N+j
   q=(row-1)*N+(j+1)%N
   faces.append((p,q,q+N,p+N))
faces.append(tuple(range(7*N,8*N)))
mesh=bpy.data.meshes.new("Knurl")
mesh.from_pydata(verts,[],faces)
o=bpy.data.objects.new("Selector",mesh)
s.collection.objects.link(o)
o.data.materials.append(m)
for p in mesh.polygons:p.use_smooth=True
for x,y,z,power,size in [(-3,4,4,650,3),(4,-1,2,135,2)]:
 bpy.ops.object.light_add(type='AREA',location=(x,y,z))
 light=bpy.context.object
 light.data.energy=power
 light.data.size=size
 light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,0,6))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.02
s.render.filepath=os.path.abspath('art/dial.png')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/selector.blend'))
bpy.ops.render.render(write_still=True)

