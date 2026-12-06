class_name MeadowDandelion
extends Node3D

var game: Node3D
var puff: Node3D
var label: Label3D
var cooldown := 0.0
var time := 0.0
var discovered := false
var moonlit := false
var frost_style := false


func _ready() -> void:
	Visuals.cylinder(self, 0.025, 0.045, 0.68, Vector3(0, 0.34, 0), Color("78a9a9") if frost_style else Color("789666"))
	for side in [-1.0, 1.0]:
		var leaf := Visuals.sphere(self, 0.17, Vector3(side * 0.18, 0.18, 0), Color("9db683"), Vector3(1.6, 0.45, 0.65))
		leaf.rotation.z = side * 0.42
	puff = Node3D.new()
	puff.position = Vector3(0, 0.76, 0)
	add_child(puff)
	Visuals.sphere(puff, 0.13, Vector3.ZERO, Color("d8f1ec") if frost_style else (Color("d4c9ed") if moonlit else Color("eee9d6")), Vector3.ONE * 0.9)
	for index in range(14):
		var angle := index * TAU / 14.0
		var at := Vector3(cos(angle) * 0.25, sin(angle) * 0.25, 0)
		var seed := Visuals.sphere(puff, 0.065, at, Color("e0f7f2") if frost_style else (Color("e2d7f2") if moonlit else Color("f7f3e6")), Vector3(0.72, 1.15, 0.55))
		seed.rotation.z = angle - PI * 0.5
		seed.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	if moonlit or frost_style:
		var glow := OmniLight3D.new()
		glow.light_color = Color("a8e1dc") if frost_style else Color("c1b5e7")
		glow.light_energy = 0.48
		glow.omni_range = 2.8
		glow.position.y = 0.9
		add_child(glow)
	label = Visuals.world_label(self, "霜花弹跳菇 · 弹起后向右移动" if frost_style else ("月光蒲公英 · 弹起后向右移动" if moonlit else "蒲公英 · 弹起后向右移动"), Vector3(0, 1.45, 0))
	label.font_size = 30
	label.pixel_size = 0.006
	label.modulate = Color("f2ecd8")


func _process(delta: float) -> void:
	time += delta
	cooldown = maxf(0.0, cooldown - delta)
	puff.rotation.z = sin(time * 2.0 + global_position.x) * 0.055
	if not game or not game.player:
		return
	var difference: Vector3 = game.player.global_position - global_position
	label.visible = game.is_playing() and Vector2(difference.x, difference.z).length() < 3.2
	if not game.is_playing() or cooldown > 0.0 or not game.player.is_on_floor() or game.player.action_timer > 0.0:
		return
	if Vector2(difference.x, difference.z).length() > 0.68 or absf(difference.y) > 0.30:
		return
	cooldown = 0.85
	game.player.velocity.y = 14.0
	game.player.jump_buffer = 0.0
	game.sound.play_sfx("jump", -9.0, 0.74)
	if not discovered:
		discovered = true
		game.hud.show_message("按住 D，落上右侧高台找金色三叶草！", 2.2)
	var tween := create_tween()
	tween.tween_property(puff, "scale", Vector3(1.20, 0.70, 1.10), 0.08)
	tween.tween_property(puff, "scale", Vector3.ONE, 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	for index in range(6):
		var angle := index * TAU / 6.0
		var mote := Visuals.sphere(self, 0.045, Vector3(0, 0.82, 0.12), Color("f5f0df"))
		mote.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		var mote_tween := create_tween().set_parallel(true)
		mote_tween.tween_property(mote, "position", Vector3(cos(angle) * 0.65, 1.45 + sin(angle) * 0.20, 0.18), 0.48)
		mote_tween.tween_property(mote, "scale", Vector3.ONE * 0.05, 0.48)
		mote_tween.chain().tween_callback(mote.queue_free)
