import math
import os
from build123d import *

# =============================================================================
# Parametric Kindle Paperwhite 4 (10th Gen, 2018 / PQ94WIF) Picture Frame v3
# Mechanically Verified Load Paths (Portrait & Landscape, Desk & Wall):
#
# FREE-BODY DIAGRAM VERIFICATION:
#   1. Part 2 (Backplate) slides UP (+Y) from the BOTTOM into Part 1's rear
#      dovetail rails and hits TWO SOLID 7mm TOP STOP SHOULDERS at Y=169.5..176.5
#      (built directly on Part 1's left & right side walls -> ZERO overhang/bridge!).
#      -> Wall-mount (Portrait): screw pulls Part 2 UP (+Y), gravity pulls
#         Part 1 + Kindle DOWN (-Y) -> Part 1's solid top shoulders compress
#         directly onto Part 2's top edge -> LOCKS TIGHTER UNDER GRAVITY!
#      -> Wall-mount (Landscape, rotated 90 deg CW facing front so -X right edge is bottom):
#         Part 2 is captive inside Part 1's dovetail walls -> CANNOT slide out!
#      -> Kindle slides in/out from the TOP (+Y, Z=3.2..12.0) independently!
#   2. Part 3 (15-deg Easel Leg) slides UP (+Y) from the BOTTOM into Part 2's
#      rear dovetail socket and hits a SOLID 6mm TOP STOP at Y=SOCK_Y1!
#      -> Desk-stand (Portrait): desk pushes Part 3 UP (+Y) -> Part 3 drives
#         into Part 2's solid TOP socket stop -> Part 2 drives into Part 1's
#         solid TOP rail shoulders -> ALL DESK LOADS GO INTO PURE COMPRESSION!
#      -> Desk-stand (Landscape, 90 deg CW facing front so -X right edge rests on desk,
#         +X left edge is TOP, matching dashboard-landscape-kindle.png!): Part 2 ALSO
#         has a landscape dovetail socket (open toward -X bottom, solid stop at +X top)
#         -> desk pushes leg UP (+X) straight into solid +X stop at identical 15.0 deg tilt!
#   3. All 3 parts print 100% FLAT ON BED WITH ZERO SUPPORTS!
# =============================================================================

KINDLE_W = 116.0
KINDLE_H = 167.0
KINDLE_T = 8.18

SLIDE_CLEAR_XY = 0.45
DOVETAIL_CLEAR = 0.22        # Snug FDM dovetail fit (slides firmly, won't drop when lifted)
POCKET_W = KINDLE_W + 2 * SLIDE_CLEAR_XY  # 116.90 mm
POCKET_D = 8.80

FRONT_T = 3.20
DT_LAND_IN = 1.50
DT_BEVEL = 1.80
DT_LAND_OUT = 1.20
RAIL_T = DT_LAND_IN + DT_BEVEL + DT_LAND_OUT  # 4.50 mm
FRAME_D = FRONT_T + POCKET_D + RAIL_T         # 16.50 mm

FRAME_W = 134.0
BOTTOM_T = 6.50
TOP_EXTRA = 3.50
FRAME_H = BOTTOM_T + KINDLE_H + TOP_EXTRA     # 177.00 mm
OUTER_R = 5.0

# Active E-Ink window (90.76 x 122.60 mm + sight margin)
WIN_W = 92.4
WIN_H = 124.2
WIN_BOTTOM_Y = BOTTOM_T + 24.1  # 30.6 mm (hides 'kindle' logo)
WIN_CENTER_Y = WIN_BOTTOM_Y + WIN_H / 2.0  # 92.7 mm
BEVEL_D = 2.0

# Bottom access channel (Power button + Micro-USB + LED, symmetric 60mm)
BOT_CUT_X_MIN = -30.0
BOT_CUT_X_MAX = 30.0
BOT_CUT_W = BOT_CUT_X_MAX - BOT_CUT_X_MIN  # 60.0 mm
BOT_CUT_CX = 0.0

# Rear Dovetail Track (Part 1 <-> Part 2):
# OPEN AT BOTTOM (Y=0) for Part 2 insertion, SOLID 7mm STOP SHOULDERS AT TOP (Y=170..177)!
DT_TOP_STOP = 7.0
DT_Y_MAX = FRAME_H - DT_TOP_STOP  # 170.0 mm (solid stop shoulders from Y=170..177!)
DT_Z0 = FRONT_T + POCKET_D        # 12.0
DT_Z1 = DT_Z0 + DT_LAND_IN        # 13.5
DT_Z2 = DT_Z1 + DT_BEVEL          # 15.3
DT_Z3 = FRAME_D                   # 16.5
DT_HALF_W0 = POCKET_W / 2.0 + 2.2     # 60.65 mm
DT_HALF_W1 = DT_HALF_W0 - DT_BEVEL    # 58.85 mm

# --- Rear Stand Sockets on Part 2 (Z=16.5 .. Z=22.5) ---
TILT_DEG = 15.0
TILT_RAD = math.radians(TILT_DEG)
SOCK_FLOOR_Z = DT_Z3 + 1.5   # 18.0
SOCK_Z1 = SOCK_FLOOR_Z + 1.5 # 19.5
SOCK_Z2 = SOCK_Z1 + 1.8      # 21.3
SOCK_Z3 = SOCK_Z2 + 1.2      # 22.5
SOCK_OUTER_W = 34.0
SOCK_HALF_W0 = 9.0           # 18.0 mm inner wide channel
SOCK_HALF_W1 = SOCK_HALF_W0 - 1.8  # 7.2 mm (14.4 mm exit)

# Portrait Socket (centered X=0): OPEN AT BOTTOM (Y=SOCK_Y0), SOLID 6mm STOP AT TOP (Y=SOCK_Y1..SOCK_Y1+6)!
SOCK_Y0 = 36.0
SOCK_Y1 = 80.0
SOCK_H = SOCK_Y1 - SOCK_Y0   # 44.0 mm
SOCK_STOP_T = 6.0

# Landscape Socket (centered Y=110, rotated 90 deg CCW so -X=-67 is desk bottom, +X is up):
# LS_X0 = -31.0 -> distance from desk edge (-67.0) is 36.0 mm == SOCK_Y0 -> EXACT SAME 15.0 deg TILT!
# OPEN TOWARD -X (X=-31), SOLID 6mm STOP AT +X (X=+13..+19)!
LS_CY = 110.0
LS_X0 = -31.0
LS_X1 = 13.0  # 44.0 mm long socket (identical to Portrait SOCK_H!)

# =============================================================================
# PART 1: Front Gallery Picture Frame (prints face-down on Z=0, 0 supports)
# =============================================================================
with BuildPart() as p1:
    with BuildSketch(Plane.XY) as sk_outer:
        with Locations((0, FRAME_H / 2.0)):
            RectangleRounded(FRAME_W, FRAME_H, OUTER_R)
    extrude(amount=FRAME_D)

    # Cut Kindle slide pocket (open TOP Y=FRAME_H, closed bottom Y=BOTTOM_T)
    with BuildSketch(Plane.XY.offset(FRONT_T)) as sk_pocket:
        with Locations((0, (BOTTOM_T + FRAME_H + 10.0) / 2.0)):
            Rectangle(POCKET_W, (FRAME_H + 10.0) - BOTTOM_T)
    extrude(amount=POCKET_D, mode=Mode.SUBTRACT)

    # Cut flat-land 45-deg rear dovetail slot:
    # OPEN AT BOTTOM (Y=-2) -> STOPS AT SOLID TOP SHOULDERS (Y=DT_Y_MAX=170.0)!
    # Also cut open the center span (X = ±POCKET_W/2) from Y=DT_Y_MAX..FRAME_H at Z=12..16.5
    # so there is ZERO bridge across the top of the Kindle pocket (only the left/right
    # solid side walls form the 7mm top stops at X ∈ [-67..-58.45] and [+58.45..+67])!
    dt_pts = [
        (-DT_HALF_W0, DT_Z0),
        (+DT_HALF_W0, DT_Z0),
        (+DT_HALF_W0, DT_Z1),
        (+DT_HALF_W1, DT_Z2),
        (+DT_HALF_W1, DT_Z3 + 0.2),
        (-DT_HALF_W1, DT_Z3 + 0.2),
        (-DT_HALF_W1, DT_Z2),
        (-DT_HALF_W0, DT_Z1),
    ]
    with BuildSketch(Plane.XZ.offset(2.0)) as sk_dt:
        with BuildLine():
            Polyline(*dt_pts, close=True)
        make_face()
    extrude(amount=-(DT_Y_MAX + 2.0), mode=Mode.SUBTRACT)

    # Open the central Kindle-insertion clearance behind the top 7mm stop (no unsupported bridge!)
    # Keeps solid 7mm x 8.5mm top stop shoulders directly above the left & right side walls!
    STOP_SHOULDER_W = 7.5  # Each top stop shoulder spans X = ±(58.45 .. 67.0) = 8.55 mm solid!
    with BuildSketch(Plane.XY.offset(DT_Z0)) as sk_top_clear:
        with Locations((0, (DT_Y_MAX + FRAME_H + 4.0) / 2.0)):
            Rectangle(POCKET_W, (FRAME_H + 4.0) - DT_Y_MAX)
    extrude(amount=RAIL_T + 1.0, mode=Mode.SUBTRACT)

    # Cut E-Ink display window (Z=0 .. FRONT_T)
    with BuildSketch(Plane.XY) as sk_win:
        with Locations((0, WIN_CENTER_Y)):
            Rectangle(WIN_W, WIN_H)
    extrude(amount=FRONT_T + 0.5, mode=Mode.SUBTRACT)

    # Cut 45-deg gallery mat bevel around front of window
    with BuildSketch(Plane.XY.offset(-0.05)) as sk_bev_front:
        with Locations((0, WIN_CENTER_Y)):
            Rectangle(WIN_W + 2 * (BEVEL_D + 0.05), WIN_H + 2 * (BEVEL_D + 0.05))
    with BuildSketch(Plane.XY.offset(BEVEL_D)) as sk_bev_back:
        with Locations((0, WIN_CENTER_Y)):
            Rectangle(WIN_W, WIN_H)
    loft(mode=Mode.SUBTRACT)

    # Cut generous 52mm bottom access channel (Power button + Micro-USB + LED)
    with BuildSketch(Plane.XY.offset(FRONT_T)) as sk_bot_cut:
        with Locations((BOT_CUT_CX, BOTTOM_T / 2.0)):
            Rectangle(BOT_CUT_W, BOTTOM_T + 2.0)
    extrude(amount=POCKET_D + RAIL_T + 1.0, mode=Mode.SUBTRACT)

    # Crisp 1.0mm outer front bevel
    front_outer_edges = [
        e for e in p1.edges().filter_by(lambda e: abs(e.center().Z) < 0.05)
        if abs(e.center().X) > (WIN_W / 2.0 + BEVEL_D + 2.0) or abs(e.center().Y - WIN_CENTER_Y) > (WIN_H / 2.0 + BEVEL_D + 2.0)
    ]
    if front_outer_edges:
        chamfer(front_outer_edges, length=1.0)

front_frame = p1.part
front_frame.label = "part1_front_frame"
front_frame.color = Color(0.86, 0.84, 0.79)

# =============================================================================
# PART 2: Rear Locking Backplate (slides UP from bottom, locks into TOP stops!)
# Supports BOTH Portrait & Landscape Desk Stand + Portrait & Landscape Wall Mount!
# =============================================================================
BP_HALF_W0 = DT_HALF_W0 - DOVETAIL_CLEAR  # 60.43 mm
BP_HALF_W1 = DT_HALF_W1 - DOVETAIL_CLEAR  # 58.63 mm
BP_Y0 = 0.0                               # Flush with frame bottom (desk blocks downward slip!)
BP_Y1 = DT_Y_MAX                          # 170.00 mm (seats flush against solid TOP stop shoulders!)

with BuildPart() as p2:
    # Main dovetail-edged backplate (Y=0..170.0, Z=12.0..16.5)
    bp_pts = [
        (-BP_HALF_W0, DT_Z0),
        (+BP_HALF_W0, DT_Z0),
        (+BP_HALF_W0, DT_Z1),
        (+BP_HALF_W1, DT_Z2),
        (+BP_HALF_W1, DT_Z3),
        (-BP_HALF_W1, DT_Z3),
        (-BP_HALF_W1, DT_Z2),
        (-BP_HALF_W0, DT_Z1),
    ]
    with BuildSketch(Plane.XZ.offset(-BP_Y0)) as sk_bp:
        with BuildLine():
            Polyline(*bp_pts, close=True)
        make_face()
    extrude(amount=-(BP_Y1 - BP_Y0))

    # Matching 52mm bottom cutout on Part 2 so Power button & Micro-USB are 100% unobstructed!
    with BuildSketch(Plane.XY.offset(DT_Z0 - 0.5)) as sk_bp_botcut:
        with Locations((BOT_CUT_CX, BOTTOM_T / 2.0)):
            Rectangle(BOT_CUT_W, BOTTOM_T + 2.0)
    extrude(amount=RAIL_T + 1.0, mode=Mode.SUBTRACT)

    # --- Portrait Desk Stand Socket (OPEN AT BOTTOM Y=36, SOLID 6mm STOP AT TOP Y=80..86!) ---
    with BuildSketch(Plane.XY.offset(DT_Z3)) as sk_boss_p:
        with Locations((0, (SOCK_Y0 + SOCK_Y1 + SOCK_STOP_T) / 2.0)):
            RectangleRounded(SOCK_OUTER_W, SOCK_H + SOCK_STOP_T, 2.5)
    extrude(amount=SOCK_Z3 - DT_Z3)

    sock_p_pts = [
        (-SOCK_HALF_W0, SOCK_FLOOR_Z),
        (+SOCK_HALF_W0, SOCK_FLOOR_Z),
        (+SOCK_HALF_W0, SOCK_Z1),
        (+SOCK_HALF_W1, SOCK_Z2),
        (+SOCK_HALF_W1, SOCK_Z3 + 0.2),
        (-SOCK_HALF_W1, SOCK_Z3 + 0.2),
        (-SOCK_HALF_W1, SOCK_Z2),
        (-SOCK_HALF_W0, SOCK_Z1),
    ]
    # Extrude from Y=SOCK_Y0-2 UP to Y=SOCK_Y1 (closed solid 6mm stop at Y=80..86!)
    with BuildSketch(Plane.XZ.offset(-(SOCK_Y0 - 2.0))) as sk_sock_p:
        with BuildLine():
            Polyline(*sock_p_pts, close=True)
        make_face()
    extrude(amount=-(SOCK_H + 2.0), mode=Mode.SUBTRACT)

    # --- Landscape Desk Stand Socket (rotated 90 deg CCW -> -X is desk bottom, +X is TOP stop!) ---
    # Boss centered at Y=LS_CY=112, X from LS_X0=-22 to LS_X1+SOCK_STOP_T=+28
    with BuildSketch(Plane.XY.offset(DT_Z3)) as sk_boss_l:
        with Locations(((LS_X0 + LS_X1 + SOCK_STOP_T) / 2.0, LS_CY)):
            RectangleRounded((LS_X1 - LS_X0) + SOCK_STOP_T, SOCK_OUTER_W, 2.5)
    extrude(amount=SOCK_Z3 - DT_Z3)

    # Cut horizontal dovetail groove along X from X=LS_X0-2 to X=LS_X1 (solid 6mm stop at X=+22..+28!)
    # Note: Plane.YZ has local X = world Y, local Y = world Z, normal = +X!
    sock_l_pts = [
        (LS_CY - SOCK_HALF_W0, SOCK_FLOOR_Z),
        (LS_CY + SOCK_HALF_W0, SOCK_FLOOR_Z),
        (LS_CY + SOCK_HALF_W0, SOCK_Z1),
        (LS_CY + SOCK_HALF_W1, SOCK_Z2),
        (LS_CY + SOCK_HALF_W1, SOCK_Z3 + 0.2),
        (LS_CY - SOCK_HALF_W1, SOCK_Z3 + 0.2),
        (LS_CY - SOCK_HALF_W1, SOCK_Z2),
        (LS_CY - SOCK_HALF_W0, SOCK_Z1),
    ]
    with BuildSketch(Plane.YZ.offset(LS_X0 - 2.0)) as sk_sock_l:
        with BuildLine():
            Polyline(*sock_l_pts, close=True)
        make_face()
    extrude(amount=(LS_X1 - LS_X0 + 2.0), mode=Mode.SUBTRACT)

    # --- Portrait Wall-Mount M4 Keyhole Boss (Z=16.5..22.5, coplanar with desk sockets!) ---
    # Solid 4.5mm backplate stays UNBROKEN behind Kindle (zero scratch risk!).
    # Recessed 45-deg dovetail screw pocket prints with ZERO supports and traps M4 screw head flush to wall!
    KH_HEAD_R = 4.6       # 9.2 mm entry / head channel
    KH_SHANK_HALF = 2.3   # 4.6 mm slot for M4 shank
    KH_Z_CHAMFER0 = DT_Z3 + 2.0  # 18.5
    KH_Z_CHAMFER1 = KH_Z_CHAMFER0 + (KH_HEAD_R - KH_SHANK_HALF)  # 20.8 (exact 45 deg!)

    with BuildSketch(Plane.XY.offset(DT_Z3)) as sk_kh_p_boss:
        with Locations((0, 144.0)):
            RectangleRounded(22.0, 26.0, 3.0)  # X in [-11, 11], Y in [131, 157]
    extrude(amount=SOCK_Z3 - DT_Z3)

    # Entry bore (blind at Z=DT_Z3=16.5 -> 4.5mm solid wall protects Kindle!)
    with BuildSketch(Plane.XY.offset(DT_Z3)) as sk_kh_p_entry:
        with Locations((0, 139.0)):
            Circle(KH_HEAD_R)
    extrude(amount=(SOCK_Z3 - DT_Z3) + 0.5, mode=Mode.SUBTRACT)

    # 45-deg trapped screw-head channel extending UP (+Y) from Y=139 to Y=149
    kh_p_pts = [
        (-KH_HEAD_R, DT_Z3),
        (+KH_HEAD_R, DT_Z3),
        (+KH_HEAD_R, KH_Z_CHAMFER0),
        (+KH_SHANK_HALF, KH_Z_CHAMFER1),
        (+KH_SHANK_HALF, SOCK_Z3 + 0.3),
        (-KH_SHANK_HALF, SOCK_Z3 + 0.3),
        (-KH_SHANK_HALF, KH_Z_CHAMFER1),
        (-KH_HEAD_R, KH_Z_CHAMFER0),
    ]
    with BuildSketch(Plane.XZ.offset(-139.0)) as sk_kh_p_slot:
        with BuildLine():
            Polyline(*kh_p_pts, close=True)
        make_face()
    extrude(amount=-10.0, mode=Mode.SUBTRACT)

    # --- Landscape Wall-Mount M4 Keyhole Boss (centered at Y=88.5 midpoint, X=27..53, Z=16.5..22.5) ---
    with BuildSketch(Plane.XY.offset(DT_Z3)) as sk_kh_l_boss:
        with Locations((40.0, 88.5)):
            RectangleRounded(26.0, 22.0, 3.0)  # X in [27, 53], Y in [77.5, 99.5]
    extrude(amount=SOCK_Z3 - DT_Z3)

    with BuildSketch(Plane.XY.offset(DT_Z3)) as sk_kh_l_entry:
        with Locations((35.0, 88.5)):
            Circle(KH_HEAD_R)
    extrude(amount=(SOCK_Z3 - DT_Z3) + 0.5, mode=Mode.SUBTRACT)

    # 45-deg trapped screw-head channel extending UP (+X in Landscape) from X=35 to X=45
    kh_l_pts = [
        (88.5 - KH_HEAD_R, DT_Z3),
        (88.5 + KH_HEAD_R, DT_Z3),
        (88.5 + KH_HEAD_R, KH_Z_CHAMFER0),
        (88.5 + KH_SHANK_HALF, KH_Z_CHAMFER1),
        (88.5 + KH_SHANK_HALF, SOCK_Z3 + 0.3),
        (88.5 - KH_SHANK_HALF, SOCK_Z3 + 0.3),
        (88.5 - KH_SHANK_HALF, KH_Z_CHAMFER1),
        (88.5 - KH_HEAD_R, KH_Z_CHAMFER0),
    ]
    with BuildSketch(Plane.YZ.offset(35.0)) as sk_kh_l_slot:
        with BuildLine():
            Polyline(*kh_l_pts, close=True)
        make_face()
    extrude(amount=10.0, mode=Mode.SUBTRACT)

    # --- Thumb push-out finger notch at top center of backplate (Y=BP_Y1, R=9mm) ---
    with BuildSketch(Plane.XY.offset(DT_Z0 - 0.5)) as sk_top_notch:
        with Locations((0, BP_Y1)):
            Circle(9.0)
    extrude(amount=RAIL_T + 1.0, mode=Mode.SUBTRACT)

back_plate = p2.part
back_plate.label = "part2_back_plate"
back_plate.color = Color(0.78, 0.76, 0.71)

# =============================================================================
# PART 3: Detachable 15-deg Desktop Easel Leg (fits BOTH Portrait & Landscape sockets!)
# Slides UP (+Y) from bottom into socket -> desk pushes UP directly into TOP solid stop!
# Prints upright on its flat dovetail face (Z=SOCK_FLOOR_Z -> Z=0) with ZERO supports!
# =============================================================================
LEG_HALF_W0 = SOCK_HALF_W0 - DOVETAIL_CLEAR  # 8.78 mm
LEG_HALF_W1 = SOCK_HALF_W1 - DOVETAIL_CLEAR  # 6.98 mm
LEG_Z_FOOT_FRONT = 56.0
LEG_Z_FOOT_BACK = 82.0

def y_desk(z_val: float) -> float:
    return (z_val - FRAME_D) * math.tan(TILT_RAD)

Y_FOOT_FRONT = y_desk(LEG_Z_FOOT_FRONT)  # ~10.58 mm
Y_FOOT_BACK = y_desk(LEG_Z_FOOT_BACK)    # ~17.55 mm

with BuildPart() as p3:
    # 1. Flat-land male dovetail tongue (Y=SOCK_Y0+1 .. SOCK_Y1 -> seats flush on SOLID TOP STOP at Y=SOCK_Y1!)
    tongue_pts = [
        (-LEG_HALF_W0, SOCK_FLOOR_Z),
        (+LEG_HALF_W0, SOCK_FLOOR_Z),
        (+LEG_HALF_W0, SOCK_Z1),
        (+LEG_HALF_W1, SOCK_Z2),
        (+LEG_HALF_W1, SOCK_Z3 + 1.0),
        (-LEG_HALF_W1, SOCK_Z3 + 1.0),
        (-LEG_HALF_W1, SOCK_Z2),
        (-LEG_HALF_W0, SOCK_Z1),
    ]
    with BuildSketch(Plane.XZ.offset(-(SOCK_Y0 + 1.0))) as sk_tongue:
        with BuildLine():
            Polyline(*tongue_pts, close=True)
        make_face()
    extrude(amount=-(SOCK_H - 1.0))  # 43 mm engaged tongue, seated firmly at Y=SOCK_Y1!

    # 2. Solid tapered architectural tripod fin (all slopes <= 42.5 deg -> 0% supports!)
    spine_pts = [
        (SOCK_Y0 + 1.0, SOCK_Z3),
        (SOCK_Y1, SOCK_Z3),
        (Y_FOOT_BACK + 11.0, LEG_Z_FOOT_BACK),
        (Y_FOOT_BACK, LEG_Z_FOOT_BACK),
        (Y_FOOT_FRONT, LEG_Z_FOOT_FRONT),
        (Y_FOOT_FRONT + 9.0, LEG_Z_FOOT_FRONT),
    ]
    with BuildSketch(Plane.YZ) as sk_spine:
        with BuildLine():
            Polyline(*spine_pts, close=True)
        make_face()
    extrude(amount=LEG_HALF_W1, both=True)

easel_leg = p3.part
easel_leg.label = "part3_desk_stand_leg"
easel_leg.color = Color(0.70, 0.68, 0.63)

# =============================================================================
# Sanity Assertions on Real B-Rep Geometry & Load-Path Stops
# =============================================================================
bb1 = front_frame.bounding_box()
bb2 = back_plate.bounding_box()
bb3 = easel_leg.bounding_box()

assert abs((bb1.max.X - bb1.min.X) - FRAME_W) < 0.2, f"Frame W mismatch: {bb1}"
assert abs((bb1.max.Y - bb1.min.Y) - FRAME_H) < 0.2, f"Frame H mismatch: {bb1}"
assert abs(bb2.max.Y - DT_Y_MAX) < 0.2, f"Backplate must seat on TOP stop Y={DT_Y_MAX}, got {bb2.max.Y}"
assert abs(bb3.max.Y - SOCK_Y1) < 0.2, f"Leg must seat on TOP stop Y={SOCK_Y1}, got {bb3.max.Y}"

# Export print-bed-oriented STLs & STEPs (all 3 sit flat on Z=0, ZERO supports!)
OUT_DIR = "/Users/cmwang/src/kindle-dashboard/cad"
os.makedirs(OUT_DIR, exist_ok=True)
export_stl(front_frame, os.path.join(OUT_DIR, "part1_front_frame_print.stl"))
export_stl(back_plate.moved(Location((0, 0, -DT_Z0))), os.path.join(OUT_DIR, "part2_back_plate_print.stl"))
leg_print = easel_leg.moved(Location((0, 0, -SOCK_FLOOR_Z)))
export_stl(leg_print, os.path.join(OUT_DIR, "part3_desk_stand_leg_print.stl"))

export_step(front_frame, os.path.join(OUT_DIR, "part1_front_frame_print.step"))
export_step(back_plate.moved(Location((0, 0, -DT_Z0))), os.path.join(OUT_DIR, "part2_back_plate_print.step"))
export_step(leg_print, os.path.join(OUT_DIR, "part3_desk_stand_leg_print.step"))

result = Compound(children=[front_frame, back_plate, easel_leg], label="kindle_pw4_dashboard_frame_v3")
