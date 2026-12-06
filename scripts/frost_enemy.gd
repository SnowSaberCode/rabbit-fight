extends "res://scripts/enemy.gd"

const FrostShotScript = preload("res://scripts/frost_shot.gd")

var variant := "snowball"
var shell_hits := 0
var shell_invulnerability := 0.0
var frost_time := 0.0
var shot_timer := 1.8
var spike_open := false
var spike_timer := 1.4
var spike_visual: Node3D


func _ready() -> void:
	kind = "grass" if variant == "snowball" else ("dust" if variant == "moth" else "shell")
	super._ready()
	shot_cooldown = 999.0 if variant == "moth" else shot_cooldown
	speed = 1.20 if variant == "snowball" else (1.05 if variant == "moth" else 0.75)
	match variant:
		"snowball":
			body_color = Color("d7e6e5")
			name_label.text = "雪球团 · 撞完会头晕"
			for offset in [Vector3(-0.30, 0.78, 0), Vector3(0.24, 0.86, -0.04)]:
				Visuals.sphere(visual, 0.26, offset, Color("e6f0ec"))
		"shell":
			body_color = Color("91b9c4")
			name_label.text = "冰壳团 · 后踢两次"
			Visuals.sphere(visual, 0.56, Vector3(-0.14, 0.62, -0.04), Color("a9d3d9"), Vector3(1.08, 0.94, 1.0))
			for index in range(3):
				var shard := Visuals.cylinder(visual, 0.0, 0.09, 0.36, Vector3(-0.30 + index * 0.27, 1.00, 0.04), Color("d1e9e7"))
				shard.rotation.z = -0.3 + index * 0.3
		"moth":
			body_color = Color("c1b7d6")
			name_label.text = "霜翅蛾 · 留意落雪"
			for side in [-1.0, 1.0]:
				var wing := Visuals.sphere(visual, 0.28, Vector3(-0.06, 0.65, side * 0.42), Color("d8d0e8"), Vector3(1.25, 0.50, 0.85))
				wing.rotation.x = side * 0.45
		"mushroom":
			body_color = Color("a2c7c3")
			name_label.text = "冰菇团 · 收刺后踢"
			Visuals.sphere(visual, 0.55, Vector3(0, 0.72, 0), Color("c2dddd"), Vector3(1.20, 0.58, 1.0))
			spike_visual = Node3D.new()
			visual.add_child(spike_visual)
			for index in range(7):
				var angle := index * TAU / 7.0
				var spike := Visuals.cylinder(spike_visual, 0.0, 0.08, 0.50, Vector3(cos(angle) * 0.44, 0.80, sin(angle) * 0.32), Color("d9eeea"))
				spike.rotation.z = cos(angle) * 0.70
			spike_visual.hide()
	body.material_override = Visuals.material(body_color)


func _physics_process(delta: float) -> void:
	if defeated or not game or not game.is_playing():
		return
	frost_time += delta
	shell_invulnerability = maxf(0.0, shell_invulnerability - delta)
	if variant == "moth":
		visual.position.y = 0.9 + sin(frost_time * 2.0) * 0.24
		shot_timer -= delta
		if shot_timer <= 0.0 and absf(game.player.global_position.x - global_position.x) < 6.2:
			shot_timer = 2.8
			_spawn_shot()
	elif variant == "mushroom":
		spike_timer -= delta
		if spike_timer <= 0.0:
			spike_open = not spike_open
			spike_timer = 1.1 if spike_open else 1.6
			spike_visual.visible = spike_open
			warning.visible = spike_open
	super._physics_process(delta)


func _spawn_shot() -> void:
	warning.text = "✦"
	warning.show()
	var tween := create_tween()
	tween.tween_interval(0.50)
	tween.tween_callback(warning.hide)
	var shot := FrostShotScript.new()
	shot.game = game
	shot.target_x = game.player.global_position.x
	game.add_child(shot)
	shot.global_position = global_position + Vector3(0, 1.6, 0.1)


func receive_attack(attack_kind: String) -> void:
	if defeated:
		return
	if variant == "mushroom" and spike_open:
		game.hud.show_message("冰刺张开了，等收刺再后踢")
		return
	if variant == "shell" and shell_invulnerability > 0.0:
		return
	if variant == "shell" and shell_hits == 0:
		shell_hits = 1
		shell_invulnerability = 0.75
		state = "recover"
		state_timer = 0.85
		body.material_override = Visuals.material(Color("d9ece8"))
		game.hud.show_message("冰壳裂开了，再后踢一次")
		game.sound.play_sfx("hit", -8.0, 1.12)
		Visuals.hit_effect(game, global_position + Vector3(0, 0.7, 0.4))
		return
	super.receive_attack(attack_kind)
