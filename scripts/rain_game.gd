extends "res://scripts/game.gd"

const LeafScript = preload("res://scripts/floating_leaf.gd")
const RainEnemyScript = preload("res://scripts/rain_enemy.gd")
const RainSpiritScript = preload("res://scripts/rain_spirit.gd")
const RainFieldScript = preload("res://scripts/storm_rain.gd")
const StrikeScript = preload("res://scripts/storm_strike.gd")

const EARTH := Color("4e6268")
const TURF := Color("6f9384")

var rain_environment: Environment
var rain_time := 0.0
var water_level := 0.0
var storm_timer := 2.5
var storm_warning_shown := false
var skid_timer := 0.0
var rain_boss
var battle_music := false
var boss_ground_parts: Array[StaticBody3D] = []
var boss_safety_floor: StaticBody3D
var boss_arena_open := false
var weather_labels: Array[Label3D] = []


func _ready() -> void:
	super._ready()
	var rabbit_light := OmniLight3D.new()
	rabbit_light.light_color = Color("e2f1df")
	rabbit_light.light_energy = 0.45
	rabbit_light.omni_range = 5.0
	rabbit_light.position = Vector3(0, 2.1, 1.8)
	player.add_child(rabbit_light)
	sound.set_music("rain_exploration")


func _setup_environment() -> void:
	var world := WorldEnvironment.new()
	rain_environment = Environment.new()
	rain_environment.background_mode = Environment.BG_COLOR
	rain_environment.background_color = Color("536f7b")
	rain_environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	rain_environment.ambient_light_color = Color("c1d5cf")
	rain_environment.ambient_light_energy = 0.32
	rain_environment.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world.environment = rain_environment
	add_child(world)
	var daylight := DirectionalLight3D.new()
	daylight.rotation_degrees = Vector3(-48, -26, 0)
	daylight.light_color = Color("d8e5df")
	daylight.light_energy = 0.48
	daylight.shadow_enabled = true
	if OS.has_feature("web"):
		daylight.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
		daylight.directional_shadow_max_distance = 24.0
	add_child(daylight)


func _process(delta: float) -> void:
	super._process(delta)
	if not playing or not player:
		return
	rain_time += delta
	var target_water := 0.65 if is_storm() else 0.0
	water_level = lerpf(water_level, target_water, minf(1.0, delta * 1.5))
	for label in weather_labels:
		label.text = "暴雨 · 浮台上升" if is_storm() else "小雨 · 等待水位"
	if is_storm() and not storm_warning_shown:
		storm_warning_shown = true
		hud.show_message("暴雨来了！水位上升，留意落雷圆圈", 2.6)
	if not is_storm():
		storm_warning_shown = false
	if is_storm():
		storm_timer -= delta
		if storm_timer <= 0.0:
			_call_strike()
			storm_timer = 3.3
	else:
		storm_timer = 2.2
	skid_timer = maxf(0.0, skid_timer - delta)
	if player.is_on_floor() and absf(player.velocity.x) > 1.5 and absf(Input.get_axis("move_left", "move_right")) < 0.1 and skid_timer <= 0.0:
		Visuals.leaf_effect(self, player.global_position + Vector3(0, 0.10, 0.35), Color("a9c8c5"))
		skid_timer = 0.24
	if not battle_music and player.global_position.x >= 198.0 and is_instance_valid(rain_boss) and not rain_boss.defeated:
		battle_music = true
		sound.set_music("rain_battle")
	elif battle_music and (not is_instance_valid(rain_boss) or rain_boss.defeated):
		battle_music = false
		sound.set_music("rain_exploration")


func is_storm() -> bool:
	return fmod(rain_time, 10.0) >= 6.0


func get_water_level() -> float:
	return water_level


func _call_strike() -> void:
	if is_rain_sheltered(player.global_position.x):
		return
	var strike := StrikeScript.new()
	strike.game = self
	var target_x: float = player.global_position.x
	if player.global_position.x < 30.0:
		target_x = 44.0
	strike.position = Vector3(target_x, 0.12, 0.20)
	add_child(strike)


func _build_level() -> void:
	level_id = 4
	level_tagline = "穿过涨水湿地，等候雨眼重新放晴"
	level_subtitle = "雨 啸 泽 国"
	level_description = "湿地湿滑，提前松开方向，后踢可以刹车。\n躲开落雷，用三次后踢安抚雨瞳苔灵。"
	start_message = "地面湿滑，提前松开方向；后踢可以刹车"
	result_subtitle = "雨眼放晴，湿地的雨铃花又喝饱了水。"
	goal_position = Vector3(240, 0.10, 0)
	total_buds = 4
	journey_stages = [
		{"x": 0.0, "name": "雨前草坡", "goal": "吃嫩草，唤醒第一座苗圃。"},
		{"x": 34.0, "name": "涨水回廊", "goal": "观察雨势，乘浮台越过河道。"},
		{"x": 68.0, "name": "雷光花径", "goal": "沿跳台照料雨铃花，收集三叶草。"},
		{"x": 100.0, "name": "雨幕断桥", "goal": "利用水位变化穿过断桥。"},
		{"x": 150.0, "name": "苔光湿地", "goal": "避开落雷和怪物，抵达祭坛。"},
		{"x": 198.0, "name": "雨眼祭坛", "goal": "后踢三次，交替躲避水浪与落雷。"}
	]
	Visuals.platform(self, Vector3(28, 1, 4), Vector3(10, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(28, 1, 4), Vector3(44, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(30, 1, 4), Vector3(81, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(16, 1, 4), Vector3(108, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(27, 1, 4), Vector3(134.5, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(30, 1, 4), Vector3(169, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(18, 1, 4), Vector3(199, -0.5, 0), EARTH, TURF)
	boss_ground_parts.append(Visuals.platform(self, Vector3(18, 1, 4), Vector3(217, -0.5, 0), EARTH, TURF))
	boss_ground_parts.append(Visuals.platform(self, Vector3(5, 1, 4), Vector3(228.5, -0.5, 0), EARTH, TURF))
	boss_ground_parts.append(Visuals.platform(self, Vector3(16, 1, 4), Vector3(236, -0.5, 0), EARTH, TURF))
	boss_safety_floor = Visuals.platform(self, Vector3(2.4, 0.45, 4), Vector3(227, -0.675, 0), EARTH, TURF)
	boss_safety_floor.collision_layer = 0
	boss_safety_floor.hide()
	_add_level_bounds(-4.0, 244.0, EARTH, TURF)
	Visuals.platform(self, Vector3(3.2, 0.35, 2.5), Vector3(9.5, 0.65, 0), Color("6d8586"), TURF)
	var first_high := Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(79.5, 2.50, 0), Color("6d8586"), TURF)
	first_high.add_to_group("stable_platforms")
	var second_high := Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(169.5, 2.50, 0), Color("6d8586"), TURF)
	second_high.add_to_group("stable_platforms")
	for x in [62.0, 98.5, 118.5, 151.0, 187.0]:
		_water(x, 6.0 if x != 62.0 else 8.0)
	_add_leaf(60.5, 0.55, 0.85, 0.0)
	_add_leaf(64.0, 0.65, 0.80, 1.8)
	_add_leaf(98.5, 0.70, 0.70, 0.4, true)
	_add_leaf(118.5, 0.85, 0.70, 0.8, true)
	_add_leaf(187.0, 0.90, 0.75, 2.0, true)
	for x in [3.0, 14.0, 26.0, 42.0, 55.0, 72.5, 86.0, 92.0, 105.0, 109.0, 124.0, 141.0, 156.0, 180.0, 198.0, 218.0]:
		var grass := GrassScript.new()
		grass.moonlit = true
		grass.position = Vector3(x, 0.13, 0)
		add_child(grass)
	for x in [76.0, 166.0]:
		var flower := DandelionScript.new()
		flower.game = self
		flower.frost_style = true
		flower.position = Vector3(x, 0.10, 0)
		add_child(flower)
	for x in [72.5, 132.0, 174.0, 218.0]:
		var flower := FlowerScript.new()
		flower.game = self
		flower.moonlit = true
		flower.position = Vector3(x, 0.10, 0)
		add_child(flower)
	_add_rain_nursery(Vector3(16.7, 0.12, 0), Vector3(27, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_rain_nursery(Vector3(43.5, 0.12, 0), Vector3(48.5, 1.70, 0), Vector3(4.2, 0.12, 2.5))
	_add_rain_nursery(Vector3(89.5, 0.12, 0), Vector3(91.5, 1.70, 0), Vector3(4.2, 0.12, 2.5))
	_add_rain_nursery(Vector3(93.5, 0.12, 0), Vector3(98.5, -0.25, 0), Vector3(5.0, 0.5, 3.4))
	_add_rain_nursery(Vector3(118.0, 0.12, 0), Vector3(120.5, 1.70, 0), Vector3(4.2, 0.12, 2.5))
	_add_rain_nursery(Vector3(145.0, 0.12, 0), Vector3(151, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_clover(Vector3(9.5, 1.75, 0))
	_add_clover(Vector3(48.5, 2.45, 0))
	_add_clover(Vector3(79.5, 3.58, 0))
	_add_clover(Vector3(120.5, 2.45, 0))
	_add_clover(Vector3(169.5, 3.58, 0))
	var high_grass := GrassScript.new()
	high_grass.moonlit = true
	high_grass.position = Vector3(91.5, 1.89, 0)
	add_child(high_grass)
	_add_rain_enemy("mushroom", 37.0, 34.0, 40.0)
	_add_rain_enemy("firefly", 55.0, 50.0, 58.0)
	_add_rain_enemy("firefly", 82.0, 76.0, 88.0)
	_add_rain_enemy("mushroom", 105.0, 103.0, 110.0)
	_add_rain_enemy("firefly", 137.0, 132.0, 143.0)
	_add_rain_enemy("mushroom", 166.0, 160.0, 174.0)
	_add_rain_enemy("firefly", 198.0, 194.0, 204.0)
	_add_hay(34.0)
	_add_hay(164.0)
	_add_checkpoint(Vector3(32, 0.12, -0.6))
	_add_checkpoint(Vector3(70, 0.12, -0.6))
	_add_checkpoint(Vector3(103, 0.12, -0.6))
	_add_checkpoint(Vector3(158, 0.12, -0.6))
	_add_checkpoint(Vector3(194, 0.12, -0.6))
	rain_boss = RainSpiritScript.new()
	rain_boss.game = self
	rain_boss.position = Vector3(229, 0.08, 0)
	rain_boss.left_bound = 210.0
	rain_boss.right_bound = 234.0
	add_child(rain_boss)
	var bell := BellScript.new()
	bell.game = self
	bell.guard = rain_boss
	bell.position = goal_position
	add_child(bell)
	_tutorial_label("move", "A / D 移动　Space 跳跃", Vector3(1.8, 2.25, -0.4))
	_tutorial_label("nursery", "嫩草 → 黑珍珠 → 干燥草路", Vector3(15.0, 2.25, -0.4))
	_tutorial_label("creek", "暴雨让浮台上升 · 注意落雷圆圈", Vector3(57.0, 2.10, -0.4))
	_tutorial_label("elder", "K 后踢三次 · 后踢也能刹车", Vector3(218.0, 2.50, -0.4))
	_tutorial_label("bell", "K 后踢雨铃", Vector3(238.8, 3.9, -0.4))
	weather_labels.append(Visuals.world_label(self, "小雨 · 等待水位", Vector3(45.0, 3.3, -0.5)))
	weather_labels.append(Visuals.world_label(self, "小雨 · 等待水位", Vector3(135.0, 3.3, -0.5)))
	_build_scenery()
	var rain := RainFieldScript.new()
	rain.game = self
	add_child(rain)


func _add_leaf(x: float, movement: float, movement_speed: float, phase: float, water_driven: bool = false) -> void:
	var leaf := LeafScript.new()
	leaf.moonlit = true
	leaf.position = Vector3(x, 0.32, 0)
	leaf.amplitude = movement
	leaf.speed = movement_speed
	leaf.phase = phase
	leaf.game = self
	leaf.water_driven = water_driven
	add_child(leaf)


func _add_rain_nursery(at: Vector3, center: Vector3, size: Vector3) -> void:
	var nursery := NurseryScript.new()
	nursery.game = self
	nursery.position = at
	nursery.platform_center = center
	nursery.platform_size = size
	nursery.platform_color = Color("6d8586")
	nursery.turf_color = Color("9bb89a")
	add_child(nursery)


func _add_rain_enemy(variant: String, x: float, left: float, right: float) -> void:
	var enemy := RainEnemyScript.new()
	enemy.game = self
	enemy.variant = variant
	enemy.position = Vector3(x, 0.08, 0)
	enemy.left_bound = left
	enemy.right_bound = right
	add_child(enemy)


func _add_hay(x: float) -> void:
	var hay := HayScript.new()
	hay.game = self
	hay.position = Vector3(x, 0, 0)
	add_child(hay)


func is_rain_sheltered(x: float) -> bool:
	for nursery in get_tree().get_nodes_in_group("nurseries"):
		if nursery.fertilized and absf(nursery.global_position.x - x) < 1.65:
			return true
	return false


func _on_floating_leaf(player: Node3D) -> bool:
	for index in range(player.get_slide_collision_count()):
		var collider = player.get_slide_collision(index).get_collider()
		if collider is Node and (collider.is_in_group("floating_leaves") or collider.is_in_group("stable_platforms")):
			return true
	return false


func _is_stable_ground(x: float, player: Node3D) -> bool:
	if _on_floating_leaf(player) or is_rain_sheltered(x):
		return true
	return (x > 198.0 and x < 204.0) or x > 238.0


func get_movement_acceleration(player: Node3D) -> float:
	var x := player.global_position.x
	if _is_stable_ground(x, player):
		return 1.0
	if (x > 34.0 and x < 58.0) or (x > 124.0 and x < 154.0):
		return 0.48 if is_storm() else 0.58
	return 0.72


func get_movement_friction(player: Node3D) -> float:
	var x := player.global_position.x
	if _is_stable_ground(x, player):
		return 24.0
	if (x > 34.0 and x < 58.0) or (x > 124.0 and x < 154.0):
		return 4.5 if is_storm() else 5.2
	return 8.0


func get_surface_acceleration(x: float) -> float:
	if (x > 34.0 and x < 58.0) or (x > 124.0 and x < 154.0):
		return 0.45 if is_storm() else 0.65
	return 1.0


func nursery_grown(_nursery: Node3D) -> void:
	super.nursery_grown(_nursery)
	var progress := float(grown_nurseries) / total_nurseries
	rain_environment.ambient_light_energy = lerpf(0.32, 0.44, progress)
	hud.show_message("干燥草路长出来了，这里可以避雨！ · %d / %d" % [grown_nurseries, total_nurseries])


func open_boss_arena() -> void:
	if boss_arena_open:
		return
	boss_arena_open = true
	hud.show_message("祭坛下沉！浅水面会接住你，跳去右侧！", 2.4)
	var middle := boss_ground_parts[1]
	var collapse := create_tween()
	collapse.tween_interval(1.0)
	collapse.tween_callback(func():
		middle.collision_layer = 0
		boss_safety_floor.collision_layer = 1
		boss_safety_floor.show()
	)
	collapse.tween_property(middle, "position:y", -2.1, 0.65).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	collapse.parallel().tween_property(middle, "rotation:z", 0.10, 0.65)


func finish_level() -> void:
	sound.set_music("rain_exploration")
	battle_music = false
	rain_environment.ambient_light_energy = 0.48
	super.finish_level()


func _water(x: float, width: float) -> void:
	Visuals.box(self, Vector3(width, 0.08, 3.8), Vector3(x, -0.70, 0), Color("5f8b96"))
	for index in range(3):
		var ring := TorusMesh.new()
		ring.inner_radius = 0.20 + index * 0.09
		ring.outer_radius = ring.inner_radius + 0.025
		ring.rings = 24
		ring.ring_segments = 6
		var material := Visuals.material(Color("b4d2cd"))
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		Visuals.mesh_node(self, ring, Vector3(x + (index - 1) * width * 0.22, -0.64, 0.65), material)


func _is_water_gap(x: float) -> bool:
	return (x > 23.8 and x < 30.2) or (x > 57.8 and x < 66.2) or (x > 95.8 and x < 101.2) or (x > 115.8 and x < 121.2) or (x > 147.8 and x < 154.2) or (x > 183.8 and x < 190.2)


func _build_scenery() -> void:
	for index in range(22):
		var hill := Visuals.sphere(self, 4.6, Vector3(index * 11.0 - 8, 0.1, -12.0), Color("607e83") if index % 2 == 0 else Color("6c8989"), Vector3(1.8, 0.72, 0.85))
		hill.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		hill.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for index in range(19):
		var cloud := Visuals.cloud(self, Vector3(index * 13.0 - 4, 4.7 + (index % 2) * 0.4, -13.0), 1.0 + (index % 3) * 0.15, Color("637982"))
		cloud.scale.y *= 0.70
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261208
	for index in range(220):
		var x := rng.randf_range(-3, 244)
		if _is_water_gap(x):
			continue
		var z := rng.randf_range(-1.75, 1.40)
		if absf(z) < 0.62 and index % 3 != 0:
			z = 0.90 if z >= 0.0 else -1.0
		if index % 6 == 0:
			Visuals.flower(self, Vector3(x, 0.12, z), Color("b9d0c8") if index % 2 == 0 else Color("c5bdd7"))
		else:
			var tuft := Visuals.grass_cluster(self, index + 1800, true, false, true)
			tuft.position = Vector3(x, 0.12, z)
			tuft.scale = Vector3.ONE * rng.randf_range(0.22, 0.42)
