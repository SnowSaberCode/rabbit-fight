extends Node3D

var game: Node3D
var periodic := true
var waiting := 2.2
var state := "waiting"
var warning_time := 0.0
var fall_speed := 0.0
var spike: MeshInstance3D
var marker: MeshInstance3D
var warning: Label3D
var origin_y := 4.8


func _ready() -> void:
	add_to_group("cave_icicles")
	origin_y = position.y
	spike = Visuals.cylinder(self, 0.17, 0.0, 1.30, Vector3.ZERO, Color("b9dce2"))
	Visuals.sphere(spike, 0.17, Vector3(0, 0.56, 0), Color("d8ece9"), Vector3(1.0, 0.55, 1.0))
	var ring := TorusMesh.new()
	ring.inner_radius = 0.43
	ring.outer_radius = 0.49
	ring.rings = 28
	ring.ring_segments = 6
	var ring_material := Visuals.material(Color("e8d6a6"))
	ring_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	marker = Visuals.mesh_node(self, ring, Vector3(0, 0.12 - origin_y, 0.35), ring_material)
	marker.hide()
	warning = Visuals.world_label(self, "落冰 · 躲开", Vector3(0, -1.15, 0))
	warning.font_size = 30
	warning.pixel_size = 0.006
	warning.modulate = Color("f0dfba")
	warning.hide()
	waiting += fmod(absf(position.x) * 0.17, 1.8)


func _physics_process(delta: float) -> void:
	if not game or not game.is_playing():
		return
	if state == "waiting":
		waiting -= delta
		if waiting <= 0.0:
			trigger()
	elif state == "warning":
		warning_time -= delta
		var pulse := 1.0 + sin(warning_time * 24.0) * 0.16
		marker.scale = Vector3.ONE * pulse
		spike.position.x = sin(warning_time * 42.0) * 0.035
		if warning_time <= 0.0:
			state = "falling"
			warning.hide()
			spike.position.x = 0.0
			fall_speed = 1.0
	elif state == "falling":
		fall_speed += 23.0 * delta
		position.y -= fall_speed * delta
		var player: Node3D = game.player
		if position.y <= 1.20:
			if absf(player.global_position.x - global_position.x) < 0.68 and player.global_position.y < 1.20 and absf(player.global_position.z - global_position.z) < 0.85:
				player.take_damage(global_position.x)
			_shatter()


func trigger(delay: float = 0.90) -> void:
	if state != "waiting":
		return
	state = "warning"
	warning_time = delay
	marker.show()
	warning.show()


func _shatter() -> void:
	state = "shattered"
	spike.hide()
	marker.hide()
	warning.hide()
	Visuals.leaf_effect(game, Vector3(global_position.x, 0.20, 0.20), Color("c8e5e6"))
	if periodic:
		position.y = origin_y
		waiting = 3.4
		state = "waiting"
		spike.show()
	else:
		queue_free()
