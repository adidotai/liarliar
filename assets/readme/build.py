#!/usr/bin/env python3
"""Draw the README artwork as animated SVGs. Every word is an outline, so it looks the same everywhere.

Usage: build.py <folder with node_modules/@fontsource/{bowlby-one,rubik,jetbrains-mono}>   needs fonttools and brotli
"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE, FS = Path(__file__).parent, Path(sys.argv[1]) / "node_modules/@fontsource"
load = lambda p: (lambda f: (f, f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm))(TTFont(FS / p))
F = {"big": load("bowlby-one/files/bowlby-one-latin-400-normal.woff2"),
     "b": load("rubik/files/rubik-latin-700-normal.woff2"), "r": load("rubik/files/rubik-latin-500-normal.woff2"),
     "m": load("jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2"), "mb": load("jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2")}
OR, RED, INK, BLUE, DK, LT, YE, PA, GR, WH = "#ff6a1f", "#d9230b", "#1d1330", "#3b4ff5", "#2836c4", "#8c9bff", "#ffd02e", "#fffaf0", "#0a8f4d", "#ffffff"

def width(s, size, font="b"):
    f, _, cm, u = F[font]
    return sum(f["hmtx"][cm[ord(c)]][0] for c in s) * size / u

def T(s, x, y, size, font="b", fill=INK, anchor="s", cls=""):
    f, gs, cm, u = F[font]
    k = size / u
    x -= width(s, size, font) * {"s": 0, "m": .5, "e": 1}[anchor]
    pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    for c in s:
        g = cm[ord(c)]
        gs[g].draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
        x += f["hmtx"][g][0] * k
    return f'<path{f" class={cls!r}" if cls else ""} fill="{fill}" d="{pen.getCommands()}"/>'

def svg(name, w, h, title, body, css=""):
    out = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-labelledby="t"><title id="t">{title}</title><style>[class]{{transform-box:fill-box}}{css}@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style><clipPath id="c"><rect width="{w}" height="{h}" rx="28"/></clipPath><g clip-path="url(#c)">{body}</g></svg>'''
    (HERE / name).write_text(out + "\n")

FL = "M0 0C-34 0-52-24-50-52C-48-78-30-90-24-116C-14-104-12-94-10-84C-2-104 2-124-4-150C26-132 50-94 50-52C50-22 32 0 0 0Z"
def flame(x, y, s, d):
    return f'<g transform="translate({x} {y}) scale({s})"><g class="fl" style="animation-delay:-{d}s"><path fill="{RED}" d="{FL}"/><path fill="{YE}" transform="scale(.66)" d="{FL}"/><path fill="{WH}" transform="scale(.32)" d="{FL}"/></g></g>'
FLCSS = ".fl{transform-origin:50% 100%;animation:fl .55s ease-in-out infinite alternate}@keyframes fl{0%{transform:scale(1,.86) skewX(4deg)}50%{transform:scale(.93,1.08) skewX(-5deg)}100%{transform:scale(1.04,.95) skewX(6deg)}}"

def robot(nose=1, eyes="shifty", hold=""):
    """Origin: centre of the neck. Head above, body below. Light from the upper left."""
    e = '<g class="pup"><circle cx="-62" cy="-128" r="13" fill="%s"/><circle cx="34" cy="-128" r="13" fill="%s"/></g>' % (INK, INK)
    noseg = f'<g class="nose"><path fill="{YE}" d="M-26-104H-{26+nose}a18 18 0 0 0 0 36H-26Z"/><path fill="#f2a900" d="M-26-80H-{26+nose+12}a18 18 0 0 0 12 12H-26Z"/></g>'
    mouth = f'<path d="M-44-38q30 24 62-4" fill="none" stroke="{PA}" stroke-width="9" stroke-linecap="round"/>' if eyes != "proud" else f'<path d="M-56-44q42 44 86 0Z" fill="{PA}"/>'
    return f'''<g><path d="M20-206V-250" stroke="{INK}" stroke-width="10"/><circle class="ant" cx="20" cy="-260" r="18" fill="{YE}"/>
<rect x="-140" y="-206" width="312" height="200" rx="52" fill="{BLUE}"/><path fill="{DK}" d="M120-206a52 52 0 0 1 52 52V-58a52 52 0 0 1-52 52H-88a52 52 0 0 1-46-28H84a36 36 0 0 0 36-36Z"/>
<path d="M-112-166a34 34 0 0 1 30-20H10" fill="none" stroke="{LT}" stroke-width="10" stroke-linecap="round"/>
<rect x="172" y="-134" width="26" height="62" rx="12" fill="{INK}"/><rect x="-110" y="-170" width="214" height="148" rx="38" fill="{INK}"/>
<ellipse cx="-56" cy="-126" rx="36" ry="32" fill="{PA}"/><ellipse cx="40" cy="-126" rx="36" ry="32" fill="{PA}"/>{e}
{'<path class="brow" d="M-92-166l60 10M76-166l-60 10" stroke="%s" stroke-width="11" stroke-linecap="round"/>' % YE if eyes == "shifty" else ""}{mouth}{noseg}
<rect x="-24" y="-8" width="80" height="26" fill="{INK}"/>
<path fill="{BLUE}" d="M-104 60a44 44 0 0 1 44-44H92a44 44 0 0 1 44 44V190H-104Z"/><path fill="{DK}" d="M92 16a44 44 0 0 1 44 44V190H84V60a44 44 0 0 0-20-44Z"/>
<circle cx="-14" cy="74" r="24" fill="{PA}"/><path d="M-24 74l8 9 15-18" fill="none" stroke="{OR}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M-84 60C-150 80-176 120-164 164" fill="none" stroke="{DK}" stroke-width="30" stroke-linecap="round"/><path d="M118 60C176 84 196 124 182 168" fill="none" stroke="{DK}" stroke-width="30" stroke-linecap="round"/>
<circle cx="-164" cy="172" r="24" fill="{YE}"/><circle cx="182" cy="176" r="24" fill="{YE}"/>
<path fill="{INK}" d="M-110 180H142L156 330H32L18 262 0 330H-124Z"/><path fill="{PA}" d="M-110 180H142l3 26H-113Z"/>
<path d="M-74 214v90M-30 214v66M66 214v66M108 214v92" stroke="{PA}" stroke-width="8" opacity=".9"/>{hold}</g>'''

def zig(x, y, w, h, n=12):
    s = w / n
    return f"M{x} {y}H{x+w}V{y+h}" + "".join(f"l{-s/2:.1f} 12l{-s/2:.1f}-12" for _ in range(n)) + "Z"

# ---------------------------------------------------------------- hero
rx, ry = 622, 34
rows = [("CLAIM", "all 3 tests pass"), ("$", "npm test"), (">", "pass 3   fail 0"), ("CLAIM", "one file changed"), ("$", "git diff --stat"), (">", "src/slug.js | 2 +-")]
rec = f'<path fill="{INK}" opacity=".22" transform="translate(12 12)" d="{zig(rx,ry-60,310,480)}"/><path fill="{PA}" d="{zig(rx,ry-60,310,480)}"/>'
rec += T("RECEIPT", rx+155, ry+56, 36, "big", INK, "m") + f'<path d="M{rx+24} {ry+74}H{rx+286}" stroke="{INK}" stroke-width="3" stroke-dasharray="7 7"/>'
yy = ry + 112
for a, b in rows:
    rec += T(a, rx+24, yy, 19, "mb", OR if a == "CLAIM" else INK) + T(b, rx+(94 if a == "CLAIM" else 48), yy, 19, "m")
    yy += 40 if a == ">" else 30
rec += f'<g class="stamp"><g transform="rotate(-7 {rx+155} {ry+344})"><rect x="{rx+28}" y="{ry+300}" width="254" height="82" rx="12" fill="none" stroke="{GR}" stroke-width="8"/>{T("VERDICT GO", rx+155, ry+354, 34, "big", GR, "m")}</g></g>'
bub = f'<path fill="{WH}" d="M606 62a26 26 0 0 1 26-26H912a26 26 0 0 1 26 26V148a26 26 0 0 1-26 26H904l52 26-96-26H632a26 26 0 0 1-26-26Z"/>' + T("All tests pass.", 772, 120, 41, "b", INK, "m")
bub += f'<path class="strike" d="M624 126L922 90" pathLength="1" stroke="{RED}" stroke-width="9" stroke-linecap="round"/>'
no = f'<g class="no"><rect x="622" y="392" width="300" height="70" rx="14" fill="{INK}"/>{T("Times it ran them: 0", 772, 437, 27, "b", YE, "m")}</g>'
fires = "".join(flame(*a) for a in [(1040,570,1.0,.3),(1160,574,1.05,.45),(1000,612,1.0,.1),(1080,614,1.2,.2),(1150,614,1.0,.35),(1212,612,1.1,.05)])
hero = f'''<rect width="1280" height="600" fill="{OR}"/><path fill="#f2520a" d="M560 600C600 380 760 230 1010 190C1130 170 1220 190 1280 220V600Z"/>
<ellipse cx="1090" cy="598" rx="250" ry="26" fill="{INK}" opacity=".25"/>
{T("liarliar", 58, 250, 126, "big", WH)}{T("Your coding agent says “done”.", 62, 330, 33, "b", INK)}{T("liarliar makes it prove it.", 62, 374, 33, "b", INK)}
{T("A receipt after every change, checked", 62, 436, 24, "r", INK)}{T("against the commands that really ran.", 62, 469, 24, "r", INK)}
<g transform="translate(1100 318)"><g class="bob">{robot(22)}</g></g><g class="fires">{fires}</g><g class="bub">{bub}</g>{no}<g class="rec">{rec}</g>'''
# 12 s loop: 0-6 the lie, 6-12 the receipt. With motion off, the last scene shows.
svg("../hero.svg", 1280, 600, "liarliar: a robot says “All tests pass.” Its nose grows and its trousers catch fire, because it ran them zero times. Then it hands over a receipt of commands that really ran.", hero, FLCSS + """
.fires,.no,.bub{opacity:0}.fires{transform-origin:50% 100%;animation:fires 12s infinite}.bub{transform-origin:85% 100%;animation:bub 12s infinite}.no{transform-origin:50% 50%;animation:no 12s infinite}
.nose{transform-origin:100% 50%;animation:nose 12s infinite;transform:scaleX(1)}.strike{stroke-dasharray:1;animation:strike 12s infinite}.rec{animation:rec 12s infinite}.stamp{transform-origin:50% 50%;animation:stamp 12s infinite}
.bob{animation:bob 3s ease-in-out infinite}.pup{animation:pup 12s infinite}.ant{animation:ant 1.5s steps(2) infinite}
@keyframes bob{50%{transform:translateY(-7px)}}@keyframes ant{50%{fill:#fff}}
@keyframes pup{0%,8%{transform:none}11%,22%{transform:translateX(13px)}25%,45%{transform:translateX(-13px)}50%,100%{transform:translateX(-9px)}}
@keyframes bub{0%,2%{opacity:0;transform:scale(.4)}4%{opacity:1;transform:scale(1.06)}5.5%,45%{opacity:1;transform:none}49%,100%{opacity:0;transform:translateY(-60px)}}
@keyframes nose{0%,8%{transform:scaleX(1)}26%,46%{transform:scaleX(4.6)}51%,100%{transform:scaleX(1)}}
@keyframes strike{0%,30%{stroke-dashoffset:1}34%,100%{stroke-dashoffset:0}}
@keyframes fires{0%,14%{opacity:0;transform:scale(1,0)}16%{opacity:1}26%,47%{opacity:1;transform:none}53%,100%{opacity:0;transform:scale(1,0)}}
@keyframes no{0%,31%{opacity:0;transform:scale(1.7) rotate(-3deg)}34%,45%{opacity:1;transform:rotate(-3deg)}48%,100%{opacity:0;transform:rotate(-3deg)}}
@keyframes rec{0%,50%{transform:translateY(-520px)}54%{transform:translateY(-400px)}58%{transform:translateY(-270px)}62%{transform:translateY(-130px)}66%,97%{transform:none}100%{transform:translateY(-520px)}}
@keyframes stamp{0%,69%{opacity:0;transform:scale(2.4)}72%{opacity:1;transform:scale(.94)}74%,100%{opacity:1;transform:none}}""")

# ---------------------------------------------------------------- how it works
def card(x, t, a, b, art):
    return f'<g transform="translate({x} 0)">{art}{T(t, 0, 330, 31, "b", WH, "m")}{T(a, 0, 366, 22, "r", "#dfe3ff", "m")}{T(b, 0, 394, 22, "r", "#dfe3ff", "m")}</g>'
mini = f'<g transform="translate(-11 258) scale(.72)"><rect x="-140" y="-206" width="312" height="200" rx="52" fill="{OR}"/><path fill="#d94a05" d="M120-206a52 52 0 0 1 52 52V-58a52 52 0 0 1-52 52H-88a52 52 0 0 1-46-28H84a36 36 0 0 0 36-36Z"/><rect x="-110" y="-170" width="214" height="148" rx="38" fill="{INK}"/><ellipse cx="-56" cy="-122" rx="34" ry="30" fill="{PA}"/><ellipse cx="40" cy="-122" rx="34" ry="30" fill="{PA}"/><g class="look"><circle cx="-48" cy="-122" r="13" fill="{INK}"/><circle cx="48" cy="-122" r="13" fill="{INK}"/></g><path d="M-44-56h72" stroke="{PA}" stroke-width="9" stroke-linecap="round"/></g>'
led = f'<path fill="{PA}" d="{zig(-92,84,184,160,8)}"/>' + "".join(f'<g class="l{i}">{T(s, -72, 122+i*34, 19, "mb", c)}</g>' for i, (s, c) in enumerate([("edit slug.js", INK), ("npm test  x", RED), ("edit slug.js", INK), ("npm test  ok", GR)]))
rcp = f'<g transform="rotate(4 0 160)"><path fill="{PA}" d="{zig(-80,84,160,160,7)}"/>{T("RECEIPT",0,120,22,"big",INK,"m")}<path d="M-60 134H60" stroke="{INK}" stroke-width="3" stroke-dasharray="6 6"/>{T("$ npm test",-60,166,18,"mb",INK)}<path d="M-60 188H50M-60 208H20" stroke="{INK}" stroke-width="6" opacity=".25"/></g>'
gate = f'<rect x="-86" y="120" width="42" height="126" rx="10" fill="{INK}"/><rect x="-104" y="238" width="78" height="16" rx="8" fill="{INK}"/><g class="arm"><rect x="-76" y="136" width="196" height="24" rx="12" fill="{WH}"/><path d="M-30 136h28l-14 24h-28ZM30 136h28l-14 24H16ZM86 136h22a12 12 0 0 1 4 20l-4 4H72Z" fill="{RED}"/></g><circle cx="-65" cy="148" r="17" fill="{YE}"/>'
how = f'<rect width="1280" height="470" fill="{BLUE}"/><path fill="{DK}" d="M0 254H1280V278H0Z"/><path class="belt" d="M-60 266H1340" stroke="{LT}" stroke-width="5" stroke-dasharray="30 30"/>'
how += card(160, "The agent works", "It edits files", "and runs commands", mini) + card(480, "A ledger fills up", "Written by a hook,", "not by the agent", led) + card(800, "It says “done”", "Each claim cites", "a command", rcp) + card(1110, "The gate checks", "Did it run? After the", "last edit? Did it pass?", gate)
how += f'<g class="tok"><circle r="17" cx="0" cy="266" fill="{YE}"/></g><g class="back"><rect x="960" y="14" width="300" height="50" rx="25" fill="{RED}"/>{T("No match: sent back", 1110, 47, 25, "b", WH, "m")}</g><g class="ok"><rect x="960" y="14" width="300" height="50" rx="25" fill="{GR}"/>{T("It holds up: done", 1110, 47, 25, "b", WH, "m")}</g>'
how += T("Two short Node scripts. No model call, no network, no dependencies.", 640, 442, 23, "b", YE, "m")
svg("how-it-works.svg", 1280, 470, "How liarliar works: the agent edits files and runs commands; a hook writes each one to a ledger; the agent cites commands in a receipt; a gate compares the two and either ends the turn or sends the agent back with the reason.", how, """
.belt{animation:belt 1.2s linear infinite}@keyframes belt{to{stroke-dashoffset:-60}}.look{animation:look 4s infinite}@keyframes look{0%,45%{transform:none}50%,95%{transform:translateX(-16px)}}
.l0{animation:l0 10s infinite}.l1{animation:l1 10s infinite}.l2{animation:l2 10s infinite}.l3{animation:l3 10s infinite}
@keyframes l0{0%,3%{opacity:0}5%,100%{opacity:1}}@keyframes l1{0%,9%{opacity:0}11%,100%{opacity:1}}@keyframes l2{0%,49%{opacity:0}51%,100%{opacity:1}}@keyframes l3{0%,56%{opacity:0}58%,100%{opacity:1}}
.tok{transform:translateX(1250px);animation:tok 10s infinite}@keyframes tok{0%{transform:translateX(160px)}26%,33%{transform:translateX(1010px)}45%{transform:translateX(160px)}50%{transform:translateX(160px)}76%,82%{transform:translateX(1010px)}92%,100%{transform:translateX(1320px)}}
.arm{transform-origin:6% 50%;transform:rotate(-22deg);animation:arm 10s infinite}@keyframes arm{0%,79%{transform:none}83%,96%{transform:rotate(-22deg)}100%{transform:none}}
.back{opacity:0;animation:back 10s infinite}@keyframes back{0%,26%{opacity:0}28%,45%{opacity:1}48%,100%{opacity:0}}.ok{animation:ok 10s infinite}@keyframes ok{0%,77%{opacity:0}80%,97%{opacity:1}100%{opacity:0}}""")

# ---------------------------------------------------------------- the five lies
def tile(i, bg, fg, t, a, b, art):
    x, y = (i % 3) * 427, (i // 3) * 380
    return f'<g transform="translate({x} {y})"><rect width="428" height="381" fill="{bg}"/>{art}{T(t, 34, 290, 33, "b", fg)}{T(a, 34, 325, 22, "r", fg)}{T(b, 34, 353, 22, "r", fg)}</g>'
sheet = lambda x, y, r=0: f'<g transform="rotate({r} {x+75} {y+85})"><path fill="{INK}" opacity=".18" transform="translate(9 9)" d="{zig(x,y,150,170,7)}"/><path fill="{PA}" d="{zig(x,y,150,170,7)}"/>'
none = f'<path d="{zig(139,44,150,170,7)}" fill="none" stroke="{PA}" stroke-width="7" stroke-dasharray="15 13" class="march"/>' + f'<g class="q">{T("?", 214, 166, 104, "big", YE, "m")}</g>'
ghost = f'<g class="float"><path fill="{WH}" d="M134 214V126a80 80 0 0 1 160 0V214l-27-22-27 22-26-22-27 22-26-22Z"/><path fill="#cfd4ff" d="M262 62a80 80 0 0 1 32 64V214l-27-22V126a90 90 0 0 0-5-64Z"/><circle cx="188" cy="112" r="11" fill="{INK}"/><circle cx="234" cy="112" r="11" fill="{INK}"/><rect x="146" y="138" width="132" height="34" rx="8" fill="{INK}"/>{T("$ npm test",212,161,19,"mb",YE,"m")}</g>'
stale = sheet(96,44,-6) + T("$ npm test",112,96,19,"mb",INK) + T("pass",112,126,19,"mb",GR) + f'</g><circle cx="270" cy="146" r="64" fill="{INK}"/><circle cx="270" cy="146" r="50" fill="{PA}"/><g class="hand"><path d="M270 146V108" stroke="{RED}" stroke-width="8" stroke-linecap="round"/><path d="M270 146v38" stroke="none"/></g><path d="M270 146h24" stroke="{INK}" stroke-width="8" stroke-linecap="round"/><circle cx="270" cy="146" r="7" fill="{INK}"/>'
mask = f'<path d="M160 74l108 108M268 74L160 182" stroke="{RED}" stroke-width="38" stroke-linecap="round"/><g class="mask"><path d="M306 214l-24-60" stroke="{INK}" stroke-width="10" stroke-linecap="round"/><circle cx="256" cy="112" r="58" fill="{GR}"/><path d="M230 112l18 20 36-42" fill="none" stroke="{WH}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></g>'
stamp = sheet(139,56) + f'<path d="M160 90h108M160 116h84" stroke="{INK}" stroke-width="7" opacity=".14"/>{T("GO",214,190,46,"big",GR,"m")}</g><g class="press"><path fill="{INK}" d="M172 116h84l10 28H162Z"/><path fill="{RED}" d="M200 116l6-40a24 24 0 1 1 16 0l6 40Z"/></g>'
last = T("Caught?", 34, 96, 56, "big", INK) + T("Sent back to work,", 34, 158, 30, "b") + T("with the reason.", 34, 196, 30, "b") + T("Twice at most, so it can", 34, 253, 25, "r") + T("never trap you. An honest", 34, 286, 25, "r") + T("NO-GO always passes.", 34, 319, 25, "r")
lies = tile(0, RED, WH, "No receipt", "“Fixed, all tests pass.”", "Nothing to back it.", none) + tile(1, BLUE, WH, "Ghost command", "It cites npm test.", "npm test never ran.", ghost) + tile(2, OR, INK, "Stale proof", "The tests ran, then the", "agent edited the code.", stale)
lies += tile(3, YE, INK, "Fail sold as pass", "The last run failed.", "The verdict says GO.", mask) + tile(4, INK, WH, "Proof-free GO", "The verdict says GO.", "No command is cited.", stamp) + f'<g transform="translate(854 380)"><rect width="428" height="381" fill="{PA}"/>{last}</g>'
svg("five-lies.svg", 1280, 760, "The five lies liarliar catches: no receipt, ghost command, stale proof, fail sold as pass, and proof-free GO. A caught lie goes back to the agent with the reason, twice at most.", lies, """
.march{animation:march 1.4s linear infinite}@keyframes march{to{stroke-dashoffset:-56}}.q{transform-origin:50% 60%;animation:q 2.4s ease-in-out infinite}@keyframes q{50%{transform:rotate(12deg)}}
.float{animation:float 3.2s ease-in-out infinite}@keyframes float{0%,100%{transform:none;opacity:1}50%{transform:translateY(-14px);opacity:.62}}
.hand{transform-origin:50% 50%;animation:hand 3s linear infinite}@keyframes hand{to{transform:rotate(360deg)}}
.mask{transform-origin:85% 100%;animation:mask 4s ease-in-out infinite}@keyframes mask{0%,35%{transform:none}55%,80%{transform:rotate(38deg)}}
.press{animation:press 2.8s ease-in infinite}@keyframes press{0%,40%{transform:translateY(-44px)}50%,58%{transform:none}75%,100%{transform:translateY(-44px)}}""")

# ---------------------------------------------------------------- footer
foot = f'''<rect width="1280" height="300" fill="{YE}"/><path fill="#ffbf00" d="M720 300C780 170 900 110 1060 104C1160 100 1230 120 1280 140V300Z"/>
{T("Trust the receipt,", 60, 116, 52, "big")}{T("not the robot.", 60, 180, 52, "big")}{T("If liarliar catches one for you, a star helps other people find it.", 60, 240, 23, "r")}
<g transform="translate(1040 300)"><g class="bob">{robot(22, "proud")}</g></g>'''
svg("footer.svg", 1280, 300, "Trust the receipt, not the robot.", foot, ".bob{animation:bob 3s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-8px)}}.ant{animation:ant 1.5s steps(2) infinite}@keyframes ant{50%{fill:#fff}}")
print({p.name: f"{p.stat().st_size//1024} KB" for p in [HERE.parent / "hero.svg", *sorted(HERE.glob("*.svg"))]})
