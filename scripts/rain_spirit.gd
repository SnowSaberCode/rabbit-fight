extends "res://scripts/enemy.gd"

const WaveScript = preload("res://scripts/rain_wave.gd")
const StrikeScript = preload("res://scripts/storm_strike.gd")

var hits := 0
var hit_invulnerability := 0.0
var wave_cooldown := 1.8
var wave_charge := 0.0
var wave_direction := 1.0
var wave_label: Label3D
var ice_shards: Array[Node3D] = []
var phase_pause := 0.0
var strike_timer := 1.5
var wave_serial := 0


func _ready() -> void:
	kind = "shell"
	super._ready()
	var collision := get_child(0) as CollisionShape3D
	var shape := collision.shape as SphereShape3D
	shape.radius = 0.65
	collision.position.y = 0.65
	body_color = Color("91b5a5")
	for part in visual.get_children():
		if part is MeshInstance3D:
			var tint: Color = part.material_override.albedo_color
			if tint.r + tint.g + tint.b > 0.6:
				part.material_override = Visuals.material(body_color)
	body.material_override = Visuals.material(body_color)
	name_label.text = "雨瞳苔灵 · 雨甲 0 / 3"
	name_label.position.y = 2.25
	warning.position.y = 1.70
	wave_label = Visuals.world_label(self, "低水浪 · 跳！", Vector3(0, 2.70, 0))
	wave_label.font_size = 34
	wave_label.modulate = Color("d4e7d7")
	wave_label.hide()
	for index in range(3):
		var shard := Visuals.sphere(visual, 0.105, Vector3(-0.48 + index * 0.19, 1.08 + (index % 2) * 0.08, 0.10), Color("c3ddd0"), Vector3(0.85, 1.25, 0.85))
		ice_shards.append(shard)


func _physics_process(delta: float) -> void:
	if defeated or not game or not game.is_playing():
		return
	hit_invulnerability = maxf(0.0, hit_invulnerability - delta)
	if phase_pause > 0.0:
		phase_pause -= delta
		velocity.x = 0.0
		warning.hide()
		wave_label.hide()
		visual.scale = visual.scale.lerp(Vector3.ONE * (1.48 + sin(phase_pause * 18.0) * 0.06), minf(1.0, delta * 10.0))
		return
	wave_cooldown = maxf(0.0, wave_cooldown - delta)
	strike_timer = maxf(0.0, strike_timer - delta)
	var player_distance: Vector3 = game.player.global_position - global_position
	if wave_charge > 0.0:
		wave_charge -= delta
		if wave_charge <= 0.0:
			_spawn_wave()
	elif wave_cooldown <= 0.0 and absf(player_distance.x) < 7.0 and absf(player_distance.y) < 1.5:
		wave_charge = 0.80 if hits < 2 else 0.90
		wave_cooldown = 3.0 if hits < 1 else (2.55 if hits < 2 else 2.20)
		wave_direction = signf(player_distance.x) if absf(player_distance.x) > 0.05 else -1.0
		var elevated := hits >= 2 and wave_serial % 2 == 1
		wave_label.text = "高水浪 · 留在地面！" if elevated else "低水浪 · 跳！"
		wave_label.show()
	if hits >= 1 and strike_timer <= 0.0 and game.player.global_position.x >= 198.0:
		_summon_strike()
		strike_timer = 2.8 if hits < 2 else 2.35
	super._physics_process(delta)
	if is_instance_valid(visual):
		visual.scale = visual.scale.lerp(Vector3.ONE * 1.40, minf(1.0, delta * 10.0))


func _summon_strike() -> void:
	if game.is_rain_sheltered(game.player.global_position.x):
		return
	var strike := StrikeScript.new()
	strike.game = game
	strike.position = Vector3(clampf(game.player.global_position.x, 202.0, 241.0), 0.12, 0.20)
	game.add_child(strike)


func _spawn_wave() -> void:
	wave_label.hide()
	var wave := WaveScript.new()
	wave.game = game
	wave.direction = wave_direction
	wave.elevated = hits >= 2 and wave_serial % 2 == 1
	wave_serial += 1
	game.add_child(wave)
	wave.global_position = global_position + Vector3(wave_direction * 0.80, 0.24, 0.15)


func receive_attack(attack_kind: String) -> void:
	if defeated or hit_invulnerability > 0.0:
		return
	hits += 1
	hit_invulnerability = 0.75
	state = "recover"
	state_timer = 0.85
	velocity.x = signf(global_position.x - game.player.global_position.x) * 2.0
	game.sound.play_sfx("hit", -6.0, 1.05)
	Visuals.hit_effect(game, global_position + Vector3(0, 0.80, 0.50))
	if not ice_shards.is_empty():
		var shard: Node3D = ice_shards.pop_back()
		var tween := shard.create_tween().set_parallel(true)
		tween.tween_property(shard, "scale", Vector3.ONE * 0.01, 0.30)
		tween.tween_property(shard, "position:y", shard.position.y + 0.35, 0.30)
		tween.chain().tween_callback(shard.queue_free)
		Visuals.leaf_effect(game, global_position + Vector3(0, 0.85, 0.45), Color("c6dfcc"))
	name_label.text = "雨瞳苔灵 · 雨甲 %d / 3" % hits
	if hits == 1:
		_begin_phase_transition()
		game.hud.show_message("第二阶段：落雷出现，保持移动！", 2.3)
	elif hits == 2:
		_begin_phase_transition()
		game.open_boss_arena()
		global_position = Vector3(234, 0.08, 0)
		left_bound = 232.0
		right_bound = 238.0
		velocity = Vector3.ZERO
	elif hits >= 3:
		wave_label.hide()
		game.hud.show_message("雨眼放晴了，去踢响雨铃吧！")
		super.receive_attack("kick")
	else:
		game.hud.show_message("雨甲散开了！还需要 %d 次后踢" % (3 - hits))
	if not defeated:
		var original_color := body_color
		body.material_override = Visuals.material(Color("dcebdd"))
		var flash := create_tween()
		flash.tween_interval(0.14)
		flash.tween_callback(func(): body.material_override = Visuals.material(original_color))


func _begin_phase_transition() -> void:
	phase_pause = 1.20
	state = "recover"
	state_timer = 1.20
	wave_charge = 0.0
	wave_cooldown = 1.30
	strike_timer = 1.20
	wave_label.hide()
	warning.hide()
	velocity = Vector3.ZERO
