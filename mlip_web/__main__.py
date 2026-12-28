"""Local HTTP entry point. No user-supplied paths are opened by the server."""
import argparse
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import StringIO
import json
from pathlib import Path
import threading
import webbrowser

from ase.constraints import FixAtoms, FixScaled
from ase.io import read

from .generator import previews

STATIC = Path(__file__).with_name("static")
ASSETS = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
          "/help.js": ("help.js", "text/javascript"),
          "/style.css": ("style.css", "text/css")}


def inspect_structure(data):
    name = data["name"].lower()
    fmt = data["format"]
    if fmt == "auto":
        fmt = "vasp" if name.startswith(("poscar", "contcar")) else Path(name).suffix[1:]
    if fmt not in ("vasp", "cif", "xyz", "extxyz"):
        raise ValueError("Format")
    text = data["text"]
    if fmt == "xyz" and "Lattice=" in text:
        fmt = "extxyz"
    frame = data["frame"]
    index = -1 if frame == "last" else 0 if frame == "first" else int(data["frame_index"]) - 1
    if frame == "index" and index < 0:
        raise ValueError("Index")
    atoms = read(StringIO(text), format=fmt, index=index)
    fixed, partial = set(), set()
    for constraint in atoms.constraints:
        if isinstance(constraint, FixAtoms):
            fixed.update(map(int, constraint.get_indices()))
        elif isinstance(constraint, FixScaled):
            partial.update(map(int, constraint.get_indices()))
    return {"format": fmt, "elements": dict(Counter(atoms.get_chemical_symbols())),
            "total": len(atoms), "fixed": sorted(i + 1 for i in fixed),
            "partial": sorted(i + 1 for i in partial - fixed),
            "cell": atoms.cell.array.tolist(), "pbc": atoms.pbc.tolist()}


class Handler(BaseHTTPRequestHandler):
    def send_data(self, content, mime, status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(content)

    def local_request(self):
        host = f"127.0.0.1:{self.server.server_port}"
        return self.headers.get("Host") == host and self.headers.get("Origin", "http://" + host) == "http://" + host

    def do_GET(self):
        if self.path == "/favicon.ico":
            return self.send_data(b"", "image/x-icon", 204)
        if not self.local_request() or self.path not in ASSETS:
            return self.send_error(404)
        name, mime = ASSETS[self.path]
        self.send_data((STATIC / name).read_bytes(), mime)

    def do_POST(self):
        if not self.local_request() or self.headers.get_content_type() != "application/json":
            return self.send_error(403)
        if self.path not in ("/preview", "/inspect"):
            return self.send_error(404)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= (16 * 1024**2 if self.path == "/inspect" else 65536):
                return self.send_error(413)
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError
            response = previews(data) if self.path == "/preview" else inspect_structure(data)
            body = json.dumps(response, allow_nan=False).encode("utf-8")
        except Exception:
            # ASE readers raise format-specific exceptions. Never return uploaded contents.
            return self.send_data(b'{"error":"invalid"}', "application/json", 400)
        self.send_data(body, "application/json")


def main():
    parser = argparse.ArgumentParser(description="MLIP-web | local script generator")
    parser.add_argument("--port", type=int, default=0, help="Default: choose a free port")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"MLIP-web  {url}  (Ctrl+C to stop)", flush=True)
        if not args.no_browser:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
