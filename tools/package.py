"""Export a checked, committed Metalingo build and its matching source."""
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "target/packages"

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def export():
    if git("status", "--porcelain"):
        raise SystemExit("Commit changes before packaging the matching source.")
    pages = sorted((ROOT / "public").iterdir())
    if not pages or not all(p.is_file() and p.read_bytes() ==
                            (ROOT / "dist" / p.name).read_bytes() for p in pages):
        raise SystemExit("Check the build against public/ before packaging.")
    html = (ROOT / "target/Metalingo.html").read_bytes()
    page = (ROOT / "public/index.html").read_text()
    standalone = "\n".join(line for line in page.splitlines()
                            if not line.startswith("<link rel=")).encode()
    if html != standalone:
        raise SystemExit("Portable file does not match public/index.html.")
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "Metalingo.html").write_bytes(html)
    with ZipFile(OUT / "Metalingo-PWA.zip","w",compression=ZIP_DEFLATED) as archive:
        for page in pages:
            archive.write(page, page.name)
    git("archive","--prefix=metalingo/","--format=zip","-o",str(OUT / "Metalingo.zip"),"HEAD")
    git("bundle","create",str(OUT / "Metalingo.bundle"),"HEAD",git("symbolic-ref","HEAD"))
    git("bundle","verify",str(OUT / "Metalingo.bundle"))
    for name in ("Metalingo.zip","Metalingo-PWA.zip"):
        with ZipFile(OUT / name) as archive:
            if archive.testzip() is not None:
                raise SystemExit(f"Damaged archive: {name}")
    print("Exported",git("rev-parse","HEAD"),"to",OUT)

if __name__ == "__main__":
    export()
