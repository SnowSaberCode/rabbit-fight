extends Node3D

var game: Node3D
var age := 0.0
var warning_time := 0.95
var struck := false
var marker: MeshInstance3D
var bolt: Node3D
var label: Label3D


func _ready() -> void:
	add_to_group("storm_strikes")
	var ring := TorusMesh.new()
	ring.inner_radius = 0.52
	ring.outer_radius = 0.60
	ring.rings = 32
	ring.ring_segments = 6
	var ring_material := Visuals.material(Color("ead78d"))
	ring_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	marker = Visuals.mesh_node(self, ring, Vector3.ZERO, ring_material)
	label = Visuals.world_label(self, "落雷 · 躲开", Vector3(0, 0.85, 0))
	label.font_size = 28
	label.pixel_size = 0.006
	label.modulate = Color("f1dfa5")
	bolt = Node3D.new()
	add_child(bolt)
	var bolt_material := Visuals.material(Color("e9f4df"))
	bolt_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for index in range(5):
		var segment := Visuals.box(bolt, Vector3(0.09, 1.25, 0.09), Vector3((index % 2 - 0.5) * 0.16, 0.75 + index * 1.05, 0), Color("e9f4df"))
		segment.material_override = bolt_material
		segment.rotation.z = 0.12 if index % 2 == 0 else -0.12
	bolt.hide()


func _process(delta: float) -> void:
	if not game or not game.is_playing():
		return
	age += delta
	marker.scale = Vector3.ONE * (1.0 + sin(age * 24.0) * 0.14)
	if not struck and age >= warning_time:
		struck = true
		bolt.show()
		label.hide()
		marker.hide()
		if absf(game.player.global_position.x - global_position.x) < 0.72 and game.player.global_position.y < 1.25:
			game.player.take_damage(global_position.x)
		Visuals.leaf_effect(game, global_position + Vector3(0, 0.12, 0.1), Color("dce9cf"))
	if age >= warning_time + 0.24:
		queue_free()
