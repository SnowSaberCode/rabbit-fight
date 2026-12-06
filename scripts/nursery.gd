class_name Nursery
extends Node3D

var game: Node3D
var platform_center := Vector3.ZERO
var platform_size := Vector3(6, 0.5, 3)
var fertilized := false
var grown: Node3D
var grown_body: StaticBody3D
var soil: MeshInstance3D
var marker: Label3D
var platform_color := Color("6f6054")
var turf_color := Color("86a076")
var dark_style := false
var frost_style := false
var thorns: Node3D


func _ready() -> void:
	add_to_group("nurseries")
	var soil_color := Color("8bb6c0") if frost_style else (Color("504052") if dark_style else Color("776553"))
	soil = Visuals.cylinder(self, 0.74, 0.82, 0.12, Vector3(0, 0.04, 0), soil_color)
	for index in range(7):
		var angle := index * TAU / 7.0
		var pebble_color := Color("c6e4e2") if frost_style else (Color("80738b") if dark_style else Color("9a8870"))
		Visuals.sphere(self, 0.11, Vector3(cos(angle) * 0.66, 0.10, sin(angle) * 0.66), pebble_color, Vector3(1.1, 0.6, 0.9))
	if frost_style:
		thorns = Node3D.new()
		add_child(thorns)
		for index in range(5):
			var angle := index * TAU / 5.0
			var height := 0.72 + (index % 2) * 0.24
			var stem := Visuals.cylinder(thorns, 0.018, 0.055, height, Vector3(cos(angle) * 0.62, height * 0.50, sin(angle) * 0.52), Color("8dc8d0") if frost_style else Color("746182"))
			stem.rotation.z = cos(angle) * 0.50
			for thorn_index in range(2):
				var thorn := Visuals.cylinder(thorns, 0.0, 0.055, 0.23, Vector3(cos(angle) * 0.62 + (thorn_index - 0.5) * 0.12, 0.32 + thorn_index * 0.27, sin(angle) * 0.52), Color("c5e7e4") if frost_style else Color("aa8caf"))
				thorn.rotation.z = -0.85 if thorn_index == 0 else 0.85
			Visuals.sphere(thorns, 0.065, Vector3(cos(angle) * 0.62, height, sin(angle) * 0.52), Color("d5f0e8") if frost_style else Color("b7a0c9"))
		var thorn_light := OmniLight3D.new()
		thorn_light.light_color = Color("a1d9d7") if frost_style else Color("b59ad3")
		thorn_light.light_energy = 0.40
		thorn_light.omni_range = 2.4
		thorn_light.position.y = 0.65
		thorns.add_child(thorn_light)
	marker = Visuals.world_label(self, "＋", Vector3(0, 0.70, 0))
	marker.modulate = Color("d7cba6")
	grown = Node3D.new()
	add_child(grown)
	grown.visible = false
	grown.scale = Vector3.ONE * 0.001
	grown_body = Visuals.platform(grown, platform_size, platform_center - global_position, platform_color, turf_color)
	grown_body.collision_layer = 0
	for offset in [-0.35, 0.0, 0.35]:
		var tuft := Visuals.grass_cluster(grown, index_for_offset(offset))
		tuft.position = platform_center - global_position + Vector3(offset * platform_size.x, platform_size.y * 0.5 + 0.12, 0)


func index_for_offset(offset: float) -> int:
	return int((global_position.x + offset + 10.0) * 31.0)


func _process(delta: float) -> void:
	if fertilized or not game or not game.player:
		return
	var near_player: bool = global_position.distance_to(game.player.global_position) < 2.7
	var ready_to_grow: bool = near_player and game.player.fullness > 0
	marker.text = ("施肥" if game.touch_controls else "S  施肥") if ready_to_grow else "＋"
	marker.modulate = Color("efe0a8") if ready_to_grow else Color("d7cba6")
	soil.scale = soil.scale.lerp(Vector3(1.08, 1.0, 1.08) if ready_to_grow else Vector3.ONE, minf(1.0, delta * 8.0))


func try_fertilize(_poop_position: Vector3) -> bool:
	if fertilized or global_position.distance_to(_poop_position) > 2.8:
		return false
	fertilized = true
	soil.scale = Vector3.ONE
	marker.text = "✓"
	marker.modulate = Color("c4d5ad")
	marker.show()
	soil.material_override = Visuals.material(Color("4f4438"))
	Visuals.nutrient_effect(self, to_local(_poop_position), Vector3(0, 0.18, 0))
	grown.visible = true
	if is_instance_valid(thorns):
		var release := thorns.create_tween().set_parallel(true)
		release.tween_property(thorns, "scale", Vector3(1.3, 0.01, 1.3), 0.48).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
		release.tween_property(thorns, "rotation:y", 0.65, 0.48)
		release.chain().tween_callback(thorns.queue_free)
		Visuals.leaf_effect(self, Vector3(0, 0.45, 0.15), Color("c1aad1"))
	var tween := create_tween()
	tween.tween_property(grown, "scale", Vector3.ONE, 0.65).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_callback(func(): grown_body.collision_layer = 1)
	game.nursery_grown(self)
	return true
