extends "res://scripts/enemy.gd"

const WaveScript = preload("res://scripts/elder_wave.gd")

var hits := 0
var hit_invulnerability := 0.0
var wave_cooldown := 2.0
var wave_charge := 0.0
var wave_direction := 1.0
var wave_label: Label3D
var thorns: Array[Node3D] = []


func _ready() -> void:
	super._ready()
	var collision := get_child(0) as CollisionShape3D
	var shape := collision.shape as SphereShape3D
	shape.radius = 0.65
	collision.position.y = 0.65
	name_label.text = "硬壳长老 · 后踢三次"
	name_label.position.y = 2.20
	warning.position.y = 1.70
	wave_label = Visuals.world_label(self, "土浪 · 跳！", Vector3(0, 2.65, 0))
	wave_label.font_size = 34
	wave_label.modulate = Color("ead6a7")
	wave_label.hide()
	if dark_style:
		name_label.text = "荆棘长老 · 后踢三次"
		wave_label.text = "荆棘土浪 · 跳！"
		for index in range(3):
			var thorn := Node3D.new()
			visual.add_child(thorn)
			thorn.position = Vector3(-0.15, 0.72 + index * 0.10, 0.45)
			thorn.rotation.z = -0.75 + index * 0.70
			Visuals.cylinder(thorn, 0.035, 0.075, 1.25, Vector3.ZERO, Color("9973a6")).rotation.z = PI * 0.5
			for point in [-0.40, 0.0, 0.40]:
				Visuals.cylinder(thorn, 0.0, 0.065, 0.26, Vector3(point, 0.10, 0), Color("c2a0ca"))
			Visuals.sphere(thorn, 0.07, Vector3(0.58, 0, 0), Color("d5b5da"))
			thorns.append(thorn)


func _physics_process(delta: float) -> void:
	if defeated or not game or not game.is_playing():
		return
	hit_invulnerability = maxf(0.0, hit_invulnerability - delta)
	wave_cooldown = maxf(0.0, wave_cooldown - delta)
	var player_distance: Vector3 = game.player.global_position - global_position
	if wave_charge > 0.0:
		wave_charge -= delta
		if wave_charge <= 0.0:
			_spawn_wave()
	elif wave_cooldown <= 0.0 and absf(player_distance.x) < 7.0 and absf(player_distance.y) < 1.5:
		wave_charge = 0.70
		wave_cooldown = 3.3
		wave_direction = signf(player_distance.x)
		wave_label.show()
	super._physics_process(delta)
	if is_instance_valid(visual):
		visual.scale = visual.scale.lerp(Vector3.ONE * 1.35, minf(1.0, delta * 10.0))


func _spawn_wave() -> void:
	wave_label.hide()
	var wave := WaveScript.new()
	wave.game = game
	wave.dark_style = dark_style
	wave.direction = wave_direction
	game.add_child(wave)
	wave.global_position = global_position + Vector3(wave_direction * 0.80, 0.24, 0.15)


func receive_attack(attack_kind: String) -> void:
	if defeated:
		return
	if hit_invulnerability > 0.0:
		return
	hits += 1
	hit_invulnerability = 0.75
	state = "recover"
	state_timer = 0.85
	velocity.x = signf(global_position.x - game.player.global_position.x) * 2.0
	game.sound.play_sfx("hit", -7.0, 0.82)
	Visuals.hit_effect(game, global_position + Vector3(0, 0.80, 0.50))
	if not thorns.is_empty():
		var released: Node3D = thorns.pop_back()
		var thorn_tween := released.create_tween().set_parallel(true)
		thorn_tween.tween_property(released, "scale", Vector3.ONE * 0.01, 0.30).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
		thorn_tween.tween_property(released, "rotation:y", 1.0, 0.30)
		thorn_tween.chain().tween_callback(released.queue_free)
		Visuals.leaf_effect(game, global_position + Vector3(0, 0.85, 0.45), Color("c6a5d0"))
	if hits >= 3:
		wave_label.hide()
		game.hud.show_message("硬壳长老安静下来啦，去踢响雨铃吧！")
		super.receive_attack("kick")
	else:
		game.hud.show_message("后踢命中！还需要 %d 次" % (3 - hits))
		var original_color := body_color
		body.material_override = Visuals.material(Color("e6d5b6"))
		var flash := create_tween()
		flash.tween_interval(0.14)
		flash.tween_callback(func(): body.material_override = Visuals.material(original_color))
