class_name GrassPatch
extends Node3D

var available := true
var regrow_seconds := 20.0
var remaining := 0.0
var visual: Node3D
var marker: Label3D
var time := 0.0
var moonlit := false
const FULL_SCALE := Vector3(1.12, 1.12, 1.12)


func _ready() -> void:
	add_to_group("grass")
	Visuals.sphere(self, 0.55, Vector3(0, -0.01, 0), Color("625b71") if moonlit else Color("b8a98d"), Vector3(1.10, 0.12, 0.82))
	visual = Node3D.new()
	add_child(visual)
	visual.scale = FULL_SCALE
	for index in range(7):
		var angle := index * TAU / 7.0
		var height := 0.44 + (index % 3) * 0.09
		var stem := Visuals.cylinder(visual, 0.018, 0.028, height, Vector3(cos(angle) * 0.16, height * 0.43, sin(angle) * 0.13), Color("75988d") if moonlit else Color("789665"))
		stem.rotation.z = cos(angle) * 0.28
		var leaf_color := (Color("8dc8b0") if moonlit else Color("a8bf82")).lightened((index % 3) * 0.035)
		var leaf := Visuals.sphere(visual, 0.19, Vector3(cos(angle) * 0.29, height * 0.82, sin(angle) * 0.20), leaf_color, Vector3(0.82, 1.65, 0.42))
		leaf.rotation.z = -cos(angle) * 0.70
		var small_leaf := Visuals.sphere(visual, 0.13, Vector3(cos(angle) * 0.19 - 0.08, height * 0.55, sin(angle) * 0.16), Color("b5ddbe") if moonlit else Color("b7ca91"), Vector3(0.85, 1.35, 0.38))
		if moonlit and index % 2 == 0:
			leaf.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		small_leaf.rotation.z = 0.65
	var blossom := Visuals.flower(visual, Vector3(-0.40, 0.0, 0.08), Color("f5efdb"))
	blossom.scale = Vector3.ONE * 0.55
	marker = Visuals.world_label(self, "嫩草", Vector3(0, 1.45, 0))
	marker.font_size = 36
	marker.pixel_size = 0.007
	marker.modulate = Color("c2e5cf") if moonlit else Color("e9e2c4")
	if moonlit:
		var glow := OmniLight3D.new()
		glow.light_color = Color("a1d9bb")
		glow.light_energy = 0.38
		glow.omni_range = 2.2
		glow.position.y = 0.70
		add_child(glow)


func _process(delta: float) -> void:
	time += delta
	if visual:
		visual.rotation.z = sin(time * 1.8 + global_position.x) * 0.065
	if marker:
		marker.position.y = 1.45 + sin(time * 2.2 + global_position.x) * 0.07
		var player := get_tree().get_first_node_in_group("player")
		var distance := global_position.distance_to(player.global_position) if player else 999.0
		marker.visible = available and distance < 4.2
		var touch: bool = get_tree().current_scene.get("touch_controls")
		marker.text = ("吃嫩草" if touch else "J  吃嫩草") if distance < 2.1 else "嫩草"
	if not available:
		remaining -= delta
		if remaining <= 0.0:
			available = true
			visual.visible = true
			marker.show()
			visual.scale = Vector3.ONE * 0.05
			create_tween().tween_property(visual, "scale", FULL_SCALE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func nibble() -> void:
	if not available:
		return
	Visuals.leaf_effect(self, Vector3(0, 0.72, 0))
	var tween := create_tween()
	tween.tween_property(visual, "scale", FULL_SCALE * Vector3(0.92, 0.70, 0.92), 0.22)
	tween.tween_property(visual, "scale", FULL_SCALE * Vector3(0.96, 0.84, 0.96), 0.20)
	tween.tween_property(visual, "scale", FULL_SCALE * Vector3(0.90, 0.62, 0.90), 0.22)
	tween.tween_property(visual, "scale", FULL_SCALE, 0.16)


func consume() -> bool:
	if not available:
		return false
	available = false
	remaining = regrow_seconds
	visual.visible = false
	marker.hide()
	return true


func regrow() -> void:
	if available:
		return
	available = true
	remaining = 0.0
	visual.show()
	visual.scale = Vector3.ONE * 0.05
	create_tween().tween_property(visual, "scale", FULL_SCALE, 0.65).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
