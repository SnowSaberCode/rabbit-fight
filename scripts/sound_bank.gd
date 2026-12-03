class_name SoundBank
extends Node

var streams: Dictionary = {}
var music: AudioStreamPlayer
var enabled := true
var current_music := ""


func _ready() -> void:
	for sound_name in ["jump", "kick", "hit", "eat", "poop", "grow", "collect", "hurt", "checkpoint", "goal"]:
		var path := "res://assets/audio/%s.wav" % sound_name
		if ResourceLoader.exists(path):
			streams[sound_name] = load(path)
	if DisplayServer.get_name() == "headless":
		return
	music = AudioStreamPlayer.new()
	music.volume_db = -20.0
	add_child(music)
	music.finished.connect(music.play)
	set_music("meadow")


func set_music(sound_name: String) -> void:
	if current_music == sound_name:
		return
	current_music = sound_name
	if not is_instance_valid(music):
		return
	var path := "res://assets/audio/%s.wav" % sound_name
	if not ResourceLoader.exists(path):
		music.stop()
		music.stream = null
		return
	music.stream = load(path)
	music.play()
	music.stream_paused = not enabled


func set_enabled(value: bool) -> void:
	enabled = value
	if is_instance_valid(music):
		music.stream_paused = not enabled
	if not enabled:
		for child in get_children():
			if child is AudioStreamPlayer and child != music:
				child.stop()


func play_sfx(sound_name: String, volume: float = -8.0, pitch: float = 1.0) -> void:
	if not enabled or not streams.has(sound_name):
		return
	var player := AudioStreamPlayer.new()
	player.stream = streams[sound_name]
	player.volume_db = volume
	player.pitch_scale = pitch
	add_child(player)
	player.finished.connect(player.queue_free)
	player.play()


func _exit_tree() -> void:
	if is_instance_valid(music):
		music.stop()
		music.stream = null
	streams.clear()
