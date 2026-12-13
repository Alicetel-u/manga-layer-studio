"""Build standalone index.html using only the repository's public demo art."""
from pathlib import Path
from PIL import Image
import json, base64, gzip

root = Path(__file__).resolve().parent
images = root.parent / "examples" / "extracted"
spec = [
    ("back", "窓辺の背景", "background.png", "background", 0, 0, "背景"),
    ("hero", "夜ふかしの子", "character.png", "object", 218, 172, "中景"),
    ("lamp", "手前のランタン", "prop.png", "object", 58, 281, "前景"),
]
assets = {}
layers = []
for ident, name, filename, role, x, y, depth in spec:
    path = images / filename
    with Image.open(path) as im:
        w, h = im.size
    assets[ident] = dict(id=ident, name=name, role=role, src="data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii"), w=w, h=h)
    layers.append(dict(id="layer-" + ident, kind="image", name=name, asset=ident, x=x + w / 2, y=y + h / 2, w=w, h=h, angle=0, opacity=1, visible=True, depth=depth))
bubble = images / "bubble.png"
with Image.open(bubble) as im:
    w, h = im.size
assets["original-bubble"] = dict(id="original-bubble", name="元画像の吹き出し（文字入り）", role="object", src="data:image/png;base64," + base64.b64encode(bubble.read_bytes()).decode("ascii"), w=w, h=h)
layers.append(dict(id="layer-speaker", kind="image", name=assets["original-bubble"]["name"], asset="original-bubble", x=386+w/2, y=57+h/2, w=w, h=h, angle=0, opacity=1, visible=True, depth="画面固定"))
doc = dict(version=1, title="夜ふかし、バレた？", assets=assets, panels=[dict(layers=layers)], active=0)
template = (root / "index.src").read_text(encoding="utf-8")
template = template.replace("__REACTION__", (root / "noe-reaction.json").read_text(encoding="utf-8").replace("<", "\\u003c"))
template = template.replace("__DEMO__", json.dumps(doc, ensure_ascii=False).replace("<", "\\u003c"))
template = template.replace("__TURN_SOUND__", base64.b64encode((root / "assets" / "page-turn.wav").read_bytes()).decode("ascii"))
se_catalog = json.loads((root / "assets" / "se" / "catalog.json").read_text(encoding="utf-8"))
for entry in se_catalog:
    path = root / "assets" / "se" / (entry["id"] + ".wav")
    entry["src"] = "data:audio/wav;base64," + base64.b64encode(path.read_bytes()).decode("ascii")
template = template.replace("__SE_CATALOG__", json.dumps(se_catalog, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"))
for token, filename in [("__MP4_MUX__", "mediabunny.js"), ("__MP4_AAC__", "mediabunny-aac-encoder.js")]:
    content = (root / "vendor" / filename).read_bytes()
    template = template.replace(token, base64.b64encode(gzip.compress(content, mtime=0)).decode("ascii"))
template = template.replace("__JS__", (root / "app.js").read_text(encoding="utf-8")).replace("__CSS__", (root / "style.css").read_text(encoding="utf-8"))
(root / "index.html").write_text(template, encoding="utf-8")
