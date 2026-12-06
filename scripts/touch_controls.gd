extends CanvasLayer

const TouchDialScript = preload("res://scripts/touch_dial.gd")

var game: Node3D
var root: Control
var direction_dial: Control
var buttons: Array[Button] = []
var action_serial: Dictionary = {}


func _ready() -> void:
	layer = 8
	process_mode = Node.PROCESS_MODE_ALWAYS
	root = Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	_layout()
	get_viewport().size_changed.connect(_layout)


func _layout() -> void:
	for child in root.get_children():
		child.queue_free()
	buttons.clear()
	var viewport_size := get_viewport().get_visible_rect().size
	var bottom := viewport_size.y - 82.0
	direction_dial = TouchDialScript.new()
	direction_dial.position = Vector2(60, bottom - 86)
	root.add_child(direction_dial)
	_make_button("jump", "跳跃", Vector2(viewport_size.x - 84, bottom), 124, 25)
	_make_button("kick", "后踢", Vector2(viewport_size.x - 222, bottom), 108, 24)
	_make_button("interact", "吃草", Vector2(viewport_size.x - 348, bottom), 108, 24)
	_make_button("poop", "施肥\n下踢", Vector2(viewport_size.x - 222, bottom - 124), 90, 18)
	_make_button("pause", "Ⅱ", Vector2(viewport_size.x - 55, 116), 64, 23)


func _make_button(action_name: StringName, text: String, center: Vector2, diameter: float, font_size: int) -> void:
	var button := Button.new()
	button.set_meta("action", action_name)
	button.position = center - Vector2.ONE * diameter * 0.5
	button.size = Vector2.ONE * diameter
	button.scale = Vector2.ONE * diameter / 112.0
	button.text = text
	button.focus_mode = Control.FOCUS_NONE
	button.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	button.add_theme_font_override("font", Visuals.chinese_font())
	button.add_theme_font_size_override("font_size", font_size)
	button.add_theme_color_override("font_color", Color("46564d"))
	button.add_theme_color_override("font_hover_color", Color("46564d"))
	button.add_theme_color_override("font_pressed_color", Color("46564d"))
	var normal := StyleBoxTexture.new()
	normal.texture = load("res://assets/ui/touch_circle.svg")
	var pressed := StyleBoxTexture.new()
	pressed.texture = load("res://assets/ui/touch_circle_pressed.svg")
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", normal)
	button.add_theme_stylebox_override("pressed", pressed)
	button.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	button.button_down.connect(func(): _action_down(action_name))
	button.button_up.connect(func(): _action_up(action_name))
	root.add_child(button)
	buttons.append(button)


func _action_down(action_name: StringName) -> void:
	action_serial[action_name] = int(action_serial.get(action_name, 0)) + 1
	if action_name == "pause":
		game.toggle_pause()
	else:
		Input.action_press(action_name)


func _action_up(action_name: StringName) -> void:
	action_serial[action_name] = int(action_serial.get(action_name, 0)) + 1
	var serial: int = action_serial[action_name]
	await get_tree().create_timer(0.07).timeout
	if int(action_serial.get(action_name, 0)) == serial:
		Input.action_release(action_name)


func _process(_delta: float) -> void:
	if root and game:
		root.visible = game.touch_controls and game.playing and not get_tree().paused
		if not root.visible and is_instance_valid(direction_dial):
			direction_dial.reset()
