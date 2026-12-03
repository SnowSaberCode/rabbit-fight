extends Node3D

var phase := 0.0
var origin := Vector3.ZERO
var radius := 0.35
var mote: MeshInstance3D


func _ready() -> void:
	origin = position
	mote = Visuals.sphere(self, 0.038, Vector3.ZERO, Color("d8dcaa"))
	mote.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mote.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _process(delta: float) -> void:
	phase += delta
	position = origin + Vector3(sin(phase * 0.65) * radius, sin(phase * 1.3) * 0.16, cos(phase * 0.8) * 0.10)
	mote.scale = Vector3.ONE * (0.72 + sin(phase * 2.2) * 0.22)
