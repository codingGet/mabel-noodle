extends Node3D
## Noodle 离家出走: a papercraft story game.
## Noodle the Ragdoll slips out of the gate. Mabel walks the lane (WASD / arrows), opens her phone (Space) and the
## Customized Pet Tag shows where he is. He darts off twice; the third time she catches him for a hug.
## Every piece is a printed paper card (Codex-drawn cutouts in art/) that pops up on a hinge as Mabel comes near.

const PAPER := preload("res://paper.gdshader")
const PhoneMap := preload("res://phone_map.gd")
const LEAK := Color("93604e")

enum { INTRO, SEARCH, RUNNING, FOUND }

class Card extends RefCounted:
	var pivot: Node3D
	var hinge: Node3D
	var mi: MeshInstance3D
	var mat: ShaderMaterial
	var open := 0.0
	var vel := 0.0
	var target := 0.0
	var delay := 0.0
	var popup := true
	var solid := 0.0

## On-screen thumbstick for touch screens: a paper disc with a knob. It floats to wherever the thumb lands.
class Stick extends Control:
	var home := Vector2.ZERO      # where it rests when untouched
	var centre := Vector2.ZERO
	var knob := Vector2.ZERO      # -1..1
	var finger := -1
	const R := 70.0
	func _draw() -> void:
		var c := centre if finger >= 0 else home
		var a := 1.0 if finger >= 0 else 0.7
		draw_circle(c + Vector2(3, 5), R, Color(0.47, 0.27, 0.2, 0.18 * a))
		draw_circle(c, R, Color(0.984, 0.953, 0.89, 0.82 * a))
		draw_arc(c, R, 0, TAU, 48, Color("5a3d2c", a), 2.5, true)
		var k := c + knob * R * 0.62
		draw_circle(k + Vector2(2, 4), 30, Color(0.47, 0.27, 0.2, 0.25 * a))
		draw_circle(k, 30, Color("e8677e", a))
		draw_arc(k, 30, 0, TAU, 32, Color("5a3d2c", a), 2.5, true)

var touch := DisplayServer.is_touchscreen_available() or "--touch" in OS.get_cmdline_user_args()
var stick: Stick
var phone_btn: Button
var ui_root: Control
var cap_panel: PanelContainer
var rng := RandomNumberGenerator.new()
var tex := {}
var cards: Array[Card] = []
var world: Node3D
var cam: Camera3D
var cam_attr: CameraAttributesPractical
var cam_target := Vector3.ZERO

var mabel: Card
var noodle: Card
var mabel_pos := Vector3(-3.0, 0, 0.6)
var mabel_vel := Vector3.ZERO
var walked := 0.0
var state := INTRO
var state_t := 0.0
var spot := 0
var spots := [Vector3(29.5, 0, -10.5), Vector3(52.0, 0, 9.0), Vector3(60.0, 0, -13.0)]
var run_from := Vector3.ZERO
var run_to := Vector3.ZERO
var ping_t := -10.0
var phone_open := false
var hearts: Array[Card] = []
var auto := "--autoplay" in OS.get_cmdline_user_args()   # debug: walks Mabel to Noodle by itself (frame captures)

var ring: MeshInstance3D
var pin: Card
var arrow: MeshInstance3D
var ui: CanvasLayer
var caption: Label
var title: Label
var hint: Label
var phone: Control
var end_panel: PanelContainer
var hint_pill: PanelContainer

func lane_z(x: float) -> float:
	return 2.0 + sin(x * 0.08) * 3.0 + sin(x * 0.19 + 1.0) * 1.2

# ---- cards ---------------------------------------------------------------------------------------------------
func T(n: String) -> Texture2D:
	if not tex.has(n):
		tex[n] = load("res://art/%s.png" % n)
	return tex[n]

func paper_mat(t: Texture2D = null, tint := Color.WHITE) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = PAPER
	m.set_shader_parameter("use_tex", t != null)
	if t: m.set_shader_parameter("tex", t)
	m.set_shader_parameter("tint", tint)
	m.set_shader_parameter("leak", LEAK)
	return m

func card(n: String, h: float, pos: Vector3, yaw := 0.0, popup := true, solid := 0.0) -> Card:
	var c := Card.new()
	c.pivot = Node3D.new(); c.pivot.position = pos + Vector3(0, 0.01 + rng.randf() * 0.01, 0); c.pivot.rotation.y = yaw
	world.add_child(c.pivot)
	c.hinge = Node3D.new(); c.pivot.add_child(c.hinge)
	c.mi = MeshInstance3D.new(); c.hinge.add_child(c.mi)
	c.mat = paper_mat(T(n)); c.mi.material_override = c.mat
	set_art(c, n, h)
	c.popup = popup; c.solid = solid
	if popup:
		c.hinge.rotation.x = -PI / 2
	else:
		c.open = 1.0; c.target = 1.0
	cards.append(c)
	return c

func set_art(c: Card, n: String, h: float) -> void:
	var t := T(n)
	var q := QuadMesh.new()
	q.size = Vector2(h * float(t.get_width()) / t.get_height(), h)
	q.center_offset = Vector3(0, h / 2.0, 0)
	c.mi.mesh = q
	c.mat.set_shader_parameter("tex", t)

func cross(n: String, h: float, pos: Vector3) -> Card:   # upright round things: two printed planes slotted at 90 deg
	var c := card(n, h, pos, rng.randf_range(-0.3, 0.3), true, 0.9)
	var mi2 := MeshInstance3D.new(); mi2.mesh = c.mi.mesh; mi2.material_override = c.mat
	mi2.rotation.y = PI / 2; mi2.scale = Vector3(0.72, 1, 1); c.hinge.add_child(mi2)
	return c

# ---- the world -------------------------------------------------------------------------------------------------
func _ready() -> void:
	rng.seed = 11
	world = Node3D.new(); add_child(world)
	setup_env()
	build_ground()
	build_home()
	build_park()
	build_fill()
	mabel = card("mabel_worried", 4.4, mabel_pos, 0.0, false)
	noodle = card("noodle_walk", 2.3, Vector3(-1.2, 0, -1.0), 0.0, false)
	pin = card("pin", 2.2, Vector3.ZERO, 0.0, false); pin.pivot.visible = false
	pin.mat.set_shader_parameter("emission", 0.25)
	ring = MeshInstance3D.new()
	var tm := TorusMesh.new(); tm.inner_radius = 0.9; tm.outer_radius = 1.15; ring.mesh = tm
	var rm := StandardMaterial3D.new(); rm.albedo_color = Color("e8677e"); rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; rm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	ring.material_override = rm; ring.visible = false; world.add_child(ring)
	arrow = MeshInstance3D.new()
	var pm := PrismMesh.new(); pm.size = Vector3(0.9, 1.3, 0.06); arrow.mesh = pm
	arrow.material_override = paper_mat(null, Color("e8677e")); arrow.visible = false; world.add_child(arrow)
	build_life()
	build_ui()
	get_viewport().size_changed.connect(fit_screen); fit_screen()
	set_caption("糟糕，Noodle 离家出走了！", "Mabel 刚开门取快递，布偶猫 Noodle 就“嗖”地溜了出去……")
	cam_target = noodle.pivot.position

const WEB_SUN := 0.68
const WEB_FILL := 0.3
const WEB_AMB := 0.12
const WEB_EXP := 0.56

func setup_env() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR; env.background_color = Color("dfe0c8")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; env.ambient_light_color = Color("f2dcc6"); env.ambient_light_energy = 0.22
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC; env.tonemap_exposure = 0.7
	env.adjustment_enabled = true; env.adjustment_saturation = 1.05; env.adjustment_contrast = 1.03
	env.ssao_enabled = true; env.ssao_radius = 0.8; env.ssao_intensity = 1.2
	env.fog_enabled = true; env.fog_light_color = Color("e4dcbd"); env.fog_density = 0.004
	var we := WorldEnvironment.new(); we.environment = env; add_child(we)
	var sun := DirectionalLight3D.new()
	sun.light_color = Color("ffdcb2"); sun.light_energy = 1.2
	sun.rotation_degrees = Vector3(-48, -52, 0)
	sun.shadow_enabled = true; sun.light_angular_distance = 2.5; sun.shadow_blur = 1.4
	sun.directional_shadow_max_distance = 70.0; sun.shadow_bias = 0.03
	add_child(sun)
	var fill := DirectionalLight3D.new(); fill.light_color = Color("f2dcc2"); fill.light_energy = 0.45; fill.rotation_degrees = Vector3(-30, 20, 0)
	add_child(fill)
	if RenderingServer.get_current_rendering_method() == "gl_compatibility":   # the web build: no SSAO, different light falloff
		sun.light_energy = WEB_SUN; fill.light_energy = WEB_FILL; env.ambient_light_energy = WEB_AMB; env.tonemap_exposure = WEB_EXP
	cam = Camera3D.new(); cam.fov = 30.0; cam.near = 1.0; cam.far = 300.0; add_child(cam)
	cam_attr = CameraAttributesPractical.new()
	cam_attr.dof_blur_far_enabled = true; cam_attr.dof_blur_near_enabled = true; cam_attr.dof_blur_amount = 0.09
	cam.attributes = cam_attr

func build_ground() -> void:
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new(); pm.size = Vector2(130, 70); mi.mesh = pm
	mi.position = Vector3(5, 0, -5)
	var m := paper_mat(load("res://ground.png")); m.set_shader_parameter("fibre", 0.035)
	mi.material_override = m; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(mi)
	var under := MeshInstance3D.new(); var up := PlaneMesh.new(); up.size = Vector2(600, 600); under.mesh = up; under.position.y = -0.02
	under.material_override = paper_mat(null, Color("dfe0c8")); world.add_child(under)

func box(size: Vector3, pos: Vector3, col: Color, parent: Node3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = size; mi.mesh = b
	mi.position = pos; mi.material_override = paper_mat(null, col); parent.add_child(mi); return mi

func build_home() -> void:
	# the cottage: a folded paper box with a coral roof, a teal door, lit windows; it pops up like the rest
	var c := Card.new()
	c.pivot = Node3D.new(); c.pivot.position = Vector3(-7, 0.02, -8); world.add_child(c.pivot)
	c.hinge = Node3D.new(); c.pivot.add_child(c.hinge)
	box(Vector3(6.4, 4.0, 4.2), Vector3(0, 2.0, 0), Color("f4dcc4"), c.hinge)
	var roof := MeshInstance3D.new(); var pr := PrismMesh.new(); pr.size = Vector3(4.8, 2.6, 7.0); roof.mesh = pr
	roof.rotation.y = PI / 2; roof.position = Vector3(0, 5.3, 0); roof.material_override = paper_mat(null, Color("d9735a")); c.hinge.add_child(roof)
	box(Vector3(1.3, 2.4, 0.1), Vector3(0, 1.2, 2.12), Color("4f8f8a"), c.hinge)
	for s in [-1, 1]:
		var w := box(Vector3(1.2, 1.3, 0.1), Vector3(s * 2.1, 2.3, 2.12), Color("ffd98a"), c.hinge)
		w.material_override.set_shader_parameter("emission", 0.3)
		box(Vector3(1.5, 0.25, 0.3), Vector3(s * 2.1, 1.55, 2.2), Color("f2a9b4"), c.hinge)
	c.hinge.rotation.x = -PI / 2; c.solid = 3.6
	cards.append(c)
	card("fence", 1.7, Vector3(-13, 0, -3.5), 0.3); card("fence", 1.7, Vector3(-1.5, 0, -4.2), -0.2)
	card("mailbox", 2.4, Vector3(-10.5, 0, -1.2), 0.2, true, 0.4)
	card("pot", 1.6, Vector3(-9.6, 0, -5.4)); card("pot", 1.5, Vector3(-4.2, 0, -5.6))
	card("tulips_pink", 1.7, Vector3(-12.5, 0, -6.2)); card("bush_yellow", 2.2, Vector3(-1.0, 0, -7.0))
	cross("tree_bloom", 8.5, Vector3(-15, 0, -12)); cross("tree_green", 8.0, Vector3(1, 0, -13))

func build_park() -> void:
	card("sign", 2.5, Vector3(20, 0, lane_z(20) - 2.6), 0.2, true, 0.4)
	card("lamp", 4.0, Vector3(12, 0, lane_z(12) - 2.4), 0.0, true, 0.3)
	card("lamp", 4.0, Vector3(34, 0, lane_z(34) - 2.4), 0.0, true, 0.3)
	card("bench", 1.9, Vector3(44, 0, -1.0), -0.2, true, 1.0)
	card("bench", 1.9, Vector3(55, 0, 5.0), 0.25, true, 1.0)
	# hiding places: a bush and flowers in front of each spot, so Noodle is half hidden
	for i in spots.size():
		var p: Vector3 = spots[i]
		card("bush_pink" if i % 2 == 0 else "bush_yellow", 2.4, p + Vector3(-0.6, 0, 1.4), 0.1, true, 1.0)
		card("tulips_yellow" if i % 2 == 0 else "tulips_pink", 1.7, p + Vector3(1.6, 0, 1.0), -0.1)
		cross("tree_bloom" if i != 1 else "tree_green", 8.0 + i, p + Vector3(0.5, 0, -3.5))

func free_at(p: Vector3) -> bool:
	if absf(p.z - lane_z(p.x)) < 2.6: return false
	if Vector2((p.x - 38) / 7.5, (p.z + 5) / 4.6).length() < 1.0: return false
	if Vector2(p.x + 7, p.z + 8).length() < 6.0: return false
	if p.distance_to(mabel_pos) < 3.0: return false
	for s in spots:
		if p.distance_to(s) < 3.2: return false
	for c in cards:
		if c.pivot.position.distance_to(p) < 2.2: return false
	return true

func build_fill() -> void:
	var kinds := ["bush_pink", "bush_yellow", "tulips_pink", "tulips_yellow", "stone", "pot", "tulips_pink", "bush_pink"]
	var hs := {"bush_pink": 2.2, "bush_yellow": 2.1, "tulips_pink": 1.7, "tulips_yellow": 1.6, "stone": 1.0, "pot": 1.5}
	for i in 900:
		var p := Vector3(rng.randf_range(-55, 66), 0, rng.randf_range(-36, 26))
		if not free_at(p): continue
		if p.z < lane_z(p.x) - 9.0 and rng.randf() < 0.4:
			cross("tree_bloom" if rng.randf() < 0.5 else "tree_green", rng.randf_range(7, 9.5), p)
		else:
			var k: String = kinds[rng.randi() % kinds.size()]
			card(k, hs[k] * rng.randf_range(0.85, 1.15), p, rng.randf_range(-0.25, 0.25), true, 0.6 if k.begins_with("bush") else 0.0)
	# the pond's reeds of fence: a few stones round it
	for a in [0.6, 1.9, 3.4, 4.6]:
		card("stone", 0.9, Vector3(38 + cos(a) * 7.0, 0, -5 + sin(a) * 4.2), 0.0)

func build_life() -> void:
	# blossom petals drifting over wherever the camera looks
	var petals := CPUParticles3D.new()
	petals.amount = 70; petals.lifetime = 9.0; petals.preprocess = 9.0
	petals.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX; petals.emission_box_extents = Vector3(26, 1, 18)
	petals.direction = Vector3(0.6, -1, 0.2); petals.spread = 25; petals.initial_velocity_min = 0.6; petals.initial_velocity_max = 1.2
	petals.gravity = Vector3(0.25, -0.35, 0.05); petals.angular_velocity_min = -90; petals.angular_velocity_max = 90
	petals.scale_amount_min = 0.7; petals.scale_amount_max = 1.2
	var q := QuadMesh.new(); q.size = Vector2(0.28, 0.2); petals.mesh = q
	var pm := StandardMaterial3D.new(); pm.albedo_color = Color("f2a9b4"); pm.cull_mode = BaseMaterial3D.CULL_DISABLED; pm.roughness = 1.0
	petals.material_override = pm; petals.color_ramp = null
	petals.name = "Petals"; petals.position = Vector3(0, 10, 0); add_child(petals)

# ---- UI -------------------------------------------------------------------------------------------------------
func paper_box(bg := Color("fbf3e3")) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new(); sb.bg_color = bg; sb.set_corner_radius_all(8)
	sb.border_color = Color("5a3d2c"); sb.set_border_width_all(2)
	sb.shadow_color = Color(0.47, 0.27, 0.2, 0.22); sb.shadow_size = 10; sb.shadow_offset = Vector2(4, 6)
	sb.content_margin_left = 22; sb.content_margin_right = 22; sb.content_margin_top = 16; sb.content_margin_bottom = 16
	return sb

func build_ui() -> void:
	ui = CanvasLayer.new(); add_child(ui)
	var theme := Theme.new()
	var f: Font = load("res://fonts/zcool_kuaile_subset.ttf")
	theme.default_font = f; theme.default_font_size = 20
	var root := Control.new(); root.set_anchors_preset(Control.PRESET_FULL_RECT); root.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.theme = theme; ui.add_child(root)
	var cap := PanelContainer.new(); cap.add_theme_stylebox_override("panel", paper_box()); cap.position = Vector2(28, 24); cap.custom_minimum_size = Vector2(500, 0)
	root.add_child(cap); cap_panel = cap
	var v := VBoxContainer.new(); cap.add_child(v)
	title = Label.new(); title.add_theme_font_size_override("font_size", 30); title.add_theme_color_override("font_color", Color("e8677e")); v.add_child(title)
	caption = Label.new(); caption.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; caption.custom_minimum_size = Vector2(456, 0)
	caption.add_theme_color_override("font_color", Color("3b2a22")); v.add_child(caption)
	var pill := PanelContainer.new(); var psb := paper_box(); psb.set_corner_radius_all(22); psb.content_margin_top = 8; psb.content_margin_bottom = 8
	pill.add_theme_stylebox_override("panel", psb); pill.set_anchors_preset(Control.PRESET_CENTER_BOTTOM); pill.grow_horizontal = Control.GROW_DIRECTION_BOTH; pill.grow_vertical = Control.GROW_DIRECTION_BEGIN
	pill.position.y -= 110 if touch else 24; root.add_child(pill)   # phones: clear of the hosting badge pinned bottom-right
	hint = Label.new(); hint.add_theme_font_size_override("font_size", 17); hint.add_theme_color_override("font_color", Color("3b2a22")); pill.add_child(hint)
	hint.text = "Noodle 溜出门了……"
	hint_pill = pill
	phone = PhoneMap.new(); phone.lane_z = lane_z
	phone.set_anchors_preset(Control.PRESET_CENTER_RIGHT); phone.custom_minimum_size = Vector2(320, 560); phone.size = Vector2(320, 560)
	phone.position = Vector2(-360, -280); phone.visible = false; root.add_child(phone)
	end_panel = PanelContainer.new(); end_panel.add_theme_stylebox_override("panel", paper_box())
	end_panel.set_anchors_preset(Control.PRESET_CENTER); end_panel.position = Vector2(230, -300); end_panel.custom_minimum_size = Vector2(540, 0)
	end_panel.visible = false; root.add_child(end_panel)
	var ev := VBoxContainer.new(); ev.add_theme_constant_override("separation", 12); end_panel.add_child(ev)
	var et := Label.new(); et.text = "找到你啦，Noodle！"; et.add_theme_font_size_override("font_size", 38); et.add_theme_color_override("font_color", Color("e8677e")); et.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; ev.add_child(et)
	var eb := Label.new(); eb.text = "有了定制宠物牌，打开手机就知道小猫在哪里。\nNoodle 再也不会走丢啦。"; eb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; eb.add_theme_color_override("font_color", Color("3b2a22")); ev.add_child(eb)
	var es := Label.new(); es.text = "Customized Pet Tag · petbe.shop"; es.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; es.add_theme_font_size_override("font_size", 16); es.add_theme_color_override("font_color", Color("8a6a58")); ev.add_child(es)
	var again := Button.new(); again.text = "再玩一次"
	for st in ["normal", "hover", "pressed", "focus"]:
		var bs := StyleBoxFlat.new(); bs.bg_color = Color("f07f93") if st == "hover" else Color("e8677e")
		bs.set_corner_radius_all(18); bs.content_margin_top = 8; bs.content_margin_bottom = 8
		again.add_theme_stylebox_override(st, bs)
	again.add_theme_color_override("font_color", Color("fbf3e3")); again.add_theme_color_override("font_hover_color", Color("fff8ee")); again.add_theme_font_size_override("font_size", 20); again.pressed.connect(func(): get_tree().reload_current_scene()); ev.add_child(again)
	ui_root = root
	if touch:
		stick = Stick.new(); stick.set_anchors_preset(Control.PRESET_FULL_RECT); stick.mouse_filter = Control.MOUSE_FILTER_IGNORE
		stick.visible = false; root.add_child(stick)
		phone_btn = Button.new(); phone_btn.text = "手机"; phone_btn.custom_minimum_size = Vector2(116, 116); phone_btn.size = Vector2(116, 116)
		for st in ["normal", "hover", "pressed", "focus"]:
			var bs := StyleBoxFlat.new(); bs.bg_color = Color("c9536a") if st == "pressed" else Color("e8677e")
			bs.set_corner_radius_all(58); bs.border_color = Color("5a3d2c"); bs.set_border_width_all(3)
			bs.shadow_color = Color(0.47, 0.27, 0.2, 0.3); bs.shadow_size = 6; bs.shadow_offset = Vector2(2, 5)
			phone_btn.add_theme_stylebox_override(st, bs)
		phone_btn.add_theme_color_override("font_color", Color("fbf3e3")); phone_btn.add_theme_color_override("font_pressed_color", Color("fbf3e3"))
		phone_btn.add_theme_color_override("font_hover_color", Color("fbf3e3")); phone_btn.add_theme_color_override("font_focus_color", Color("fbf3e3"))
		phone_btn.add_theme_font_size_override("font_size", 28); phone_btn.focus_mode = Control.FOCUS_NONE
		phone_btn.visible = false; phone_btn.pressed.connect(_on_phone_btn)
		root.add_child(phone_btn)
	root.resized.connect(layout_ui)

## Phones: a smaller design size so text stays readable, and a portrait layout when the phone is held upright.
func fit_screen() -> void:
	var win := get_window()
	var s := Vector2(win.size)
	var portrait := s.y > s.x
	if touch:
		win.content_scale_size = Vector2i(620, 900) if portrait else Vector2i(1100, 620)
	else:
		win.content_scale_size = Vector2i(620, 900) if portrait else Vector2i(1600, 900)
	# keep the lane wide enough in an upright frame: lock the horizontal angle instead of the vertical one
	cam.keep_aspect = Camera3D.KEEP_WIDTH if portrait else Camera3D.KEEP_HEIGHT
	cam.fov = 36.0 if portrait else 30.0

func layout_ui() -> void:
	var sz := ui_root.size
	var narrow := sz.x < 900
	cap_panel.position = Vector2(20, 116) if narrow else Vector2(28, 24)   # below the web page's "back to the book" link
	phone.position = Vector2(sz.x - 340, sz.y * 0.5 - 300) if narrow else Vector2(sz.x - 360, sz.y * 0.5 - 280)
	var ew := minf(540.0, sz.x - 80.0)
	end_panel.custom_minimum_size = Vector2(ew, 0)
	end_panel.position = Vector2((sz.x - ew - 44) * 0.5, sz.y * 0.5 - 330) if narrow else Vector2(sz.x * 0.5 + 230, sz.y * 0.5 - 300)
	if touch:
		stick.home = Vector2(110, sz.y - 190)
		phone_btn.position = Vector2(sz.x - 156, sz.y - 248)
		stick.queue_redraw()

func _on_phone_btn() -> void:
	if state == SEARCH or state == RUNNING: toggle_phone()

func ctl(keys: String, touch_text: String) -> String:
	return touch_text if touch else keys

func _input(e: InputEvent) -> void:
	if not touch or stick == null: return
	var playing := state == SEARCH or state == RUNNING
	if e is InputEventScreenTouch:
		if e.pressed and stick.finger < 0 and playing and e.position.x < ui_root.size.x * 0.6 and e.position.y > ui_root.size.y * 0.35:
			stick.finger = e.index; stick.centre = e.position; stick.knob = Vector2.ZERO; stick.queue_redraw()
		elif not e.pressed and e.index == stick.finger:
			stick.finger = -1; stick.knob = Vector2.ZERO; stick.queue_redraw()
	elif e is InputEventScreenDrag and e.index == stick.finger:
		stick.knob = ((e.position - stick.centre) / Stick.R).limit_length(1.0); stick.queue_redraw()
		if phone_open and stick.knob.length() > 0.4: toggle_phone()   # pushing the stick puts the phone away

func set_caption(t: String, s: String) -> void:
	title.text = t; caption.text = s

# ---- the game loop ---------------------------------------------------------------------------------------------
func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo and e.keycode == KEY_SPACE and state != INTRO and state != FOUND:
		toggle_phone()

func toggle_phone() -> void:
	phone_open = not phone_open
	phone.visible = phone_open
	set_art(mabel, "mabel_phone" if phone_open else "mabel_stand", 4.4)
	if phone_open:
		ping_t = state_time()
		set_caption("Pet Tag 正在定位…", "手机地图上的小粉点就是 Noodle！宠物牌把它的位置告诉了 Mabel。" + ctl("按 空格 收起手机，跟着地上的粉色箭头走。", "推一下摇杆就会收起手机，跟着地上的粉色箭头走。"))

var clock := 0.0
func state_time() -> float: return clock

func _physics_process(dt: float) -> void:
	clock += dt; state_t += dt
	match state:
		INTRO: intro(dt)
		SEARCH: search(dt)
		RUNNING: running(dt)
		FOUND: found(dt)
	update_cards(dt)
	update_ping()
	update_camera(dt)
	if touch:
		var playing := state == SEARCH or state == RUNNING
		stick.visible = playing; phone_btn.visible = playing
		phone_btn.text = "收起" if phone_open else "手机"
	phone.mabel = Vector2(mabel_pos.x, mabel_pos.z); phone.noodle = Vector2(noodle.pivot.position.x, noodle.pivot.position.z)

func bob(c: Card, amount: float) -> void:
	c.hinge.position.y = absf(sin(walked * 2.6)) * amount
	c.hinge.rotation.z = sin(walked * 2.6) * 0.06 * (1.0 if amount > 0.0 else 0.0)

func intro(dt: float) -> void:
	# Noodle trots off down the lane, the camera after him; then he is gone and the game hands over to Mabel
	var p := noodle.pivot.position
	if state_t > 1.2 and state_t < 6.0:
		p.x += 5.2 * dt; p.z = lerpf(p.z, lane_z(p.x) - 0.4, dt * 2.0); walked += 5.2 * dt * 0.5
		noodle.pivot.position = p; bob(noodle, 0.18)
		cam_target = p
	if state_t > 6.0 and state_t < 6.1:
		noodle.pivot.position = spots[0]; set_art(noodle, "noodle_sit_tag", 2.5); noodle.hinge.position.y = 0
		set_caption("Noodle 不见了！", "别担心——Noodle 的项圈上挂着照着它模样定制的宠物牌。" + ctl("按 空格 打开手机看看它在哪里。WASD / 方向键 走动。", "点右下角的手机按钮看看它在哪里，按住屏幕左下方拖动就能走。"))
		set_art(mabel, "mabel_stand", 4.4)
	if state_t > 6.6:
		state = SEARCH; state_t = 0.0

func move_mabel(dt: float) -> void:
	var dir := Vector3.ZERO
	if not phone_open:
		if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT): dir.x -= 1
		if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT): dir.x += 1
		if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP): dir.z -= 1
		if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN): dir.z += 1
		if stick and stick.knob.length() > 0.15: dir += Vector3(stick.knob.x, 0, stick.knob.y)
		if auto and state_t > 2.6:
			dir = noodle.pivot.position - mabel_pos; dir.y = 0
			var off := Vector2((mabel_pos.x - 38) / 7.5, (mabel_pos.z + 5) / 4.6)
			if off.length() < 1.6: dir = dir.normalized() + Vector3(off.x, 0, off.y).normalized() * 1.4
	mabel_vel = mabel_vel.lerp(dir.normalized() * 8.0, minf(1.0, dt * 9.0))
	var step := mabel_vel * dt
	var np := mabel_pos
	for cand in [mabel_pos + step, mabel_pos + Vector3(step.x, 0, 0), mabel_pos + Vector3(0, 0, step.z)]:
		if walkable(cand): np = cand; break
	walked += (np - mabel_pos).length() * 0.5
	mabel_pos = np; mabel.pivot.position = np
	bob(mabel, 0.22 if mabel_vel.length() > 0.5 else 0.0)
	cam_target = mabel_pos

func walkable(p: Vector3) -> bool:
	if p.x < -54 or p.x > 66 or p.z < -34 or p.z > 25: return false
	if Vector2((p.x - 38) / 6.4, (p.z + 5) / 3.8).length() < 1.0: return false      # the pond
	for c in cards:
		if not auto and c.solid > 0.0 and c != mabel and c != noodle and Vector2(p.x - c.pivot.position.x, p.z - c.pivot.position.z).length() < c.solid:
			return false
	return true

func search(dt: float) -> void:
	if auto and spot == 0 and ((state_t > 0.4 and state_t < 0.45) or (state_t > 2.4 and state_t < 2.45)): toggle_phone()
	move_mabel(dt)
	hint.text = ctl("空格：打开 / 收起手机    WASD / 方向键：走动", "左下拖动：走    右下按钮：手机")
	if mabel_pos.distance_to(noodle.pivot.position) < 3.6:
		if phone_open: toggle_phone()
		if spot < spots.size() - 1:
			run_from = noodle.pivot.position; spot += 1; run_to = spots[spot]
			set_art(noodle, "noodle_walk_tag", 2.3); noodle.mat.set_shader_parameter("tex", T("noodle_walk_tag"))
			state = RUNNING; state_t = 0.0
			set_caption("喵！又跑啦！", "Noodle 吓了一跳，一溜烟钻进了别的花丛。再打开手机看看宠物牌的定位吧！")
		else:
			state = FOUND; state_t = 0.0
			phone.visible = false
			set_art(mabel, "mabel_hug", 4.5)
			set_art(noodle, "noodle_sit_tag", 2.5)
			noodle.pivot.position = mabel_pos + Vector3(0.2, 0, 0.9)
			for i in 3:
				var h := card("heart", 1.1 + i * 0.2, mabel_pos + Vector3(-1.6 + i * 1.6, 4.6 + i * 0.5, 0.2), 0.0, false)
				hearts.append(h)
			set_caption("找到你啦！", "Mabel 一把抱住 Noodle。有了定制宠物牌，小猫再也不会走丢了。")

func running(dt: float) -> void:
	move_mabel(dt)
	var u := minf(1.0, state_t / 1.8)
	var p := run_from.lerp(run_to, u)
	p.y = 0
	noodle.pivot.position = p
	noodle.hinge.position.y = absf(sin(u * PI * 5.0)) * 0.5
	var mi_flip := run_to.x < run_from.x
	noodle.mi.scale.x = -1.0 if mi_flip else 1.0
	if u >= 1.0:
		noodle.mi.scale.x = 1.0; noodle.hinge.position.y = 0
		set_art(noodle, "noodle_sit_tag", 2.5)
		state = SEARCH; state_t = 0.0

func found(dt: float) -> void:
	for i in hearts.size():
		hearts[i].hinge.position.y = sin(clock * 1.6 + i) * 0.25
	hint_pill.visible = false
	if state_t > 2.2: end_panel.visible = true

func update_cards(dt: float) -> void:
	for c in cards:
		if c.popup and c.target < 0.5:
			var d := Vector2(c.pivot.position.x - mabel_pos.x, c.pivot.position.z - mabel_pos.z).length()
			if state == INTRO: d = Vector2(c.pivot.position.x - cam_target.x, c.pivot.position.z - cam_target.z).length()
			if d < 26.0:
				c.target = 1.0; c.delay = d * 0.025 + rng.randf() * 0.08
		if c.delay > 0.0:
			c.delay -= dt; continue
		if absf(c.target - c.open) > 0.0005 or absf(c.vel) > 0.0005:
			# the paper spring: a fast rise with ~10 % overshoot and a short quiver, still in about a second
			c.vel += (190.0 * (c.target - c.open) - 17.0 * c.vel) * dt
			c.open += c.vel * dt
			c.hinge.rotation.x = -PI / 2 * (1.0 - c.open)

func update_ping() -> void:
	var age := clock - ping_t
	var on := (phone_open or age < 8.0) and state != FOUND and state != INTRO
	ring.visible = on; pin.pivot.visible = on; arrow.visible = on and mabel_pos.distance_to(noodle.pivot.position) > 6.0
	if not on: return
	var np := noodle.pivot.position
	var pulse := fmod(clock, 1.3) / 1.3
	ring.position = np + Vector3(0, 0.05, 0); ring.scale = Vector3.ONE * (0.6 + pulse * 2.2)
	(ring.material_override as StandardMaterial3D).albedo_color.a = 1.0 - pulse
	pin.pivot.position = np + Vector3(0, 3.0 + sin(clock * 2.0) * 0.25, 0)
	var to := np - mabel_pos; to.y = 0
	arrow.position = mabel_pos + to.normalized() * 2.6 + Vector3(0, 0.06, 0)
	arrow.rotation = Vector3(-PI / 2, atan2(to.x, to.z) + PI, 0)

func update_camera(dt: float) -> void:
	var focus := cam_target + Vector3(0, 1.6, 0)
	var want := focus + Vector3(0, 19.0, 19.5)
	if state == FOUND: want = focus + Vector3(0, 13.0, 13.5)
	cam.position = cam.position.lerp(want, minf(1.0, dt * 3.0)) if clock > 0.1 else want
	cam.look_at(cam.position + (focus - want).normalized(), Vector3.UP)
	var dist := cam.position.distance_to(focus)
	cam_attr.dof_blur_far_distance = dist + 7.0; cam_attr.dof_blur_far_transition = 14.0
	cam_attr.dof_blur_near_distance = dist - 7.0; cam_attr.dof_blur_near_transition = 6.0
	var petals := get_node_or_null("Petals")
	if petals: petals.position = cam_target + Vector3(0, 10, 0)
