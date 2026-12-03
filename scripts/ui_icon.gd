class_name MeadowUIIcon
extends Control

var kind := "leaf":
	set(value):
		kind = value
		queue_redraw()
var filled := true:
	set(value):
		filled = value
		queue_redraw()
var tint := Color("879b79"):
	set(value):
		tint = value
		queue_redraw()


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _draw() -> void:
	var unit := minf(size.x, size.y)
	if unit <= 0.0:
		return
	draw_set_transform((size - Vector2.ONE * unit) * 0.5, 0.0, Vector2.ONE * (unit / 32.0))
	var color := tint if filled else Color(tint, 0.20)
	match kind:
		"heart":
			draw_circle(Vector2(10.5, 11), 7.5, color)
			draw_circle(Vector2(21.5, 11), 7.5, color)
			draw_colored_polygon(PackedVector2Array([Vector2(3.3, 12.5), Vector2(28.7, 12.5), Vector2(16, 29)]), color)
		"clover":
			draw_circle(Vector2(10.5, 11), 7.2, color)
			draw_circle(Vector2(21.5, 11), 7.2, color)
			draw_circle(Vector2(16, 20.5), 7.2, color)
			draw_line(Vector2(16, 23), Vector2(13, 30), Color(tint, 0.75 if filled else 0.2), 2.2, true)
		"nursery":
			draw_colored_polygon(PackedVector2Array([Vector2(7, 20), Vector2(25, 20), Vector2(22, 29), Vector2(10, 29)]), Color("b6a58b") if filled else Color("b6a58b", 0.2))
			draw_line(Vector2(16, 21), Vector2(16, 8), color, 2.2, true)
			draw_circle(Vector2(11.5, 10.5), 5.2, color)
			draw_circle(Vector2(20.5, 10.5), 5.2, color)
		_:
			draw_colored_polygon(PackedVector2Array([Vector2(5, 24), Vector2(5, 15), Vector2(11, 6), Vector2(25, 3), Vector2(27, 15), Vector2(22, 24), Vector2(12, 27)]), color)
			draw_line(Vector2(7, 25), Vector2(24, 7), Color(tint, 0.65 if filled else 0.22), 1.6, true)
