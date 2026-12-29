"use strict";
const $ = id => document.getElementById(id);
const standalone = typeof offlinePreview === "function";
function preference(key, fallback) {
  try { return localStorage.getItem(key) || fallback; }
  catch { return fallback; }
}
function remember(key, value) {
  try { localStorage.setItem(key, value); }
  catch { /* Local file storage may be disabled. Keep the current session usable. */ }
}
let lang = preference("language", "zh");
let theme = preference("theme", "light");
const t = (zh, en) => lang === "zh" ? zh : en;
const tasks = {sp: ["单点能", "Single point"], relax: ["结构弛豫", "Relaxation"], md: ["分子动力学", "Molecular dynamics"]};
const sharedDefaults = {structure: "POSCAR", format: "auto", frame: "last", device: "cpu", dtype: "float32", output: ".", comments: true};
const trajectoryDefaults = {save_traj: true, save_xyz: true, save_xdatcar: true};
let shared = {...sharedDefaults};
const defaults = {
  sp: {forces: "both", csv: true, stress: "off", distance: "mic"},
  relax: {...trajectoryDefaults, method: "BFGS", cell: "fixed", fmax: "0.02", maxstep: "0.2", steps: "500", plane: "xy", pressure: "0", save_every: "1"},
  md: {...trajectoryDefaults, ensemble: "NVT", dt: "1", length_unit: "ps", velocity: "thermal", friction: "0.01", pressure: "0", tdamp: "100", pdamp: "1000", log_every: "1", save_every: "5", track_every: "1", checkpoint_every: "1000", reference_mode: "indices"},
  slurm: {cpus: "2", gpu_mode: "gpus", mem_mode: "node", log: "%x-%j.log", env_mode: "default", launch: "python", OMP: "1", MKL: "1", OPENBLAS: "1"}
};
let task = "sp", tab = "python", view = "parameters", result = {}, inspected = null;
const drafts = {};
const expanded = new Set();
const sharedKeys = new Set([...Object.keys(shared), "frame_index", "fixed", "model", "head"]);
let values;
function reset() {
  drafts[task] = {...defaults[task], ...defaults.slurm, job: "mlip-" + task};
  values = {...shared, ...drafts[task]};
  inspected = null;
  tab = "python";
  expanded.clear();
  draw();
}

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(label, active, click) {
  const node = element("button", label);
  node.type = "button";
  node.setAttribute("aria-pressed", active);
  node.onclick = click;
  return node;
}
function group(title, id) {
  const wrapper = element(id ? "details" : "div", "", "group");
  if (id) {
    wrapper.open = expanded.has(id);
    wrapper.ontoggle = () => wrapper.open ? expanded.add(id) : expanded.delete(id);
  }
  const grid = element("div", "", "grid");
  wrapper.append(element(id ? "summary" : "h2", title), grid);
  $("form").append(wrapper);
  return grid;
}
function field(grid, key, title, options = {}) {
  const wrapper = element("div", "", options.wide ? "wide" : "");
  const caption = element("div", "", "field-caption");
  const label = element("label", title);
  label.htmlFor = key;
  const help = helpButton(key, title, options.choices);
  caption.append(label, help);
  wrapper.append(caption);
  const input = element(options.choices ? "select" : "input");
  input.id = key;
  if (options.choices) {
    for (const [value, name] of Object.entries(options.choices)) input.add(new Option(name, value));
  } else {
    input.type = options.type || "text";
    input.placeholder = options.placeholder || "";
    if (input.type === "number") input.step = "any";
  }
  input.value = values[key] ?? "";
  if (input.type === "checkbox") {
    input.checked = !!values[key];
    label.prepend(input);
  } else wrapper.append(input);
  const update = () => {
    const value = input.type === "checkbox" ? input.checked : input.value;
    values[key] = value;
    (sharedKeys.has(key) ? shared : drafts[task])[key] = value;
    if (["format","frame","frame_index"].includes(key)) inspected = null;
    if (key === "temperature" && $("initial")) $("initial").placeholder = value;
    if (key === "track" && $("track_every")) $("track_every").disabled = !value;
    if (options.redraw) draw();
    else refresh();
  };
  input.oninput = update;
  if (options.hint) wrapper.append(element("div", options.hint, "hint"));
  grid.append(wrapper);
  return wrapper;
}
const select = (g,k,title,choices,redraw=false,wide=false) => field(g,k,title,{choices,redraw,wide});
const num = (g,k,title,placeholder="") => field(g,k,title,{type:"number",placeholder});
const check = (g,k,title,redraw=false) => field(g,k,title,{type:"checkbox",redraw});
const note = (g,text) => g.append(element("p",text,"note"));
const wide = (g,k,title,placeholder="") => field(g,k,title,{wide:true,placeholder});

function structure(g) {
  const path = wide(g,"structure",t("结构文件路径","Structure path"));
  if (!standalone) addInspection(g, path);
  select(g,"format",t("格式","Format"),{auto:t("自动识别","Auto"),vasp:"VASP",cif:"CIF",xyz:"XYZ",extxyz:"extXYZ"},true);
  select(g,"frame",t("结构帧","Frame"),{last:t("末帧","Last"),first:t("首帧","First"),index:t("指定帧","Index")},true);
  if (values.frame === "index") num(g,"frame_index",t("帧号（从 1 开始）","Frame number (1-based)"));
  const box = element("div","","note");
  box.id = "inspection";
  g.append(box);
  showInspection();
}
function addInspection(g, path) {
  const inspect = element("button",t("导入核对","Inspect file"));
  inspect.id = "inspect";
  inspect.type = "button";
  const file = element("input");
  file.type = "file";
  file.hidden = true;
  inspect.onclick = () => file.click();
  path.prepend(inspect);
  g.append(file);
  file.onchange = async () => {
    const source = file.files[0];
    if (!source) return;
    const box = $("inspection");
    box.textContent = t("读取中…","Reading…");
    try {
      const data = await request("/inspect", {name:source.name, text:await source.text(),
        format:values.format, frame:values.frame, frame_index:values.frame_index});
      inspected = {name:source.name, data};
      showInspection();
    } catch {
      inspected = null;
      box.textContent = t("无法读取，请检查文件格式和帧号。","Check the file format and frame number.");
      box.classList.add("bad");
    }
    file.value = "";
  };
}
function showInspection() {
  const box = $("inspection");
  if (!box) return;
  box.classList.remove("bad");
  const a = inspected?.data;
  const fmt = values.format;
  const warn = fmt === "cif" || (fmt === "auto" && /\.cif$/i.test(values.structure))
    ? t("常规 CIF 不保留 VASP 固定标记。","Standard CIF omits VASP constraints.")
    : fmt === "xyz" || (fmt === "auto" && /\.xyz$/i.test(values.structure))
      ? t("普通 XYZ 无晶胞时按非周期体系处理。","Plain XYZ without a cell is non-periodic.") : "";
  if (!a) {
    box.textContent = warn || t("运行时读取结构及固定约束。","Structure and constraints are read at runtime.");
    return;
  }
  const elements = Object.entries(a.elements).map(([k,v]) => k+" × "+v).join("  ·  ");
  const cell = a.cell.map(row => row.map(n => n.toFixed(3)).join("  ")).join("\n");
  const fixed = a.fixed.length, partial = a.partial.length;
  box.textContent = inspected.name + "  ·  " + elements + "\n" +
    t("固定 "+fixed+"  ·  部分固定 "+partial+"  ·  自由 "+(a.total-fixed-partial),
      fixed+" fixed  ·  "+partial+" partial  ·  "+(a.total-fixed-partial)+" free") +
    "\n" + t("晶胞 (Å)","Cell (Å)") + "  ·  PBC " + a.pbc.map(x => x?"T":"F").join(" ") +
    "\n" + cell + "\n" + (a.format === "cif" ? t("常规 CIF 不保留 VASP 固定标记。","Standard CIF omits VASP constraints.") :
      a.format === "xyz" ? t("无晶胞，按非周期体系处理。","No cell. Non-periodic system.") :
      (!fixed && !partial ? t("未检测到固定约束。","No fixed atoms detected.") : "")) +
    "\n" + t("仅核对本地文件，脚本使用上方路径。","Preview only. The script uses the path above.");
}

function singlePoint() {
  const g = group(t("能量与受力","Energy and forces"));
  select(g,"forces",t("原子力","Forces"),{both:t("原始力 + 约束后力","Raw + constrained"),raw:t("原始力","Raw"),constrained:t("约束后力","Constrained")});
  select(g,"stress",t("应力","Stress"),{off:t("关闭","Off"),GPa:"GPa","eV/A3":"eV/Å³"});
  wide(g,"track",t("关注原子 · 编号或元素","Atoms · IDs or element"),"1, 2 / Cu");
  const extra = group(t("原子间距与输出","Distances and output"),"output");
  wide(extra,"pairs",t("原子对 · 留空关闭","Atom pairs · optional"),"1-2, 3-4");
  select(extra,"distance",t("距离算法","Distance"),{mic:t("最小镜像","Minimum image"),direct:t("直接距离","Direct")},false,true);
  check(extra,"per_atom",t("每原子平均势能","Energy per atom"));
  check(extra,"raw_max",t("最大原始力","Maximum raw force"));
  check(extra,"csv","forces.csv");
  check(extra,"summary","summary.json");
  check(extra,"extxyz","sp.extxyz");
}
function trajectoryOptions(grid) {
  note(grid, t("轨迹文件", "Trajectories") + " · trajectories/" + task + "/");
  const formats = element("div", "", "checklist");
  grid.append(formats);
  check(formats, "save_traj", "ASE .traj");
  check(formats, "save_xyz", "OVITO .xyz");
  check(formats, "save_xdatcar", "XDATCAR");
}
function relaxation() {
  const g = group(t("优化参数","Optimization"));
  select(g,"method",t("优化器","Optimizer"),{BFGS:"BFGS",FIRE:"FIRE",LBFGS:"L-BFGS"},true);
  select(g,"cell",t("晶胞模式","Cell mode"),{fixed:t("固定晶胞","Fixed"),full:t("全晶胞","Full"),plane:t("面内","In-plane"),custom:t("自定义","Custom")},true);
  num(g,"fmax",t("受力阈值 (eV/Å)","Force threshold (eV/Å)"));
  num(g,"steps",t("最大步数","Max steps"));
  if (values.cell === "plane") select(g,"plane",t("平面","Plane"),{xy:"XY",xz:"XZ",yz:"YZ"});
  if (values.cell === "custom") {
    const axes = element("div","","checklist");
    g.append(axes);
    for (const axis of ["xx","yy","zz","yz","xz","xy"]) check(axes,axis,axis);
  }
  if (values.cell !== "fixed") {
    num(g,"pressure",t("外压 (GPa)","Pressure (GPa)"));
    note(g,t("变胞需要应力输出。固定原子会随晶格形变。","Cell relaxation requires stress. Fixed atoms follow cell deformation."));
  }
  const extra = group(t("优化器与输出","Optimizer and output"),"output");
  num(extra,"maxstep",t("单步最大位移 (Å)","Max displacement (Å)"));
  if (values.method === "BFGS") num(extra,"alpha",t("初始曲率","Initial curvature"),"70");
  if (values.method === "FIRE") num(extra,"fire_dt",t("初始步长","Initial step"),"0.1");
  if (values.method === "LBFGS") num(extra,"memory",t("历史长度","History length"),"100");
  num(extra,"save_every",t("轨迹间隔 · 步","Trajectory interval"));
  trajectoryOptions(extra);
  wide(extra,"track",t("跟踪原子 · 编号或元素","Track atoms · IDs or element"),"1 / Cu");
  check(extra,"restart",t("优化器重启文件","Optimizer restart"));
  check(extra,"extxyz","relax.extxyz");
}
function dynamics() {
  const g = group(t("动力学参数","Dynamics"));
  const mode = values.ensemble;
  if (!values.resume) {
    select(g,"ensemble",t("系综与算法","Ensemble"),{NVT:"NVT · Langevin",NVE:"NVE · Verlet",NPT:"NPT · MTK"},true,true);
    if (mode !== "NVE") num(g,"temperature",t("目标温度 (K)","Temperature (K)"));
    num(g,"dt",t("时间步长 (fs)","Time step (fs)"));
  }
  select(g,"length_unit",t("长度单位","Length unit"),{ps:"ps",steps:t("步数","Steps")},true);
  num(g,"length",values.length_unit === "ps" ? t("总时长 (ps)","Total time (ps)") : t("总步数","Total steps"));
  const length = element("p","","note");
  length.id = "duration";
  g.append(length);
  if (values.resume) {
    note(g,t("填写累计目标，运行时从检查点恢复原参数与积分器状态。","Enter the cumulative target. The script restores parameters and integrator state."));
    trajectoryOptions(g);
    return;
  }
  if (mode === "NPT") {
    num(g,"pressure",t("目标压力 (GPa)","Pressure (GPa)"));
    note(g,t("MTK 需要无固定约束的三维周期晶胞与应力输出。","MTK requires an unconstrained 3D periodic cell and stress."));
  }
  wide(g,"seed",t("随机种子","Random seed"),t("留空自动生成","Automatic if blank"));
  const extra = group(t("初速度与控温","Velocities and thermostat"),"thermal");
  select(extra,"velocity",t("初速度","Velocities"),{thermal:"Maxwell–Boltzmann",input:t("读取结构文件","From structure")},true,true);
  if (values.velocity === "thermal") num(extra,"initial",t("初始温度 (K)","Initial temperature (K)"),mode === "NVE" ? "" : values.temperature);
  if (mode === "NVT") num(extra,"friction",t("摩擦系数 (fs⁻¹)","Friction (fs⁻¹)"));
  if (mode === "NPT") {
    num(extra,"tdamp",t("控温时间 · 步","Thermostat · steps"));
    num(extra,"pdamp",t("控压时间 · 步","Barostat · steps"));
  }
  const out = group(t("轨迹、检查点与输出","Trajectory, checkpoints and output"),"output");
  num(out,"log_every",t("热力学记录 · 步","Log interval"));
  num(out,"save_every",t("全原子轨迹 · 步","Trajectory interval"));
  num(out,"checkpoint_every",t("检查点 · 步","Checkpoint interval"));
  num(out,"track_every",t("跟踪间隔 · 步","Tracking interval"));
  $("track_every").disabled = !values.track;
  trajectoryOptions(out);
  wide(out,"track",t("跟踪原子 · 编号或元素","Track atoms · IDs or element"),"1 / Cu");
  check(out,"height",t("记录参考高度","Record height"),true);
  if (values.height) {
    select(out,"reference_mode",t("参考组","Reference"),{indices:t("指定编号","Atom IDs"),surface:t("表层元素","Top layer")},true,true);
    if (values.reference_mode === "indices") wide(out,"reference",t("参考原子编号","Reference IDs"),"1, 2, 3");
    else {
      field(out,"surface",t("元素","Element"),{placeholder:"Cu"});
      num(out,"count",t("表层原子数","Atom count"));
    }
  }
  check(out,"save_init",t("初速度与随机状态","Initial velocities and RNG"));
  check(out,"summary",t("参数与摘要","Settings and summary"));
}
function slurm() {
  const g = group("Slurm · run.sh","slurm");
  check(g,"slurm",t("生成提交脚本","Generate Slurm script"),true);
  if (!values.slurm) return;
  field(g,"job",t("作业名","Job name"));
  field(g,"partition",t("分区","Partition"));
  num(g,"cpus",t("CPU 核数","CPU cores"));
  field(g,"time",t("时限","Time limit"),{placeholder:"HH:MM:SS"});
  if (values.device === "cuda") {
    select(g,"gpu_mode",t("单 GPU 申请","One GPU"),{gpus:"--gpus",gres:"--gres"});
    field(g,"gpu_type",t("GPU 类型","GPU type"));
  }
  field(g,"memory",t("内存","Memory"),{placeholder:"8G"});
  select(g,"mem_mode",t("内存单位","Memory per"),{node:t("每节点","Node"),cpu:t("每 CPU","CPU")});
  select(g,"env_mode",t("Python 环境","Python environment"),{default:t("当前 Python","Current Python"),conda:"Conda",venv:"venv",python:t("解释器路径","Executable")},true,true);
  if (values.env_mode !== "default") wide(g,"env",values.env_mode === "conda" ? t("环境名","Environment name") : t("路径","Path"));
  wide(g,"module",t("模块名称","Module name"));
  wide(g,"workdir",t("工作目录","Working directory"),t("提交目录","Submission directory"));
  select(g,"launch",t("启动方式","Launch"),{python:"Python",srun:"srun"});
  field(g,"account",t("账号","Account"));
  field(g,"qos","QOS");
  field(g,"constraint",t("节点约束","Constraint"));
  wide(g,"log",t("标准输出","Standard output"));
  wide(g,"error",t("错误日志","Standard error"),t("合并到标准输出","Combined with stdout"));
  for (const name of ["OMP","MKL","OPENBLAS"]) num(g,name,name+" "+t("线程","threads"));
}

function draw() {
  closeHelp();
  document.documentElement.lang = t("zh-CN","en");
  document.documentElement.dataset.theme = theme;
  if (standalone) showPythonGuide();
  $("project-link").setAttribute("aria-label", t("在 GitHub 上打开 MLIP-web 项目", "Open MLIP-web on GitHub"));
  $("language").textContent = t("EN","中文");
  $("theme").textContent = theme === "light" ? t("深色","Dark") : t("浅色","Light");
  $("title").textContent = t("计算参数","Parameters");
  $("reset").textContent = t("重置","Reset");
  $("copy").textContent = t("复制","Copy");
  $("download").textContent = t("下载","Download");
  $("tasks").replaceChildren(...Object.keys(tasks).map(key => button(t(...tasks[key]),task === key, () => {
    task = key;
    drafts[task] ??= {...defaults[task], ...defaults.slurm, job: "mlip-" + task};
    values = {...shared, ...drafts[task]};
    tab = "python";
    view = "parameters";
    draw();
  })));
  const form = $("form");
  form.replaceChildren();
  const common = group(t("结构与模型","Structure and model"));
  if (task === "md") check(common,"resume",t("从检查点续算","Resume checkpoint"),true);
  if (values.resume) wide(common,"checkpoint",t("检查点路径","Checkpoint path"),"md-out/checkpoints/checkpoint.json");
  else structure(common);
  wide(common,"model",t("模型权重路径","Model weights"),"models/mace.model");
  field(common,"head",t("模型头","Head"),{placeholder:t("可选","Optional")});
  select(common,"device",t("设备","Device"),{cpu:"CPU",cuda:"CUDA"},true);
  select(common,"dtype",t("精度","Precision"),{float32:"FP32",float64:"FP64"});
  if (!values.resume) num(common,"fixed",t("预期固定原子数","Expected fixed atoms"),t("可选","Optional"));
  if (task === "sp") singlePoint();
  if (task === "relax") relaxation();
  if (task === "md") dynamics();
  const extra = group(t("目录与脚本注释","Directory and comments"),"directory");
  wide(extra,"output",t("输出目录","Output directory"));
  check(extra,"comments",t("详细注释","Detailed comments"));
  slurm();
  if (!values.slurm) tab = "python";
  drawView();
  refresh();
}
function drawView() {
  document.querySelector("main").dataset.view = view;
  $("mobile").replaceChildren(...["parameters","preview"].map(k => button(
    k === "parameters" ? t("参数","Parameters") : t("预览","Preview"), k === view, () => {
      view = k;
      drawView();
    })));
  const tabs = [button(task+".py", tab === "python", () => { tab = "python"; showCode(); drawView(); })];
  if (values.slurm) tabs.push(button("run.sh", tab === "slurm", () => { tab = "slurm"; showCode(); drawView(); }));
  $("tabs").replaceChildren(...tabs);
}
async function request(url, data) {
  if (standalone && url === "/preview") return offlinePreview(data);
  const response = await fetch(url, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  if (!response.ok) throw new Error(response.status);
  return response.json();
}
function duration() {
  const box = $("duration");
  if (!box || values.resume) return;
  const dt = +values.dt, len = +values.length;
  if (!(dt > 0 && len > 0)) return box.textContent = "";
  const steps = values.length_unit === "ps" ? len * 1000 / dt : len;
  if (Math.abs(steps-Math.round(steps)) > 1e-8) {
    box.textContent = t("请选择整步数","Choose whole steps") + " · " + Math.floor(steps) + " / " + Math.ceil(steps);
  } else {
    box.textContent = Math.round(steps).toLocaleString("en-US") + t(" 步"," steps") + "  ·  " + Number((steps*dt/1000).toPrecision(10)) + " ps";
  }
}
let sequence = 0, timer;
function refresh() {
  duration();
  showInspection();
  const id = ++sequence;
  clearTimeout(timer);
  result = {};
  showCode();
  for (const el of document.querySelectorAll(".error")) el.remove();
  for (const el of document.querySelectorAll("[aria-invalid]")) el.removeAttribute("aria-invalid");
  timer = setTimeout(async () => {
    try {
      const data = await request("/preview", {...values,task,lang});
      if (id !== sequence) return;
      result = data;
      for (const item of Object.values(result)) {
        if (!item.field) continue;
        const target = $(item.field);
        if (!target) continue;
        target.setAttribute("aria-invalid","true");
        const message = item.reason === "required" ? t("请填写此项","Required") :
          item.reason === "axis" ? t("至少选择一个分量","Select a component") :
          item.reason === "fraction" ? t("请调整时长或步长","Adjust time or step size") :
          t("请检查格式或数值","Check the format or value");
        target.parentElement.append(element("div",message,"error"));
      }
    } catch {
      if (id !== sequence) return;
      result = {python:{offline:true},slurm:{offline:true}};
    }
    showCode();
  },120);
}
function showCode() {
  const item = result[tab];
  const code = $("code");
  const text = item?.text;
  $("copy").disabled = $("download").disabled = !text;
  $("status").className = text ? "ready" : "";
  $("status").textContent = text ? t("脚本已就绪","Ready") : item ? t("请检查参数","Check parameters") : t("生成中…","Generating…");
  $("lines").textContent = text ? (text.split("\n").length - 1) + t(" 行"," lines") : "";
  code.classList.toggle("empty",!text);
  if (!text) {
    const field = item?.field && $(item.field);
    code.textContent = item?.offline ? t("本地服务不可用，请重新启动。","Restart the local server.") :
      field ? field.labels[0].textContent + " · " + field.parentElement.querySelector(".error").textContent : "";
    if (field) {
      const link = element("button",t("定位参数","Go to field"));
      link.onclick = () => {
        view = "parameters";
        drawView();
        const details = field.closest("details");
        if (details) details.open = true;
        field.focus();
      };
      code.append("\n\n",link);
    }
    return;
  }
  const lines = document.createDocumentFragment();
  for (const line of text.trimEnd().split("\n")) {
    const row = element("span","","line");
    const pattern = /#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:from|import|if|else|elif|for|in|def|as|with|raise|return|True|False|None|and|or|not|is)\b|\b\d+(?:\.\d+)?\b/g;
    let offset = 0;
    for (const part of line.matchAll(pattern)) {
      const token = part[0];
      row.append(line.slice(offset,part.index));
      row.append(element("span",token,token.startsWith("#") ? "comment" : /^[\"']/.test(token) ? "string" : /^\d/.test(token) ? "number" : "keyword"));
      offset = part.index + token.length;
    }
    row.append(line.slice(offset),"\n");
    lines.append(row);
  }
  code.replaceChildren(lines);
}
function filename() { return tab === "slurm" ? "run.sh" : task+".py"; }
$("copy").onclick = async () => {
  const name = filename();
  try {
    await navigator.clipboard.writeText(result[tab].text);
    $("status").textContent = t("已复制 ","Copied ") + name;
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren($("code"));
    const shortcut = /Mac/.test(navigator.platform) ? "⌘C" : "Ctrl+C";
    $("status").textContent = t("已选中，按 "+shortcut+" 复制","Selected. Press "+shortcut+" to copy.");
  }
};
$("download").onclick = () => {
  const link = element("a");
  link.download = filename();
  link.href = URL.createObjectURL(new Blob([result[tab].text],{type:"text/plain;charset=utf-8"}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
};
$("language").onclick = () => {
  lang = t("en","zh");
  remember("language", lang);
  draw();
};
$("theme").onclick = () => {
  theme = theme === "light" ? "dark" : "light";
  remember("theme", theme);
  document.documentElement.dataset.theme = theme;
  $("theme").textContent = theme === "light" ? t("深色","Dark") : t("浅色","Light");
};
$("reset").onclick = () => {
  shared = {...sharedDefaults};
  reset();
};
$("form").onsubmit = event => event.preventDefault();
reset();
