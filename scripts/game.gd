extends Node3D

const PlayerScript = preload("res://scripts/player.gd")
const GrassScript = preload("res://scripts/grass_patch.gd")
const NurseryScript = preload("res://scripts/nursery.gd")
const PoopScript = preload("res://scripts/pearl_poop.gd")
const EnemyScript = preload("res://scripts/enemy.gd")
const CloverScript = preload("res://scripts/collectible.gd")
const CheckpointScript = preload("res://scripts/checkpoint.gd")
const HayScript = preload("res://scripts/hay_bale.gd")
const BellScript = preload("res://scripts/rain_bell.gd")
const DandelionScript = preload("res://scripts/dandelion.gd")
const FlowerScript = preload("res://scripts/flower_bud.gd")
const RainScript = preload("res://scripts/ending_rain.gd")
const HudScript = preload("res://scripts/hud.gd")
const SoundScript = preload("res://scripts/sound_bank.gd")
const TouchScript = preload("res://scripts/touch_controls.gd")
const KICK_RANGE := 2.70
const DROP_KICK_RANGE := 2.0

var player: RabbitPlayer
var hud: MeadowHUD
var sound: SoundBank
var camera: Camera3D
var playing := false
var finished := false
var resting := false
var touch_controls := false
var clovers := 0
var grown_nurseries := 0
var total_nurseries := 6
var total_clovers := 5
var opened_buds := 0
var total_buds := 3
var journey_stage := -1
var level_id := 1
var level_tagline := "一场软乎乎的草原小冒险"
var level_subtitle := "珍 珠 草 原"
var level_description := "吃一口嫩草，留下黑珍珠，让新的草路长出来。\n用后腿踢解决麻烦，最后踢响雨铃。"
var start_message := "先吃嫩草，再用黑珍珠让断桥长出来"
var result_subtitle := "细雨落下，风铃草坡又有了新的嫩草。"
var goal_position := Vector3(150, 0.10, 0)
var journey_stages := [
	{"x": 0.0, "name": "嫩芽坡", "goal": "吃嫩草，给第一座苗圃施肥。"},
	{"x": 24.5, "name": "干草捆小径", "goal": "后踢干草捆，小心冲撞和硬壳怪物。"},
	{"x": 52.5, "name": "花树小径", "goal": "跳过小沟壑，借蒲公英寻找高处奖励。"},
	{"x": 82.0, "name": "花树草原深处", "goal": "沿光点探索，继续唤醒苗圃。"},
	{"x": 130.0, "name": "雨铃草坡", "goal": "沿着花香，前往最后的雨铃。"},
	{"x": 146.5, "name": "雨铃前", "goal": "面向雨铃，用 K 后腿踢响它。"}
]
var respawn_point := Vector3(0, 0.15, 0)
var loose_poops: Array[Node3D] = []
var camera_bump := 0.0
var tutorial_labels: Dictionary = {}
var sound_enabled := true
var camera_feedback_enabled := true
var valley_unlocked := false
var frost_unlocked := false
var rain_unlocked := false
var hit_stop_serial := 0
var session_started := false
var menu_open := false
static var autostart_meadow := false


func _ready() -> void:
	_configure_input()
	touch_controls = "--touch-controls" in OS.get_cmdline_user_args() or (OS.has_feature("web") and DisplayServer.is_touchscreen_available())
	if OS.has_feature("web"):
		Engine.max_fps = 60
	_setup_environment()
	Engine.time_scale = 1.0
	var settings := ConfigFile.new()
	if settings.load("user://meadow_settings.cfg") == OK:
		sound_enabled = settings.get_value("preferences", "sound", true)
		camera_feedback_enabled = settings.get_value("preferences", "camera_feedback", true)
		valley_unlocked = settings.get_value("progress", "valley_unlocked", false)
		frost_unlocked = settings.get_value("progress", "frost_unlocked", false)
		rain_unlocked = settings.get_value("progress", "rain_unlocked", false)
	if rain_unlocked:
		frost_unlocked = true
	if frost_unlocked:
		rain_unlocked = true
	sound = SoundScript.new()
	sound.enabled = sound_enabled
	add_child(sound)
	_build_level()
	player = PlayerScript.new()
	player.game = self
	player.position = respawn_point
	add_child(player)
	_setup_camera()
	hud = HudScript.new()
	hud.game = self
	add_child(hud)
	player.stats_changed.connect(hud.update_stats)
	hud.update_stats(player.health, player.fullness)
	hud.update_objectives(clovers, grown_nurseries, total_nurseries)
	if level_id == 1 and not autostart_meadow:
		hud.show_start()
	else:
		start_game()
	autostart_meadow = false
	if touch_controls:
		var touch := TouchScript.new()
		touch.game = self
		add_child(touch)


func _configure_input() -> void:
	_add_key("move_left", KEY_A)
	_add_key("move_left", KEY_LEFT)
	_add_key("move_right", KEY_D)
	_add_key("move_right", KEY_RIGHT)
	_add_key("jump", KEY_SPACE)
	_add_key("interact", KEY_J)
	_add_key("kick", KEY_K)
	_add_key("poop", KEY_S)
	_add_key("poop", KEY_DOWN)
	_add_key("pause", KEY_ESCAPE)


func _add_key(action: StringName, key: Key) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var event := InputEventKey.new()
	event.physical_keycode = key
	InputMap.action_add_event(action, event)


func _setup_environment() -> void:
	var world := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color("cfe2e5")
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color("f0f0ea")
	environment.ambient_light_energy = 0.25
	environment.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world.environment = environment
	add_child(world)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_color = Color("fffaf2")
	sun.light_energy = 0.46
	sun.shadow_enabled = true
	if OS.has_feature("web"):
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
		sun.directional_shadow_max_distance = 24.0
	add_child(sun)


func _setup_camera() -> void:
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 8.5
	camera.near = 0.05
	camera.far = 120.0
	camera.position = Vector3(2.5, 4.8, 12)
	camera.current = true
	add_child(camera)
	camera.look_at(Vector3(2.5, 1.5, 0))


func _build_level() -> void:
	Visuals.platform(self, Vector3(23, 1, 4), Vector3(6.5, -0.5, 0))
	Visuals.platform(self, Vector3(22, 1, 4), Vector3(35, -0.5, 0))
	Visuals.platform(self, Vector3(10.4, 1, 4), Vector3(57.2, -0.5, 0))
	Visuals.platform(self, Vector3(13.6, 1, 4), Vector3(71.2, -0.5, 0))
	Visuals.platform(self, Vector3(24, 1, 4), Vector3(88, -0.5, 0))
	Visuals.platform(self, Vector3(16.4, 1, 4), Vector3(114.2, -0.5, 0))
	Visuals.platform(self, Vector3(5.6, 1, 4), Vector3(127.2, -0.5, 0))
	Visuals.platform(self, Vector3(20, 1, 4), Vector3(146, -0.5, 0))
	_add_level_bounds(-5.0, 156.0, Color("8b7565"), Color("86a076"))
	Visuals.platform(self, Vector3(3.2, 0.35, 2.5), Vector3(9.5, 0.65, 0), Color("7e6e60"))
	for x in [3.0, 14.0, 26.0, 33.0, 43.0, 55.0, 65.0, 82.0, 95.0, 108.0, 125.0, 140.0, 149.0]:
		var grass := GrassScript.new()
		grass.position = Vector3(x, 0.13, 0)
		add_child(grass)
	for x in [70.5, 137.0]:
		var dandelion := DandelionScript.new()
		dandelion.game = self
		dandelion.position = Vector3(x, 0.10, 0)
		add_child(dandelion)
	for x in [12.5, 75.5, 146.0]:
		var flower := FlowerScript.new()
		flower.game = self
		flower.position = Vector3(x, 0.10, 0)
		add_child(flower)
	_add_nursery(Vector3(16.7, 0.12, 0), Vector3(21, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_nursery(Vector3(44.4, 0.12, 0), Vector3(49, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_nursery(Vector3(29.8, 0.12, 0), Vector3(31.8, 1.56, 0), Vector3(4.2, 0.12, 2.5))
	_add_nursery(Vector3(96.8, 0.12, 0), Vector3(103, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	_add_nursery(Vector3(108.5, 0.12, 0), Vector3(111.5, 1.10, 0), Vector3(4.2, 0.12, 2.5))
	_add_nursery(Vector3(126.8, 0.12, 0), Vector3(133, -0.25, 0), Vector3(6.1, 0.5, 3.4))
	Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(73.0, 2.50, 0), Color("827367"))
	Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(139.3, 2.50, 0), Color("827367"))
	Visuals.flower(self, Vector3(71.85, 2.77, -0.45), Color("efd1c5"))
	Visuals.flower(self, Vector3(140.45, 2.77, -0.45), Color("e5d4ed"))
	_add_clover(Vector3(73.0, 3.58, 0))
	_add_clover(Vector3(139.3, 3.58, 0))
	_add_clover(Vector3(9.5, 1.75, 0))
	_add_clover(Vector3(31.8, 3.05, 0))
	for index in range(3):
		Visuals.flower(self, Vector3(27.4 + index * 0.48, 0.12, 0.55), Color("ead99a"))
	_add_clover(Vector3(111.5, 2.45, 0))
	_add_enemy("grass", 27.0, 25.0, 28.5)
	_add_enemy("shell", 39.5, 37.0, 42.0)
	_add_enemy("dust", 57.5, 54.5, 60.0)
	_add_enemy("grass", 90.0, 88.0, 93.0)
	_add_enemy("shell", 121.0, 117.0, 122.0)
	var hay := HayScript.new()
	hay.game = self
	hay.position = Vector3(37, 0, 0)
	add_child(hay)
	var deep_hay := HayScript.new()
	deep_hay.game = self
	deep_hay.position = Vector3(116.5, 0, 0)
	add_child(deep_hay)
	_add_checkpoint(Vector3(25, 0.12, -0.6))
	_add_checkpoint(Vector3(53.5, 0.12, -0.6))
	_add_checkpoint(Vector3(82, 0.12, -0.6))
	_add_checkpoint(Vector3(130, 0.12, -0.6))
	var bell := BellScript.new()
	bell.game = self
	bell.position = Vector3(150, 0.10, 0)
	add_child(bell)
	_tutorial_label("move", "A / D 移动　Space 跳跃", Vector3(1.8, 2.25, -0.4))
	_tutorial_label("nursery", "嫩草 → 黑珍珠 → 新草路", Vector3(15.0, 2.25, -0.4))
	_tutorial_label("bell", "K 后踢雨铃", Vector3(148.8, 3.9, -0.4))
	_tutorial_label("deep_meadow", "花树草原深处 · 雨铃就在前方", Vector3(82, 2.5, -0.4))
	Visuals.world_label(self, "小沟壑 · 助跑 + Space", Vector3(63.4, 1.50, -0.5))
	_build_scenery()


func _add_level_bounds(left_edge: float, right_edge: float, earth: Color, turf: Color) -> void:
	Visuals.platform(self, Vector3(4, 1, 4), Vector3(left_edge - 2.0, -0.5, 0), earth, turf)
	Visuals.platform(self, Vector3(4, 1, 4), Vector3(right_edge + 2.0, -0.5, 0), earth, turf)
	for boundary_x in [left_edge - 3.85, right_edge + 3.85]:
		var wall := StaticBody3D.new()
		wall.add_to_group("level_boundaries")
		wall.collision_layer = 1
		wall.collision_mask = 0
		wall.position = Vector3(boundary_x, 1.5, 0)
		var collision := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = Vector3(0.30, 4.0, 4.0)
		collision.shape = shape
		wall.add_child(collision)
		add_child(wall)
		Visuals.sphere(wall, 0.62, Vector3(0, -0.85, 0.55), earth.lightened(0.16), Vector3(0.60, 1.35, 0.85))
		Visuals.sphere(wall, 0.38, Vector3(0, -0.22, 0.55), turf.lightened(0.15), Vector3(0.65, 0.65, 0.80))
	var start_label := Visuals.world_label(self, "起点 · 安全区", Vector3(left_edge + 0.85, 1.15, -0.75))
	var end_label := Visuals.world_label(self, "终点 · 安全区", Vector3(right_edge - 0.85, 1.15, -0.75))
	for label in [start_label, end_label]:
		label.font_size = 30
		label.pixel_size = 0.006
		label.modulate = Color("f2e5bd")


func _tutorial_label(key: String, text: String, at: Vector3) -> void:
	if touch_controls:
		text = text.replace("A / D 移动　Space 跳跃", "左侧移动　右侧跳跃")
		text = text.replace("K 后踢", "点「后踢」")
	tutorial_labels[key] = Visuals.world_label(self, text, at)


func complete_tutorial(key: String) -> void:
	if not tutorial_labels.has(key):
		return
	var label: Label3D = tutorial_labels[key]
	tutorial_labels.erase(key)
	if not is_instance_valid(label):
		return
	var tween := create_tween()
	tween.tween_property(label, "modulate:a", 0.0, 0.55)
	tween.tween_callback(label.hide)


func _build_scenery() -> void:
	for index in range(14):
		Visuals.sphere(self, 4.5, Vector3(index * 12.0 - 8, 0.3, -17.0), Color("b7c6c1"), Vector3(2.1, 0.65, 0.8))
	for index in range(18):
		var hill_color := Color("9daf9d").lightened(float(index % 3) * 0.025)
		Visuals.sphere(self, 3.4, Vector3(index * 9.0 - 8, -0.25, -9.5 - (index % 3)), hill_color, Vector3(2.2, 0.78, 1.0))
	for index in range(16):
		var x := index * 10.0 + 1.0
		var height := 1.18 + (index % 3) * 0.14
		var leaf_color := Color("91a88c").lightened((index % 2) * 0.025)
		var parts := [Visuals.cylinder(self, 0.055, 0.095, height, Vector3(x, height * 0.5, -6.4), Color("92816c")), Visuals.sphere(self, 0.66, Vector3(x, height + 0.38, -6.4), leaf_color, Vector3(1.0, 0.94, 0.84)), Visuals.sphere(self, 0.45, Vector3(x - 0.42, height + 0.25, -6.35), leaf_color.darkened(0.018), Vector3(1.0, 0.92, 0.84)), Visuals.sphere(self, 0.43, Vector3(x + 0.40, height + 0.24, -6.45), leaf_color.lightened(0.018), Vector3(1.0, 0.92, 0.84)), Visuals.sphere(self, 0.40, Vector3(x + 0.03, height + 0.77, -6.42), leaf_color.lightened(0.025), Vector3(1.0, 0.92, 0.84))]
		for part in parts:
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for index in range(32):
		var x := index * 4.8 - 3
		for puff in range(3):
			var part := Visuals.sphere(self, 0.34, Vector3(x + (puff - 1) * 0.28, 0.27 + (puff % 2) * 0.10, -3.8), Color("8fa783"), Vector3(1.0, 0.92, 0.85))
			part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for index in range(12):
		Visuals.cloud(self, Vector3(index * 13.0 - 4, 4.6 + (index % 2) * 0.35, -13.0), 0.85 + (index % 3) * 0.18)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261129
	for index in range(140):
		var x := rng.randf_range(-3, 152)
		if (x > 17.5 and x < 24.5) or (x > 45.5 and x < 52.5) or (x > 62.4 and x < 64.4) or (x > 99.5 and x < 106.5) or (x > 122.4 and x < 124.4) or (x > 129.5 and x < 136.5):
			continue
		var z := rng.randf_range(-1.75, 1.45)
		if absf(z) < 0.58 and index % 3 != 0:
			z = 0.85 if z >= 0.0 else -0.95
		if index % 4 == 0:
			var colors := [Color("f4c4ce"), Color("fff0a8"), Color("d9c8ef")]
			Visuals.flower(self, Vector3(x, 0.12, z), colors[index % colors.size()])
		else:
			var tuft := Visuals.grass_cluster(self, index + 300, index % 5 != 0)
			tuft.position = Vector3(x, 0.12, z)
			tuft.scale = Vector3.ONE * rng.randf_range(0.25, 0.48)


func _add_nursery(at: Vector3, center: Vector3, size: Vector3, dark_style: bool = false) -> void:
	var nursery := NurseryScript.new()
	nursery.game = self
	nursery.position = at
	nursery.platform_center = center
	nursery.platform_size = size
	nursery.dark_style = dark_style
	if dark_style:
		nursery.platform_color = Color("574653")
		nursery.turf_color = Color("4e7c70")
	add_child(nursery)


func _add_clover(at: Vector3) -> void:
	var clover := CloverScript.new()
	clover.game = self
	clover.position = at
	add_child(clover)
	if is_equal_approx(at.x, 31.8) or is_equal_approx(at.x, 111.5):
		for index in range(7):
			var progress := float(index) / 6.0
			var mote := Visuals.sphere(clover, 0.055, Vector3(lerpf(-4.8, -0.4, progress), lerpf(0.65 - at.y, -0.2, progress), -0.15), Color("e5cf86"))
			mote.material_override = Visuals.material(Color("e5cf86"))
			mote.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		var guide := Visuals.world_label(clover, "金色光点通往高台", Vector3(-2.8, -1.1, -0.2))
		guide.font_size = 32
		guide.pixel_size = 0.006


func _add_enemy(kind: String, x: float, left: float, right: float, dark_style: bool = false) -> void:
	var enemy := EnemyScript.new()
	enemy.game = self
	enemy.kind = kind
	enemy.dark_style = dark_style
	enemy.position = Vector3(x, 0.08, 0)
	enemy.left_bound = left
	enemy.right_bound = right
	enemy.speed = 1.25 if kind == "grass" else (0.95 if kind == "shell" else 1.05)
	add_child(enemy)


func _add_checkpoint(at: Vector3) -> void:
	var checkpoint := CheckpointScript.new()
	checkpoint.game = self
	checkpoint.position = at
	add_child(checkpoint)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_F11:
		var fullscreen := DisplayServer.window_get_mode() == DisplayServer.WINDOW_MODE_FULLSCREEN
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED if fullscreen else DisplayServer.WINDOW_MODE_FULLSCREEN)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("pause") and playing and not get_tree().paused:
		toggle_pause()


func _process(delta: float) -> void:
	if not player or not camera:
		return
	var target_x := player.global_position.x + 2.2
	camera.position.x = lerpf(camera.position.x, target_x, minf(1.0, delta * 3.5))
	camera.position.y = 4.8 + clampf(player.global_position.y * 0.16, 0.0, 1.0)
	camera.look_at(Vector3(camera.position.x, 1.5 + clampf(player.global_position.y * 0.12, 0.0, 0.8), 0))
	if camera_feedback_enabled:
		camera_bump = maxf(0.0, camera_bump - delta * 0.35)
		camera.v_offset = sin(Time.get_ticks_msec() * 0.09) * camera_bump
	else:
		camera_bump = 0.0
		camera.v_offset = 0.0
	if playing and not get_tree().paused:
		_update_journey()
		_update_hint()


func _update_journey() -> void:
	var next_stage := journey_stage
	for index in range(journey_stages.size()):
		if player.global_position.x >= journey_stages[index].x and index > next_stage:
			next_stage = index
	if next_stage == journey_stage:
		return
	journey_stage = next_stage
	var stage: Dictionary = journey_stages[journey_stage]
	hud.show_region(journey_stage + 1, journey_stages.size(), stage.name, stage.goal)


func _update_hint() -> void:
	var hint := ""
	var grass := find_grass(player.global_position)
	if grass:
		hint = "J　吃嫩草（恢复生命与饱饱值）"
	for nursery in get_tree().get_nodes_in_group("nurseries"):
		if not nursery.fertilized and nursery.global_position.distance_to(player.global_position) < 2.7:
			hint = "S　拉黑珍珠给苗圃施肥" if player.fullness > 0 else "苗圃需要肥料，先找嫩草吃"
	for enemy in get_tree().get_nodes_in_group("enemies"):
		if not enemy.defeated and enemy.global_position.distance_to(player.global_position) < 2.8:
			if enemy.kind == "shell":
				hint = "硬壳目标 · K 后踢翻壳"
			elif enemy.kind == "dust":
				hint = "尘团蓄力会吐尘球 · Space 跳过，追近 K 后踢"
			else:
				hint = "草团撞完会头晕 · 趁机 K 后踢"
	for target in get_tree().get_nodes_in_group("attackables"):
		if target.global_position.distance_to(player.global_position) < 2.2:
			if target is RainBell:
				var bell_side := signf(target.global_position.x - player.global_position.x)
				if bell_side != player.facing:
					hint = "先面向雨铃，再按 K 后踢"
				else:
					hint = "K　自动转身后踢雨铃"
				if clovers < total_clovers:
					hint += " · " + missing_clover_hint()
			elif target is KickHayBale:
				hint = "面向干草捆按 K　自动转身后踢"
			elif target.is_in_group("flower_buds"):
				hint = "J　照料花苞 · 恢复生命和饱饱值"
	if touch_controls:
		hint = hint.replace("J　吃嫩草", "点「吃草」吃嫩草")
		hint = hint.replace("S　拉黑珍珠给苗圃施肥", "点「施肥」唤醒苗圃")
		hint = hint.replace("J　照料花苞", "点「吃草」照料花苞")
		hint = hint.replace("K　自动转身后踢雨铃", "点「后踢」敲响雨铃")
		hint = hint.replace("硬壳目标 · K 后踢翻壳", "硬壳目标 · 点「后踢」翻壳")
		hint = hint.replace("Space 跳过，追近 K 后踢", "点「跳跃」躲开，追近后踢")
		hint = hint.replace("趁机 K 后踢", "趁机后踢")
		hint = hint.replace("先面向雨铃，再按 K 后踢", "先面向雨铃，再点「后踢」")
		hint = hint.replace("面向干草捆按 K　自动转身后踢", "面向干草捆点「后踢」")
	hud.set_hint(hint)


func find_nursery(at: Vector3) -> Node3D:
	var nearest: Node3D
	var best := 2.7
	for nursery in get_tree().get_nodes_in_group("nurseries"):
		if nursery.fertilized:
			continue
		var distance: float = nursery.global_position.distance_to(at)
		if distance < best:
			best = distance
			nearest = nursery
	return nearest


func find_flower(at: Vector3) -> Node3D:
	var nearest: Node3D
	var best := 2.2
	for flower in get_tree().get_nodes_in_group("flower_buds"):
		if flower.bloomed:
			continue
		var difference: Vector3 = flower.global_position - at
		var distance := Vector2(difference.x, difference.z).length()
		if absf(difference.y) <= 1.8 and distance < best:
			best = distance
			nearest = flower
	return nearest


func find_grass(at: Vector3) -> Node3D:
	var nearest: Node3D
	var best := 1.75
	for grass in get_tree().get_nodes_in_group("grass"):
		if not grass.available:
			continue
		var difference: Vector3 = grass.global_position - at
		var distance := Vector2(difference.x, difference.z).length()
		if absf(difference.y) <= 1.4 and distance < best:
			best = distance
			nearest = grass
	return nearest


func perform_attack(kind: String) -> void:
	var range_value := KICK_RANGE if kind == "kick" else DROP_KICK_RANGE
	var direction := player.facing
	var effect_position := player.global_position + Vector3(direction * 0.95, 0.70, 0.45)
	if kind == "kick":
		effect_position = player.global_position + Vector3(direction * 0.82, 0.62, 0.55)
	elif kind == "drop_kick":
		effect_position = player.global_position + Vector3(0, 0.18, 0.45)
	Visuals.attack_effect(self, effect_position, kind, direction)
	var targets := get_tree().get_nodes_in_group("enemies") + get_tree().get_nodes_in_group("attackables")
	var hit_connected := false
	for target in targets:
		if not is_instance_valid(target) or not target.has_method("receive_attack"):
			continue
		var difference: Vector3 = target.global_position - player.global_position
		if absf(difference.y) > 1.8:
			continue
		if kind == "drop_kick":
			if absf(difference.x) > range_value:
				continue
		else:
			if (difference.x * direction < -0.35 and absf(difference.x) > 0.65) or absf(difference.x) > range_value:
				continue
		target.receive_attack(kind)
		if target is MeadowEnemy and not target.defeated:
			continue
		if target.is_in_group("flower_buds") and not target.bloomed:
			continue
		hit_connected = true
		Visuals.hit_effect(self, target.global_position + Vector3(0, 0.65, 0.55))
	if hit_connected:
		camera_bump = 0.055 if camera_feedback_enabled else 0.0
		sound.play_sfx("hit", -4.0)
		_hit_stop()


func _hit_stop() -> void:
	hit_stop_serial += 1
	var serial := hit_stop_serial
	Engine.time_scale = 0.30
	await get_tree().create_timer(0.045, true, false, true).timeout
	if serial == hit_stop_serial:
		Engine.time_scale = 1.0


func _save_preferences() -> void:
	var settings := ConfigFile.new()
	settings.set_value("preferences", "sound", sound_enabled)
	settings.set_value("preferences", "camera_feedback", camera_feedback_enabled)
	settings.set_value("progress", "valley_unlocked", valley_unlocked)
	settings.set_value("progress", "frost_unlocked", frost_unlocked)
	settings.save("user://meadow_settings.cfg")


func spawn_poop(at: Vector3) -> void:
	var poop := PoopScript.new()
	poop.game = self
	poop.position = Vector3(at.x, 0.10, 0)
	add_child(poop)
	loose_poops.append(poop)
	while loose_poops.size() > 5:
		var oldest: Node3D = loose_poops.pop_front()
		if is_instance_valid(oldest):
			oldest.queue_free()
	sound.play_sfx("poop", -8.0)


func check_nursery(poop: Node3D) -> void:
	for nursery in get_tree().get_nodes_in_group("nurseries"):
		if nursery.try_fertilize(poop.global_position):
			loose_poops.erase(poop)
			poop.absorb()
			return
	for nursery in get_tree().get_nodes_in_group("nurseries"):
		if not nursery.fertilized and nursery.global_position.distance_to(poop.global_position) < 3.3:
			hud.show_message("黑珍珠离苗圃还差一点，再靠近些")
			return


func nursery_grown(_nursery: Node3D) -> void:
	grown_nurseries += 1
	complete_tutorial("nursery")
	hud.update_objectives(clovers, grown_nurseries, total_nurseries)
	sound.play_sfx("grow", -6.0)
	hud.show_message("黑珍珠变成养分，新的草路长出来了！")


func missing_clover_hint() -> String:
	var remaining := get_tree().get_nodes_in_group("clovers")
	if remaining.is_empty():
		return "三叶草全部找到了"
	var nearest: Node3D = remaining[0]
	for clover in remaining:
		if absf(clover.global_position.x - player.global_position.x) < absf(nearest.global_position.x - player.global_position.x):
			nearest = clover
	if nearest.global_position.x < 20.0:
		return "入口小高台还有三叶草"
	if nearest.global_position.x < 45.0:
		return "第二处高台还有三叶草"
	if nearest.global_position.x < 78.0:
		return "第一朵蒲公英右侧的高台还有三叶草"
	if nearest.global_position.x < 125.0:
		return "深处高台还有三叶草"
	return "第二朵蒲公英右侧的高台还有三叶草"


func flower_bloomed() -> void:
	opened_buds += 1
	player.health = mini(3, player.health + 1)
	player.fullness = mini(3, player.fullness + 1)
	player.stats_changed.emit(player.health, player.fullness)
	sound.play_sfx("grow", -8.0, 1.15)
	hud.show_message("花苞开啦！生命与饱饱值恢复 · %d / %d" % [opened_buds, total_buds])


func collect_clover(at: Vector3) -> void:
	clovers += 1
	Visuals.collect_effect(self, at)
	hud.update_objectives(clovers, grown_nurseries, total_nurseries)
	sound.play_sfx("collect", -6.0)
	hud.show_message("找到金色三叶草 %d / %d" % [clovers, total_clovers])


func activate_checkpoint(checkpoint: Node3D) -> void:
	respawn_point = checkpoint.global_position
	player.restore_at_checkpoint()
	checkpoint.activate()
	sound.play_sfx("checkpoint", -7.0)
	hud.show_message("检查点已激活，生命恢复")


func player_fell() -> void:
	if not playing:
		return
	player.health -= 1
	if player.health <= 0:
		player.health = 0
		player.global_position = respawn_point + Vector3(0, 0.15, 0)
		player.velocity = Vector3.ZERO
		player_defeated()
		return
	player.respawn(respawn_point)
	hud.show_message("回到检查点，再试一次吧")


func player_defeated() -> void:
	if resting or finished:
		return
	resting = true
	playing = false
	player.control_enabled = false
	player.health = 0
	player.velocity = Vector3.ZERO
	player.action = ""
	player.action_timer = 0.0
	player.attack_pending = false
	player.invulnerability = 0.0
	player.model.show()
	player.stats_changed.emit(0, player.fullness)
	sound.play_sfx("hurt", -11.0, 0.72)
	hud.set_hint("")
	await get_tree().create_timer(0.55).timeout
	if resting:
		hud.show_defeat()


func continue_from_rest() -> void:
	if not resting or not hud.defeat_overlay.visible:
		return
	resting = false
	player.health = 3
	player.respawn(respawn_point)
	player.invulnerability = 2.0
	player.model.show()
	playing = true
	player.control_enabled = true
	hud.hide_overlays()
	Visuals.leaf_effect(player, Vector3(0, 0.55, 0.25), Color("b8c9ed") if level_id == 2 else Color("bed8a9"))
	sound.play_sfx("checkpoint", -9.0, 1.12)
	hud.show_message("休息好啦！嫩草光点会保护你一会儿")


func quit_game() -> void:
	if OS.has_feature("web"):
		playing = false
		player.control_enabled = false
		hud.show_web_exit()
		return
	get_tree().quit()


func start_game() -> void:
	get_tree().paused = false
	session_started = true
	menu_open = false
	playing = true
	finished = false
	player.control_enabled = true
	hud.hide_overlays()
	_update_journey()
	hud.show_message(start_message, 3.5)


func start_new_game() -> void:
	if not session_started:
		start_game()
		return
	autostart_meadow = true
	if level_id == 1:
		restart_level()
	else:
		go_to_meadow()


func return_to_main_menu() -> void:
	if not session_started or finished:
		return
	Engine.time_scale = 1.0
	get_tree().paused = false
	playing = false
	menu_open = true
	player.control_enabled = false
	player.velocity = Vector3.ZERO
	hud.show_main_menu()


func continue_game() -> void:
	if not menu_open:
		return
	menu_open = false
	playing = true
	player.control_enabled = true
	hud.hide_overlays()


func toggle_pause() -> void:
	if not playing:
		return
	get_tree().paused = not get_tree().paused
	hud.show_pause(get_tree().paused)


func set_sound_enabled(value: bool) -> void:
	sound_enabled = value
	sound.set_enabled(value)
	_save_preferences()


func set_camera_feedback_enabled(value: bool) -> void:
	camera_feedback_enabled = value
	_save_preferences()
	if not value:
		camera_bump = 0.0
		camera.v_offset = 0.0


func finish_level() -> void:
	if finished:
		return
	finished = true
	playing = false
	if level_id == 1 and not valley_unlocked:
		valley_unlocked = true
		_save_preferences()
	elif level_id == 2 and not frost_unlocked:
		frost_unlocked = true
		_save_preferences()
	elif level_id == 3 and not rain_unlocked:
		rain_unlocked = true
		_save_preferences()
	player.control_enabled = false
	player.velocity = Vector3.ZERO
	hud.set_hint("")
	var rain := RainScript.new()
	rain.position = goal_position
	add_child(rain)
	for grass in get_tree().get_nodes_in_group("grass"):
		grass.regrow()
	hud.show_message("雨铃唤醒了细雨，嫩草又冒出来啦！", 1.2)
	await get_tree().create_timer(1.25).timeout
	hud.show_result(clovers, grown_nurseries, total_nurseries, opened_buds, total_buds)


func result_action() -> void:
	if level_id == 1:
		go_to_valley()
	elif level_id == 2:
		go_to_frost()
	elif level_id == 3:
		go_to_rain()
	else:
		restart_level()


func go_to_valley() -> void:
	if level_id == 1 and not valley_unlocked:
		return
	hit_stop_serial += 1
	Engine.time_scale = 1.0
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/valley.tscn")


func go_to_meadow() -> void:
	hit_stop_serial += 1
	Engine.time_scale = 1.0
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/main.tscn")


func go_to_frost() -> void:
	if not frost_unlocked:
		return
	hit_stop_serial += 1
	Engine.time_scale = 1.0
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/frost_lake.tscn")


func go_to_rain() -> void:
	if not rain_unlocked:
		return
	hit_stop_serial += 1
	Engine.time_scale = 1.0
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/rain_wetland.tscn")


func restart_level() -> void:
	hit_stop_serial += 1
	Engine.time_scale = 1.0
	get_tree().paused = false
	get_tree().reload_current_scene()


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and playing and not get_tree().paused:
		toggle_pause()


func is_playing() -> bool:
	return playing and not get_tree().paused
