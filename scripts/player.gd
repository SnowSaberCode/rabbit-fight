class_name RabbitPlayer
extends CharacterBody3D

signal stats_changed(health: int, fullness: int)

const SPEED := 5.5
const ACCELERATION := 30.0
const JUMP_SPEED := 11.0
const GRAVITY := 30.0
const MAX_FALL_SPEED := 18.0
const DROP_KICK_SPEED := 16.0

var game: Node3D
var health := 3
var fullness := 0
var facing := 1
var control_enabled := false
var action := ""
var action_timer := 0.0
var action_elapsed := 0.0
var attack_pending := false
var attack_kind := ""
var target_grass: Node3D
var target_flower: Node3D
var drop_kicking := false
var invulnerability := 0.0
var coyote_timer := 0.0
var jump_buffer := 0.0
var model: Node3D
var animation_player: AnimationPlayer
var current_animation := ""
var landing_timer := 0.0
var buffered_action := ""
var buffered_action_timer := 0.0
var idle_time := 0.0


func _ready() -> void:
	add_to_group("player")
	collision_layer = 2
	collision_mask = 1
	floor_snap_length = 0.25
	var collision := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.42
	capsule.height = 1.4
	collision.shape = capsule
	collision.position.y = 0.7
	add_child(collision)
	model = load("res://assets/models/luoxiaocao.glb").instantiate()
	model.scale = Vector3.ONE * 0.85
	add_child(model)
	animation_player = model.find_child("AnimationPlayer", true, false) as AnimationPlayer
	if animation_player:
		for animation_name in animation_player.get_animation_list():
			var animation := animation_player.get_animation(animation_name)
			if animation_name in ["idle", "hop", "jump_rise", "fall", "drop_kick", "chew"]:
				animation.loop_mode = Animation.LOOP_LINEAR
		animation_player.play("idle")
		current_animation = "idle"


func _physics_process(delta: float) -> void:
	invulnerability = maxf(0.0, invulnerability - delta)
	if model:
		model.visible = invulnerability <= 0.0 or int(invulnerability * 14.0) % 2 == 0
	if not game or not game.is_playing():
		velocity.x = move_toward(velocity.x, 0, ACCELERATION * delta)
		if not is_on_floor():
			velocity.y = maxf(velocity.y - GRAVITY * delta, -MAX_FALL_SPEED)
		move_and_slide()
		_update_visual(delta)
		return

	jump_buffer = maxf(0.0, jump_buffer - delta)
	landing_timer = maxf(0.0, landing_timer - delta)
	buffered_action_timer = maxf(0.0, buffered_action_timer - delta)
	if buffered_action_timer <= 0.0:
		buffered_action = ""
	if control_enabled and Input.is_action_just_pressed("jump"):
		jump_buffer = 0.15
	if control_enabled and action_timer > 0.0:
		if Input.is_action_just_pressed("interact"):
			buffered_action = "interact"
			buffered_action_timer = 0.18
		elif Input.is_action_just_pressed("kick"):
			buffered_action = "hind_kick"
			buffered_action_timer = 0.18
	coyote_timer = 0.12 if is_on_floor() else maxf(0.0, coyote_timer - delta)
	var was_on_floor := is_on_floor()
	_update_action(delta)

	var locked := action_timer > 0.0 and action in ["hind_kick", "chew", "poop", "hurt"]
	if not locked and not buffered_action.is_empty():
		var next_action := buffered_action
		buffered_action = ""
		buffered_action_timer = 0.0
		if next_action == "interact":
			locked = _start_interaction()
		else:
			_start_attack("hind_kick", 0.46, 0.16)
			locked = true
	var direction := 0.0
	if control_enabled and not locked:
		direction = Input.get_axis("move_left", "move_right")
		if direction != 0.0:
			facing = 1 if direction > 0 else -1
		if Input.is_action_just_released("jump") and velocity.y > 4.0:
			velocity.y *= 0.5
		if Input.is_action_just_pressed("interact"):
			_start_interaction()
		if Input.is_action_just_pressed("kick"):
			_start_attack("hind_kick", 0.46, 0.16)
		if Input.is_action_just_pressed("poop"):
			if is_on_floor():
				if fullness > 0:
					fullness -= 1
					stats_changed.emit(health, fullness)
					_start_action("poop", 0.6)
				else:
					game.hud.show_message("先吃点嫩草吧")
			else:
				drop_kicking = true
				action = "drop_kick"
				velocity.y = -DROP_KICK_SPEED

	if jump_buffer > 0.0 and coyote_timer > 0.0 and not locked:
		jump_buffer = 0.0
		coyote_timer = 0.0
		velocity.y = JUMP_SPEED
		game.complete_tutorial("move")
		game.sound.play_sfx("jump", -12.0)

	var target_speed := direction * SPEED
	var acceleration := ACCELERATION
	if game.has_method("get_movement_acceleration"):
		acceleration = ACCELERATION * game.get_movement_acceleration(self)
	elif game.has_method("get_surface_acceleration"):
		acceleration *= game.get_surface_acceleration(global_position.x)
	if game.has_method("get_movement_friction") and is_zero_approx(direction):
		velocity.x = move_toward(velocity.x, 0.0, game.get_movement_friction(self) * delta)
	else:
		velocity.x = move_toward(velocity.x, target_speed, acceleration * delta)
	if game.has_method("get_wind_speed"):
		velocity.x += game.get_wind_speed(global_position.x) * delta
	if not is_on_floor():
		velocity.y = maxf(velocity.y - GRAVITY * delta, -MAX_FALL_SPEED)
	if drop_kicking:
		velocity.y = -DROP_KICK_SPEED
	velocity.z = 0.0
	var impact_speed := maxf(0.0, -velocity.y)
	move_and_slide()
	global_position.z = 0.0
	if not was_on_floor and is_on_floor():
		landing_timer = 0.18
		if impact_speed > 3.0 and not drop_kicking:
			game.sound.play_sfx("jump", -22.0, 0.72)
	if drop_kicking and is_on_floor():
		drop_kicking = false
		action = ""
		velocity.y = 3.5
		game.perform_attack("drop_kick")
		game.sound.play_sfx("kick", -9.0, 0.85)
	if global_position.y < -6.0:
		game.player_fell()
	_update_visual(delta)


func _update_action(delta: float) -> void:
	if action_timer <= 0.0:
		return
	action_timer -= delta
	action_elapsed += delta
	if attack_pending and action_elapsed >= 0.16:
		attack_pending = false
		game.perform_attack("kick")
		game.sound.play_sfx("kick", -6.0)
	if action_timer > 0.0:
		return
	match action:
		"chew":
			if is_instance_valid(target_flower):
				target_flower.receive_interaction()
			elif is_instance_valid(target_grass) and target_grass.consume():
				health = mini(3, health + 1)
				fullness = mini(3, fullness + 1)
				stats_changed.emit(health, fullness)
				game.sound.play_sfx("eat", -8.0)
				game.hud.show_message("吃饱啦，找苗圃按 S 施肥吧" if fullness == 3 else "嫩草真好吃！生命与饱饱值恢复")
		"poop":
			game.spawn_poop(global_position - Vector3(facing * 0.48, -0.03, 0))
		"hurt":
			pass
	action = ""
	target_grass = null
	target_flower = null


func _start_interaction() -> bool:
	if not is_on_floor():
		return false
	var nursery: Node3D = game.find_nursery(global_position)
	var flower: Node3D = game.find_flower(global_position)
	if flower:
		target_flower = flower
		game.sound.play_sfx("eat", -12.0, 1.12)
		_start_action("chew", 0.8)
		return true
	var grass: Node3D = game.find_grass(global_position)
	if grass:
		target_grass = grass
		target_grass.nibble()
		game.sound.play_sfx("eat", -12.0)
		_start_action("chew", 0.8)
		return true
	if nursery:
		game.hud.show_message("按 S 给苗圃施肥" if fullness > 0 else "苗圃需要肥料，先找嫩草吃")
	return false


func _start_action(action_name: String, duration: float) -> void:
	action = action_name
	action_timer = duration
	action_elapsed = 0.0
	attack_pending = false
	velocity.x = 0.0


func _start_attack(action_name: String, duration: float, _attack_time: float) -> void:
	_start_action(action_name, duration)
	attack_kind = "kick"
	attack_pending = true


func take_damage(source_x: float) -> void:
	if invulnerability > 0.0 or not game.is_playing():
		return
	health -= 1
	invulnerability = 1.2
	stats_changed.emit(health, fullness)
	game.sound.play_sfx("hurt", -8.0)
	if health <= 0:
		game.player_defeated()
		return
	var knock_direction := 1.0 if global_position.x >= source_x else -1.0
	buffered_action = ""
	buffered_action_timer = 0.0
	velocity = Vector3(knock_direction * 4.0, 5.5, 0)
	_start_action("hurt", 0.35)


func restore_at_checkpoint() -> void:
	health = 3
	stats_changed.emit(health, fullness)


func respawn(at_position: Vector3) -> void:
	global_position = at_position + Vector3(0, 0.15, 0)
	velocity = Vector3.ZERO
	action = ""
	action_timer = 0.0
	action_elapsed = 0.0
	attack_pending = false
	target_grass = null
	target_flower = null
	buffered_action = ""
	buffered_action_timer = 0.0
	jump_buffer = 0.0
	coyote_timer = 0.0
	drop_kicking = false
	invulnerability = 1.0
	health = maxi(1, health)
	stats_changed.emit(health, fullness)


func _update_visual(delta: float) -> void:
	if not model:
		return
	var visual_facing := -facing if action == "hind_kick" and action_timer > 0.0 else facing
	var target_rotation := 0.0 if visual_facing > 0 else PI
	model.rotation.y = lerp_angle(model.rotation.y, target_rotation, minf(1.0, delta * 18.0))
	var action_progress := action_elapsed / maxf(0.001, action_elapsed + action_timer)
	var pulse := sin(action_progress * PI) if action_timer > 0.0 else 0.0
	var target_offset := 0.0
	var target_tilt := 0.0
	var target_height := 0.0
	var scale_boost := 1.0
	if action == "hind_kick" and action_timer > 0.0:
		target_offset = facing * 0.28 * pulse
		target_tilt = facing * 0.22 * pulse
		target_height = 0.12 * pulse
		scale_boost = 1.0 + 0.14 * pulse
	elif action == "chew" and action_timer > 0.0:
		target_offset = facing * 0.12
		target_tilt = -facing * 0.13
		target_height = -0.06 + sin(action_elapsed * 28.0) * 0.018
		scale_boost = 1.0 + sin(action_elapsed * 28.0) * 0.018
	var idle_roll := 0.0
	if is_on_floor() and absf(velocity.x) < 0.15 and action_timer <= 0.0 and game and game.is_playing():
		idle_time += delta
		var gesture_time := fmod(idle_time, 11.0)
		if gesture_time >= 4.5 and gesture_time < 6.2:
			var sniff := sin((gesture_time - 4.5) / 1.7 * PI)
			target_tilt = -facing * 0.09 * sniff
			target_height = -0.035 * sniff + sin(gesture_time * 24.0) * 0.012 * sniff
		elif gesture_time >= 8.0 and gesture_time < 8.8:
			var shake := sin((gesture_time - 8.0) / 0.8 * PI)
			idle_roll = sin(gesture_time * 42.0) * 0.13 * shake
			target_height = absf(idle_roll) * 0.08
	else:
		idle_time = 0.0
	model.rotation.x = lerpf(model.rotation.x, idle_roll, minf(1.0, delta * 18.0))
	model.position.x = lerpf(model.position.x, target_offset, minf(1.0, delta * 22.0))
	model.position.y = lerpf(model.position.y, target_height, minf(1.0, delta * 22.0))
	model.rotation.z = lerpf(model.rotation.z, target_tilt, minf(1.0, delta * 22.0))
	var visual_scale := Vector3.ONE * (0.85 * scale_boost)
	if game and game.resting:
		target_height = -0.08
		target_tilt = -facing * 0.08
		visual_scale = Vector3(0.90, 0.68, 0.90)
	if landing_timer > 0.0 and action_timer <= 0.0:
		var landing_pulse := sin((1.0 - landing_timer / 0.18) * PI)
		visual_scale *= Vector3(1.0 + landing_pulse * 0.08, 1.0 - landing_pulse * 0.12, 1.0 + landing_pulse * 0.08)
	model.scale = model.scale.lerp(visual_scale, minf(1.0, delta * 22.0))
	var next_animation := "idle"
	if action_timer > 0.0 and action in ["hind_kick", "chew", "poop", "hurt"]:
		next_animation = action
	elif drop_kicking:
		next_animation = "drop_kick"
	elif not is_on_floor():
		next_animation = "jump_rise" if velocity.y > 0.0 else "fall"
	elif absf(velocity.x) > 0.25:
		next_animation = "hop"
	if game and game.finished:
		next_animation = "binky"
	play_animation(next_animation)


func play_animation(animation_name: String) -> void:
	if not animation_player or current_animation == animation_name:
		return
	if not animation_player.has_animation(animation_name):
		return
	current_animation = animation_name
	animation_player.speed_scale = 1.15 if animation_name == "hop" else 1.0
	animation_player.play(animation_name, 0.10)
