class_name MeadowEnemy
extends CharacterBody3D

const DustShotScript = preload("res://scripts/dust_shot.gd")

var game: Node3D
var kind := "grass"
var left_bound := 0.0
var right_bound := 0.0
var direction := 1.0
var speed := 1.0
var defeated := false
var visual: Node3D
var body: MeshInstance3D
var body_color := Color.WHITE
var warning: Label3D
var name_label: Label3D
var state := "patrol"
var state_timer := 0.0
var shot_cooldown := 1.2
var dark_style := false


func _ready() -> void:
	add_to_group("enemies")
	collision_layer = 4
	collision_mask = 1
	var collision := CollisionShape3D.new()
	var shape := SphereShape3D.new()
	shape.radius = 0.48
	collision.shape = shape
	collision.position.y = 0.48
	add_child(collision)
	visual = Node3D.new()
	add_child(visual)
	body_color = Color("b4a364") if kind == "grass" else (Color("929b9b") if kind == "dust" else Color("776454"))
	if dark_style:
		body_color = Color("777c70") if kind == "grass" else (Color("80738e") if kind == "dust" else Color("74617e"))
	body = Visuals.sphere(visual, 0.48, Vector3(0, 0.50, 0), body_color, Vector3(1.05, 1.0, 0.88))
	if kind == "grass":
		for index in range(7):
			var angle := index * TAU / 7.0
			var blade := Visuals.cylinder(visual, 0.0, 0.09, 0.65, Vector3(cos(angle) * 0.28, 0.94, sin(angle) * 0.20), Color("a4b69a") if dark_style else Color("c8b675"))
			blade.rotation.z = cos(angle) * 0.55
		for side in [-1.0, 1.0]:
			Visuals.sphere(visual, 0.17, Vector3(0.0, 0.20, side * 0.36), Color("657968") if dark_style else Color("9b8957"), Vector3(1.4, 0.65, 1.0))
	elif kind == "shell":
		Visuals.sphere(visual, 0.58, Vector3(-0.13, 0.60, -0.05), Color("51485f") if dark_style else Color("65574d"), Vector3(1.05, 1.0, 1.0))
		for index in range(5):
			var angle := index * TAU / 5.0
			var spike := Visuals.cylinder(visual, 0.0, 0.12, 0.42, Vector3(cos(angle) * 0.39 - 0.12, 0.94, sin(angle) * 0.30), Color("b59ac1") if dark_style else Color("b5a17e"))
			spike.rotation.z = cos(angle) * 0.65
		for side in [-1.0, 1.0]:
			Visuals.sphere(visual, 0.17, Vector3(0.05, 0.16, side * 0.38), Color("655773") if dark_style else Color("514940"), Vector3(1.3, 0.55, 1.0))
	else:
		for offset in [Vector3(-0.35, 0.62, 0), Vector3(0.26, 0.82, -0.05), Vector3(0.34, 0.35, 0.03)]:
			Visuals.sphere(visual, 0.30, offset, Color("a496b5") if dark_style else Color("aab1ae"), Vector3(1.05, 1.0, 0.9))
		Visuals.sphere(visual, 0.10, Vector3(-0.43, 0.24, 0.05), Color("c8bad6") if dark_style else Color("c1c5bd"), Vector3(1.2, 0.8, 0.8))
	for side in [-1.0, 1.0]:
		var eye := Visuals.sphere(visual, 0.065, Vector3(0.34, 0.59, side * 0.28), Color("ead4f3") if dark_style else Color("262521"), Vector3(1.0, 1.0, 0.55))
		if dark_style:
			eye.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			Visuals.sphere(visual, 0.022, Vector3(0.377, 0.59, side * 0.28), Color("453450"), Vector3(1.0, 1.0, 0.55))
	warning = Visuals.world_label(self, "!", Vector3(0, 1.35, 0))
	warning.font_size = 58
	warning.modulate = Color("ead79c")
	warning.hide()
	var display_name := "草团 · 冲撞" if kind == "grass" else ("硬壳 · 怕后踢" if kind == "shell" else "尘团 · 蓄力吐尘球")
	if dark_style:
		display_name = "荆棘草团 · 冲撞" if kind == "grass" else ("暗壳 · 怕后踢" if kind == "shell" else "暗影尘团 · 蓄力吐尘球")
	name_label = Visuals.world_label(self, display_name, Vector3(0, 1.75, 0))
	name_label.font_size = 30
	name_label.pixel_size = 0.006
	name_label.modulate = Color("f0e4c4")


func _physics_process(delta: float) -> void:
	if defeated or not game or not game.is_playing():
		return
	name_label.visible = global_position.distance_to(game.player.global_position) < 3.8
	if not is_on_floor():
		velocity.y -= 30.0 * delta
	if global_position.x <= left_bound:
		direction = 1.0
	elif global_position.x >= right_bound:
		direction = -1.0
	state_timer = maxf(0.0, state_timer - delta)
	shot_cooldown = maxf(0.0, shot_cooldown - delta)
	if state == "shoot":
		velocity.x = 0.0
		visual.scale = visual.scale.lerp(Vector3(1.12, 0.80, 1.05), minf(1.0, delta * 12.0))
		if state_timer <= 0.0:
			var shot := DustShotScript.new()
			shot.game = game
			shot.dark_style = dark_style
			shot.direction = direction
			game.add_child(shot)
			shot.global_position = global_position + Vector3(direction * 0.60, 0.65, 0.20)
			shot_cooldown = 2.7
			state = "recover"
			state_timer = 0.55
			warning.hide()
	elif state == "windup":
		velocity.x = 0.0
		visual.scale = visual.scale.lerp(Vector3(1.12, 0.78, 1.05), minf(1.0, delta * 14.0))
		if state_timer <= 0.0:
			state = "charge"
			state_timer = 0.32
			warning.hide()
			if kind == "dust" and is_on_floor():
				velocity.y = 7.0
				Visuals.leaf_effect(self, Vector3(0, 0.20, 0), Color("b8bdb5"))
	elif state == "charge":
		var charge_multiplier := 2.4 if kind == "grass" else (1.55 if kind == "dust" else 1.35)
		velocity.x = direction * speed * charge_multiplier
		visual.scale = visual.scale.lerp(Vector3(1.12, 0.92, 1.0), minf(1.0, delta * 14.0))
		if state_timer <= 0.0:
			state = "recover"
			state_timer = 1.25 if kind == "grass" else (0.45 if kind == "dust" else 0.65)
			if kind == "grass":
				warning.text = "✦ 头晕 ✦"
				warning.show()
	elif state == "recover":
		velocity.x = move_toward(velocity.x, 0.0, delta * 8.0)
		visual.scale = visual.scale.lerp(Vector3.ONE, minf(1.0, delta * 9.0))
		if state_timer <= 0.0:
			state = "patrol"
			warning.hide()
	else:
		velocity.x = direction * speed
		visual.scale = visual.scale.lerp(Vector3.ONE, minf(1.0, delta * 9.0))
		var player_distance: Vector3 = game.player.global_position - global_position
		if kind == "dust" and shot_cooldown <= 0.0 and absf(player_distance.x) >= 2.2 and absf(player_distance.x) < 6.4 and absf(player_distance.y) < 1.4:
			state = "shoot"
			state_timer = 0.55
			direction = signf(player_distance.x)
			velocity.x = 0.0
			warning.text = "✦"
			warning.show()
		elif absf(player_distance.x) < 2.8 and absf(player_distance.y) < 1.3:
			state = "windup"
			state_timer = 0.48 if kind == "shell" else 0.38
			direction = signf(player_distance.x) if absf(player_distance.x) > 0.05 else direction
			if kind == "dust":
				direction *= -1.0
			velocity.x = 0.0
			warning.text = "…" if kind == "dust" else ("!!" if kind == "shell" else "!")
			warning.show()
	velocity.z = 0.0
	move_and_slide()
	global_position.z = 0.0
	visual.rotation.y = lerp_angle(visual.rotation.y, 0.0 if direction > 0 else PI, minf(1.0, delta * 8.0))
	if state != "windup" and game.player and global_position.distance_to(game.player.global_position + Vector3(0, 0.45, 0)) < 0.9:
		game.player.take_damage(global_position.x)


func receive_attack(attack_kind: String) -> void:
	if defeated:
		return
	defeated = true
	warning.hide()
	name_label.hide()
	collision_layer = 0
	body.material_override = Visuals.material(Color("fff1cf"))
	game.sound.play_sfx("grow", -14.0, 1.35)
	var knock_direction := signf(global_position.x - game.player.global_position.x)
	if is_zero_approx(knock_direction):
		knock_direction = 1.0
	var tween := create_tween().set_parallel(true)
	tween.tween_property(self, "position:x", position.x + knock_direction * 0.65, 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_property(visual, "scale", Vector3.ONE * 0.02, 0.34)
	tween.tween_property(visual, "rotation:z", 2.8 if kind == "shell" else 1.5, 0.34)
	tween.chain().tween_callback(queue_free)
