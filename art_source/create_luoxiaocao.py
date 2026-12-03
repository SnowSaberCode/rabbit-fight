import bpy
import math
import os
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND_PATH = os.path.join(ROOT, "art_source", "luoxiaocao.blend")
GLB_PATH = os.path.join(ROOT, "assets", "models", "luoxiaocao.glb")
PREVIEW_PATH = os.path.join(ROOT, "art_source", "luoxiaocao_preview.png")
os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
for data in list(bpy.data.armatures):
    bpy.data.armatures.remove(data)

scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = 30

rabbit_collection = bpy.data.collections.new("LuoXiaocao")
scene.collection.children.link(rabbit_collection)


def move_to_rabbit(obj):
    for collection in list(obj.users_collection):
        collection.objects.unlink(obj)
    rabbit_collection.objects.link(obj)


def material(name, color, roughness=0.82, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat


fur = material("Warm white short fur", (0.86, 0.855, 0.80))
fur_light = material("Cream highlights", (0.96, 0.935, 0.855))
grey = material("Photograph grey", (0.39, 0.405, 0.39))
grey_light = material("Soft grey muzzle", (0.57, 0.575, 0.54))
inner_ear = material("Muted grey pink inner ear", (0.49, 0.43, 0.42))
eye_mat = material("Deep brown eyes", (0.025, 0.022, 0.02), 0.24)
highlight = material("Eye catchlights", (1.0, 0.98, 0.90), 0.18)
nose_mat = material("Grey pink nose", (0.40, 0.27, 0.26), 0.7)
tooth_mat = material("Tiny ivory teeth", (1.0, 0.95, 0.78), 0.65)

arm_data = bpy.data.armatures.new("LuoXiaocaoRig")
arm = bpy.data.objects.new("LuoXiaocaoRig", arm_data)
rabbit_collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")

bone_specs = {
    "root": ((0, 0, 0), (0, 0, 0.25), None),
    "body": ((-0.20, 0, 0.35), (-0.20, 0, 0.90), "root"),
    "head": ((0.38, 0, 0.85), (0.55, 0, 1.42), "body"),
    "jaw": ((0.82, 0, 1.00), (1.06, 0, 0.91), "head"),
    "ear.L": ((0.40, 0.31, 1.48), (0.33, 0.43, 0.63), "head"),
    "ear.R": ((0.40, -0.31, 1.48), (0.33, -0.43, 0.63), "head"),
    "front.L": ((0.40, 0.23, 0.55), (0.52, 0.23, 0.12), "body"),
    "front.R": ((0.40, -0.23, 0.55), (0.52, -0.23, 0.12), "body"),
    "hind.L": ((-0.64, 0.28, 0.58), (-0.27, 0.29, 0.12), "body"),
    "hind.R": ((-0.64, -0.28, 0.58), (-0.27, -0.29, 0.12), "body"),
    "tail": ((-0.92, 0, 0.67), (-1.15, 0, 0.69), "body"),
}
for name, (head, tail, parent) in bone_specs.items():
    bone = arm_data.edit_bones.new(name)
    bone.head = head
    bone.tail = tail
    if parent:
        bone.parent = arm_data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
arm.show_in_front = True
arm.display_type = "WIRE"


def finish_mesh(obj, name, mat, bone):
    obj.name = name
    move_to_rabbit(obj)
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.parent = arm
    group = obj.vertex_groups.new(name=bone)
    group.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    modifier = obj.modifiers.new("Rabbit skin", "ARMATURE")
    modifier.object = arm
    return obj


def ellipsoid(name, location, scale, mat, bone, rotation=(0, 0, 0), segments=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=location)
    obj = bpy.context.object
    obj.scale = scale
    obj.rotation_euler = rotation
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish_mesh(obj, name, mat, bone)


def cube(name, location, scale, mat, bone, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new("Soft corners", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish_mesh(obj, name, mat, bone)


ellipsoid("Body", (-0.28, 0, 0.66), (0.86, 0.46, 0.57), fur, "body", segments=32, rings=20)
ellipsoid("Chest", (0.24, 0, 0.70), (0.48, 0.40, 0.53), fur_light, "body")
ellipsoid("Head", (0.53, 0, 1.18), (0.54, 0.42, 0.55), fur, "head", segments=32, rings=20)
ellipsoid("Grey nose bridge", (0.86, 0, 1.20), (0.27, 0.30, 0.34), grey_light, "head")
ellipsoid("Muzzle", (0.99, 0, 1.02), (0.26, 0.30, 0.22), grey_light, "head")
ellipsoid("Lower jaw", (0.99, 0, 0.91), (0.21, 0.23, 0.10), fur_light, "jaw")
ellipsoid("Nose", (1.225, 0, 1.075), (0.055, 0.085, 0.052), nose_mat, "head", segments=20, rings=12)

for side, suffix in ((1, "L"), (-1, "R")):
    ellipsoid(f"Ear outer {suffix}", (0.35, side * 0.405, 0.99), (0.225, 0.145, 0.66), grey, f"ear.{suffix}", rotation=(0, side * 0.05, 0), segments=28, rings=18)
    ellipsoid(f"Ear inner {suffix}", (0.38, side * 0.525, 1.00), (0.155, 0.035, 0.50), inner_ear, f"ear.{suffix}", segments=24, rings=16)
    ellipsoid(f"Eye {suffix}", (0.83, side * 0.345, 1.37), (0.09, 0.045, 0.105), eye_mat, "head", segments=24, rings=16)
    ellipsoid(f"Eye glint {suffix}", (0.856, side * 0.383, 1.408), (0.025, 0.013, 0.027), highlight, "head", segments=16, rings=10)
    ellipsoid(f"Cheek {suffix}", (0.88, side * 0.19, 0.99), (0.25, 0.18, 0.18), fur_light, "head")
    ellipsoid(f"Front leg {suffix}", (0.40, side * 0.23, 0.36), (0.18, 0.155, 0.31), fur_light, f"front.{suffix}")
    ellipsoid(f"Front paw {suffix}", (0.56, side * 0.23, 0.13), (0.27, 0.175, 0.125), fur_light, f"front.{suffix}")
    ellipsoid(f"Hind haunch {suffix}", (-0.64, side * 0.28, 0.44), (0.41, 0.255, 0.39), fur, f"hind.{suffix}")
    ellipsoid(f"Hind foot {suffix}", (-0.26, side * 0.29, 0.13), (0.43, 0.19, 0.13), fur_light, f"hind.{suffix}")
    cube(f"Tooth {suffix}", (1.15, side * 0.042, 0.935), (0.07, 0.067, 0.12), tooth_mat, "jaw", bevel=0.015)

ellipsoid("Tail", (-1.06, 0, 0.69), (0.24, 0.25, 0.24), fur_light, "tail", segments=24, rings=16)

arm.animation_data_create()
pose_bones = arm.pose.bones
for pb in pose_bones:
    pb.rotation_mode = "XYZ"


def reset_pose():
    for pb in pose_bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)


def key_pose(frame):
    for pb in pose_bones:
        pb.keyframe_insert(data_path="location", frame=frame, group=pb.name)
        pb.keyframe_insert(data_path="rotation_euler", frame=frame, group=pb.name)


def create_action(name, poses):
    reset_pose()
    action = bpy.data.actions.new(name)
    arm.animation_data.action = action
    for frame, values in poses:
        reset_pose()
        for bone_name, channels in values.items():
            pb = pose_bones[bone_name]
            if "loc" in channels:
                pb.location = channels["loc"]
            if "rot" in channels:
                pb.rotation_euler = channels["rot"]
        key_pose(frame)
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.name = name
    track.mute = True
    arm.animation_data.action = None


create_action("idle", [
    (1, {}),
    (16, {"head": {"rot": (0.025, 0, 0.02)}, "jaw": {"rot": (0.04, 0, 0)}}),
    (32, {"head": {"rot": (-0.02, 0, -0.015)}, "ear.L": {"rot": (0.03, 0.04, 0)}}),
    (48, {}),
])
create_action("hop", [
    (1, {"body": {"loc": (0, -0.07, 0)}, "hind.L": {"rot": (0.25, 0, 0)}, "hind.R": {"rot": (0.25, 0, 0)}}),
    (8, {"body": {"loc": (0, 0.18, 0)}, "front.L": {"rot": (-0.45, 0, 0)}, "front.R": {"rot": (-0.45, 0, 0)}, "hind.L": {"rot": (-0.55, 0, 0)}, "hind.R": {"rot": (-0.55, 0, 0)}}),
    (16, {"body": {"loc": (0, 0.08, 0)}, "front.L": {"rot": (0.25, 0, 0)}, "front.R": {"rot": (0.25, 0, 0)}}),
    (24, {"body": {"loc": (0, -0.06, 0)}, "hind.L": {"rot": (0.35, 0, 0)}, "hind.R": {"rot": (0.35, 0, 0)}}),
    (32, {"body": {"loc": (0, -0.07, 0)}, "hind.L": {"rot": (0.25, 0, 0)}, "hind.R": {"rot": (0.25, 0, 0)}}),
])
create_action("jump_rise", [
    (1, {"body": {"loc": (0, 0.06, 0)}, "front.L": {"rot": (-0.35, 0, 0)}, "front.R": {"rot": (-0.35, 0, 0)}, "hind.L": {"rot": (-0.45, 0, 0)}, "hind.R": {"rot": (-0.45, 0, 0)}, "ear.L": {"rot": (-0.18, 0, 0)}, "ear.R": {"rot": (-0.18, 0, 0)}}),
    (12, {"body": {"loc": (0, 0.08, 0)}, "front.L": {"rot": (-0.4, 0, 0)}, "front.R": {"rot": (-0.4, 0, 0)}, "hind.L": {"rot": (-0.5, 0, 0)}, "hind.R": {"rot": (-0.5, 0, 0)}, "ear.L": {"rot": (-0.20, 0, 0)}, "ear.R": {"rot": (-0.20, 0, 0)}}),
])
create_action("fall", [
    (1, {"front.L": {"rot": (0.25, 0, 0)}, "front.R": {"rot": (0.25, 0, 0)}, "ear.L": {"rot": (0.16, 0, 0)}, "ear.R": {"rot": (0.16, 0, 0)}}),
    (12, {"front.L": {"rot": (0.3, 0, 0)}, "front.R": {"rot": (0.3, 0, 0)}, "ear.L": {"rot": (0.2, 0, 0)}, "ear.R": {"rot": (0.2, 0, 0)}}),
])
create_action("bite", [
    (1, {}),
    (4, {"body": {"loc": (0, 0.04, 0)}, "head": {"rot": (0.38, 0, -0.06)}, "jaw": {"rot": (0.78, 0, 0)}, "ear.L": {"rot": (-0.16, 0, 0)}, "ear.R": {"rot": (-0.16, 0, 0)}}),
    (8, {"head": {"rot": (-0.28, 0, 0.04)}, "jaw": {"rot": (-0.12, 0, 0)}, "ear.L": {"rot": (0.22, 0, 0)}, "ear.R": {"rot": (0.22, 0, 0)}}),
    (12, {"head": {"rot": (0.12, 0, 0)}, "jaw": {"rot": (0.30, 0, 0)}}),
    (16, {}),
])
create_action("hind_kick", [
    (1, {}),
    (6, {"body": {"loc": (0, -0.16, 0)}, "hind.L": {"rot": (0.85, 0, 0)}, "hind.R": {"rot": (0.85, 0, 0)}, "ear.L": {"rot": (0.18, 0, 0)}, "ear.R": {"rot": (0.18, 0, 0)}}),
    (10, {"body": {"loc": (0, 0.18, 0), "rot": (0.12, 0, 0)}, "hind.L": {"rot": (-1.48, 0, 0)}, "hind.R": {"rot": (-1.48, 0, 0)}, "front.L": {"rot": (-0.65, 0, 0)}, "front.R": {"rot": (-0.65, 0, 0)}, "ear.L": {"rot": (-0.30, 0, 0)}, "ear.R": {"rot": (-0.30, 0, 0)}, "tail": {"rot": (-0.35, 0, 0)}}),
    (16, {"body": {"loc": (0, -0.06, 0)}, "hind.L": {"rot": (-0.65, 0, 0)}, "hind.R": {"rot": (-0.65, 0, 0)}, "ear.L": {"rot": (0.20, 0, 0)}, "ear.R": {"rot": (0.20, 0, 0)}}),
    (24, {}),
])
create_action("drop_kick", [
    (1, {"front.L": {"rot": (-0.5, 0, 0)}, "front.R": {"rot": (-0.5, 0, 0)}, "hind.L": {"rot": (-0.85, 0, 0)}, "hind.R": {"rot": (-0.85, 0, 0)}}),
    (12, {"front.L": {"rot": (-0.5, 0, 0)}, "front.R": {"rot": (-0.5, 0, 0)}, "hind.L": {"rot": (-0.85, 0, 0)}, "hind.R": {"rot": (-0.85, 0, 0)}}),
])
create_action("chew", [
    (1, {"jaw": {"rot": (0.02, 0, 0)}}),
    (5, {"jaw": {"rot": (0.25, 0, 0)}, "head": {"rot": (0.06, 0, 0)}}),
    (9, {"jaw": {"rot": (0.02, 0, 0)}}),
    (13, {"jaw": {"rot": (0.23, 0, 0)}, "head": {"rot": (0.04, 0, 0)}}),
    (17, {"jaw": {"rot": (0.02, 0, 0)}}),
    (21, {"jaw": {"rot": (0.22, 0, 0)}}),
    (25, {"jaw": {"rot": (0.02, 0, 0)}}),
    (32, {"jaw": {"rot": (0.02, 0, 0)}}),
])
create_action("poop", [
    (1, {}),
    (6, {"body": {"loc": (0, -0.10, 0)}, "tail": {"rot": (-0.50, 0, 0)}}),
    (14, {"body": {"loc": (0, -0.12, 0)}, "tail": {"rot": (-0.55, 0, 0)}}),
    (24, {}),
])
create_action("hurt", [
    (1, {}),
    (5, {"body": {"loc": (0, -0.14, 0)}, "ear.L": {"rot": (0.5, 0, 0)}, "ear.R": {"rot": (0.5, 0, 0)}, "head": {"rot": (0.25, 0, 0)}}),
    (16, {}),
])
create_action("binky", [
    (1, {}),
    (8, {"body": {"loc": (0, 0.38, 0), "rot": (0.1, 0.25, 0.18)}, "ear.L": {"rot": (-0.35, 0, 0)}, "ear.R": {"rot": (0.35, 0, 0)}}),
    (16, {"body": {"loc": (0, 0.25, 0), "rot": (-0.1, -0.2, -0.12)}}),
    (24, {"body": {"loc": (0, -0.08, 0)}}),
    (32, {}),
])

reset_pose()
bpy.context.view_layer.objects.active = arm
bpy.ops.object.select_all(action="DESELECT")
for obj in rabbit_collection.objects:
    obj.select_set(True)
arm.select_set(True)

bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
bpy.ops.export_scene.gltf(
    filepath=GLB_PATH,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_animations=True,
    export_animation_mode="NLA_TRACKS",
    export_nla_strips=True,
    export_frame_range=False,
    export_force_sampling=True,
    export_anim_slide_to_zero=True,
    export_skins=True,
    export_def_bones=False,
    export_all_influences=False,
    export_optimize_animation_size=False,
    export_cameras=False,
    export_lights=False,
)

studio_collection = bpy.data.collections.new("Preview studio")
scene.collection.children.link(studio_collection)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.01))
plane = bpy.context.object
plane.name = "Preview ground"
for collection in list(plane.users_collection):
    collection.objects.unlink(plane)
studio_collection.objects.link(plane)
plane.data.materials.append(material("Preview meadow", (0.26, 0.43, 0.25)))

bpy.ops.object.camera_add(location=(3.8, -5.5, 2.8))
camera = bpy.context.object
camera.name = "Preview camera"
for collection in list(camera.users_collection):
    collection.objects.unlink(camera)
studio_collection.objects.link(camera)
camera.rotation_euler = (Vector((0.05, 0, 0.85)) - camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.type = "ORTHO"
camera.data.ortho_scale = 3.5
scene.camera = camera

scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "MATERIAL"
scene.display.shading.show_shadows = True
scene.display.shading.show_cavity = True
scene.display.shading.cavity_type = "BOTH"
scene.display.shading.background_type = "WORLD"
scene.world.color = (0.12, 0.17, 0.20)
scene.render.resolution_x = 1000
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = PREVIEW_PATH
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
print("LUOXIAOCAO_ASSETS_READY", BLEND_PATH, GLB_PATH, PREVIEW_PATH)
