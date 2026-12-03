class_name BiteVine
extends StaticBody3D

var game: Node3D
var opened := false
var visual: Node3D


func _ready() -> void:
	add_to_group("attackables")
	collision_layer = 1
	collision_mask = 0
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(0.5, 2.1, 2.4)
	collision.shape = shape
	collision.position.y = 1.05
	add_child(collision)
	visual = Node3D.new()
	add_child(visual)
	for index in range(5):
		var vine := Visuals.cylinder(visual, 0.045, 0.06, 2.2, Vector3(0, 1.1, (index - 2) * 0.38), Color("657640"))
		vine.rotation.z = (index - 2) * 0.09
		for height in [0.45, 1.15, 1.75]:
			Visuals.sphere(visual, 0.17, Vector3(0.10, height, (index - 2) * 0.38), Color("839b50"), Vector3(1, 0.55, 0.45))


func receive_attack(_attack_kind: String) -> void:
	if opened:
		return
	opened = true
	collision_layer = 0
	game.complete_tutorial("vine")
	game.sound.play_sfx("grow", -10.0, 1.2)
	var tween := create_tween().set_parallel(true)
	tween.tween_property(visual, "scale", Vector3(0.02, 0.02, 1.0), 0.3)
	tween.tween_property(visual, "rotation:z", -0.5, 0.3)
	tween.chain().tween_callback(queue_free)
