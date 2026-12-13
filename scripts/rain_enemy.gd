extends "res://scripts/frost_enemy.gd"

var dash_timer := 2.0
var dash_charge := 0.0
var dash_time := 0.0
var dash_direction := 1.0


func _ready() -> void:
	var rain_variant := variant
	variant = "moth" if rain_variant == "firefly" else "mushroom"
	super._ready()
	if rain_variant == "firefly":
		body_color = Color("b5c6a8")
		name_label.text = "雷萤 · 方向线后冲刺"
		body.material_override = Visuals.material(body_color)
		for side in [-1.0, 1.0]:
			var wing := Visuals.sphere(visual, 0.26, Vector3(-0.08, 0.62, side * 0.40), Color("d5dfbd"), Vector3(1.30, 0.48, 0.82))
			wing.rotation.x = side * 0.45
	else:
		body_color = Color("89aca0")
		name_label.text = "雨菇团 · 收伞后踢"
		body.material_override = Visuals.material(body_color)


func _physics_process(delta: float) -> void:
	if defeated or not game or not game.is_playing():
		return
	if variant != "moth":
		super._physics_process(delta)
		return
	frost_time += delta
	dash_timer = maxf(0.0, dash_timer - delta)
	if dash_charge > 0.0:
		dash_charge -= delta
		velocity.x = 0.0
		warning.text = "→" if dash_direction > 0 else "←"
		warning.show()
		if dash_charge <= 0.0:
			dash_time = 0.42
			warning.hide()
		_dash_move(delta)
		return
	if dash_time > 0.0:
		_dash_move(delta)
		return
	if dash_timer <= 0.0 and state == "patrol" and absf(game.player.global_position.x - global_position.x) < 5.5:
		dash_timer = 3.2
		dash_charge = 0.65
		dash_direction = signf(game.player.global_position.x - global_position.x)
		if is_zero_approx(dash_direction):
			dash_direction = 1.0
	super._physics_process(delta)
	visual.position.y = 0.55 + sin(frost_time * 3.0) * 0.18


func _dash_move(delta: float) -> void:
	if dash_time > 0.0:
		dash_time = maxf(0.0, dash_time - delta)
		velocity.x = dash_direction * 6.0
		if not is_on_floor():
			velocity.y -= 30.0 * delta
		move_and_slide()
		global_position.z = 0.0
		if global_position.distance_to(game.player.global_position + Vector3(0, 0.45, 0)) < 0.95:
			game.player.take_damage(global_position.x)
		if dash_time <= 0.0:
			state = "recover"
			state_timer = 0.70
			velocity.x = 0.0
