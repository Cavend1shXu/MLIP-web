"""Command-line access to the same input renderer used by the WebUI."""
import argparse
import ast
from contextlib import ExitStack
import json
from pathlib import Path
import sys

from .generator import FILES, TRAJECTORY_FLAGS, InvalidField, render, slurm


COMMON = {"task", "lang", "comments", "device", "slurm"}
PYTHON = {"model", "head", "dtype", "output"}
STRUCTURE = {"structure", "format", "frame", "fixed", "track"}
TASK_FIELDS = {
    "sp": {"forces", "per_atom", "raw_max", "csv", "summary", "extxyz", "pairs", "distance", "stress"},
    "relax": {"method", "fmax", "maxstep", "steps", "cell", "save_every", "restart", "extxyz"},
    "md": {"ensemble", "length", "length_unit", "dt", "velocity", "seed", "save_every", "log_every",
           "checkpoint_every", "save_init", "summary", "height", "resume"},
}
SLURM = {"job", "partition", "cpus", "memory", "mem_mode", "time",
         "account", "qos", "constraint", "workdir", "log", "error", "module", "env_mode",
         "OMP", "MKL", "OPENBLAS", "launch"}
FLAGS = {"comments", "slurm", "per_atom", "raw_max", "csv", "summary", "extxyz", "restart",
         "xx", "yy", "zz", "yz", "xz", "xy", "save_init", "height", "resume", *TRAJECTORY_FLAGS}
OPTIONS = {"gpu_mode": ("gpus", "gres"), "mem_mode": ("node", "cpu"),
           "env_mode": ("default", "conda", "venv", "python"), "launch": ("python", "srun"),
           "device": ("cpu", "cuda"), "lang": ("zh", "en")}


def request_fields(pairs):
    """Reject duplicate keys before a later value can silently replace a setting."""
    data = {}
    for key, value in pairs:
        if key in data:
            raise ValueError(f"duplicate field: {key}")
        if key in FLAGS:
            if not isinstance(value, bool):
                raise ValueError(f"{key}: expected true or false")
        elif type(value) in (int, float):
            value = str(value)
        elif not isinstance(value, str):
            raise ValueError(f"{key}: expected a string or number")
        if key in OPTIONS and value not in OPTIONS[key]:
            raise InvalidField(key)
        data[key] = value
    return data


def python_fields(data):
    """Reject inactive settings that the form normally hides."""
    task = data["task"]
    if task == "md" and data.get("resume"):
        return PYTHON | {"resume", "checkpoint", "length", "length_unit"}
    fields = PYTHON | STRUCTURE | TASK_FIELDS[task]
    if data.get("frame") == "index":
        fields.add("frame_index")
    if task == "relax":
        cell = data.get("cell", "fixed")
        if cell != "fixed":
            fields.add("pressure")
        if cell == "plane":
            fields.add("plane")
        if cell == "custom":
            fields.update({"xx", "yy", "zz", "yz", "xz", "xy"})
        detail = {"BFGS": "alpha", "FIRE": "fire_dt", "LBFGS": "memory"}
        fields.add(detail.get(data.get("method", "BFGS"), "alpha"))
    if task == "md":
        ensemble = data.get("ensemble", "NVT")
        if ensemble != "NVE":
            fields.add("temperature")
        if ensemble == "NVT":
            fields.add("friction")
        if ensemble == "NPT":
            fields.update({"pressure", "tdamp", "pdamp"})
        if data.get("velocity", "thermal") == "thermal":
            fields.add("initial")
        if data.get("track"):
            fields.add("track_every")
        if data.get("height"):
            fields.add("reference_mode")
            if data.get("reference_mode") == "surface":
                fields.update({"surface", "count"})
            else:
                fields.add("reference")
    return fields


def generate(data, slurm_only=False):
    task = data.get("task")
    if task not in FILES:
        raise InvalidField("task")
    include_slurm = slurm_only or data.get("slurm", False)
    allowed = COMMON.copy()
    if include_slurm:
        allowed.update(SLURM)
        if data.get("device") == "cuda":
            allowed.update({"gpu_mode", "gpu_type"})
        if data.get("env_mode", "default") != "default":
            allowed.add("env")
    if not slurm_only:
        allowed.update(python_fields(data))
        if task != "sp":
            allowed.update(TRAJECTORY_FLAGS)
    extra = data.keys() - allowed
    if extra:
        raise ValueError("unexpected fields: " + ", ".join(sorted(extra)))
    scripts = {}
    if not slurm_only:
        source = render(data)
        ast.parse(source, filename=FILES[task])
        scripts[FILES[task]] = source
    if include_slurm:
        scripts["run.sh"] = slurm(data)
    return scripts


def export(scripts, destination):
    destination.mkdir(parents=True, exist_ok=True)
    created = []
    try:
        with ExitStack() as stack:
            handles = {}
            for name in scripts:
                path = destination / name
                handles[name] = stack.enter_context(path.open("xb"))
                created.append(path)
            for name, source in scripts.items():
                handles[name].write(source.encode("utf-8"))
    except OSError:
        for path in created:
            path.unlink()
        raise
    return created


def main():
    parser = argparse.ArgumentParser(description="Generate ASE/MACE and Slurm inputs from a JSON object.")
    parser.add_argument("request", nargs="?", type=Path, help="UTF-8 JSON file (default: standard input)")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dest", type=Path, help="directory for new files, without overwriting")
    mode.add_argument("--preview", action="store_true", help="print a JSON map of filenames to source")
    parser.add_argument("--slurm-only", action="store_true", help="write only run.sh for the specified task")
    args = parser.parse_args()
    try:
        raw = args.request.read_bytes() if args.request else sys.stdin.buffer.read()
        data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=request_fields)
        if not isinstance(data, dict):
            raise ValueError("expected a JSON object")
        scripts = generate(data, args.slurm_only)
        if args.preview:
            sys.stdout.buffer.write((json.dumps(scripts, ensure_ascii=False) + "\n").encode("utf-8"))
        else:
            for path in export(scripts, args.dest):
                print(path)
    except InvalidField as error:
        parser.error(f"{error.field}: {error.reason}")
    except (OSError, ValueError, SyntaxError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
