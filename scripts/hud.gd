class_name MeadowHUD
extends CanvasLayer

const UIIcon = preload("res://scripts/ui_icon.gd")
const RestingRabbit = preload("res://scripts/resting_rabbit.gd")
const CREAM := Color("f8f4e8")
const INK := Color("48574c")
const SAGE := Color("82937c")
const HONEY := Color("e8cd87")

var game: Node3D
var root: Control
var stats_panel: PanelContainer
var objective_panel: PanelContainer
var nursery_panel: PanelContainer
var objective_tween: Tween
var hearts: Array[Control] = []
var fullness_icons: Array[Control] = []
var clover_label: Label
var nursery_label: Label
var hint_panel: PanelContainer
var hint_label: Label
var message_panel: PanelContainer
var message_label: Label
var message_timer := 0.0
var region_panel: PanelContainer
var region_progress: Label
var region_title: Label
var region_goal: Label
var region_timer := 0.0
var start_overlay: Control
var pause_overlay: Control
var result_overlay: Control
var defeat_overlay: Control
var defeat_continue_button: Button
var result_stats: Label
var result_clovers: Array[Control] = []
var result_badge: PanelContainer
var result_badge_label: Label
var result_secondary_button: Button
var result_primary_button: Button
var controls_panel: PanelContainer
var pause_entry: Label
var controls_elapsed := 0.0
var sound_button: CheckButton
var motion_button: CheckButton
var level_button: Button
var frost_button: Button
var rain_button: Button
var preview_viewport: SubViewport
var start_button: Button
var start_continue_button: Button
var start_quit_button: Button
var start_description: Label
var hud_items: Array[Control] = []


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	layer = 10
	root = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ui_theme := Theme.new()
	ui_theme.default_font = Visuals.chinese_font()
	ui_theme.default_font_size = 21
	ui_theme.set_color("font_color", "Label", INK)
	root.theme = ui_theme
	add_child(root)
	_build_status()
	_build_hints()
	_build_start()
	_build_pause()
	_build_result()
	_build_defeat()


func _style(color: Color, radius: int = 18, border: Color = Color.TRANSPARENT) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.corner_radius_top_left = radius
	style.corner_radius_top_right = radius
	style.corner_radius_bottom_left = radius
	style.corner_radius_bottom_right = radius
	style.content_margin_left = 20
	style.content_margin_right = 20
	style.content_margin_top = 13
	style.content_margin_bottom = 13
	style.border_color = border
	style.set_border_width_all(1 if border.a > 0.0 else 0)
	style.shadow_color = Color(0.20, 0.25, 0.20, 0.10)
	style.shadow_size = 5
	style.shadow_offset = Vector2(0, 3)
	return style


func _label(text: String, font_size: int = 21, color: Color = INK) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", color)
	return label


func _icon(kind: String, icon_size: int = 28, filled: bool = true) -> Control:
	var icon := UIIcon.new()
	icon.kind = kind
	icon.filled = filled
	icon.custom_minimum_size = Vector2.ONE * icon_size
	icon.size = Vector2.ONE * icon_size
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return icon


func _panel(parent: Control, at: Vector2, dimensions: Vector2, color: Color = CREAM) -> PanelContainer:
	var panel := PanelContainer.new()
	panel.position = at
	panel.custom_minimum_size = dimensions
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_theme_stylebox_override("panel", _style(color, 17, Color("e3dfcf")))
	parent.add_child(panel)
	return panel


func _build_status() -> void:
	stats_panel = _panel(root, Vector2(24, 22), Vector2(232, 103), Color(0.973, 0.957, 0.910, 0.96))
	hud_items.append(stats_panel)
	var status_box := VBoxContainer.new()
	status_box.add_theme_constant_override("separation", 5)
	stats_panel.add_child(status_box)
	var name_tag := _label("萝小草", 16, Color("71816c"))
	status_box.add_child(name_tag)
	var health_row := HBoxContainer.new()
	health_row.add_theme_constant_override("separation", 7)
	status_box.add_child(health_row)
	for index in range(3):
		var heart := _icon("heart", 27)
		heart.tint = Color("c98f88")
		hearts.append(heart)
		health_row.add_child(heart)
	var grass_row := HBoxContainer.new()
	grass_row.add_theme_constant_override("separation", 9)
	grass_row.add_child(_label("饱饱", 15, Color("87917e")))
	status_box.add_child(grass_row)
	for index in range(3):
		var leaf := _icon("leaf", 22)
		fullness_icons.append(leaf)
		grass_row.add_child(leaf)

	objective_panel = PanelContainer.new()
	objective_panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	objective_panel.offset_left = -318
	objective_panel.offset_right = -174
	objective_panel.offset_top = 22
	objective_panel.offset_bottom = 82
	objective_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	objective_panel.add_theme_stylebox_override("panel", _style(Color(0.973, 0.957, 0.910, 0.96), 17, Color("e3dfcf")))
	root.add_child(objective_panel)
	hud_items.append(objective_panel)
	var objectives := HBoxContainer.new()
	objectives.add_theme_constant_override("separation", 12)
	objective_panel.add_child(objectives)
	var clover := _icon("clover", 29)
	clover.tint = Color("d5b55b")
	objectives.add_child(clover)
	clover_label = _label("0 / 6", 21)
	objectives.add_child(clover_label)
	nursery_panel = PanelContainer.new()
	nursery_panel.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	nursery_panel.offset_left = -162
	nursery_panel.offset_right = -24
	nursery_panel.offset_top = 22
	nursery_panel.offset_bottom = 82
	nursery_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	nursery_panel.add_theme_stylebox_override("panel", _style(Color(0.973, 0.957, 0.910, 0.96), 17, Color("e3dfcf")))
	root.add_child(nursery_panel)
	hud_items.append(nursery_panel)
	var nursery_row := HBoxContainer.new()
	nursery_row.add_theme_constant_override("separation", 10)
	nursery_panel.add_child(nursery_row)
	var nursery := _icon("nursery", 29)
	nursery_row.add_child(nursery)
	nursery_label = _label("0 / 6", 21)
	nursery_row.add_child(nursery_label)

	controls_panel = PanelContainer.new()
	controls_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	controls_panel.offset_left = -390
	controls_panel.offset_right = 390
	controls_panel.offset_top = -66
	controls_panel.offset_bottom = -18
	controls_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	controls_panel.add_theme_stylebox_override("panel", _style(Color(0.973, 0.957, 0.910, 0.93), 16))
	root.add_child(controls_panel)
	hud_items.append(controls_panel)
	var controls := HBoxContainer.new()
	controls.alignment = BoxContainer.ALIGNMENT_CENTER
	controls.add_theme_constant_override("separation", 17)
	controls_panel.add_child(controls)
	_control_hint(controls, "A D", "移动")
	_control_hint(controls, "Space", "跳跃")
	_control_hint(controls, "J", "吃草")
	_control_hint(controls, "K", "后腿踢")
	_control_hint(controls, "S", "施肥 / 下踢")
	pause_entry = _label("Esc  操作", 16, Color("5e6c5e"))
	pause_entry.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	pause_entry.offset_left = -112
	pause_entry.offset_right = -25
	pause_entry.offset_top = -44
	pause_entry.offset_bottom = -20
	root.add_child(pause_entry)
	hud_items.append(pause_entry)


func _control_hint(parent: HBoxContainer, key: String, action: String) -> void:
	var group := HBoxContainer.new()
	group.add_theme_constant_override("separation", 6)
	parent.add_child(group)
	var cap := PanelContainer.new()
	cap.add_theme_stylebox_override("panel", _style(Color("ebe9dc"), 8, Color("d8d9c8")))
	cap.get_theme_stylebox("panel").content_margin_left = 8
	cap.get_theme_stylebox("panel").content_margin_right = 8
	cap.get_theme_stylebox("panel").content_margin_top = 3
	cap.get_theme_stylebox("panel").content_margin_bottom = 3
	group.add_child(cap)
	cap.add_child(_label(key, 15, Color("59695b")))
	group.add_child(_label(action, 16, Color("6c7869")))


func _build_hints() -> void:
	hint_panel = _panel(root, Vector2.ZERO, Vector2(480, 45), Color(0.973, 0.957, 0.910, 0.96))
	hint_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	hint_panel.offset_left = -400
	hint_panel.offset_right = 400
	hint_panel.offset_top = -128
	hint_panel.offset_bottom = -79
	if game.touch_controls:
		hint_panel.offset_left = -300
		hint_panel.offset_right = 300
		hint_panel.offset_top = -218
		hint_panel.offset_bottom = -170
	hud_items.append(hint_panel)
	hint_label = _label("", 18 if game.touch_controls else 21)
	hint_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_panel.add_child(hint_label)
	message_panel = _panel(root, Vector2.ZERO, Vector2(400, 48), Color("f4e7bd"))
	message_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	message_panel.offset_left = -280
	message_panel.offset_right = 280
	message_panel.offset_top = 25
	message_panel.offset_bottom = 76
	hud_items.append(message_panel)
	message_label = _label("", 22, Color("6d6347"))
	message_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message_panel.add_child(message_label)
	region_panel = _panel(root, Vector2.ZERO, Vector2(540, 80), Color(0.965, 0.953, 0.900, 0.95))
	region_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	region_panel.offset_left = -270
	region_panel.offset_right = 270
	region_panel.offset_top = 94
	region_panel.offset_bottom = 174
	hud_items.append(region_panel)
	var region_box := VBoxContainer.new()
	region_box.add_theme_constant_override("separation", 1)
	region_panel.add_child(region_box)
	var region_heading := HBoxContainer.new()
	region_heading.alignment = BoxContainer.ALIGNMENT_CENTER
	region_heading.add_theme_constant_override("separation", 13)
	region_box.add_child(region_heading)
	region_progress = _label("", 14, Color("92987d"))
	region_heading.add_child(region_progress)
	region_title = _label("", 21, Color("596b58"))
	region_heading.add_child(region_title)
	region_goal = _label("", 17, Color("77816d"))
	region_goal.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	region_box.add_child(region_goal)
	hint_panel.hide()
	message_panel.hide()
	region_panel.hide()


func _overlay(alpha: float = 0.35) -> Control:
	var overlay := ColorRect.new()
	overlay.color = Color(0.20, 0.26, 0.22, alpha)
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(overlay)
	return overlay


func _center_panel(overlay: Control, dimensions: Vector2, separation: int = 18) -> VBoxContainer:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(center)
	var panel := PanelContainer.new()
	panel.custom_minimum_size = dimensions
	panel.add_theme_stylebox_override("panel", _style(CREAM, 28, Color("e2ddca")))
	center.add_child(panel)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", separation)
	panel.add_child(box)
	return box


func _button(text: String, callback: Callable, primary: bool = true) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(260, 54)
	button.add_theme_font_size_override("font_size", 22)
	button.add_theme_color_override("font_color", Color("514d3b") if primary else INK)
	button.add_theme_color_override("font_hover_color", Color("454737"))
	button.add_theme_color_override("font_pressed_color", Color("454737"))
	button.add_theme_color_override("font_focus_color", Color("514d3b") if primary else INK)
	button.add_theme_color_override("font_disabled_color", Color("777e70"))
	button.add_theme_stylebox_override("disabled", _style(Color("e7e8df"), 14, Color("d6d8cc")))
	button.add_theme_stylebox_override("normal", _style(HONEY if primary else Color("e8ecdf"), 14))
	button.add_theme_stylebox_override("hover", _style(Color("efdaa0") if primary else Color("f0f2e8"), 14, Color("c7cdba")))
	button.add_theme_stylebox_override("pressed", _style(Color("d9bd75") if primary else Color("dce2d2"), 14))
	var focus := _style(Color.TRANSPARENT, 14, Color("9aab89"))
	focus.set_border_width_all(2)
	button.add_theme_stylebox_override("focus", focus)
	button.pressed.connect(callback)
	return button


func _build_start() -> void:
	start_overlay = _overlay(1.0)
	start_overlay.color = Color("ead38a")
	var box := _center_panel(start_overlay, Vector2(930, 510), 0)
	var start_panel := box.get_parent() as PanelContainer
	start_panel.add_theme_stylebox_override("panel", _style(Color("fff4d6"), 28, Color("d6bb70")))
	var columns := HBoxContainer.new()
	columns.add_theme_constant_override("separation", 36)
	box.add_child(columns)
	var preview_card := PanelContainer.new()
	preview_card.custom_minimum_size = Vector2(320, 420)
	preview_card.add_theme_stylebox_override("panel", _style(Color("e7cb82"), 22))
	columns.add_child(preview_card)
	var viewport_container := SubViewportContainer.new()
	viewport_container.stretch = true
	viewport_container.custom_minimum_size = Vector2(310, 405)
	preview_card.add_child(viewport_container)
	preview_viewport = SubViewport.new()
	preview_viewport.size = Vector2i(310, 405)
	preview_viewport.own_world_3d = true
	preview_viewport.transparent_bg = true
	preview_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	viewport_container.add_child(preview_viewport)
	var stage := Node3D.new()
	preview_viewport.add_child(stage)
	var environment := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("e7cb82")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("fff8e8")
	env.ambient_light_energy = 0.75
	environment.environment = env
	stage.add_child(environment)
	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-42, -28, 0)
	light.light_energy = 1.15
	stage.add_child(light)
	var model: Node = load("res://assets/models/luoxiaocao.glb").instantiate()
	stage.add_child(model)
	model.rotation.y = -0.25
	var camera := Camera3D.new()
	stage.add_child(camera)
	camera.position = Vector3(2.8, 1.65, 4.0)
	camera.look_at(Vector3(0, 0.75, 0))
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 2.25
	camera.current = true
	for animator in model.find_children("*", "AnimationPlayer", true, false):
		if animator.has_animation("idle"):
			animator.play("idle")
	var content := VBoxContainer.new()
	content.custom_minimum_size = Vector2(490, 420)
	content.alignment = BoxContainer.ALIGNMENT_CENTER
	content.add_theme_constant_override("separation", 14)
	columns.add_child(content)
	var eyebrow := _label(game.level_tagline, 18, Color("839078"))
	content.add_child(eyebrow)
	content.add_child(_label("萝小草", 48, Color("465649")))
	content.add_child(_label(game.level_subtitle, 28, Color("9b8753")))
	start_description = _label(game.level_description, 21, Color("687365"))
	start_description.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(start_description)
	start_continue_button = _button("继续游戏" if game.touch_controls else "继续游戏  ·  Enter", func(): game.continue_game())
	start_continue_button.custom_minimum_size = Vector2(490, 50)
	start_continue_button.hide()
	content.add_child(start_continue_button)
	start_button = _button("开始游戏" if game.touch_controls else "开始游戏  ·  Enter", func(): game.start_new_game())
	start_button.custom_minimum_size = Vector2(490, 58)
	start_button.add_theme_stylebox_override("normal", _style(Color("ddbd60"), 14))
	start_button.add_theme_stylebox_override("hover", _style(Color("e8cc7e"), 14, Color("bfa15c")))
	content.add_child(start_button)
	start_quit_button = _button("退出游戏", func(): game.quit_game(), false)
	start_quit_button.custom_minimum_size = Vector2(490, 46)
	content.add_child(start_quit_button)


func _build_pause() -> void:
	pause_overlay = _overlay(0.42)
	var box := _center_panel(pause_overlay, Vector2(470, 664), 12)
	var title := _label("休息一下", 36)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var subtitle := _label("萝小草在草原边等你回来", 18, Color("839078"))
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(subtitle)
	box.add_child(_button("继续游戏", func(): game.toggle_pause()))
	sound_button = _setting("声音", _toggle_sound)
	box.add_child(sound_button)
	motion_button = _setting("镜头反馈", _toggle_camera_feedback)
	box.add_child(motion_button)
	var separator := HSeparator.new()
	separator.add_theme_color_override("separator", Color("dcdccd"))
	box.add_child(separator)
	var restart := _button("重新开始", func(): game.restart_level(), false)
	box.add_child(restart)
	var main_menu := _button("返回主页面", func(): game.return_to_main_menu(), false)
	main_menu.custom_minimum_size = Vector2(390, 44)
	box.add_child(main_menu)
	level_button = _button("", _switch_level, false)
	level_button.custom_minimum_size = Vector2(390, 44)
	box.add_child(level_button)
	frost_button = _button("第三关 · 霜星洞窟", _switch_frost, false)
	frost_button.custom_minimum_size = Vector2(390, 44)
	box.add_child(frost_button)
	rain_button = _button("第四关 · 雨啸泽国", _switch_rain, false)
	rain_button.custom_minimum_size = Vector2(390, 44)
	box.add_child(rain_button)
	var shortcuts := _label("Esc  继续游戏    ·    F11  切换全屏", 16, Color("87917e"))
	shortcuts.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(shortcuts)
	pause_overlay.hide()


func _setting(text: String, callback: Callable) -> CheckButton:
	var button := CheckButton.new()
	button.text = text
	button.custom_minimum_size = Vector2(390, 45)
	button.add_theme_font_size_override("font_size", 20)
	button.add_theme_color_override("font_color", INK)
	button.add_theme_color_override("font_hover_color", INK)
	button.add_theme_color_override("font_pressed_color", INK)
	button.add_theme_color_override("font_hover_pressed_color", INK)
	button.add_theme_color_override("font_focus_color", INK)
	button.add_theme_color_override("font_disabled_color", Color("a3aa9d"))
	button.toggled.connect(func(_pressed: bool): callback.call())
	return button


func _build_result() -> void:
	result_overlay = _overlay(0.28)
	var box := _center_panel(result_overlay, Vector2(590, 480), 18)
	var title := _label("雨铃响啦！", 42)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var subtitle := _label(game.result_subtitle, 21, Color("78836f"))
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(subtitle)
	var clover_row := HBoxContainer.new()
	clover_row.alignment = BoxContainer.ALIGNMENT_CENTER
	clover_row.add_theme_constant_override("separation", 20)
	box.add_child(clover_row)
	for index in range(game.total_clovers):
		var clover := _icon("clover", 43)
		clover.tint = Color("d5b55b")
		result_clovers.append(clover)
		clover_row.add_child(clover)
	result_stats = _label("", 23)
	result_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(result_stats)
	result_badge = PanelContainer.new()
	result_badge.add_theme_stylebox_override("panel", _style(Color("e8eddc"), 13))
	box.add_child(result_badge)
	result_badge_label = _label("", 18, Color("66765e"))
	result_badge_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result_badge.add_child(result_badge_label)
	result_primary_button = _button("再玩一次" if game.touch_controls else "再玩一次  ·  Enter", func(): game.result_action())
	box.add_child(result_primary_button)
	result_secondary_button = _button("重玩本关", func(): game.restart_level(), false)
	result_secondary_button.custom_minimum_size = Vector2(260, 42)
	box.add_child(result_secondary_button)
	result_overlay.hide()


func _build_defeat() -> void:
	defeat_overlay = _overlay(0.50)
	var box := _center_panel(defeat_overlay, Vector2(530, 566), 11)
	var illustration := RestingRabbit.new()
	illustration.moonlit = game.level_id == 2
	illustration.custom_minimum_size = Vector2(320, 145)
	box.add_child(illustration)
	var title := _label("萝小草累趴啦……", 36)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(title)
	var subtitle := _label("吃口嫩草，再试一次吧！", 20, Color("7d8775"))
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(subtitle)
	var heart_row := HBoxContainer.new()
	heart_row.alignment = BoxContainer.ALIGNMENT_CENTER
	heart_row.add_theme_constant_override("separation", 14)
	box.add_child(heart_row)
	for index in range(3):
		var heart := _icon("heart", 34, false)
		heart.tint = Color("c98f88")
		heart_row.add_child(heart)
	defeat_continue_button = _button("从检查点继续" if game.touch_controls else "从检查点继续  ·  Enter", func(): game.continue_from_rest())
	box.add_child(defeat_continue_button)
	var restart := _button("重新开始本关", func(): game.restart_level(), false)
	restart.custom_minimum_size = Vector2(280, 44)
	box.add_child(restart)
	var note := _label("三叶草、花苞和已唤醒的苗圃都会保留", 16, Color("909781"))
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(note)
	defeat_overlay.hide()


func show_defeat() -> void:
	start_overlay.hide()
	pause_overlay.hide()
	result_overlay.hide()
	region_panel.hide()
	message_panel.hide()
	hint_panel.hide()
	defeat_overlay.color = Color(0.09, 0.12, 0.20, 0.58) if game.level_id == 2 else Color(0.20, 0.26, 0.22, 0.50)
	defeat_overlay.modulate.a = 0.0
	defeat_overlay.show()
	create_tween().tween_property(defeat_overlay, "modulate:a", 1.0, 0.24)
	defeat_continue_button.grab_focus()


func _unhandled_input(event: InputEvent) -> void:
	if start_overlay and start_overlay.visible and event.is_action_pressed("ui_accept"):
		get_viewport().set_input_as_handled()
		if start_continue_button.visible and not start_continue_button.disabled:
			game.continue_game()
		elif not start_button.disabled:
			game.start_new_game()
	elif pause_overlay and pause_overlay.visible and event.is_action_pressed("pause"):
		get_viewport().set_input_as_handled()
		game.toggle_pause()
	elif result_overlay and result_overlay.visible and event.is_action_pressed("ui_accept"):
		get_viewport().set_input_as_handled()
		game.result_action()
	elif defeat_overlay and defeat_overlay.visible and event.is_action_pressed("ui_accept"):
		get_viewport().set_input_as_handled()
		game.continue_from_rest()


func _process(delta: float) -> void:
	if game and game.is_playing():
		controls_elapsed += delta
		if controls_elapsed > 12.0:
			controls_panel.modulate.a = move_toward(controls_panel.modulate.a, 0.0, delta * 0.35)
	if message_timer > 0.0:
		message_timer -= delta
		if message_timer <= 0.0:
			message_panel.hide()
	if region_timer > 0.0:
		region_timer -= delta
		region_panel.modulate.a = clampf(region_timer / 0.45, 0.0, 1.0)
		if region_timer <= 0.0:
			region_panel.hide()


func update_stats(health: int, fullness: int) -> void:
	for index in range(3):
		hearts[index].filled = index < health
		fullness_icons[index].filled = index < fullness


func update_objectives(clovers: int, nurseries: int, total: int) -> void:
	clover_label.text = "%d / %d" % [clovers, game.total_clovers]
	nursery_label.text = "%d / %d" % [nurseries, total]
	if objective_tween and objective_tween.is_valid():
		objective_tween.kill()
	objective_panel.pivot_offset = objective_panel.size * 0.5
	objective_panel.scale = Vector2.ONE
	objective_tween = create_tween()
	objective_tween.tween_property(objective_panel, "scale", Vector2.ONE * 1.035, 0.10)
	objective_tween.tween_property(objective_panel, "scale", Vector2.ONE, 0.16)


func set_hint(text: String) -> void:
	hint_label.text = text
	hint_panel.visible = not text.is_empty()


func show_message(text: String, duration: float = 2.2) -> void:
	message_label.text = text
	message_panel.show()
	message_timer = duration


func show_region(index: int, total: int, title: String, goal: String) -> void:
	region_progress.text = "旅程 %d / %d" % [index, total]
	region_title.text = title
	region_goal.text = goal
	region_timer = 3.5
	region_panel.modulate = Color.WHITE
	region_panel.show()


func _show_hud(value: bool) -> void:
	for item in hud_items:
		item.visible = value and not (game.touch_controls and item in [controls_panel, pause_entry])


func hide_overlays() -> void:
	start_overlay.hide()
	pause_overlay.hide()
	result_overlay.hide()
	defeat_overlay.hide()
	_show_hud(true)
	controls_elapsed = 0.0
	controls_panel.modulate = Color.WHITE
	if preview_viewport:
		preview_viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED


func show_start() -> void:
	start_overlay.show()
	pause_overlay.hide()
	result_overlay.hide()
	defeat_overlay.hide()
	_show_hud(false)
	start_continue_button.hide()
	start_button.disabled = false
	start_quit_button.disabled = false
	start_button.text = "开始游戏" if game.touch_controls else "开始游戏  ·  Enter"
	if preview_viewport:
		preview_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS


func show_main_menu() -> void:
	show_start()
	start_continue_button.show()
	start_continue_button.disabled = false
	start_continue_button.grab_focus()
	start_button.text = "从第一关重新开始"


func show_web_exit() -> void:
	start_description.text = "游戏已退出。\n萝小草在草原边等你回来。"
	start_button.text = "游戏已退出"
	start_button.disabled = true
	start_continue_button.disabled = true
	start_quit_button.disabled = true
	if preview_viewport:
		preview_viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED


func _toggle_sound() -> void:
	game.set_sound_enabled(not game.sound_enabled)
	_update_settings()


func _toggle_camera_feedback() -> void:
	game.set_camera_feedback_enabled(not game.camera_feedback_enabled)
	_update_settings()


func _update_settings() -> void:
	sound_button.set_pressed_no_signal(game.sound_enabled)
	motion_button.set_pressed_no_signal(game.camera_feedback_enabled)
	level_button.disabled = game.level_id == 1 and not game.valley_unlocked
	if game.level_id == 1 and not game.valley_unlocked:
		level_button.text = "第二关 · 尚未解锁"
	else:
		level_button.text = "第二关 · 月蚀荆棘林" if game.level_id == 1 else "返回第一关 · 珍珠草原"
	frost_button.visible = game.frost_unlocked
	rain_button.visible = game.rain_unlocked


func _switch_level() -> void:
	if game.level_id == 1:
		game.go_to_valley()
	else:
		game.go_to_meadow()


func _switch_frost() -> void:
	game.go_to_frost()


func _switch_rain() -> void:
	game.go_to_rain()


func show_pause(visible_value: bool) -> void:
	_update_settings()
	pause_overlay.visible = visible_value


func show_result(clovers: int, nurseries: int, total: int, buds: int, total_flowers: int) -> void:
	var action_text := "再玩一次"
	if game.level_id == 1:
		action_text = "前往第二关"
	elif game.level_id == 2:
		action_text = "前往第三关"
	if not game.touch_controls:
		action_text += "  ·  Enter"
	result_primary_button.text = action_text
	result_secondary_button.visible = game.level_id == 1
	result_stats.text = "金色三叶草  %d / %d    ·    唤醒苗圃  %d / %d\n绽放花苞  %d / %d" % [clovers, game.total_clovers, nurseries, total, buds, total_flowers]
	for index in range(game.total_clovers):
		result_clovers[index].filled = index < clovers
	if clovers == game.total_clovers and nurseries == total and buds == total_flowers:
		result_badge_label.text = "全部收集 · 月光的小明星" if game.level_id == 2 else ("全部收集 · 极光的小明星" if game.level_id == 3 else "全部收集 · 草原的小明星")
	elif buds < total_flowers:
		result_badge_label.text = "还有 %d 朵花苞没有绽放 · 留意路边的粉色小花苞" % (total_flowers - buds)
	elif nurseries < total:
		result_badge_label.text = "还有 %d 座苗圃沉睡着 · 下次带黑珍珠来唤醒它们" % (total - nurseries)
	else:
		result_badge_label.text = game.missing_clover_hint() + "，下次再找找吧"
	region_panel.hide()
	hint_panel.hide()
	message_panel.hide()
	result_overlay.show()
