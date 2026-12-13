class_name RainBell
extends Node3D

var game: Node3D
var bell: Node3D
var rung := false
var direction_label: Label3D
var guard: Node
var frost_style := false


func _ready() -> void:
	add_to_group("attackables")
	Visuals.cylinder(self, 0.09, 0.12, 2.8, Vector3(-0.8, 1.4, 0), Color("76583f"))
	Visuals.cylinder(self, 0.09, 0.12, 2.8, Vector3(0.8, 1.4, 0), Color("76583f"))
	Visuals.box(self, Vector3(1.9, 0.16, 0.18), Vector3(0, 2.75, 0), Color("8a6848"))
	bell = Node3D.new()
	add_child(bell)
	bell.position = Vector3(0, 1.65, 0)
	Visuals.cylinder(bell, 0.30, 0.65, 0.85, Vector3.ZERO, Color("c5a65d"))
	Visuals.cylinder(bell, 0.68, 0.68, 0.12, Vector3(0, -0.43, 0), Color("d7be79"))
	Visuals.sphere(bell, 0.12, Vector3(0, -0.60, 0), Color("6d5a3b"))
	var label := Visuals.world_label(self, "霜铃" if frost_style else "雨铃", Vector3(0, 2.75 if position.y > 1.0 else 3.25, 0))
	label.modulate = Color("ffe498")
	direction_label = Visuals.world_label(self, "", Vector3(0, 3.35 if position.y > 1.0 else 3.85, 0))
	direction_label.font_size = 34
	direction_label.modulate = Color("eee2b9")
	direction_label.hide()


func _process(_delta: float) -> void:
	if rung or not game or not game.player:
		return
	var difference: float = global_position.x - game.player.global_position.x
	var near_player: bool = absf(difference) < 3.2
	direction_label.visible = position.y <= 1.0 and near_player and absf(difference) > 0.1 and signi(difference) != game.player.facing
	direction_label.text = "← 先面向雨铃" if difference < 0 else "先面向雨铃 →"


func receive_attack(attack_kind: String) -> void:
	if rung:
		return
	if is_instance_valid(guard) and not guard.defeated:
		if frost_style:
			game.hud.show_message("先用六次后踢击碎守望者冰甲")
		elif game.level_id == 4:
			game.hud.show_message("先用三次后踢安抚雨瞳苔灵")
		else:
			game.hud.show_message("先用 K 后踢三次，让硬壳长老安静下来")
		return
	rung = true
	direction_label.hide()
	game.complete_tutorial("bell")
	game.sound.play_sfx("goal", -5.0)
	var tween := create_tween()
	tween.tween_property(bell, "rotation:z", 0.28, 0.12)
	tween.tween_property(bell, "rotation:z", -0.24, 0.18)
	tween.tween_property(bell, "rotation:z", 0.0, 0.20)
	game.finish_level()
