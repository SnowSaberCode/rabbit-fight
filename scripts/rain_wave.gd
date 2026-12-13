extends Node3D

var game: Node3D
var direction := 1.0
var speed := 4.2
var remaining := 3.0
var time := 0.0
var visual: Node3D
var elevated := false


func _ready() -> void:
	visual = Node3D.new()
	add_child(visual)
	visual.position.y = 0.62 if elevated else 0.0
	for index in range(5):
		var color := Color("9bb8c0") if elevated else Color("78a8ae")
		Visuals.sphere(visual, 0.15 + (index % 2) * 0.035, Vector3((index - 2) * 0.15, 0.04 + (index % 2) * 0.05, 0), color, Vector3(1.0, 0.70, 0.70))
		var crest := Visuals.sphere(visual, 0.075, Vector3((index - 2) * 0.15, 0.17 + (index % 2) * 0.04, 0.02), Color("d5e6dc"), Vector3(1.2, 0.45, 0.65))
		crest.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED


func _process(delta: float) -> void:
	if not game or not game.is_playing():
		return
	remaining -= delta
	if remaining <= 0.0:
		queue_free()
		return
	time += delta
	position.x += direction * speed * delta
	visual.position.y = (0.62 if elevated else 0.0) + sin(time * 18.0) * 0.045
	var difference: Vector3 = game.player.global_position - global_position
	var in_height: bool = game.player.global_position.y > 0.48 if elevated else game.player.global_position.y < 0.82
	if in_height and absf(difference.x) < 0.60 and absf(difference.z) < 0.8:
		game.player.take_damage(global_position.x)
		Visuals.leaf_effect(game, global_position + Vector3(0, 0.62 if elevated else 0.0, 0), Color("c9e1d8"))
		queue_free()
