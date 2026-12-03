class_name FlowerBud
extends Node3D

var game: Node3D
var bud: Node3D
var blossom: Node3D
var label: Label3D
var bloomed := false
var time := 0.0
var moonlit := false


func _ready() -> void:
	add_to_group("attackables")
	add_to_group("flower_buds")
	Visuals.cylinder(self, 0.025, 0.045, 0.62, Vector3(0, 0.31, 0), Color("789266"))
	for side in [-1.0, 1.0]:
		var leaf := Visuals.sphere(self, 0.18, Vector3(side * 0.16, 0.25, 0), Color("9eb382"), Vector3(1.35, 0.48, 0.62))
		leaf.rotation.z = side * 0.46
	bud = Node3D.new()
	bud.position.y = 0.65
	add_child(bud)
	Visuals.sphere(bud, 0.20, Vector3.ZERO, Color("b9c68f"), Vector3(0.82, 1.12, 0.82))
	Visuals.sphere(bud, 0.12, Vector3(0, 0.11, 0.03), Color("e6bdbe"), Vector3(0.80, 0.80, 0.75))
	blossom = Node3D.new()
	blossom.position.y = 0.76
	add_child(blossom)
	var colors := [Color("d2add4"), Color("e0c0e0"), Color("c4aedb")] if moonlit else [Color("edc7c6"), Color("f0d3cb"), Color("e7c3ce")]
	for index in range(7):
		var angle := index * TAU / 7.0
		var petal := Visuals.sphere(blossom, 0.20, Vector3(cos(angle) * 0.22, sin(angle) * 0.22, 0), colors[index % colors.size()], Vector3(1.0, 0.78, 0.48))
		petal.rotation.z = angle
	Visuals.sphere(blossom, 0.15, Vector3(0, 0, 0.08), Color("e5cd83"), Vector3.ONE * 0.82)
	blossom.hide()
	if moonlit:
		for petal in blossom.get_children():
			if petal is MeshInstance3D:
				petal.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var flower_action := "照料" if game.touch_controls else "J 照料"
	label = Visuals.world_label(self, "月光花苞 · " + flower_action if moonlit else "花苞 · " + flower_action, Vector3(0, 1.45, 0))
	label.font_size = 30
	label.pixel_size = 0.006
	label.modulate = Color("f2e5cf")


func _process(delta: float) -> void:
	time += delta
	var flower := blossom if bloomed else bud
	flower.rotation.z = sin(time * 1.9 + global_position.x) * 0.045
	if not game or not game.player:
		return
	var difference: Vector3 = game.player.global_position - global_position
	label.visible = not bloomed and game.is_playing() and Vector2(difference.x, difference.z).length() < 3.0


func receive_attack(_attack_kind: String) -> void:
	if not bloomed:
		game.hud.show_message("这朵小花苞要用 J 轻轻照料")


func receive_interaction() -> void:
	if bloomed:
		return
	bloomed = true
	remove_from_group("attackables")
	label.hide()
	bud.hide()
	blossom.show()
	blossom.scale = Vector3.ONE * 0.05
	var tween := create_tween()
	tween.tween_property(blossom, "scale", Vector3.ONE * 1.15, 0.24).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(blossom, "scale", Vector3.ONE, 0.16)
	Visuals.leaf_effect(self, Vector3(0, 0.78, 0.12), Color("efd1c5"))
	game.flower_bloomed()
