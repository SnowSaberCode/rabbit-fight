class_name KickHayBale
extends StaticBody3D

var game: Node3D
var moving := false
var visual: Node3D
var kick_count := 0


func _ready() -> void:
	add_to_group("attackables")
	collision_layer = 1
	collision_mask = 0
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(1.0, 0.85, 1.2)
	collision.shape = shape
	collision.position.y = 0.43
	add_child(collision)
	visual = Node3D.new()
	add_child(visual)
	Visuals.box(visual, Vector3(1.0, 0.82, 1.15), Vector3(0, 0.43, 0), Color("b4a585"))
	for offset in [-0.32, 0.32]:
		Visuals.box(visual, Vector3(0.07, 0.86, 1.18), Vector3(offset, 0.43, 0), Color("7f7241"))


func receive_attack(attack_kind: String) -> void:
	if moving:
		return
	moving = true
	kick_count += 1
	game.sound.play_sfx("kick", -7.0, 0.75)
	if kick_count >= 2:
		collision_layer = 0
		Visuals.leaf_effect(game, global_position + Vector3(0, 0.45, 0), Color("c7b58d"))
		Visuals.leaf_effect(game, global_position + Vector3(0, 0.65, 0), Color("a7ae87"))
		game.sound.play_sfx("grow", -12.0, 1.45)
		var scatter := create_tween().set_parallel(true)
		scatter.tween_property(visual, "scale", Vector3.ONE * 0.02, 0.28)
		scatter.tween_property(visual, "rotation:z", 0.55, 0.28)
		scatter.chain().tween_callback(queue_free)
		return
	var push_direction: float = game.player.facing
	game.hud.show_message("干草捆松动了，再后踢一次就能散开")
	var tween := create_tween()
	tween.tween_property(self, "position:x", position.x + push_direction * 2.0, 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_callback(func(): moving = false)
