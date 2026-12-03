extends Control

var moonlit := false
var time := 0.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _process(delta: float) -> void:
	time += delta
	queue_redraw()


func _ellipse(center: Vector2, radii: Vector2, color: Color, angle: float = 0.0) -> void:
	var points := PackedVector2Array()
	for index in range(40):
		var theta := index * TAU / 40.0
		var point := Vector2(cos(theta) * radii.x, sin(theta) * radii.y).rotated(angle)
		points.append(center + point)
	draw_colored_polygon(points, color)


func _draw() -> void:
	var unit := minf(size.x / 320.0, size.y / 145.0)
	if unit <= 0.0:
		return
	draw_set_transform((size - Vector2(320, 145) * unit) * 0.5, 0.0, Vector2.ONE * unit)
	var breathing := sin(time * 2.2) * 1.2
	var ink := Color("51515b")
	var white := Color("f3f0e9")
	var ear := Color("aaa5b2") if moonlit else Color("aaa7a2")
	_ellipse(Vector2(156, 124), Vector2(82, 9), Color(0.28, 0.31, 0.34, 0.12))
	_ellipse(Vector2(88, 88), Vector2(18, 17), Color("faf7ef"))
	_ellipse(Vector2(139, 94 - breathing * 0.25), Vector2(66, 34 + breathing * 0.15), white, -0.04)
	_ellipse(Vector2(195, 66), Vector2(36, 33), Color("f7f3ed"))
	_ellipse(Vector2(174, 82), Vector2(15, 43), ear, -0.30)
	_ellipse(Vector2(175, 84), Vector2(8.5, 33), Color("c8b6c2") if moonlit else Color("d1bdb9"), -0.30)
	_ellipse(Vector2(154, 88), Vector2(12, 35), ear.darkened(0.06), -0.50)
	_ellipse(Vector2(218, 82), Vector2(20, 16), Color("faf6ef"))
	_ellipse(Vector2(118, 112), Vector2(29, 9), Color("e5e2df"), 0.08)
	_ellipse(Vector2(191, 110), Vector2(24, 8), Color("ebe7e3"), -0.08)
	draw_arc(Vector2(204, 66), 7.5, 0.12, PI - 0.12, 16, ink, 2.2, true)
	_ellipse(Vector2(228, 77), Vector2(3.8, 2.8), Color("c7979c"))
	draw_line(Vector2(228, 80), Vector2(225, 84), Color("9b8588"), 1.4, true)
	var grass := Color("8ea68d") if not moonlit else Color("86b3a4")
	for index in range(3):
		var base := Vector2(71 + index * 8, 123)
		draw_line(base, base + Vector2((index - 1) * 5, -12 - index * 2), grass, 2.2, true)
	var mote_color := Color("c9b1d7") if moonlit else Color("d9c990")
	for index in range(3):
		var mote := Vector2(68 + index * 86, 43 + sin(time * 1.3 + index * 1.7) * 5)
		draw_circle(mote, 2.2 + index * 0.4, mote_color)
	var lift := fmod(time * 8.0, 12.0)
	_sleep_mark(Vector2(247, 39 - lift), 1.0, Color("8792ac") if moonlit else Color("8f9b82"))
	_sleep_mark(Vector2(271, 22 - lift * 0.6), 0.68, Color("a6aec0") if moonlit else Color("a6ae97"))


func _sleep_mark(at: Vector2, mark_scale: float, color: Color) -> void:
	var top := at
	var right := at + Vector2(18, 0) * mark_scale
	var bottom_left := at + Vector2(0, 21) * mark_scale
	var bottom_right := at + Vector2(18, 21) * mark_scale
	draw_line(top, right, color, 2.6 * mark_scale, true)
	draw_line(right, bottom_left, color, 2.6 * mark_scale, true)
	draw_line(bottom_left, bottom_right, color, 2.6 * mark_scale, true)
