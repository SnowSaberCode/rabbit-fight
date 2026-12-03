class_name MeadowRain
extends Node3D

var drops: Array[MeshInstance3D] = []
var speeds: Array[float] = []


func _ready() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 1502026
	var material := Visuals.material(Color("b8cdd0"))
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for index in range(46):
		var mesh := CylinderMesh.new()
		mesh.top_radius = 0.009
		mesh.bottom_radius = 0.009
		mesh.height = 0.16 + (index % 3) * 0.035
		mesh.radial_segments = 5
		var drop := Visuals.mesh_node(self, mesh, Vector3(rng.randf_range(-7.0, 5.0), rng.randf_range(0.2, 6.8), rng.randf_range(-0.8, 1.2)), material)
		drop.rotation.z = -0.10
		drop.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		drops.append(drop)
		speeds.append(rng.randf_range(2.2, 3.4))


func _process(delta: float) -> void:
	for index in range(drops.size()):
		var drop := drops[index]
		drop.position.y -= speeds[index] * delta
		if drop.position.y < 0.12:
			drop.position.y = 6.4 + float(index % 5) * 0.16
