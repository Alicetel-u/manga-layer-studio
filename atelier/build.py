"""Build standalone index.html using only the repository's public demo art."""
from pathlib import Path
from PIL import Image
import json, base64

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
layers.append(dict(id="layer-speaker", kind="speech", name="吹き出し", text="夜ふかし、\nバレた？", speaker="夜ふかしの子", shape="round", color="#ffca42", x=513, y=115, w=258, h=136, angle=0, opacity=1, visible=True, depth="画面固定"))
doc = dict(version=1, title="夜ふかし、バレた？", assets=assets, panels=[dict(layers=layers)], active=0)
template = (root / "index.src").read_text(encoding="utf-8")
template = template.replace("__DEMO__", json.dumps(doc, ensure_ascii=False).replace("<", "\\u003c"))
template = template.replace("__JS__", (root / "app.js").read_text(encoding="utf-8")).replace("__CSS__", (root / "style.css").read_text(encoding="utf-8"))
(root / "index.html").write_text(template, encoding="utf-8")
