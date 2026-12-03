class_name MeadowCheckpoint
extends Node3D

var game: Node3D
var activated := false
var glow: MeshInstance3D


func _ready() -> void:
	Visuals.cylinder(self, 0.055, 0.075, 1.3, Vector3(0, 0.65, 0), Color("765b43"))
	Visuals.box(self, Vector3(0.85, 0.48, 0.12), Vector3(0, 1.12, 0), Color("a8835c"))
	glow = Visuals.sphere(self, 0.16, Vector3(0, 1.15, 0.09), Color("d3d19b"), Vector3(1, 1, 0.35))


func _process(_delta: float) -> void:
	if activated or not game or not game.is_playing():
		return
	if global_position.distance_to(game.player.global_position) < 1.25:
		game.activate_checkpoint(self)


func activate() -> void:
	activated = true
	glow.material_override = Visuals.material(Color("8fe36e"), 0.4)
	var tween := create_tween()
	tween.tween_property(glow, "scale", Vector3(1.5, 1.5, 0.5), 0.18)
	tween.tween_property(glow, "scale", Vector3(1, 1, 0.35), 0.25)
