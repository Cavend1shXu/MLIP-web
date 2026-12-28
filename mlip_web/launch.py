"""Bootstrap the repository launchers without changing the system Python."""
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path
import subprocess
import sys
import venv


def has_ase():
    try:
        release = version("ase").split(".")
        return int(release[0]) == 3 and int(release[1]) >= 29
    except (PackageNotFoundError, ValueError, IndexError):
        return False


def main():
    if sys.version_info < (3, 11):
        sys.exit("MLIP-web requires Python 3.11 or newer.")
    if "--help" in sys.argv or "-h" in sys.argv:
        print("Usage: start.bat or ./start.sh [--port PORT] [--no-browser]")
        return
    if has_ase():
        from .__main__ import main as serve
        serve()
        return

    root = Path(__file__).resolve().parent.parent
    environment = root / ".venv"
    python = environment / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
    try:
        if not python.is_file():
            print("Creating .venv for MLIP-web...", flush=True)
            venv.create(environment, with_pip=True)
        print("Installing the WebUI and ASE in .venv...", flush=True)
        subprocess.run([str(python), "-m", "pip", "install", str(root)], check=True)
        return subprocess.call([str(python), "-m", "mlip_web", *sys.argv[1:]])
    except (OSError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Could not prepare the local environment: {exc}")


if __name__ == "__main__":
    sys.exit(main())
