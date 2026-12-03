class_name PearlPoop
extends Node3D

var game: Node3D
var settled := false
var consumed := false


func _ready() -> void:
	var pearl_material := Visuals.material(Color("242321"), 0.28, 0.18)
	var offsets := [Vector3(-0.11, 0.06, 0), Vector3(0.02, 0.055, 0.08), Vector3(0.13, 0.06, -0.035), Vector3(-0.015, 0.06, -0.10)]
	for index in range(offsets.size()):
		var mesh := SphereMesh.new()
		mesh.radius = 0.065 + float(index % 2) * 0.006
		mesh.height = mesh.radius * 2.0
		mesh.radial_segments = 16
		mesh.rings = 10
		Visuals.mesh_node(self, mesh, offsets[index], pearl_material)
	scale = Vector3.ONE * 0.1
	create_tween().tween_property(self, "scale", Vector3.ONE, 0.22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	get_tree().create_timer(0.28).timeout.connect(_settle)


func _settle() -> void:
	if consumed or not is_instance_valid(self):
		return
	settled = true
	game.check_nursery(self)


func absorb() -> void:
	if consumed:
		return
	consumed = true
	var tween := create_tween()
	tween.tween_property(self, "scale", Vector3.ONE * 0.01, 0.25)
	tween.tween_callback(queue_free)
