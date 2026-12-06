extends Node3D

var phase := 0.0
var origin := Vector3.ZERO
var mote: MeshInstance3D


func _ready() -> void:
	origin = position
	mote = Visuals.sphere(self, 0.035, Vector3.ZERO, Color("eef7f2"))
	mote.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mote.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _process(delta: float) -> void:
	phase += delta
	position = origin + Vector3(sin(phase * 0.7) * 0.35, -fmod(phase * 0.22, 4.0), cos(phase * 0.5) * 0.12)
	mote.scale = Vector3.ONE * (0.75 + sin(phase * 1.8) * 0.18)
