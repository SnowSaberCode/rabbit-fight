extends Control

var knob_offset := Vector2.ZERO
var active_pointer := 0
const MAX_OFFSET := 46.0


func _ready() -> void:
	custom_minimum_size = Vector2.ONE * 172
	size = Vector2.ONE * 172
	mouse_filter = Control.MOUSE_FILTER_STOP


func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed and active_pointer == 0:
			active_pointer = event.index + 1
			_update_knob(event.position)
		elif not event.pressed and active_pointer == event.index + 1:
			reset()
	elif event is InputEventScreenDrag and active_pointer == event.index + 1:
		_update_knob(event.position)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed and active_pointer == 0:
			active_pointer = -1
			_update_knob(event.position)
		elif not event.pressed and active_pointer == -1:
			reset()
	elif event is InputEventMouseMotion and active_pointer == -1:
		_update_knob(event.position)


func _update_knob(pointer_position: Vector2) -> void:
	var center := size * 0.5
	knob_offset = (pointer_position - center).limit_length(MAX_OFFSET)
	var strength := clampf(knob_offset.x / MAX_OFFSET, -1.0, 1.0)
	if absf(strength) < 0.14:
		Input.action_release("move_left")
		Input.action_release("move_right")
	elif strength > 0.0:
		Input.action_release("move_left")
		Input.action_press("move_right", strength)
	else:
		Input.action_release("move_right")
		Input.action_press("move_left", -strength)
	queue_redraw()


func reset() -> void:
	active_pointer = 0
	knob_offset = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	queue_redraw()


func _exit_tree() -> void:
	reset()


func _draw() -> void:
	var center := size * 0.5
	draw_circle(center + Vector2(0, 5), 80, Color(0.24, 0.29, 0.25, 0.10))
	draw_circle(center, 80, Color(0.973, 0.957, 0.910, 0.78))
	draw_arc(center, 78, 0, TAU, 80, Color("c8d0bf"), 3.0, true)
	draw_circle(center, 61, Color("aab8a1", 0.13))
	_arrow(center + Vector2(-61, 0), -1.0)
	_arrow(center + Vector2(61, 0), 1.0)
	draw_circle(center + knob_offset + Vector2(0, 3), 29, Color(0.20, 0.25, 0.21, 0.14))
	draw_circle(center + knob_offset, 28, Color("e8cd87"))
	draw_arc(center + knob_offset, 27, 0, TAU, 48, Color("f4e5b4"), 2.0, true)
	draw_circle(center + knob_offset + Vector2(-7, -6), 8, Color(1, 1, 1, 0.18))


func _arrow(at: Vector2, direction: float) -> void:
	var points := PackedVector2Array([
		at + Vector2(direction * 8, 0),
		at + Vector2(-direction * 5, -9),
		at + Vector2(-direction * 5, 9)
	])
	draw_colored_polygon(points, Color("71816c"))
