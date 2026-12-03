class_name MeadowDustShot
extends Node3D

var game: Node3D
var direction := 1.0
var speed := 4.2
var remaining := 2.4
var visual: Node3D
var dark_style := false


func _ready() -> void:
	visual = Node3D.new()
	add_child(visual)
	Visuals.sphere(visual, 0.19, Vector3.ZERO, Color("72658b") if dark_style else Color("a8aaa0"), Vector3(1.15, 0.85, 0.85))
	Visuals.sphere(visual, 0.10, Vector3(-0.15, 0.07, 0), Color("c5b8dc") if dark_style else Color("c2c1b3"), Vector3(1.0, 0.75, 0.75))
	Visuals.sphere(visual, 0.07, Vector3(0.13, -0.06, 0.04), Color("e6d8ef") if dark_style else Color("d4cdbb"), Vector3.ONE * 0.85)
	if dark_style:
		var halo := TorusMesh.new()
		halo.inner_radius = 0.22
		halo.outer_radius = 0.25
		halo.rings = 20
		halo.ring_segments = 6
		var material := Visuals.material(Color("dac3f5"))
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		Visuals.mesh_node(visual, halo, Vector3.ZERO, material).rotation.x = PI * 0.5


func _process(delta: float) -> void:
	if not game or not game.is_playing():
		return
	remaining -= delta
	if remaining <= 0.0:
		queue_free()
		return
	position.x += direction * speed * delta
	visual.rotation.z += direction * delta * 7.0
	var difference: Vector3 = game.player.global_position - global_position
	var vertical_difference: float = game.player.global_position.y + 0.55 - global_position.y
	if absf(difference.x) < 0.48 and absf(vertical_difference) < 0.50 and absf(difference.z) < 0.8:
		game.player.take_damage(global_position.x)
		Visuals.leaf_effect(game, global_position, Color("b8b5a6"))
		queue_free()
