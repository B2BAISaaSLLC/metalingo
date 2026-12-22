"""Produce a scoped PWA and a portable, completely self-contained HTML copy."""
from reading import reading_groups
import base64, hashlib, json, os, subprocess
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
dist=Path("dist")
dist.mkdir(exist_ok=True)
target="wasm32-unknown-unknown"
subprocess.run(["cargo","build","--locked","--release","--target",target],check=True)
subprocess.run(["wasm-bindgen",f"target/{target}/release/metalingo.wasm","--target","web","--out-dir","target/web","--no-typescript"],check=True)
def data(path,mime):
    return "data:"+mime+";base64,"+base64.b64encode(Path(path).read_bytes()).decode()
css="\n".join(Path("web",name+".css").read_text() for name in ("app","lesson","motion"))
for f in Path("assets/fonts").glob("*.woff2"):
    css=css.replace(f.name,data(f,"font/woff2"))
bundle=Path("target/web/metalingo.js").read_text()
bundle+="\nconst bytes=Uint8Array.from(atob('"+base64.b64encode(Path("target/web/metalingo_bg.wasm").read_bytes()).decode()+"'),c=>c.charCodeAt(0));\n"
bundle+="const clips="+json.dumps({p.stem:data(p,"audio/mpeg") for p in sorted(Path("assets/speech").glob("*.mp3"))})+";\n"
bundle+="const readings="+json.dumps(reading_groups(),ensure_ascii=False)+";\n"
bundle+="const iconUrl="+json.dumps(data("web/icon.svg","image/svg+xml"))+";\n"
notices = ["NOTICE.md","LICENSE","assets/fsrs-LICENSE","assets/fonts/nunito-LICENSE","assets/fonts/noto-sans-hebrew-LICENSE"]
bundle+="const credits="+json.dumps("\n\n".join(Path(f).read_text() for f in notices),ensure_ascii=False)+";\n"
bundle+="const legacyCatalog="+Path("content/legacy.json").read_text()+";\n"
for name in ["progress","store","icons","app","visual","story","lesson"]:
    bundle+=Path("web",name+".js").read_text()+"\n"
page=Path("web/index.html").read_text().replace("/*STYLE*/",css).replace("/*BUNDLE*/",bundle)
for scene in ["studio","lera","market","bay","nikud"]:
    page=page.replace("<!--"+scene.upper()+"-->",Path(f"assets/art/{scene}.svg").read_text())
(dist/"index.html").write_text(page)
portable="\n".join(l for l in page.splitlines() if not l.startswith('<link rel='))
Path("target/Metalingo.html").write_text(portable)
files=["index.html","icon.svg","icon-192.png","icon-512.png","app.webmanifest"]
for f in files[1:]:
    (dist/f).write_bytes((Path("web")/f).read_bytes())
sw=Path("web/sw.js").read_text()
digest=hashlib.sha256(sw.encode()+b"".join((dist/f).read_bytes() for f in files)).hexdigest()[:16]
(dist/"sw.js").write_text(sw.replace("__HASH__",digest).replace("__FILES__",json.dumps(files)))
print(f"dist/ {digest}, {len(page.encode()):,} bytes")
