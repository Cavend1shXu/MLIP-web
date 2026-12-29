"""Build the standalone release with Python 3.11+ from the repository root."""
import json
from pathlib import Path

from mlip_web.annotations import SHELL, python_notes, shell_note
from mlip_web.generator import FILES, TRAJECTORY_FLAGS, script_body, script_header

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "mlip_web" / "static"
LANGUAGES = ("zh", "en")


def assets():
    scripts = {}
    for task in FILES:
        scripts[task] = {"body": script_body(task)}
        for lang in LANGUAGES:
            scripts[task][lang] = {
                "header": script_header(task, lang, True),
                "notes": python_notes(task, lang),
            }
    shell = {lang: {key: shell_note(key, lang) for key in SHELL} for lang in LANGUAGES}
    return {"scripts": scripts, "shell": shell, "files": FILES, "flags": TRAJECTORY_FLAGS}


def build():
    def read(name):
        return (STATIC / name).read_text(encoding="utf-8")

    page = read("index.html")
    license_text = (ROOT / "LICENSE").read_text(encoding="utf-8")
    page = page.replace("<!doctype html>", "<!doctype html>\n<!--\n" + license_text + "-->")
    for tag in ('<link rel="stylesheet" href="/style.css">',
                '<script defer src="/help.js"></script>', '<script defer src="/app.js"></script>'):
        if page.count(tag) != 1:
            raise ValueError(f"Expected a single asset tag: {tag}")
        page = page.replace("  " + tag + "\n", "")
    policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'"
    head = f'<meta http-equiv="Content-Security-Policy" content="{policy}">\n'
    styles = read("style.css") + "\n" + read("offline.css")
    data = json.dumps(assets(), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    code = "\n".join(["const offlineData = " + data + ";", read("offline.js"), read("help.js"), read("app.js")])
    if "</script" in code.lower() or "</style" in styles.lower():
        raise ValueError("Unexpected HTML closing tag in a bundled asset")
    page = page.replace("</head>", head + "<style>\n" + styles + "</style>\n</head>")
    return page.replace("</body>", "<script>\n" + code + "</script>\n</body>")


if __name__ == "__main__":
    path = ROOT / "MLIP-web.html"
    path.write_text(build(), encoding="utf-8", newline="\n")
    print(path.name)
