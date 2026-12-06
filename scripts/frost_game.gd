extends "res://scripts/game.gd"

const LeafScript = preload("res://scripts/floating_leaf.gd")
const FrostEnemyScript = preload("res://scripts/frost_enemy.gd")
const FrostSpiritScript = preload("res://scripts/frost_spirit.gd")
const SnowMoteScript = preload("res://scripts/snow_mote.gd")
const IcicleScript = preload("res://scripts/cave_icicle.gd")

const ICE_EARTH := Color("526b7b")
const ICE_TURF := Color("7fa39f")

var frost_environment: Environment
var frost_boss
var battle_music := false
var wind_time := 0.0
var wind_labels: Array[Label3D] = []
var wind_warning_shown := false
var boss_ground_parts: Array[StaticBody3D] = []
var boss_safety_floor: StaticBody3D
var boss_wind_enabled := false
var boss_arena_open := false
var wind_rocks := [39.5, 52.5, 129.5, 142.5]


func _ready() -> void:
	super._ready()
	var rabbit_light := OmniLight3D.new()
	rabbit_light.light_color = Color("e4f6f1")
	rabbit_light.light_energy = 0.45
	rabbit_light.omni_range = 5.0
	rabbit_light.position = Vector3(0, 2.1, 1.8)
	player.add_child(rabbit_light)
	sound.set_music("frost_exploration")


func _setup_environment() -> void:
	var world := WorldEnvironment.new()
	frost_environment = Environment.new()
	frost_environment.background_mode = Environment.BG_COLOR
	frost_environment.background_color = Color("526b7f")
	frost_environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	frost_environment.ambient_light_color = Color("bdd6df")
	frost_environment.ambient_light_energy = 0.30
	frost_environment.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world.environment = frost_environment
	add_child(world)
	var moon := DirectionalLight3D.new()
	moon.rotation_degrees = Vector3(-46, -28, 0)
	moon.light_color = Color("d5e6ed")
	moon.light_energy = 0.46
	moon.shadow_enabled = true
	if OS.has_feature("web"):
		moon.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
		moon.directional_shadow_max_distance = 24.0
	add_child(moon)


func _process(delta: float) -> void:
	super._process(delta)
	if not playing or not player:
		return
	wind_time += delta
	var cycle := fmod(wind_time, 7.0)
	for label in wind_labels:
		label.visible = cycle >= 5.0
	if cycle >= 5.0 and not wind_warning_shown:
		wind_warning_shown = true
		hud.show_message("寒潮来了！在冰岩或苗圃暖区后避风", 2.6)
	if not battle_music and player.global_position.x >= 190.0 and is_instance_valid(frost_boss) and not frost_boss.defeated:
		battle_music = true
		sound.set_music("frost_battle")
	elif battle_music and (not is_instance_valid(frost_boss) or frost_boss.defeated):
		battle_music = false
		sound.set_music("frost_exploration")


func _build_level() -> void:
	level_id = 3
	level_tagline = "穿过寒潮与冰锥，唤醒洞窟深处的霜星"
	level_subtitle = "霜 星 洞 窟"
	level_description = "观察寒潮，乘纵向冰台穿过深谷。\n用黑珍珠融化冰封苗圃，用六次后踢击碎守望者冰甲。"
	start_message = "先融化入口苗圃，再去寻找洞窟深处的霜星"
	result_subtitle = "霜星亮起，寒潮停下，洞窟里又长出了嫩草。"
	goal_position = Vector3(220, 0.10, 0)
	journey_stages = [
		{"x": 0.0, "name": "洞窟入口", "goal": "吃冰晶嫩草，融化第一座冰封苗圃。"},
		{"x": 34.0, "name": "寒潮回廊", "goal": "观察雪线风向，在冰岩后控制脚步。"},
		{"x": 68.0, "name": "冰锥高坡", "goal": "留意洞顶落冰，借霜花寻找高路。"},
		{"x": 100.0, "name": "风裂深谷", "goal": "带着饱饱值乘纵向冰台，融化冰封苗圃。"},
		{"x": 150.0, "name": "霜星长廊", "goal": "观察冰刺与寒潮，收集高处三叶草。"},
		{"x": 190.0, "name": "霜星祭坛", "goal": "后踢六次击碎冰甲，借浅冰台抵达右侧。"}
	]
	Visuals.platform(self, Vector3(28, 1, 4), Vector3(10, -0.5, 0), ICE_EARTH, ICE_TURF)
	Visuals.platform(self, Vector3(28, 1, 4), Vector3(44, -0.5, 0), ICE_EARTH, ICE_TURF)
	Visuals.platform(self, Vector3(30, 1, 4), Vector3(81, -0.5, 0), ICE_EARTH, ICE_TURF)
	Visuals.platform(self, Vector3(16, 1, 4), Vector3(108, -0.5, 0), ICE_EARTH, ICE_TURF)
	Visuals.platform(self, Vector3(27, 1, 4), Vector3(134.5, -0.5, 0), ICE_EARTH, ICE_TURF)
	Visuals.platform(self, Vector3(30, 1, 4), Vector3(169, -0.5, 0), ICE_EARTH, ICE_TURF)
	boss_ground_parts.append(Visuals.platform(self, Vector3(18, 1, 4), Vector3(199, -0.5, 0), ICE_EARTH, ICE_TURF))
	boss_ground_parts.append(Visuals.platform(self, Vector3(5, 1, 4), Vector3(210.5, -0.5, 0), ICE_EARTH, ICE_TURF))
	boss_ground_parts.append(Visuals.platform(self, Vector3(16, 1, 4), Vector3(218, -0.5, 0), ICE_EARTH, ICE_TURF))
	boss_safety_floor = Visuals.platform(self, Vector3(2.4, 0.45, 4), Vector3(209, -0.675, 0), ICE_EARTH, ICE_TURF)
	boss_safety_floor.collision_layer = 0
	boss_safety_floor.hide()
	_add_level_bounds(-4.0, 226.0, ICE_EARTH, ICE_TURF)
	Visuals.platform(self, Vector3(3.2, 0.35, 2.5), Vector3(9.5, 0.65, 0), Color("829faa"), Color("a6c0b8"))
	Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(78.5, 2.50, 0), Color("829faa"), Color("a6c0b8"))
	Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(168.5, 2.50, 0), Color("829faa"), Color("a6c0b8"))
	_water(62.0, 8.0)
	_water(98.5, 5.0)
	_water(118.5, 5.0)
	_water(151.0, 6.0)
	_water(187.0, 6.0)
	_add_ice(60.5, 0.55, 0.85, 0.0)
	_add_ice(64.0, 0.65, 0.80, 1.8)
	_add_ice(118.5, 1.0, 0.65, 0.8, true)
	_add_ice(187.0, 1.0, 0.90, 2.4, true)
	for x in [3.0, 14.0, 26.0, 42.0, 55.0, 72.5, 86.0, 92.0, 105.0, 109.0, 124.0, 141.0, 156.0, 180.0, 198.0]:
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
	for x in [72.5, 136.0, 196.0]:
		var flower := FlowerScript.new()
		flower.game = self
		flower.moonlit = true
		flower.position = Vector3(x, 0.10, 0)
		add_child(flower)
	_add_frost_nursery(Vector3(16.7, 0.12, 0), Vector3(27, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_frost_nursery(Vector3(43.5, 0.12, 0), Vector3(48.5, 1.70, 0), Vector3(4.2, 0.12, 2.5))
	_add_frost_nursery(Vector3(89.5, 0.12, 0), Vector3(91.5, 1.70, 0), Vector3(4.2, 0.12, 2.5))
	_add_frost_nursery(Vector3(93.5, 0.12, 0), Vector3(98.5, -0.25, 0), Vector3(5.0, 0.5, 3.4))
	_add_frost_nursery(Vector3(118.0, 0.12, 0), Vector3(120.5, 1.70, 0), Vector3(4.2, 0.12, 2.5))
	_add_frost_nursery(Vector3(145.0, 0.12, 0), Vector3(151, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_clover(Vector3(9.5, 1.75, 0))
	_add_clover(Vector3(48.5, 2.45, 0))
	_add_clover(Vector3(78.5, 3.58, 0))
	_add_clover(Vector3(120.5, 2.45, 0))
	_add_clover(Vector3(168.5, 3.58, 0))
	var high_grass := GrassScript.new()
	high_grass.moonlit = true
	high_grass.position = Vector3(91.5, 1.89, 0)
	add_child(high_grass)
	_add_frost_enemy("snowball", 37.0, 34.0, 40.0)
	_add_frost_enemy("shell", 50.0, 46.0, 54.0)
	_add_frost_enemy("moth", 76.0, 73.0, 82.0)
	_add_frost_enemy("snowball", 85.0, 82.0, 88.0)
	_add_frost_enemy("mushroom", 105.0, 103.0, 110.0)
	_add_frost_enemy("shell", 126.0, 122.0, 130.0)
	_add_frost_enemy("moth", 140.0, 136.0, 145.0)
	_add_frost_enemy("mushroom", 156.0, 154.0, 161.0)
	_add_frost_enemy("snowball", 177.0, 174.0, 182.0)
	_add_hay(34.0)
	_add_hay(164.0)
	_add_checkpoint(Vector3(32, 0.12, -0.6))
	_add_checkpoint(Vector3(70, 0.12, -0.6))
	_add_checkpoint(Vector3(103, 0.12, -0.6))
	_add_checkpoint(Vector3(158, 0.12, -0.6))
	_add_checkpoint(Vector3(194, 0.12, -0.6))
	frost_boss = FrostSpiritScript.new()
	frost_boss.game = self
	frost_boss.position = Vector3(211, 0.08, 0)
	frost_boss.left_bound = 201.0
	frost_boss.right_bound = 216.0
	add_child(frost_boss)
	var bell := BellScript.new()
	bell.game = self
	bell.guard = frost_boss
	bell.frost_style = true
	bell.position = goal_position
	add_child(bell)
	_tutorial_label("move", "A / D 移动　Space 跳跃", Vector3(1.8, 2.25, -0.4))
	_tutorial_label("nursery", "冰晶嫩草 → 黑珍珠 → 融化冰封", Vector3(15.0, 2.25, -0.4))
	_tutorial_label("creek", "浮冰会移动 · 等待靠近再起跳", Vector3(57.0, 2.10, -0.4))
	_tutorial_label("elder", "K 后踢六次 · 裂隙有浅冰台承接", Vector3(204.0, 2.50, -0.4))
	_tutorial_label("bell", "K 后踢霜星铃", Vector3(218.8, 3.9, -0.4))
	for x in [44.0, 88.0, 132.0, 160.0]:
		var icicle := IcicleScript.new()
		icicle.game = self
		icicle.position = Vector3(x, 4.8, 0)
		add_child(icicle)
	wind_labels.append(Visuals.world_label(self, "寒潮 →", Vector3(45.0, 2.6, -0.5)))
	wind_labels.append(Visuals.world_label(self, "← 寒潮", Vector3(135.0, 2.6, -0.5)))
	_build_scenery()


func _add_ice(x: float, movement: float, movement_speed: float, phase: float, vertical_motion: bool = false) -> void:
	var leaf := LeafScript.new()
	leaf.ice_style = true
	leaf.position = Vector3(x, 0.32, 0)
	leaf.amplitude = movement
	leaf.speed = movement_speed
	leaf.phase = phase
	leaf.vertical = vertical_motion
	add_child(leaf)


func _add_frost_nursery(at: Vector3, center: Vector3, size: Vector3) -> void:
	var nursery := NurseryScript.new()
	nursery.game = self
	nursery.position = at
	nursery.platform_center = center
	nursery.platform_size = size
	nursery.frost_style = true
	nursery.platform_color = Color("829ca6")
	nursery.turf_color = Color("a9d0c4")
	add_child(nursery)


func _add_frost_enemy(variant: String, x: float, left: float, right: float) -> void:
	var enemy := FrostEnemyScript.new()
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


func get_surface_acceleration(x: float) -> float:
	return 0.38 if (x > 34.0 and x < 56.0) or (x > 124.0 and x < 146.0) else 1.0


func get_wind_direction(x: float) -> float:
	if x > 34.0 and x < 56.0:
		return 1.0
	if x > 124.0 and x < 146.0:
		return -1.0
	if boss_wind_enabled and x >= 190.0 and is_instance_valid(frost_boss):
		return 1.0 if frost_boss.hits % 4 < 2 else -1.0
	return 0.0


func get_wind_speed(x: float) -> float:
	if fmod(wind_time, 7.0) < 5.0 or _is_sheltered(x):
		return 0.0
	var direction := get_wind_direction(x)
	if is_zero_approx(direction):
		return 0.0
	return direction * (1.8 if player.is_on_floor() else 3.0)


func _is_sheltered(x: float) -> bool:
	for nursery in get_tree().get_nodes_in_group("nurseries"):
		if nursery.fertilized and absf(nursery.global_position.x - x) < 1.75:
			return true
	var direction := get_wind_direction(x)
	for rock_x in wind_rocks:
		var offset: float = (x - rock_x) * direction
		if offset >= -0.15 and offset < 1.65:
			return true
	return false


func open_boss_arena() -> void:
	if boss_arena_open:
		return
	boss_arena_open = true
	hud.show_message("祭坛裂解！浅冰台会接住你，跳去右侧！", 2.4)
	var middle := boss_ground_parts[1]
	var collapse := create_tween()
	collapse.tween_interval(1.05)
	collapse.tween_callback(func():
		middle.collision_layer = 0
		boss_safety_floor.collision_layer = 1
		boss_safety_floor.show()
	)
	collapse.tween_property(middle, "position:y", -2.1, 0.65).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	collapse.parallel().tween_property(middle, "rotation:z", 0.10, 0.65)
	Visuals.leaf_effect(self, Vector3(210.5, 0.20, 0.2), Color("c6e4e5"))


func nursery_grown(_nursery: Node3D) -> void:
	super.nursery_grown(_nursery)
	var progress := float(grown_nurseries) / total_nurseries
	frost_environment.ambient_light_energy = lerpf(0.34, 0.44, progress)
	hud.show_message("冰封融化了，暖草路重新长出来！ · %d / %d" % [grown_nurseries, total_nurseries])


func finish_level() -> void:
	sound.set_music("frost_exploration")
	battle_music = false
	frost_environment.ambient_light_energy = 0.48
	super.finish_level()


func _water(x: float, width: float) -> void:
	Visuals.box(self, Vector3(width, 0.08, 3.8), Vector3(x, -0.70, 0), Color("7396aa"))
	for index in range(3):
		var ring := TorusMesh.new()
		ring.inner_radius = 0.20 + index * 0.09
		ring.outer_radius = ring.inner_radius + 0.025
		ring.rings = 24
		ring.ring_segments = 6
		var material := Visuals.material(Color("c1dddd"))
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		Visuals.mesh_node(self, ring, Vector3(x + (index - 1) * width * 0.22, -0.64, 0.65), material)


func _is_water_gap(x: float) -> bool:
	return (x > 23.8 and x < 30.2) or (x > 57.8 and x < 66.2) or (x > 95.8 and x < 101.2) or (x > 115.8 and x < 121.2) or (x > 147.8 and x < 154.2) or (x > 183.8 and x < 190.2)


func _build_scenery() -> void:
	for index in range(20):
		var x := index * 12.0 - 8.0
		var wall := Visuals.sphere(self, 4.8, Vector3(x, 1.45, -10.5), Color("435b70") if index % 2 == 0 else Color("4f6c7f"), Vector3(1.65, 1.20, 0.65))
		wall.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		wall.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var roof := Visuals.sphere(self, 3.8, Vector3(x + 2.0, 6.1, -4.8), Color("3c5267"), Vector3(2.0, 0.55, 1.25))
		roof.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		for shard_index in range(3):
			var shard := Visuals.cylinder(self, 0.16 + shard_index * 0.04, 0.0, 0.75 + shard_index * 0.25, Vector3(x - 2.0 + shard_index * 1.7, 4.95 - shard_index * 0.12, -4.1), Color("7294a5"))
			shard.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for index in range(15):
		var x := index * 16.0 + 5.0
		var pillar := Visuals.cylinder(self, 0.32, 0.68, 4.6, Vector3(x, 1.65, -5.0), Color("5f7f91") if index % 2 == 0 else Color("698b9a"))
		pillar.rotation.z = sin(index * 2.0) * 0.08
		pillar.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		Visuals.sphere(self, 0.75, Vector3(x, -0.30, -4.9), Color("7898a3"), Vector3(1.3, 0.55, 0.9))
	for rock_x in wind_rocks:
		Visuals.sphere(self, 0.72, Vector3(rock_x, 0.58, -0.85), Color("668694"), Vector3(0.85, 1.20, 0.85))
		Visuals.sphere(self, 0.48, Vector3(rock_x + 0.12, 0.93, -0.78), Color("9bb9bd"), Vector3(0.80, 0.36, 0.75))
	for index in range(46):
		var mote := SnowMoteScript.new()
		mote.position = Vector3(index * 5.0, 0.8 + (index % 5) * 0.65, -1.0 - (index % 3))
		mote.phase = index * 0.37
		add_child(mote)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261205
	for index in range(190):
		var x := rng.randf_range(-3, 224)
		if _is_water_gap(x):
			continue
		var z := rng.randf_range(-1.75, 1.40)
		if absf(z) < 0.62 and index % 3 != 0:
			z = 0.90 if z >= 0.0 else -1.0
		if index % 5 == 0:
			Visuals.flower(self, Vector3(x, 0.12, z), Color("c2d9e0") if index % 2 == 0 else Color("d4d2e5"))
		else:
			var tuft := Visuals.grass_cluster(self, index + 1200, true, false, true)
			tuft.position = Vector3(x, 0.12, z)
			tuft.scale = Vector3.ONE * rng.randf_range(0.20, 0.40)
	_build_aurora()


func _build_aurora() -> void:
	for band in range(3):
		var surface := SurfaceTool.new()
		surface.begin(Mesh.PRIMITIVE_TRIANGLES)
		for index in range(50):
			var x0 := index * 5.0 - 12.0
			var x1 := x0 + 5.0
			var y0 := 2.5 + band * 0.28 + sin(x0 * 0.12 + band) * 0.22
			var y1 := 2.5 + band * 0.28 + sin(x1 * 0.12 + band) * 0.22
			var color: Color = [Color("74a99f"), Color("82aebc"), Color("9299b7")][band]
			var points := [Vector3(x0, y0, -7.1), Vector3(x1, y1, -7.1), Vector3(x1, y1 + 0.08, -7.1), Vector3(x0, y0, -7.1), Vector3(x1, y1 + 0.08, -7.1), Vector3(x0, y0 + 0.08, -7.1)]
			for point in points:
				surface.set_color(color)
				surface.add_vertex(point)
		var material := Visuals.material(Color.WHITE)
		material.vertex_color_use_as_albedo = true
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		material.cull_mode = BaseMaterial3D.CULL_DISABLED
		Visuals.mesh_node(self, surface.commit(), Vector3.ZERO, material)


func missing_clover_hint() -> String:
	var remaining := get_tree().get_nodes_in_group("clovers")
	if remaining.is_empty():
		return "三叶草全部找到了"
	var nearest: Node3D = remaining[0]
	for clover in remaining:
		if absf(clover.global_position.x - player.global_position.x) < absf(nearest.global_position.x - player.global_position.x):
			nearest = clover
	if nearest.global_position.x < 20.0:
		return "霜月入口的小高台还有三叶草"
	if nearest.global_position.x < 60.0:
		return "第二座冰封苗圃上方还有三叶草"
	if nearest.global_position.x < 100.0:
		return "雪松高坡的霜花高台还有三叶草"
	if nearest.global_position.x < 150.0:
		return "冰湖苗圃的高台还有三叶草"
	return "极光长廊的霜花高台还有三叶草"
