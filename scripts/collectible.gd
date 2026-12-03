class_name GoldenClover
extends Node3D

var game: Node3D
var collected := false
var base_y := 0.0
var time := 0.0
var visual: Node3D


func _ready() -> void:
	add_to_group("clovers")
	base_y = position.y
	visual = Node3D.new()
	add_child(visual)
	var gold := Color("d8bd72")
	for index in range(3):
		var angle := index * TAU / 3.0 + PI * 0.5
		var leaf := Visuals.sphere(visual, 0.24, Vector3(cos(angle) * 0.22, sin(angle) * 0.22, 0), gold, Vector3(1.0, 1.0, 0.38))
		leaf.rotation.z = angle - PI * 0.5
	Visuals.cylinder(visual, 0.025, 0.035, 0.50, Vector3(0, -0.33, 0), Color("78a950"))
	var halo := TorusMesh.new()
	halo.inner_radius = 0.43
	halo.outer_radius = 0.465
	halo.rings = 32
	halo.ring_segments = 8
	var halo_material := Visuals.material(Color("ead89a"))
	halo_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	halo_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	halo_material.albedo_color.a = 0.48
	var ring := Visuals.mesh_node(visual, halo, Vector3.ZERO, halo_material)
	ring.rotation.x = PI * 0.5
	for index in range(3):
		var mote := Visuals.sphere(visual, 0.035, Vector3(cos(index * TAU / 3.0) * 0.55, sin(index * TAU / 3.0) * 0.48, 0.05), Color("f2dfa0"))
		mote.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED


func _process(delta: float) -> void:
	if collected:
		return
	time += delta
	position.y = base_y + sin(time * 2.4) * 0.12
	visual.rotation.y += delta * 1.5
	if game and game.is_playing() and global_position.distance_to(game.player.global_position + Vector3(0, 0.7, 0)) < 0.85:
		collected = true
		game.collect_clover(global_position)
		queue_free()
