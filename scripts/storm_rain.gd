extends "res://scripts/ending_rain.gd"

var game: Node3D


func _process(delta: float) -> void:
	super._process(delta)
	if not game or not game.camera:
		return
	position.x = game.camera.position.x + 1.0
	position.y = game.camera.position.y - 4.8
	for index in range(drops.size()):
		drops[index].visible = game.is_storm() or index % 2 == 0
