extends Node3D

var game: Node3D
var target_x := 0.0
var age := 0.0
var start_y := 1.6
var core: MeshInstance3D
var marker: MeshInstance3D


func _ready() -> void:
	start_y = global_position.y
	core = Visuals.sphere(self, 0.16, Vector3.ZERO, Color("d5e5ed"), Vector3(1.1, 0.85, 0.85))
	core.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var ring := TorusMesh.new()
	ring.inner_radius = 0.42
	ring.outer_radius = 0.46
	ring.rings = 28
	ring.ring_segments = 6
	var material := Visuals.material(Color("d9edf0"))
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	marker = Visuals.mesh_node(game, ring, Vector3(target_x, 0.07, 0.15), material)


func _process(delta: float) -> void:
	if not game or not game.is_playing():
		return
	age += delta
	global_position.x = lerpf(global_position.x, target_x, minf(1.0, delta * 7.0))
	global_position.y = maxf(0.05, start_y - age * 3.2)
	core.rotation.z += delta * 7.0
	if is_instance_valid(marker):
		marker.scale = Vector3.ONE * (1.0 + sin(age * 14.0) * 0.10)
	if age > 0.30 and global_position.y < 0.60:
		var player: Node3D = game.player
		if absf(player.global_position.x - target_x) < 0.55 and player.global_position.y < 0.85:
			player.take_damage(global_position.x)
		Visuals.leaf_effect(game, global_position, Color("d5e5ed"))
		queue_free()
	if age > 1.4:
		queue_free()


func _exit_tree() -> void:
	if is_instance_valid(marker):
		marker.queue_free()
