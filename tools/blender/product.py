# Product picture of the named tray and wheel stand, in black PETG with fine print lines. Runs through run.py.
# Values: tray, stand (STL files), out (PNG). Full paths.
import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
def mat(name,c,r):
    m=bpy.data.materials.new(name); m.use_nodes=True; p=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED"); p.inputs["Base Color"].default_value=c; p.inputs["Roughness"].default_value=r; return m
petg=mat("Black PETG",(0.012,0.013,0.016,1),0.34); blue=mat("Cobalt",(0.004,0.045,0.70,1),0.6)
nt=petg.node_tree; p=next(n for n in nt.nodes if n.type=="BSDF_PRINCIPLED"); tc=nt.nodes.new("ShaderNodeTexCoord"); w=nt.nodes.new("ShaderNodeTexWave"); w.bands_direction="Z"; w.inputs["Scale"].default_value=1.6; b=nt.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value=0.12; b.inputs["Distance"].default_value=0.1
nt.links.new(tc.outputs["Object"],w.inputs["Vector"]); nt.links.new(w.outputs[0],b.inputs["Height"]); nt.links.new(b.outputs[0],p.inputs["Normal"])
def part(f,loc,rot):
    bpy.ops.wm.stl_import(filepath=f); o=bpy.context.object; o.data.materials.clear(); o.data.materials.append(petg)
    bb=[Vector(v) for v in o.bound_box]; c=sum(bb,Vector())/8; z=min(v.z for v in bb); o.data.transform(__import__("mathutils").Matrix.Translation((-c.x,-c.y,-z))); o.location=loc; o.rotation_euler=(0,0,rot); return o
part(ARGS["tray"],(-48,0,0),0.12); part(ARGS["stand"],(72,12,0),-0.25)
bpy.ops.mesh.primitive_plane_add(size=3000); bpy.context.object.data.materials.append(blue)
def light(loc,size,e):
    d=bpy.data.lights.new("a","AREA"); d.size=size; d.energy=e; o=bpy.data.objects.new("a",d); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,10))-o.location).to_track_quat("-Z","Y").to_euler()
light((-220,160,300),200,3.2e6); light((260,-60,180),120,1.3e6); light((0,330,120),260,2.2e6)
cd=bpy.data.cameras.new("c"); cd.lens=62; cd.clip_end=5000; co=bpy.data.objects.new("c",cd); bpy.context.collection.objects.link(co); co.location=(60,-330,300); co.rotation_euler=(Vector((6,0,10))-co.location).to_track_quat("-Z","Y").to_euler()
s=bpy.context.scene; s.camera=co; s.render.engine="CYCLES"; s.cycles.samples=48; s.cycles.use_denoising=True; s.render.resolution_x=1500; s.render.resolution_y=1125; s.view_settings.view_transform="Standard"; s.view_settings.exposure=0
s.render.filepath=ARGS["out"]; bpy.ops.render.render(write_still=True); print("done")
