"use strict";

function showPythonGuide() {
  const brand = document.querySelector(".brand");
  const guide = document.createElement("button");
  guide.type = "button";
  guide.id = "python-guide";
  guide.setAttribute("aria-haspopup", "dialog");
  guide.textContent = t("推荐 Python 版 · 可核对结构", "Python edition recommended");
  guide.onclick = () => {
    const dialog = element("dialog");
    dialog.id = "python-setup";
    dialog.setAttribute("aria-labelledby", "python-title");
    const title = element("h2", t("推荐使用 Python 后端版", "Recommended Python edition"));
    title.id = "python-title";
    const close = button(t("关闭", "Close"), false, () => dialog.close());
    dialog.append(title, element("p", t(
      "用 ASE 核对结构文件的元素、晶胞、周期边界和固定原子。需要 Python 3.11 或更高版本。",
      "Use ASE to inspect elements, the cell, periodic boundaries and fixed atoms. Requires Python 3.11 or later."
    )), element("p", t(
      "下载同一版本的 .whl 安装包，在下载目录执行以下命令。也可解压源码包后运行 start.bat 或 start.sh。",
      "Download the matching .whl and run these commands in its folder. Alternatively, extract the source archive and run start.bat or start.sh."
    )), element("code", "python -m pip install mlip_web-0.1.0-py3-none-any.whl\npython -m mlip_web"), close);
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  };
  document.getElementById(guide.id)?.remove();
  brand.append(guide);
}

// The HTML builder supplies the Python script bodies, headers and bilingual notes.
function offlinePreview(data) {
  const {task, lang = "zh"} = data;
  const {files, flags, scripts, shell} = offlineData;
  const fail = (field, reason = "invalid") => { throw {field, reason}; };
  const flag = (key, fallback = false) => (data[key] ?? fallback) === true;
  function value(key, fallback = "", required = false) {
    const raw = data[key] === undefined ? fallback : data[key];
    if (typeof raw !== "string" || /[\x00-\x1f]/.test(raw)) fail(key);
    const text = raw.trim();
    if (required && !text) fail(key, "required");
    return text;
  }
  function option(key, choices) {
    const selected = value(key, choices[0]);
    if (!choices.includes(selected)) fail(key);
    return selected;
  }
  function number(key, fallback = "", integer = false, signed = false) {
    const raw = value(key, String(fallback), true);
    const pattern = integer ? /^[+-]?\d+$/ : /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
    const n = Number(raw);
    if (!pattern.test(raw) || Math.abs(n) > Number.MAX_SAFE_INTEGER || (!signed && n <= 0)) fail(key);
    return n;
  }
  function atomList(key) {
    const raw = value(key, "", true);
    if (!/^[1-9]\d*(?:[ ,]+[1-9]\d*)*$/.test(raw)) fail(key);
    const ids = raw.split(/[ ,]+/).map(Number);
    if (!ids.every(Number.isSafeInteger)) fail(key);
    return [...new Set(ids)];
  }
  function structure(config) {
    config.structure = value("structure", "POSCAR", true);
    config.format = option("format", ["auto", "vasp", "cif", "xyz", "extxyz"]);
    config.frame = option("frame", ["last", "first", "index"]);
    if (config.frame === "index") {
      config.frame = number("frame_index", "", true);
      if (config.format === "vasp" && config.frame !== 1) fail("frame_index");
    }
    config.fixed = value("fixed") ? number("fixed", "", true, true) : null;
    if (config.fixed < 0) fail("fixed");
    const track = value("track");
    config.track = !track ? null : /^[A-Z][a-z]?$/.test(track) ? track : atomList("track");
  }
  function singlePoint(config) {
    Object.assign(config, {
      forces: option("forces", ["both", "raw", "constrained"]), per_atom: flag("per_atom"),
      raw_max: flag("raw_max"), csv: flag("csv", true), summary: flag("summary"),
      extxyz: flag("extxyz"), pairs: [], minimum_image: option("distance", ["mic", "direct"]) === "mic",
      stress: option("stress", ["off", "GPa", "eV/A3"])
    });
    const pairs = value("pairs");
    if (pairs) for (const pair of pairs.split(",")) {
      if (!/^\s*[1-9]\d*\s*-\s*[1-9]\d*\s*$/.test(pair)) fail("pairs");
      const ids = pair.split("-").map(Number);
      if (!ids.every(Number.isSafeInteger)) fail("pairs");
      config.pairs.push(ids);
    }
  }
  function relaxation(config) {
    const cell = option("cell", ["fixed", "full", "plane", "custom"]);
    const axes = ["xx", "yy", "zz", "yz", "xz", "xy"];
    let mask = null;
    if (cell === "plane") {
      const plane = option("plane", ["xy", "xz", "yz"]);
      mask = axes.map(axis => [...axis].every(c => plane.includes(c)));
    } else if (cell === "custom") {
      mask = axes.map(axis => flag(axis));
      if (!mask.some(Boolean)) fail("xx", "axis");
    }
    Object.assign(config, {
      method: option("method", ["BFGS", "FIRE", "LBFGS"]),
      fmax: number("fmax", 0.02), maxstep: number("maxstep", 0.2), steps: number("steps", 500, true),
      cell, mask, pressure: cell === "fixed" ? 0 : number("pressure", 0, false, true),
      save_every: number("save_every", 1, true), restart: flag("restart"), extxyz: flag("extxyz")
    });
    const detail = {BFGS: "alpha", FIRE: "fire_dt", LBFGS: "memory"}[config.method];
    config.detail = value(detail) ? number(detail, "", detail === "memory") : null;
  }
  function dynamics(config, resume) {
    const unit = option("length_unit", ["ps", "steps"]);
    const length = number("length", "", unit === "steps");
    Object.assign(config, {resume: resume ? value("checkpoint", "", true) : null, length, length_unit: unit});
    if (resume) return;
    const ensemble = option("ensemble", ["NVT", "NVE", "NPT"]);
    const dt = number("dt", 1);
    const steps = length * 1000 / dt;
    if (unit === "ps" && (steps < 1 || steps > Number.MAX_SAFE_INTEGER ||
        Math.abs(steps - Math.round(steps)) > 1e-8)) fail("length", "fraction");
    Object.assign(config, {
      ensemble, dt, temperature: ensemble === "NVE" ? null : number("temperature"),
      velocity: option("velocity", ["thermal", "input"]), save_every: number("save_every", 5, true),
      log_every: number("log_every", 1, true), track_every: config.track ? number("track_every", 1, true) : 1,
      checkpoint_every: number("checkpoint_every", 1000, true), save_init: flag("save_init"),
      summary: flag("summary"), reference: null, initial: null
    });
    if (config.velocity === "thermal" && (value("initial") || ensemble === "NVE")) {
      config.initial = number("initial");
    }
    config.friction = ensemble === "NVT" ? number("friction", 0.01) : 0.01;
    config.pressure = ensemble === "NPT" ? number("pressure", 0, false, true) : 0;
    config.tdamp = ensemble === "NPT" ? number("tdamp", 100) : 100;
    config.pdamp = ensemble === "NPT" ? number("pdamp", 1000) : 1000;
    config.seed_label = value("seed") || String(crypto.getRandomValues(new BigUint64Array(1))[0]);
    if (new TextEncoder().encode(config.seed_label).length > 128) fail("seed");
    if (flag("height")) {
      if (!config.track) fail("track", "required");
      if (option("reference_mode", ["indices", "surface"]) === "indices") {
        config.reference = atomList("reference");
      } else {
        const symbol = value("surface", "", true);
        if (!/^[A-Z][a-z]?$/.test(symbol)) fail("surface");
        config.reference = [symbol, number("count", "", true)];
      }
    }
  }
  function python() {
    const resume = task === "md" && flag("resume");
    const config = {
      model: value("model", "", true), head: value("head") || null,
      device: option("device", ["cpu", "cuda"]), dtype: option("dtype", ["float32", "float64"]),
      output: value("output", ".") || "."
    };
    if (task !== "sp") for (const key of flags) config[key] = flag(key, true);
    if (!resume) structure(config);
    if (task === "sp") singlePoint(config);
    if (task === "relax") relaxation(config);
    if (task === "md") dynamics(config, resume);
    const script = scripts[task];
    const detailed = flag("comments", true);
    const {header, notes} = script[lang];
    const settings = pythonSettings(config, notes, detailed);
    return (detailed ? header : header.split("\n")[0] + "\n") + settings + "\n\n" + script.body;
  }
  function slurm() {
    const lines = ["#!/usr/bin/env bash"];
    const emit = (key, text) => {
      lines.push(text);
      if (flag("comments", true)) lines.push(shell[lang][key]);
    };
    const positive = /^[1-9]\d*$/;
    function directive(key, name = key, fallback = "", pattern = /^[A-Za-z0-9_.:/%+,\[\]@-]+$/) {
      const text = value(key, fallback);
      if (!text) return;
      if (!pattern.test(text)) fail(key);
      emit(key, "#SBATCH --" + name + "=" + text);
    }
    directive("job", "job-name", "mlip-" + task);
    directive("partition");
    emit("nodes", "#SBATCH --nodes=1");
    emit("ntasks", "#SBATCH --ntasks=1");
    directive("cpus", "cpus-per-task", "2", positive);
    if (value("device") === "cuda") {
      const gpu = value("gpu_type");
      if (gpu && !/^[\p{L}\p{N}_.-]+$/u.test(gpu)) fail("gpu_type");
      const prefix = value("gpu_mode") === "gres" ? "--gres=gpu:" : "--gpus=";
      emit("gpu", "#SBATCH " + prefix + (gpu ? gpu + ":" : "") + "1");
    }
    directive("memory", value("mem_mode") === "cpu" ? "mem-per-cpu" : "mem", "", /^[1-9]\d*[KMGTPkmgpt]?$/);
    directive("time", "time", "", /^(?:\d+-)?\d+:[0-5]\d:[0-5]\d$/);
    for (const key of ["account", "qos", "constraint"]) directive(key);
    if (value("workdir") && !value("workdir").startsWith("/")) fail("workdir");
    directive("workdir", "chdir");
    directive("log", "output", "%x-%j.log");
    directive("error");
    lines.push("", "set -euo pipefail");
    if (value("module")) emit("module", "module load " + shellQuote(value("module")));
    const mode = value("env_mode");
    const path = value("env");
    if (["conda", "venv", "python"].includes(mode) && !path) fail("env", "required");
    if (mode === "conda") {
      emit("conda", 'source "$(conda info --base)/etc/profile.d/conda.sh"');
      emit("env", "conda activate " + shellQuote(path));
    }
    if (mode === "venv") emit("venv", "source " + shellQuote(path.replace(/\/+$/, "") + "/bin/activate"));
    for (const key of ["OMP", "MKL", "OPENBLAS"]) {
      const count = value(key, "1");
      if (!positive.test(count)) fail(key);
      emit(key, "export " + key + "_NUM_THREADS=" + count);
    }
    const executable = mode === "python" ? shellQuote(path) : "python";
    const prefix = value("launch") === "srun" ? "srun " : "";
    emit("launch", prefix + executable + " -u " + files[task]);
    return lines.join("\n") + "\n";
  }
  const result = {};
  for (const [name, build] of [["python", python], ["slurm", slurm]]) {
    if (name === "slurm" && !data.slurm) continue;
    try {
      if (!Object.hasOwn(files, task)) fail("task");
      if (!["zh", "en"].includes(lang)) fail("lang");
      result[name] = {text: build()};
    } catch (error) {
      if (!error.field) throw error;
      result[name] = error;
    }
  }
  return result;
}

function shellQuote(text) {
  return /^[A-Za-z0-9_@%+=:,./-]+$/.test(text) ? text : "'" + text.replaceAll("'", "'\"'\"'") + "'";
}

function pythonLiteral(value, float = false) {
  if (value === null) return "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (Array.isArray(value)) return "[" + value.map(item => pythonLiteral(item)).join(", ") + "]";
  if (typeof value === "string") {
    const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
    const text = value.replaceAll("\\", "\\\\").replaceAll(quote, "\\" + quote)
      .replace(/[\p{C}\p{Z}]/gu, char => {
        if (char === " ") return char;
        const code = char.codePointAt(0);
        const width = code < 256 ? 2 : code < 65536 ? 4 : 8;
        return ({2:"\\x", 4:"\\u", 8:"\\U"})[width] + code.toString(16).padStart(width, "0");
      });
    return quote + text + quote;
  }
  if (!float) return String(value);
  if (Object.is(value, -0)) return "-0.0";
  if (value !== 0 && Math.abs(value) < 0.0001) return value.toExponential().replace(/e-(\d)$/, "e-0$1");
  return Number.isInteger(value) ? value + ".0" : String(value);
}

function pythonSettings(config, notes, detailed) {
  const floats = new Set(["fmax", "maxstep", "temperature", "dt", "initial", "friction"]);
  if (config.length_unit === "ps") floats.add("length");
  if (config.method !== "LBFGS") floats.add("detail");
  if (config.ensemble === "NPT" || (config.cell && config.cell !== "fixed")) floats.add("pressure");
  if (config.ensemble === "NPT") { floats.add("tdamp"); floats.add("pdamp"); }
  const lines = Object.entries(config).map(([key, value]) => {
    const entry = pythonLiteral(key) + ": " + pythonLiteral(value, floats.has(key));
    return detailed ? "    " + entry + ",  # " + notes[key] : entry;
  });
  return detailed ? "C = {\n" + lines.join("\n") + "\n}" : "C = {" + lines.join(",\n ") + "}";
}
