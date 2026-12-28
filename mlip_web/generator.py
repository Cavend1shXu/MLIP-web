"""Validate form values and render standalone scripts without loading any weights."""
from pathlib import Path
import math
import re
import secrets
import shlex

from .annotations import python_settings, shell_note

TEMPLATES = Path(__file__).with_name("templates")
FILES = {"sp": "sp.py", "relax": "relax.py", "md": "md.py"}
TRAJECTORY_FLAGS = ("save_traj", "save_xyz", "save_xdatcar")


class InvalidField(ValueError):
    def __init__(self, field, reason="invalid"):
        self.field, self.reason = field, reason
        super().__init__(field)


def read_template(name):
    return (TEMPLATES / (name + ".txt")).read_text(encoding="utf-8")


def render(data):
    task = data.get("task")
    if task not in FILES:
        raise InvalidField("task")
    config = {}

    def value(key, default="", required=False):
        raw = data.get(key, default)
        if not isinstance(raw, str) or any(ord(c) < 32 for c in raw):
            raise InvalidField(key)
        raw = raw.strip()
        if required and not raw:
            raise InvalidField(key, "required")
        return raw

    def option(key, choices):
        selected = value(key, choices[0])
        if selected not in choices:
            raise InvalidField(key)
        return selected

    def number(key, default=None, integer=False, signed=False):
        raw = value(key, "" if default is None else str(default), True)
        try:
            n = int(raw) if integer else float(raw)
            if not math.isfinite(n) or abs(n) > 2**53 - 1 or (not signed and n <= 0):
                raise ValueError
        except (ValueError, OverflowError):
            raise InvalidField(key) from None
        return n

    def flag(key, default=False):
        return data.get(key, default) is True

    def atom_list(key):
        raw = value(key, required=True)
        if not re.fullmatch(r"[1-9]\d*(?:[ ,]+[1-9]\d*)*", raw):
            raise InvalidField(key)
        return list(dict.fromkeys(map(int, re.split(r"[ ,]+", raw))))

    def selection():
        raw = value("track")
        if not raw:
            return None
        if re.fullmatch("[A-Z][a-z]?", raw):
            return raw
        return atom_list("track")

    lang = option("lang", ["zh", "en"])
    resume = task == "md" and flag("resume")
    config.update(
        model=value("model", required=True), head=value("head") or None,
        device=option("device", ["cpu", "cuda"]),
        dtype=option("dtype", ["float32", "float64"]),
        output=value("output", ".") or ".",
    )
    if task != "sp":
        config.update({key: flag(key, True) for key in TRAJECTORY_FLAGS})
    if not resume:
        config.update(structure=value("structure", "POSCAR", True),
                      format=option("format", ["auto", "vasp", "cif", "xyz", "extxyz"]),
                      frame=option("frame", ["last", "first", "index"]),
                      fixed=None)
        if config["frame"] == "index":
            config["frame"] = number("frame_index", integer=True)
            if config["format"] == "vasp" and config["frame"] != 1:
                raise InvalidField("frame_index")
        if value("fixed"):
            config["fixed"] = number("fixed", integer=True, signed=True)
            if config["fixed"] < 0:
                raise InvalidField("fixed")
        config["track"] = selection()
    if task == "sp":
        config.update(forces=option("forces", ["both", "raw", "constrained"]),
                      per_atom=flag("per_atom"), raw_max=flag("raw_max"),
                      csv=flag("csv", True), summary=flag("summary"),
                      extxyz=flag("extxyz"), pairs=[],
                      minimum_image=option("distance", ["mic", "direct"]) == "mic",
                      stress=option("stress", ["off", "GPa", "eV/A3"]))
        if value("pairs"):
            for pair in value("pairs").split(","):
                if not re.fullmatch(r"\s*[1-9]\d*\s*-\s*[1-9]\d*\s*", pair):
                    raise InvalidField("pairs")
                config["pairs"].append([int(i) for i in pair.split("-")])
    elif task == "relax":
        mode = option("cell", ["fixed", "full", "plane", "custom"])
        axes = ["xx", "yy", "zz", "yz", "xz", "xy"]
        mask = None
        if mode == "plane":
            plane = option("plane", ["xy", "xz", "yz"])
            mask = [all(c in plane for c in axis) for axis in axes]
        elif mode == "custom":
            mask = [flag(axis) for axis in axes]
            if not any(mask):
                raise InvalidField("xx", "axis")
        config.update(method=option("method", ["BFGS", "FIRE", "LBFGS"]),
                      fmax=number("fmax", 0.02), maxstep=number("maxstep", 0.2),
                      steps=number("steps", 500, True), cell=mode, mask=mask,
                      pressure=number("pressure", 0, signed=True) if mode != "fixed" else 0,
                      save_every=number("save_every", 1, True),
                      restart=flag("restart"), extxyz=flag("extxyz"))
        detail = {"BFGS": "alpha", "FIRE": "fire_dt", "LBFGS": "memory"}[config["method"]]
        config["detail"] = number(detail, integer=detail == "memory") if value(detail) else None
    else:
        length_unit = option("length_unit", ["ps", "steps"])
        length = number("length", integer=length_unit == "steps")
        config.update(resume=value("checkpoint", required=True) if resume else None,
                      length=length, length_unit=length_unit)
        if not resume:
            ensemble = option("ensemble", ["NVT", "NVE", "NPT"])
            dt = number("dt", 1)
            if length_unit == "ps":
                steps = length * 1000 / dt
                if not 1 <= steps <= 2**53 - 1 or abs(steps - round(steps)) > 1e-8:
                    raise InvalidField("length", "fraction")
            config.update(ensemble=ensemble, dt=dt,
                          temperature=number("temperature") if ensemble != "NVE" else None,
                          velocity=option("velocity", ["thermal", "input"]),
                          save_every=number("save_every", 5, True),
                          log_every=number("log_every", 1, True),
                          track_every=number("track_every", 1, True) if config["track"] else 1,
                          checkpoint_every=number("checkpoint_every", 1000, True),
                          save_init=flag("save_init"), summary=flag("summary"),
                          reference=None)
            config["initial"] = None
            if config["velocity"] == "thermal" and (value("initial") or ensemble == "NVE"):
                config["initial"] = number("initial")
            # Keep the other ensembles' defaults editable in downloaded scripts.
            config.update(friction=number("friction", .01) if ensemble == "NVT" else .01,
                          pressure=number("pressure", 0, signed=True) if ensemble == "NPT" else 0,
                          tdamp=number("tdamp", 100) if ensemble == "NPT" else 100,
                          pdamp=number("pdamp", 1000) if ensemble == "NPT" else 1000)
            seed = value("seed") or str(secrets.randbits(64))
            if len(seed.encode()) > 128:
                raise InvalidField("seed")
            config["seed_label"] = seed
            if flag("height"):
                if not config["track"]:
                    raise InvalidField("track", "required")
                if option("reference_mode", ["indices", "surface"]) == "indices":
                    config["reference"] = atom_list("reference")
                else:
                    element = value("surface", required=True)
                    if not re.fullmatch("[A-Z][a-z]?", element):
                        raise InvalidField("surface")
                    config["reference"] = [element, number("count", integer=True)]
    detailed = flag("comments", True)
    return (script_header(task, lang, detailed) + python_settings(task, config, lang, detailed)
            + "\n\n" + script_body(task))


def script_header(task, lang, detailed):
    labels = {"sp": ("单点能", "Single point"), "relax": ("结构弛豫", "Relaxation"),
              "md": ("分子动力学", "Molecular dynamics")}
    title = labels[task][lang == "en"]
    header = f"# {title} | ASE + MACE\n"
    if detailed:
        header += ("# 路径相对于脚本目录。原子编号从 1 开始，力的单位为 eV/Å。\n"
                   "# 时间单位 fs，温度 K，压力 GPa，能量 eV。\n" if lang == "zh" else
                   "# Paths are relative to this script. Atom IDs start at 1. Forces use eV/Å.\n"
                   "# Time: fs, temperature: K, pressure: GPa, energy: eV.\n")
        notes = {
            "sp": ("# 原始力保留固定原子的受力。约束后力用于最大可动力统计。\n"
                   "# 最小镜像距离只沿周期方向折回。应力按 xx yy zz yz xz xy 输出。",
                   "# Raw forces include fixed sites. Use constrained forces for the mobile maximum.\n"
                   "# Minimum-image distances respect PBC. Stress order: xx yy zz yz xz xy."),
            "relax": ("# fmax 是收敛阈值。maxstep 限制每次优化的位移。\n"
                      "# 变胞掩码按 xx yy zz yz xz xy 排列，固定原子随晶格形变。",
                      "# fmax is the convergence threshold. maxstep limits each optimization step.\n"
                      "# Cell mask: xx yy zz yz xz xy. Fixed atoms follow the cell deformation."),
            "md": ("# length 是累计目标。续算恢复原速度、随机数状态及积分器变量。\n"
                   "# 每个保存间隔均以步数计。表层高度以初始选定原子的逐帧平均 Z 为基准。",
                   "# length is the cumulative target. Resume restores momenta, RNG and integrator state.\n"
                   "# Intervals count steps. Height uses the current mean Z of the initial reference group.")
        }
        header += notes[task][lang == "en"] + "\n"
    return header


def script_body(task):
    code = read_template("common") + "\n"
    if task != "sp":
        code += read_template("trajectories") + "\n\n"
    code += read_template(task)
    return code


def slurm(data):
    task = data.get("task")
    if task not in FILES:
        raise InvalidField("task")
    lines = ["#!/usr/bin/env bash"]
    detailed = data.get("comments", True)
    lang = data.get("lang", "zh")

    def emit(key, line):
        lines.append(line)
        if detailed:
            # Slurm parses directives separately from Bash. Keep comments on their own lines.
            lines.append(shell_note(key, lang))

    def get(key, default=""):
        raw = data.get(key, default)
        if not isinstance(raw, str) or any(ord(c) < 32 for c in raw):
            raise InvalidField(key)
        return raw.strip()

    def directive(key, name, default="", pattern=r"[A-Za-z0-9_.:/%+,\[\]@-]+"):
        value = get(key, default)
        if value:
            if not re.fullmatch(pattern, value):
                raise InvalidField(key)
            emit(key, f"#SBATCH --{name}={value}")

    directive("job", "job-name", "mlip-" + task)
    directive("partition", "partition")
    emit("nodes", "#SBATCH --nodes=1")
    emit("ntasks", "#SBATCH --ntasks=1")
    directive("cpus", "cpus-per-task", "2", r"[1-9]\d*")
    if get("device") == "cuda":
        gpu = get("gpu_type")
        if gpu and not re.fullmatch(r"[\w.-]+", gpu):
            raise InvalidField("gpu_type")
        gpu = gpu + ":" if gpu else ""
        if get("gpu_mode") == "gres":
            emit("gpu", f"#SBATCH --gres=gpu:{gpu}1")
        else:
            emit("gpu", f"#SBATCH --gpus={gpu}1")
    directive("memory", "mem-per-cpu" if get("mem_mode") == "cpu" else "mem", pattern=r"[1-9]\d*[KMGTPkmgpt]?")
    directive("time", "time", pattern=r"(?:\d+-)?\d+:[0-5]\d:[0-5]\d")
    for key in ("account", "qos", "constraint"):
        directive(key, key)
    if get("workdir") and not get("workdir").startswith("/"):
        raise InvalidField("workdir")
    directive("workdir", "chdir")
    directive("log", "output", "%x-%j.log")
    directive("error", "error")
    lines.extend(["", "set -euo pipefail"])
    if get("module"):
        emit("module", "module load " + shlex.quote(get("module")))
    env = get("env_mode")
    path = get("env")
    if env in ("conda", "venv", "python") and not path:
        raise InvalidField("env", "required")
    if env == "conda":
        emit("conda", 'source "$(conda info --base)/etc/profile.d/conda.sh"')
        emit("env", "conda activate " + shlex.quote(path))
    if env == "venv":
        emit("venv", "source " + shlex.quote(path.rstrip("/") + "/bin/activate"))
    for name in ("OMP", "MKL", "OPENBLAS"):
        count = get(name, "1")
        if not re.fullmatch(r"[1-9]\d*", count):
            raise InvalidField(name)
        emit(name, f"export {name}_NUM_THREADS={count}")
    executable = shlex.quote(path) if env == "python" else "python"
    prefix = "srun " if get("launch") == "srun" else ""
    emit("launch", f"{prefix}{executable} -u {FILES[task]}")
    return "\n".join(lines) + "\n"


def previews(data):
    results = {}
    for name, build in (("python", render), ("slurm", slurm)):
        if name == "slurm" and not data.get("slurm"):
            continue
        try:
            results[name] = {"text": build(data)}
        except InvalidField as exc:
            results[name] = {"field": exc.field, "reason": exc.reason}
    return results
