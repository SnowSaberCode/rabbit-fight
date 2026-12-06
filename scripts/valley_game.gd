extends "res://scripts/game.gd"

const LeafScript = preload("res://scripts/floating_leaf.gd")
const MoteScript = preload("res://scripts/forest_mote.gd")

const EARTH := Color("4b3d4c")
const TURF := Color("42675f")

var forest_environment: Environment
var moonlight: DirectionalLight3D
var eclipse: Node3D


func _ready() -> void:
	super._ready()
	var rabbit_light := OmniLight3D.new()
	rabbit_light.name = "RabbitMoonlight"
	rabbit_light.light_color = Color("dce5ff")
	rabbit_light.light_energy = 0.85
	rabbit_light.omni_range = 5.5
	rabbit_light.omni_attenuation = 0.75
	rabbit_light.position = Vector3(0, 2.2, 2.0)
	player.add_child(rabbit_light)
	sound.set_music("thorn_forest")


func _setup_environment() -> void:
	var world := WorldEnvironment.new()
	forest_environment = Environment.new()
	forest_environment.background_mode = Environment.BG_COLOR
	forest_environment.background_color = Color("111827")
	forest_environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	forest_environment.ambient_light_color = Color("9eadd0")
	forest_environment.ambient_light_energy = 0.29
	forest_environment.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world.environment = forest_environment
	add_child(world)
	moonlight = DirectionalLight3D.new()
	moonlight.rotation_degrees = Vector3(-46, -28, 0)
	moonlight.light_color = Color("bdcaf0")
	moonlight.light_energy = 0.49
	moonlight.shadow_enabled = true
	if OS.has_feature("web"):
		moonlight.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
		moonlight.directional_shadow_max_distance = 24.0
	add_child(moonlight)


func _process(delta: float) -> void:
	super._process(delta)
	if is_instance_valid(eclipse) and camera:
		eclipse.position.x = camera.position.x + 3.5


func _build_level() -> void:
	level_id = 2
	level_tagline = "穿过幽光泥沼，解开月蚀下的荆棘"
	level_subtitle = "月 蚀 荆 棘 林"
	level_description = "乘着幽光浮叶，用黑珍珠滋养月光草路。\n登上月华花阶照料花苞，在高处踢响月雨铃。"
	start_message = "先唤醒入口苗圃，让月光照亮荆棘小径"
	result_subtitle = "月华花依次开放，幽光浮叶旁又长出了嫩草。"
	goal_position = Vector3(180, 2.60, 0)
	total_buds = 5
	journey_stages = [
		{"x": 0.0, "name": "月蚀林口", "goal": "吃月光嫩草，解开第一片荆棘。"},
		{"x": 30.0, "name": "幽光泥沼", "goal": "越过暗影尘团，等待浮叶靠近再起跳。"},
		{"x": 67.5, "name": "月光菇坡", "goal": "借蒲公英寻找高路，驱散林间荆棘。"},
		{"x": 100.0, "name": "萤火苗圃", "goal": "带着饱饱值越过浮叶，让苗圃重见月光。"},
		{"x": 132.0, "name": "缠枝古道", "goal": "收集高处奖励，前往月华花阶。"},
		{"x": 158.0, "name": "月华花阶", "goal": "沿跳台照料三朵花苞，在高处踢响月雨铃。"}
	]
	Visuals.platform(self, Vector3(28, 1, 4), Vector3(10, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(28, 1, 4), Vector3(44, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(28.5, 1, 4), Vector3(81.75, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(12, 1, 4), Vector3(106, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(12, 1, 4), Vector3(122, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(16, 1, 4), Vector3(140, -0.5, 0), EARTH, TURF)
	Visuals.platform(self, Vector3(32, 1, 4), Vector3(170, -0.5, 0), EARTH, TURF)
	_add_level_bounds(-4.0, 186.0, EARTH, TURF)
	Visuals.platform(self, Vector3(3.2, 0.35, 2.5), Vector3(9.5, 0.65, 0), Color("514357"), Color("55796d"))
	Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(78.5, 2.50, 0), Color("514357"), Color("55796d"))
	Visuals.platform(self, Vector3(3.4, 0.30, 2.5), Vector3(138.5, 2.50, 0), Color("514357"), Color("55796d"))
	Visuals.platform(self, Vector3(2.7, 0.28, 2.5), Vector3(158.5, 0.65, 0), Color("655773"), Color("709585"))
	Visuals.platform(self, Vector3(2.7, 0.28, 2.5), Vector3(166.5, 1.55, 0), Color("655773"), Color("789d8b"))
	Visuals.platform(self, Vector3(2.7, 0.28, 2.5), Vector3(175.5, 1.70, 0), Color("655773"), Color("82a591"))
	Visuals.platform(self, Vector3(4.0, 0.30, 2.8), Vector3(180, 2.35, 0), Color("70617d"), Color("91af99"))
	_water(62.75, 9.5)
	_water(98.0, 4.0)
	_water(114.0, 4.0)
	_water(130.0, 4.0)
	_water(151.0, 6.0)
	_add_leaf(60.8, 0.55, 0.85, 0.0)
	_add_leaf(64.5, 0.75, 0.80, 1.8)
	_add_leaf(114.0, 0.0, 0.65, 0.8)
	_add_leaf(130.0, 0.55, 0.90, 2.4)
	_add_leaf(162.5, 0.55, 0.75, 0.4, 1.10)
	_add_leaf(171.0, 0.55, 0.80, 0.4, 1.10, true)
	for x in [3.0, 14.0, 26.0, 42.0, 55.0, 72.5, 86.0, 92.0, 105.0, 109.0, 124.0, 141.0, 156.0, 176.0]:
		var grass := GrassScript.new()
		grass.moonlit = true
		grass.position = Vector3(x, 0.13, 0)
		add_child(grass)
	for x in [76.0, 136.0]:
		var dandelion := DandelionScript.new()
		dandelion.game = self
		dandelion.moonlit = true
		dandelion.position = Vector3(x, 0.10, 0)
		add_child(dandelion)
	for at in [Vector3(72.5, 0.10, 0), Vector3(126.0, 0.10, 0), Vector3(158.5, 0.89, 0), Vector3(166.5, 1.79, 0), Vector3(175.5, 1.94, 0)]:
		var flower := FlowerScript.new()
		flower.game = self
		flower.moonlit = true
		flower.position = at
		add_child(flower)
	_add_nursery(Vector3(16.7, 0.12, 0), Vector3(27, -0.25, 0), Vector3(6.1, 0.5, 3.4), true)
	_add_nursery(Vector3(43.5, 0.12, 0), Vector3(48.5, 1.70, 0), Vector3(4.2, 0.12, 2.5), true)
	_add_nursery(Vector3(89.5, 0.12, 0), Vector3(91.5, 1.70, 0), Vector3(4.2, 0.12, 2.5), true)
	_add_nursery(Vector3(93.5, 0.12, 0), Vector3(98, -0.25, 0), Vector3(4.5, 0.5, 3.4), true)
	_add_nursery(Vector3(118.0, 0.12, 0), Vector3(120.5, 1.70, 0), Vector3(4.2, 0.12, 2.5), true)
	_add_nursery(Vector3(145.0, 0.12, 0), Vector3(151, -0.25, 0), Vector3(6.1, 0.5, 3.4), true)
	_add_clover(Vector3(9.5, 1.75, 0))
	_add_clover(Vector3(48.5, 2.45, 0))
	_add_clover(Vector3(78.5, 3.58, 0))
	_add_clover(Vector3(120.5, 2.45, 0))
	_add_clover(Vector3(138.5, 3.58, 0))
	var high_grass := GrassScript.new()
	high_grass.moonlit = true
	high_grass.position = Vector3(91.5, 1.89, 0)
	add_child(high_grass)
	_add_enemy("grass", 37.0, 34.0, 40.0, true)
	_add_enemy("dust", 50.0, 46.0, 54.0, true)
	_add_enemy("shell", 85.0, 82.0, 88.0, true)
	_add_enemy("grass", 107.0, 103.0, 110.0, true)
	_add_enemy("shell", 126.0, 120.0, 127.0, true)
	_add_enemy("dust", 143.0, 136.0, 147.0, true)
	_add_hay(34.0)
	_add_hay(133.5)
	_add_checkpoint(Vector3(32, 0.12, -0.6))
	_add_checkpoint(Vector3(70, 0.12, -0.6))
	_add_checkpoint(Vector3(103, 0.12, -0.6))
	_add_checkpoint(Vector3(158, 0.12, -0.6))
	var bell := BellScript.new()
	bell.game = self
	bell.position = goal_position
	add_child(bell)
	_tutorial_label("move", "A / D 移动　Space 跳跃", Vector3(1.8, 2.25, -0.4))
	_tutorial_label("nursery", "月光嫩草 → 黑珍珠 → 月光草路", Vector3(15.0, 2.25, -0.4))
	_tutorial_label("creek", "幽光浮叶 · 等待靠近再起跳", Vector3(57.0, 2.10, -0.4))
	_tutorial_label("elder", "月华花阶 · 沿路照料三朵花苞", Vector3(158.0, 2.80, -0.4))
	_tutorial_label("bell", "K 后踢月雨铃", Vector3(182.0, 4.70, -0.4))
	_build_scenery()


func _add_leaf(x: float, movement: float, movement_speed: float, phase: float, height: float = 0.32, vertical_motion: bool = false) -> void:
	var leaf := LeafScript.new()
	leaf.moonlit = true
	leaf.position = Vector3(x, height, 0)
	leaf.amplitude = movement
	leaf.speed = movement_speed
	leaf.phase = phase
	leaf.vertical = vertical_motion
	add_child(leaf)


func _add_hay(x: float) -> void:
	var hay := HayScript.new()
	hay.game = self
	hay.position = Vector3(x, 0, 0)
	add_child(hay)


func nursery_grown(_nursery: Node3D) -> void:
	super.nursery_grown(_nursery)
	var progress := float(grown_nurseries) / total_nurseries
	forest_environment.ambient_light_energy = lerpf(0.29, 0.42, progress)
	moonlight.light_energy = lerpf(0.49, 0.65, progress)
	hud.show_message("月光照亮了新的草路！ · %d / %d" % [grown_nurseries, total_nurseries])


func finish_level() -> void:
	sound.set_music("thorn_forest")
	if moonlight:
		moonlight.light_energy = 0.72
	if forest_environment:
		forest_environment.ambient_light_energy = 0.46
	super.finish_level()


func _water(x: float, width: float) -> void:
	Visuals.box(self, Vector3(width, 0.08, 3.8), Vector3(x, -0.70, 0), Color("26233c"))
	for index in range(3):
		var ring := TorusMesh.new()
		ring.inner_radius = 0.20 + index * 0.09
		ring.outer_radius = ring.inner_radius + 0.025
		ring.rings = 24
		ring.ring_segments = 6
		var material := Visuals.material(Color("8395b4"))
		material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		Visuals.mesh_node(self, ring, Vector3(x + (index - 1) * width * 0.22, -0.64, 0.65), material)
	for index in range(2):
		var mist := Visuals.sphere(self, 0.68, Vector3(x + (index - 0.5) * width * 0.42, -0.15, -0.65), Color("798099"), Vector3(2.3, 0.25, 0.65))
		var mist_material := Visuals.material(Color(0.48, 0.52, 0.65, 0.13))
		mist_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mist_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mist.material_override = mist_material
		mist.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _is_water_gap(x: float) -> bool:
	return (x > 23.8 and x < 30.2) or (x > 57.8 and x < 67.7) or (x > 95.8 and x < 100.2) or (x > 111.8 and x < 116.2) or (x > 127.8 and x < 132.2) or (x > 147.8 and x < 154.2)


func _build_scenery() -> void:
	for index in range(17):
		var mountain := Visuals.sphere(self, 4.6, Vector3(index * 12.0 - 8, 0.2, -17.0), Color("202b3d") if index % 2 == 0 else Color("253343"), Vector3(2.1, 0.68, 0.8))
		mountain.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mountain.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for index in range(20):
		var hill := Visuals.sphere(self, 3.5, Vector3(index * 9.5 - 8, -0.30, -9.5 - (index % 3)), Color("293e44").lightened(float(index % 3) * 0.012), Vector3(2.2, 0.80, 1.0))
		hill.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for index in range(18):
		_moon_tree(index * 10.5 + 3.0, -7.4 - (index % 2) * 0.5, index)
	for index in range(18):
		var x := index * 10.5 + 3.0
		var height := 0.85 + (index % 3) * 0.22
		var stem := Visuals.cylinder(self, 0.09, 0.14, height, Vector3(x, height * 0.5, -5.7), Color("8f91a5"))
		stem.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var cap := Visuals.sphere(self, 0.62, Vector3(x, height + 0.20, -5.7), Color("82749f").lightened((index % 2) * 0.045), Vector3(1.25, 0.55, 1.0))
		cap.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for dot in range(3):
			var spot := Visuals.sphere(self, 0.075, Vector3(x + (dot - 1) * 0.22, height + 0.46 - absf(dot - 1) * 0.08, -5.05), Color("d5c9e5"), Vector3.ONE * 0.75)
			spot.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		if index % 3 == 0:
			var glow := OmniLight3D.new()
			glow.light_color = Color("a896d5")
			glow.light_energy = 0.35
			glow.omni_range = 2.8
			glow.position = Vector3(x, height + 0.4, -5.3)
			add_child(glow)
	for index in range(14):
		Visuals.cloud(self, Vector3(index * 14.0 - 4, 4.8 + (index % 2) * 0.30, -13.0), 0.82 + (index % 3) * 0.16, Color("303348"))
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261202
	for index in range(170):
		var x := rng.randf_range(-3, 184)
		if _is_water_gap(x):
			continue
		var z := rng.randf_range(-1.75, 1.40)
		if absf(z) < 0.62 and index % 3 != 0:
			z = 0.90 if z >= 0.0 else -1.0
		if index % 4 == 0:
			var colors := [Color("c3a3c0"), Color("c9c397"), Color("a9a0cb")]
			Visuals.flower(self, Vector3(x, 0.12, z), colors[index % colors.size()])
		else:
			var tuft := Visuals.grass_cluster(self, index + 900, index % 6 != 0, true)
			tuft.position = Vector3(x, 0.12, z)
			tuft.scale = Vector3.ONE * rng.randf_range(0.24, 0.46)
		if index % 12 == 0:
			var mote := MoteScript.new()
			mote.position = Vector3(x, rng.randf_range(0.8, 2.4), -1.5)
			mote.phase = index * 0.47
			mote.radius = 0.22 + (index % 3) * 0.12
			add_child(mote)
	_build_eclipse()


func _moon_tree(x: float, z: float, variant: int) -> void:
	var tree := Node3D.new()
	tree.position = Vector3(x, -0.1, z)
	add_child(tree)
	var trunk_color := Color("3d3548")
	var crown_color := Color("385058") if variant % 2 == 0 else Color("41475b")
	var trunk := Visuals.cylinder(tree, 0.16, 0.34, 3.3, Vector3(0, 1.55, 0), trunk_color)
	trunk.rotation.z = 0.13 if variant % 2 == 0 else -0.16
	for side in [-1.0, 1.0]:
		var branch := Visuals.cylinder(tree, 0.08, 0.16, 1.6, Vector3(side * 0.48, 2.65, 0), trunk_color)
		branch.rotation.z = -side * 0.70
		Visuals.sphere(tree, 1.02, Vector3(side * 0.90, 3.50 + (variant % 3) * 0.15, 0), crown_color, Vector3(1.25, 0.80, 0.75))
	Visuals.sphere(tree, 1.18, Vector3(0.12, 3.85, -0.12), crown_color.lightened(0.025), Vector3(1.15, 0.86, 0.8))


func _build_eclipse() -> void:
	eclipse = Node3D.new()
	eclipse.position = Vector3(6, 0.65, -12.0)
	add_child(eclipse)
	var halo := TorusMesh.new()
	halo.inner_radius = 1.32
	halo.outer_radius = 1.40
	halo.rings = 48
	halo.ring_segments = 8
	var halo_material := Visuals.material(Color("c5cdec"))
	halo_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	Visuals.mesh_node(eclipse, halo, Vector3.ZERO, halo_material).rotation.x = PI * 0.5
	var disc := Visuals.sphere(eclipse, 1.34, Vector3(0.14, 0.07, 0.15), Color("171e32"))
	disc.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	disc.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for index in range(22):
		var x := index * 8.6 - 5.0
		var star := Visuals.sphere(self, 0.025 + (index % 3) * 0.01, Vector3(x, 3.8 + (index % 4) * 0.55, -18.0), Color("a7b5d2"))
		star.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		star.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func missing_clover_hint() -> String:
	var remaining := get_tree().get_nodes_in_group("clovers")
	if remaining.is_empty():
		return "三叶草全部找到了"
	var nearest: Node3D = remaining[0]
	for clover in remaining:
		if absf(clover.global_position.x - player.global_position.x) < absf(nearest.global_position.x - player.global_position.x):
			nearest = clover
	if nearest.global_position.x < 20.0:
		return "月蚀林口的小高台还有三叶草"
	if nearest.global_position.x < 60.0:
		return "第二座月光苗圃上方还有三叶草"
	if nearest.global_position.x < 100.0:
		return "月光菇坡的蒲公英高台还有三叶草"
	if nearest.global_position.x < 130.0:
		return "萤火苗圃的高台还有三叶草"
	return "缠枝古道的蒲公英高台还有三叶草"
