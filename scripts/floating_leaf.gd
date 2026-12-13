extends AnimatableBody3D

var amplitude := 0.6
var speed := 0.85
var phase := 0.0
var base_position := Vector3.ZERO
var time := 0.0
var moonlit := false
var ice_style := false
var vertical := false
var water_driven := false
var game: Node3D


func _ready() -> void:
	add_to_group("floating_leaves")
	collision_layer = 1
	collision_mask = 0
	sync_to_physics = false
	base_position = position
	time = phase
	if ice_style:
		Visuals.sphere(self, 0.95, Vector3(0, -0.09, 0), Color("8fb7c4"), Vector3(1.24, 0.18, 0.92))
		Visuals.sphere(self, 0.70, Vector3(-0.10, 0.015, 0), Color("d3e7e7"), Vector3(1.32, 0.09, 0.90))
		for index in range(3):
			var shard := Visuals.cylinder(self, 0.02, 0.075, 0.32 + index * 0.06, Vector3(-0.35 + index * 0.32, 0.14, -0.18), Color("b6e0e2"))
			shard.rotation.z = -0.25 + index * 0.18
		var rim := TorusMesh.new()
		rim.inner_radius = 0.92
		rim.outer_radius = 0.95
		rim.rings = 28
		rim.ring_segments = 6
		var rim_material := Visuals.material(Color("d2f0ed"))
		rim_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		Visuals.mesh_node(self, rim, Vector3(0, -0.02, 0), rim_material)
	else:
		Visuals.sphere(self, 0.93, Vector3(0, -0.08, 0), Color("376b6a") if moonlit else Color("86a68b"), Vector3(1.22, 0.16, 0.92))
		Visuals.sphere(self, 0.67, Vector3(-0.12, -0.015, 0), Color("77ad9f") if moonlit else Color("a7bd96"), Vector3(1.30, 0.10, 0.90))
		if moonlit:
			var edge := TorusMesh.new()
			edge.inner_radius = 0.91
			edge.outer_radius = 0.94
			edge.rings = 28
			edge.ring_segments = 6
			var material := Visuals.material(Color("b4dfcd"))
			material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			var rim := Visuals.mesh_node(self, edge, Vector3(0, -0.035, 0), material)
			rim.scale = Vector3(1.15, 0.85, 1.0)
			var glow := OmniLight3D.new()
			glow.light_color = Color("88cbbb")
			glow.light_energy = 0.40
			glow.omni_range = 2.2
			glow.position.y = 0.30
			add_child(glow)
		var sprout := Visuals.flower(self, Vector3(0.48, 0.02, -0.20), Color("d7c3eb") if moonlit else Color("eee1dd"))
		sprout.scale = Vector3.ONE * 0.65
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(2.10, 0.24, 1.70)
	collision.shape = shape
	collision.position.y = -0.12
	add_child(collision)


func _physics_process(delta: float) -> void:
	time += delta
	if water_driven and game and game.has_method("get_water_level"):
		position.y = base_position.y + game.get_water_level()
	elif vertical:
		position.y = base_position.y + sin(time * speed) * amplitude
	else:
		position.x = base_position.x + sin(time * speed) * amplitude
		position.y = base_position.y + sin(time * speed * 0.7) * 0.055
