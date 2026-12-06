extends Control
## The phone in Mabel's hands: a little street map with her own dot and the pink pin the pet tag reports.

var mabel := Vector2.ZERO
var noodle := Vector2.ZERO
var lane_z: Callable
var pond := Vector2(38, -5)
var t := 0.0

const FRAME := Color("4a3a44")
const SCREEN := Color("eef1dc")
const PARK := Color("c6d6a8")
const ROAD := Color("fbf6ea")
const PINK := Color("e8677e")
const TEAL := Color("4f8f8a")
const INK := Color("3b2a22")

func _process(dt: float) -> void:
	t += dt
	queue_redraw()

func _draw() -> void:
	var r := Rect2(Vector2.ZERO, size)
	draw_style(r, FRAME, 34.0)
	var scr := Rect2(Vector2(16, 54), size - Vector2(32, 110))
	draw_style(scr, SCREEN, 10.0)
	# the map: centred between Mabel and the pin, zoomed so both fit
	var mid := (mabel + noodle) * 0.5
	var span := maxf(absf(mabel.x - noodle.x) / scr.size.x, absf(mabel.y - noodle.y) / scr.size.y)
	var k: float = clampf(0.62 / maxf(span, 0.001), 3.0, 14.0)
	var to_px := func(p: Vector2) -> Vector2: return scr.get_center() + (p - mid) * k
	# park patches and the pond
	for pr in [Rect2(24, -20, 40, 12), Rect2(44, 2, 22, 14), Rect2(-16, -16, 22, 15)]:
		var a: Vector2 = to_px.call(pr.position); var b: Vector2 = to_px.call(pr.end)
		var q := Rect2(a, b - a).intersection(scr)
		if q.has_area(): draw_rect(q, PARK)
	var pc: Vector2 = to_px.call(pond)
	draw_set_transform(pc, 0.0, Vector2(1.0, 0.57))
	if scr.grow(-6).has_point(pc): draw_circle(Vector2.ZERO, 6.0 * k, Color("93c2c0"))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# the lane
	var pts := PackedVector2Array()
	for i in range(0, 131, 2):
		var x := -60.0 + i
		var p: Vector2 = to_px.call(Vector2(x, lane_z.call(x)))
		pts.append(Vector2(clampf(p.x, scr.position.x, scr.end.x), clampf(p.y, scr.position.y, scr.end.y)))
	draw_polyline(pts, ROAD, maxf(6.0, 2.6 * k), true)
	# the dashed route from Mabel to Noodle
	var m: Vector2 = to_px.call(mabel); var n: Vector2 = to_px.call(noodle)
	draw_dashed_line(m, n, PINK, 4.0, 10.0, true)
	# Mabel's dot
	draw_circle(m, 10.0, Color.WHITE); draw_circle(m, 7.0, TEAL)
	# the pin, with a pulsing ring: the tag answering
	var pulse := fmod(t, 1.4) / 1.4
	draw_arc(n, 8.0 + pulse * 30.0, 0.0, TAU, 40, Color(PINK, 1.0 - pulse), 3.0, true)
	draw_circle(n + Vector2(0, -22), 15.0, PINK)
	draw_colored_polygon(PackedVector2Array([n + Vector2(-13, -15), n + Vector2(13, -15), n]), PINK)
	draw_circle(n + Vector2(0, -22), 9.0, Color("fbf3e3"))
	draw_circle(n + Vector2(0, -21), 5.5, Color("9593a6"))
	# header and footer text
	var font := get_theme_default_font()
	draw_string(font, Vector2(0, 38), "Pet Tag 定位", HORIZONTAL_ALIGNMENT_CENTER, size.x, 20, Color("fbf3e3"))
	var dist := mabel.distance_to(noodle)
	draw_string(font, Vector2(0, size.y - 22), "Noodle · 距离 %d 米" % int(round(dist * 2.0)), HORIZONTAL_ALIGNMENT_CENTER, size.x, 20, Color("fbf3e3"))

func draw_style(r: Rect2, c: Color, radius: float) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = c
	sb.set_corner_radius_all(int(radius))
	draw_style_box(sb, r)
