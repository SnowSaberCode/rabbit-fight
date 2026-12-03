extends Node3D

var game: Node3D
var direction := 1.0
var speed := 3.6
var remaining := 3.0
var time := 0.0
var visual: Node3D
var dark_style := false


func _ready() -> void:
	visual = Node3D.new()
	add_child(visual)
	for index in range(4):
		Visuals.sphere(visual, 0.16 + (index % 2) * 0.04, Vector3((index - 1.5) * 0.17, 0.04 + (index % 2) * 0.05, 0), Color("857095") if dark_style else Color("b6a58c"), Vector3(1.0, 0.65, 0.70))
		if dark_style:
			var crest := Visuals.sphere(visual, 0.08, Vector3((index - 1.5) * 0.17, 0.18 + (index % 2) * 0.06, 0.02), Color("e2caee"), Vector3(1.15, 0.45, 0.65))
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
	visual.position.y = sin(time * 18.0) * 0.045
	var difference: Vector3 = game.player.global_position - global_position
	var vertical_difference: float = game.player.global_position.y + 0.55 - global_position.y
	if absf(difference.x) < 0.60 and absf(vertical_difference) < 0.43 and absf(difference.z) < 0.8:
		game.player.take_damage(global_position.x)
		Visuals.leaf_effect(game, global_position, Color("b8a88e"))
		queue_free()
