class_name Visuals
extends RefCounted


static func material(color: Color, roughness: float = 0.85, metallic: float = 0.0) -> StandardMaterial3D:
	var luminance := color.r * 0.299 + color.g * 0.587 + color.b * 0.114
	color = color.lerp(Color(luminance, luminance, luminance, color.a), 0.16)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	mat.metallic = metallic
	return mat


static func mesh_node(parent: Node3D, mesh: Mesh, position: Vector3, mat: Material) -> MeshInstance3D:
	var instance := MeshInstance3D.new()
	instance.mesh = mesh
	instance.material_override = mat
	instance.position = position
	parent.add_child(instance)
	return instance


static func box(parent: Node3D, size: Vector3, position: Vector3, color: Color) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	return mesh_node(parent, mesh, position, material(color))


static func sphere(parent: Node3D, radius: float, position: Vector3, color: Color, stretch: Vector3 = Vector3.ONE) -> MeshInstance3D:
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	mesh.radial_segments = 20
	mesh.rings = 12
	var instance := mesh_node(parent, mesh, position, material(color))
	instance.scale = stretch
	return instance


static func cylinder(parent: Node3D, top: float, bottom: float, height: float, position: Vector3, color: Color) -> MeshInstance3D:
	var mesh := CylinderMesh.new()
	mesh.top_radius = top
	mesh.bottom_radius = bottom
	mesh.height = height
	mesh.radial_segments = 20
	return mesh_node(parent, mesh, position, material(color))


static func platform(parent: Node3D, size: Vector3, position: Vector3, color: Color = Color("8b7565"), turf_color: Color = Color("86a076")) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.position = position
	body.collision_layer = 1
	body.collision_mask = 0
	parent.add_child(body)
	box(body, size, Vector3.ZERO, color)
	for band in range(2):
		var stripe := SurfaceTool.new()
		stripe.begin(Mesh.PRIMITIVE_TRIANGLES)
		var segments := maxi(4, int(size.x * 2.0))
		for index in range(segments):
			var x0 := lerpf(-size.x * 0.5, size.x * 0.5, float(index) / segments)
			var x1 := lerpf(-size.x * 0.5, size.x * 0.5, float(index + 1) / segments)
			var wave0 := sin(x0 * 1.3 + band * 2.0) * 0.035
			var wave1 := sin(x1 * 1.3 + band * 2.0) * 0.035
			var y := -size.y * (0.22 + band * 0.28)
			var z := size.z * 0.5 + 0.016
			var points := [Vector3(x0, y + wave0, z), Vector3(x1, y + wave1, z), Vector3(x1, y + 0.055 + wave1, z), Vector3(x0, y + wave0, z), Vector3(x1, y + 0.055 + wave1, z), Vector3(x0, y + 0.055 + wave0, z)]
			for point in points:
				stripe.set_color(color.lightened(0.075 if band == 0 else 0.035))
				stripe.add_vertex(point)
		stripe.generate_normals()
		var stripe_material := material(Color.WHITE)
		stripe_material.vertex_color_use_as_albedo = true
		stripe_material.cull_mode = BaseMaterial3D.CULL_DISABLED
		mesh_node(body, stripe.commit(), Vector3.ZERO, stripe_material)
	var turf := SurfaceTool.new()
	turf.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nx := maxi(4, int(size.x * 3.0))
	var nz := 5
	for ix in range(nx):
		for iz in range(nz):
			var x0 := lerpf(-size.x * 0.5, size.x * 0.5, float(ix) / nx)
			var x1 := lerpf(-size.x * 0.5, size.x * 0.5, float(ix + 1) / nx)
			var z0 := lerpf(-size.z * 0.5, size.z * 0.5, float(iz) / nz)
			var z1 := lerpf(-size.z * 0.5, size.z * 0.5, float(iz + 1) / nz)
			var points := [Vector3(x0, 0, z0), Vector3(x1, 0, z0), Vector3(x1, 0, z1), Vector3(x0, 0, z0), Vector3(x1, 0, z1), Vector3(x0, 0, z1)]
			for point in points:
				point.y = size.y * 0.5 + 0.10 + sin(point.x * 1.6 + point.z) * 0.018
				var tint := turf_color.lightened(sin(point.x * 2.1 + point.z * 3.0) * 0.035)
				turf.set_color(tint)
				turf.add_vertex(point)
	turf.generate_normals()
	var turf_material := material(Color.WHITE)
	turf_material.vertex_color_use_as_albedo = true
	mesh_node(body, turf.commit(), Vector3.ZERO, turf_material)
	for index in range(maxi(3, int(size.x * 0.8))):
		var x := -size.x * 0.48 + fmod(index * 1.73, size.x * 0.96)
		sphere(body, 0.045 + (index % 3) * 0.012, Vector3(x, -size.y * (0.18 + (index % 3) * 0.19), size.z * 0.5 + 0.035), color.lightened(0.15), Vector3(1.35, 0.70, 0.42))
	for index in range(maxi(2, int(size.x * 0.35))):
		var x := -size.x * 0.45 + fmod(index * 2.37, size.x * 0.90)
		var root := cylinder(body, 0.008, 0.018, 0.20 + (index % 3) * 0.055, Vector3(x, size.y * 0.26, size.z * 0.5 + 0.025), color.darkened(0.12))
		root.rotation.z = sin(index * 2.1) * 0.30
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	collision.shape = shape
	body.add_child(collision)
	return body


static func grass_cluster(parent: Node3D, seed_value: int = 1, lush: bool = true, dark_style: bool = false, frost_style: bool = false) -> Node3D:
	var root := Node3D.new()
	parent.add_child(root)
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for index in range(9):
		var angle := rng.randf_range(0.0, TAU)
		var radius := rng.randf_range(0.0, 0.36)
		var base := Vector3(cos(angle) * radius, 0, sin(angle) * radius)
		var height := rng.randf_range(0.34, 0.68) if lush else rng.randf_range(0.22, 0.40)
		var width := rng.randf_range(0.065, 0.105)
		var lean := Vector3(cos(angle) * height * 0.48, 0, sin(angle) * height * 0.35)
		var color := Color("829a70").lightened(rng.randf_range(-0.03, 0.09))
		if frost_style:
			color = Color("8eb5a8").lightened(rng.randf_range(-0.02, 0.08)) if lush else Color("a4b8ae")
		elif dark_style:
			color = Color("527c72").lightened(rng.randf_range(-0.03, 0.08)) if lush else Color("70766d")
		elif not lush:
			color = Color("b0aa8d").darkened(rng.randf_range(0.0, 0.05))
		for cross in range(2):
			var side := Vector3(width, 0, 0).rotated(Vector3.UP, angle + cross * PI * 0.5)
			for segment in range(4):
				var t0 := segment / 4.0
				var t1 := (segment + 1) / 4.0
				var center0 := base + lean * t0 * t0 + Vector3.UP * height * t0
				var center1 := base + lean * t1 * t1 + Vector3.UP * height * t1
				var side0 := side * (1.0 - t0 * 0.92)
				var side1 := side * (1.0 - t1 * 0.98)
				var points := [center0 - side0, center0 + side0, center1 + side1, center0 - side0, center1 + side1, center1 - side1]
				for point in points:
					surface.set_color(color.lightened(t0 * 0.055))
					surface.add_vertex(point)
	surface.generate_normals()
	var mat := material(Color.WHITE)
	mat.vertex_color_use_as_albedo = true
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh_node(root, surface.commit(), Vector3.ZERO, mat)
	return root


static func flower(parent: Node3D, position: Vector3, color: Color) -> Node3D:
	var root := Node3D.new()
	parent.add_child(root)
	root.position = position
	cylinder(root, 0.018, 0.025, 0.42, Vector3(0, 0.21, 0), Color("4c943f"))
	for index in range(5):
		var angle := index * TAU / 5.0
		sphere(root, 0.09, Vector3(cos(angle) * 0.1, 0.45 + sin(angle) * 0.1, 0), color, Vector3(1, 1, 0.45))
	sphere(root, 0.065, Vector3(0, 0.45, 0.035), Color("ffd76b"), Vector3(1, 1, 0.5))
	return root


static func cloud(parent: Node3D, position: Vector3, scale_value: float = 1.0, color: Color = Color("f5f3e8")) -> Node3D:
	var root := Node3D.new()
	parent.add_child(root)
	root.position = position
	root.scale = Vector3.ONE * scale_value
	var parts := [sphere(root, 0.75, Vector3(-0.65, 0, 0), color, Vector3(1.1, 0.65, 0.7)), sphere(root, 0.9, Vector3(0, 0.2, 0), color, Vector3(1, 0.72, 0.75)), sphere(root, 0.7, Vector3(0.75, -0.02, 0), color, Vector3(1.15, 0.62, 0.7))]
	for part in parts:
		part.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		part.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return root


static func chinese_font() -> Font:
	return load("res://assets/fonts/RabbitSans.ttf") as Font


static func world_label(parent: Node3D, text: String, position: Vector3) -> Label3D:
	var label := Label3D.new()
	label.text = text
	label.font = chinese_font()
	label.font_size = 46
	label.pixel_size = 0.009
	label.outline_size = 5
	label.modulate = Color("fff7dc")
	label.outline_modulate = Color("45513e")
	label.position = position
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	parent.add_child(label)
	return label


static func attack_effect(parent: Node3D, at: Vector3, kind: String, direction: int) -> void:
	var root := Node3D.new()
	parent.add_child(root)
	root.position = at
	if kind == "kick":
		_kick_arc(root, 0.69, 1.14, -0.92, 1.02, Color("8f7651"), direction, 0.00)
		_kick_arc(root, 0.78, 1.05, -0.88, 0.98, Color("fff0ad"), direction, 0.035)
		_kick_arc(root, 0.88, 1.05, -0.80, 0.90, Color("fff9dc"), direction, 0.055)
		for index in range(3):
			var streak := box(root, Vector3(0.68 - index * 0.10, 0.10, 0.07), Vector3(direction * (-0.18 + index * 0.18), (index - 1) * 0.23, 0.075), Color("f5d98a"))
			streak.rotation.z = direction * (index - 1) * 0.20
			streak.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		var flash := sphere(root, 0.20, Vector3(direction * 0.97, 0.10, 0.09), Color("fff8d5"), Vector3(1.65, 0.70, 0.25))
		flash.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		for index in range(4):
			var puff := sphere(root, 0.13 + (index % 2) * 0.035, Vector3(direction * (-0.20 + index * 0.22), -0.43 + (index % 2) * 0.06, 0.04), Color("d6c39d"), Vector3(1.45, 0.70, 0.55))
			var drift := puff.create_tween().set_parallel(true)
			drift.tween_property(puff, "position:x", puff.position.x + direction * 0.28, 0.34)
			drift.tween_property(puff, "position:y", puff.position.y + 0.12, 0.34)
	else:
		for index in range(7):
			var angle := -0.85 + index * 0.28
			var distance := 0.38 + (index % 3) * 0.18
			var puff := sphere(root, 0.13 + (index % 2) * 0.035, Vector3(direction * cos(angle) * distance, sin(angle) * distance, (index % 3 - 1) * 0.09), Color("e4d7b6"), Vector3(1.45, 0.75, 0.55))
			puff.rotation.z = angle
	root.scale = Vector3.ONE * 0.38
	var full_scale := 1.16 if kind == "kick" else 1.65
	var tween := root.create_tween()
	tween.tween_property(root, "scale", Vector3.ONE * full_scale, 0.13).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	if kind == "kick":
		tween.tween_interval(0.10)
	tween.tween_property(root, "scale", Vector3.ONE * 0.01, 0.22)
	tween.tween_callback(root.queue_free)


static func _kick_arc(parent: Node3D, inner_radius: float, outer_radius: float, start_angle: float, end_angle: float, color: Color, direction: int, z: float) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var segments := 24
	for index in range(segments):
		var angle0 := lerpf(start_angle, end_angle, float(index) / segments)
		var angle1 := lerpf(start_angle, end_angle, float(index + 1) / segments)
		var inner0 := Vector3(cos(angle0) * inner_radius * direction, sin(angle0) * inner_radius, z)
		var inner1 := Vector3(cos(angle1) * inner_radius * direction, sin(angle1) * inner_radius, z)
		var outer0 := Vector3(cos(angle0) * outer_radius * direction, sin(angle0) * outer_radius, z)
		var outer1 := Vector3(cos(angle1) * outer_radius * direction, sin(angle1) * outer_radius, z)
		var points := [inner0, outer0, outer1, inner0, outer1, inner1] if direction > 0 else [inner0, outer1, outer0, inner0, inner1, outer1]
		for point in points:
			surface.add_vertex(point)
	surface.generate_normals()
	var mat := material(color)
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh_node(parent, surface.commit(), Vector3.ZERO, mat)


static func hit_effect(parent: Node3D, at: Vector3) -> void:
	var root := Node3D.new()
	parent.add_child(root)
	root.global_position = at
	for index in range(5):
		var angle := index * TAU / 5.0
		var star := box(root, Vector3(0.13, 0.13, 0.055), Vector3(cos(angle) * 0.48, sin(angle) * 0.38, 0), Color("f0dda0"))
		star.rotation.z = angle + PI * 0.25
	root.scale = Vector3.ONE * 0.35
	var tween := root.create_tween().set_parallel(true)
	tween.tween_property(root, "scale", Vector3.ONE, 0.10).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(root, "rotation:z", 0.35, 0.24)
	tween.chain().tween_property(root, "scale", Vector3.ONE * 0.01, 0.14)
	tween.chain().tween_callback(root.queue_free)


static func leaf_effect(parent: Node3D, at: Vector3, color: Color = Color("a9bb8d")) -> void:
	var root := Node3D.new()
	parent.add_child(root)
	root.position = at
	for index in range(5):
		var angle := index * TAU / 5.0
		var leaf := sphere(root, 0.07, Vector3.ZERO, color, Vector3(1.6, 0.45, 0.6))
		leaf.rotation.z = angle
		var tween := root.create_tween()
		tween.tween_property(leaf, "position", Vector3(cos(angle) * 0.45, 0.20 + sin(angle) * 0.25, 0.15), 0.32)
		tween.parallel().tween_property(leaf, "scale", Vector3.ONE * 0.01, 0.20)
	free_effect_after(parent, root)


static func nutrient_effect(parent: Node3D, from: Vector3, to: Vector3) -> void:
	var root := Node3D.new()
	parent.add_child(root)
	for index in range(6):
		var mote := sphere(root, 0.055, from + Vector3(0, index * 0.055, 0), Color("bed09f"))
		var tween := root.create_tween()
		tween.tween_property(mote, "position", to + Vector3((index % 3 - 1) * 0.12, 0.10, (index % 2) * 0.08), 0.42).set_trans(Tween.TRANS_SINE)
		tween.parallel().tween_property(mote, "scale", Vector3.ONE * 0.15, 0.42)
	free_effect_after(parent, root)


static func collect_effect(parent: Node3D, at: Vector3) -> void:
	var root := Node3D.new()
	parent.add_child(root)
	root.global_position = at
	for index in range(7):
		var angle := index * TAU / 7.0
		var mote := sphere(root, 0.075, Vector3(cos(angle) * 0.22, sin(angle) * 0.18, 0.25), Color("ead18a"))
		var destination := Vector3(1.25 + index * 0.06, 1.45 + sin(angle) * 0.25, 0.40)
		var tween := root.create_tween()
		tween.tween_property(mote, "position", destination, 0.52).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
		tween.parallel().tween_property(mote, "scale", Vector3.ONE * 0.08, 0.50)
	free_effect_after(parent, root)


static func free_effect_after(parent: Node3D, root: Node3D) -> void:
	var tween := parent.create_tween()
	tween.tween_interval(0.65)
	tween.tween_callback(root.queue_free)
