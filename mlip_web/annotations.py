"""Inline documentation for the editable script settings."""
from pprint import pformat

# Each entry describes the exported Python literal, which may differ from the
# text entered in the UI (e.g. a list of pairs instead of a comma-separated string).
PYTHON = {
    "model": ("MACE 权重文件，绝对路径或相对脚本目录，如 'models/mace.model'。",
              "MACE weights. Absolute path or relative to this script, e.g. 'models/mace.model'."),
    "head": ("单头填 None，多头填实际名称，如 'omat_pbe'。续算沿用原值。",
             "None for single-head weights. For multi-head models use the exact name, e.g. 'omat_pbe'. Match on resume."),
    "device": ("'cpu' 适合小体系，'cuda' 使用首张可见 GPU，适合长轨迹。",
               "'cpu' for small systems, 'cuda' for the first visible GPU and longer runs."),
    "dtype": ("'float32' 节省显存，'float64' 用于精度敏感的能量差或能量漂移检查。",
              "'float32' saves memory. Use 'float64' for sensitive energy differences or drift checks."),
    "output": ("结果根目录，'.' 为脚本目录。按用途自动建子目录，如 tables、structures、trajectories、logs、checkpoints、metadata。",
               "Result root. '.' means the script folder. Creates tables, structures, trajectories, logs, checkpoints and metadata as needed."),
    "save_traj": ("True 保存 ASE 二进制轨迹，保留约束和计算信息。False 关闭。路径为 trajectories/任务名/任务名.traj。",
                  "True saves the ASE trajectory with constraints and calculation data under trajectories/<task>/<task>.traj. False skips it."),
    "save_xyz": ("True 保存扩展 XYZ 多帧轨迹，含坐标（Å）、晶胞、周期边界和步号，适合 OVITO。False 关闭。",
                 "True saves extended XYZ with positions (Å), cell, PBC and step for OVITO. False skips it."),
    "save_xdatcar": ("True 保存 XDATCAR 分数坐标轨迹，适合 OVITO 和 VASP 后处理。仅完整三维周期晶胞可用。False 关闭。",
                     "True saves fractional coordinates in XDATCAR for OVITO and VASP tools. Requires a fully periodic 3D cell. False skips it."),
    "structure": ("输入结构路径，如 'POSCAR'、'CONTCAR' 或 'slab.cif'。相对路径从脚本目录算起。",
                  "Input path, e.g. 'POSCAR', 'CONTCAR' or 'slab.cif'. Relative paths start at the script folder."),
    "format": ("'auto' 自动识别，'vasp' 读取固定标记，'cif' 晶体，'xyz' 普通坐标，'extxyz' 含晶胞或属性。",
               "'auto' detects format, 'vasp' reads constraints, 'cif' for crystals, 'xyz' for coordinates, 'extxyz' for cell or properties."),
    "frame": ("'last' 末帧，'first' 首帧，或从 1 开始的帧号。单帧结构用 1。",
              "'last' for final, 'first' for initial, or a 1-based frame number. Use 1 for a single frame."),
    "fixed": ("完全固定原子数校验，None 跳过，0 要求无完全固定原子，8 核对固定层。部分固定另计。",
              "Check fully fixed atoms. None skips the check, 0 requires none, 8 checks a fixed slab. Partial constraints are excluded."),
    "track": ("None 不指定，'Cu' 选择该元素全部原子，[1, 2] 按文件顺序从 1 编号。",
              "None for no selection, 'Cu' for all Cu atoms, [1, 2] for 1-based atom IDs in file order."),
    "forces": ("'both' 同时输出，'raw' 原始力用于 DFT 对照，'constrained' 约束后力用于检查可动原子。单位 eV/Å。",
               "'both' for both sets, 'raw' for DFT comparison, 'constrained' for mobile sites. Units eV/Å."),
    "per_atom": ("True 另报平均势能 eV/原子，便于比较同组成体系。False 只报总势能 eV。",
                 "True adds eV per atom for matching compositions. False reports total potential energy in eV only."),
    "raw_max": ("True 另报全部原子的最大原始合力及编号，单位 eV/Å。False 只报可动原子最大力。",
                "True adds the largest raw force in eV/Å and its ID. False keeps only the mobile maximum."),
    "csv": ("True 将受力写入 tables/forces.csv，False 在终端打印。",
            "True writes tables/forces.csv. False prints forces to the console."),
    "summary": ("True 输出 metadata/summary.json，便于批量汇总。False 关闭。",
                "True writes metadata/summary.json for batch analysis. False disables it."),
    "extxyz": ("True 在 structures/ 额外保存单帧扩展 XYZ，包含计算结果。False 关闭。",
               "True saves a single extended XYZ snapshot with results under structures/. False disables it."),
    "pairs": ("原子对列表，[] 关闭测距，[[1, 2], [1, 3]] 输出两组距离。编号从 1 开始，单位 Å。",
              "Atom pairs. [] skips distances. [[1, 2], [1, 3]] measures two pairs in Å using 1-based IDs."),
    "minimum_image": ("True 按周期边界取最近镜像，适合跨胞近邻。False 使用直接笛卡尔距离。",
                      "True uses the nearest periodic image for neighbors. False uses direct Cartesian distances."),
    "stress": ("'off' 关闭，'GPa' 宏观应力，'eV/A3' 使用 eV/Å³。需有效晶胞和支持应力的模型。",
               "'off' disables stress, 'GPa' for bulk stress, 'eV/A3' for eV/Å³. Requires a cell and stress support."),
    "method": ("'BFGS' 常规优化，'FIRE' 适合初始受力大，'LBFGS' 适合大体系。切换时将 detail 设为 None。",
               "'BFGS' for routine runs, 'FIRE' for large initial forces, 'LBFGS' for large systems. Reset detail to None when switching."),
    "fmax": ("收敛阈值，正数，单位 eV/Å。初筛可用 0.05，精修可用 0.01。变胞时还检查晶胞自由度。",
             "Positive convergence threshold in eV/Å. Try 0.05 for screening or 0.01 for refinement. Variable cells include cell degrees of freedom."),
    "maxstep": ("单步位移上限，单位 Å。常用 0.2，振荡时可减至 0.1。",
                "Maximum step in Å. Start at 0.2 and try 0.1 if the optimization oscillates."),
    "steps": ("优化步数上限，正整数，如 500。到达上限仍未收敛时标记末态。",
              "Positive iteration limit, e.g. 500. The final structure is marked if convergence is not reached."),
    "cell": ("'fixed' 固定晶胞用于表面，'full' 全变胞用于块体，'plane' 面内或 'custom' 自定义需配合 mask。",
             "'fixed' for slabs, 'full' for bulk, 'plane' for in-plane strain or 'custom' with a mask."),
    "mask": ("固定或全变胞填 None。面内或自定义按 xx yy zz yz xz xy 填六个布尔值，True 放开。XY 面用 [True, True, False, False, False, True]。",
             "None for fixed/full. For plane/custom use six booleans in xx yy zz yz xz xy order. True allows strain. XY uses [True, True, False, False, False, True]."),
    "pressure": ("外压，单位 GPa。0 为零外压，正值表示压缩。仅用于变胞优化或 NPT。",
                 "External pressure in GPa. Zero for no applied pressure, positive for compression. Used for variable cells or NPT."),
    "save_every": ("三个轨迹格式共用的保存间隔，单位为步。弛豫常用 1，MD 常用 5。末步总是保存。",
                   "Shared trajectory interval in steps. Try 1 for relaxation or 5 for MD. Always saves the last step."),
    "restart": ("True 保存 checkpoints/optimizer.restart，配合同一步结构用于重启。False 关闭。",
                "True saves checkpoints/optimizer.restart for the matching geometry. False disables it."),
    "detail": ("None 使用 ASE 默认值。BFGS 填初始曲率 70 eV/Å²，FIRE 填初始步长 0.1（ASE 单位），LBFGS 填历史长度 100 步。",
               "None for ASE defaults. BFGS uses initial curvature (70 eV/Å²), FIRE uses an initial step (0.1 ASE units), LBFGS uses history length (100 steps)."),
    "resume": ("None 从结构开始，或填检查点路径如 'md-out/checkpoints/checkpoint.json'。续算恢复原参数与积分器状态。",
               "None starts from the structure. A path such as 'md-out/checkpoints/checkpoint.json' restores the saved settings and integrator."),
    "length": ("累计目标，按 length_unit 填总时长或总步数。续算从第 2000 步到第 3000 步填 3000。",
               "Cumulative target in length_unit. To continue from step 2000 to 3000, enter 3000."),
    "length_unit": ("'ps' 按物理时长，'steps' 按整数步数。1 fs 步长下 10 ps 对应 10000 步。",
                    "'ps' for duration, 'steps' for an integer count. At 1 fs, 10 ps equals 10000 steps."),
    "ensemble": ("'NVE' 检查能量漂移，'NVT' 固定晶胞控温，'NPT' 用 MTK 控温控压，仅适用于无约束三维周期块体。",
                 "'NVE' to check energy drift, 'NVT' for fixed-cell temperature control, 'NPT' for unconstrained 3D bulk with MTK."),
    "dt": ("积分步长，单位 fs。常用 1，轻元素或高温时可试 0.5 并检查能量漂移。",
           "Time step in fs. Try 1, or 0.5 for light atoms or high temperatures. Check energy drift."),
    "temperature": ("NVT/NPT 目标温度，单位 K，填正数，如 300 或 1000。NVE 不控温。",
                    "NVT/NPT target in K. Use a positive value, e.g. 300 or 1000. NVE has no thermostat."),
    "velocity": ("'thermal' 按初温随机赋速，'input' 读取结构文件中的速度或动量。",
                 "'thermal' draws velocities at the initial temperature. 'input' reads velocities or momenta from the structure."),
    "initial": ("随机赋速温度，单位 K。None 沿用目标温度，NVE 随机赋速时明确填正数。",
                "Temperature in K for thermal velocities. None uses the target. For thermal NVE enter a positive value."),
    "friction": ("NVT Langevin 摩擦系数，单位 fs⁻¹。常用 0.001–0.1，0.01 对应 100 fs 阻尼时间。",
                 "NVT Langevin friction in fs⁻¹. Typical range 0.001–0.1. A value of 0.01 gives a 100 fs damping time."),
    "tdamp": ("NPT 恒温时间，以积分步数计。常用 100，步长为 1 fs 时对应 100 fs。",
              "NPT thermostat time in steps. A typical value of 100 equals 100 fs at a 1 fs time step."),
    "pdamp": ("NPT 恒压时间，以积分步数计。常用 1000，步长为 1 fs 时对应 1 ps。",
              "NPT barostat time in steps. A typical value of 1000 equals 1 ps at a 1 fs time step."),
    "log_every": ("温度和能量记录间隔，正整数步。1 表示每步记录，便于检查能量漂移。",
                  "Temperature and energy interval in steps. Use 1 for every step to inspect energy drift."),
    "track_every": ("指定原子位置、位移和受力记录间隔，正整数步。仅在 track 选定原子时生效。",
                    "Steps between position, displacement and force records. Applies when track selects atoms."),
    "checkpoint_every": ("完整检查点间隔，正整数步，如 1000。减小间隔可减少中断后的重算量。",
                         "Positive checkpoint interval in steps, e.g. 1000. Shorter intervals reduce work lost on interruption."),
    "save_init": ("True 在 initial_state/ 保存初速度和初始化后的随机状态，用于对照实验。False 关闭。",
                  "True saves initial velocities and RNG state in initial_state/ for paired runs. False disables this output."),
    "reference": ("None 关闭高度，[1, 2, 3] 指定参考原子，['Cu', 4] 选初始最高的 4 个 Cu。按逐帧平均 Z 计算相对高度 Å。",
                  "None disables height. [1, 2, 3] selects IDs. ['Cu', 4] selects the initial top four Cu. Height in Å uses their current mean Z."),
    "seed_label": ("随机种子，填数字字符串 '42' 或文本 'demo-01'。初速度和 Langevin 热浴共用随机数流。",
                   "Random seed as a numeric string '42' or text 'demo-01'. Initial velocities and Langevin share the RNG stream."),
}


def python_notes(task, lang):
    notes = {key: pair[lang == "en"] for key, pair in PYTHON.items()}
    if task == "sp":
        notes["track"] += " None 输出全部原子。" if lang == "zh" else " None reports all atoms."
    if task == "md":
        notes["summary"] = ("True 在 metadata/ 保存 settings.json 和 summary.json，便于复查模拟设置。False 关闭。" if lang == "zh"
                            else "True saves settings.json and summary.json in metadata/ for reproducibility. False disables them.")
    return notes


def python_settings(task, config, lang, detailed):
    if not detailed:
        return "C = " + pformat(config, sort_dicts=False, width=88)
    notes = python_notes(task, lang)
    lines = ["C = {"]
    for key, value in config.items():
        lines.append(f"    {key!r}: {value!r},  # {notes[key]}")
    return "\n".join([*lines, "}"])

SHELL = {
    "job": ("队列显示名称，建议用短英文名，如 cu-md。", "Queue label, e.g. cu-md."),
    "partition": ("站点分区名，如 gpu。CUDA 需 GPU 分区，省略使用站点默认值。", "Site partition, e.g. gpu. CUDA needs GPU resources. Omit for the site default."),
    "nodes": ("申请节点数。单进程脚本使用 1 个节点。", "Node count. Use 1 for this single-process script."),
    "ntasks": ("任务数，填 1。增加任务数可能重复执行同一脚本。", "Task count. Use 1 to avoid running duplicate copies of the script."),
    "cpus": ("每任务 CPU 核数，正整数，如 2。线程数应与申请资源匹配。", "CPU cores per task, positive integer, e.g. 2. Match the thread settings to this allocation."),
    "gpu": ("CUDA 申请 1 张 GPU。按站点二选一 --gpus=1 或 --gres=gpu:1，可指定型号如 --gres=gpu:a100:1。CPU 作业省略。",
            "Request one GPU for CUDA. Use --gpus=1 or --gres=gpu:1 by site. Optional type, e.g. --gres=gpu:a100:1. Omit for CPU."),
    "memory": ("内存按节点 --mem=8G 或按 CPU --mem-per-cpu=4G，二选一。可用 K、M、G、T，省略单位为 MiB。",
               "Use either --mem=8G per node or --mem-per-cpu=4G per CPU. Units K, M, G or T. Bare numbers use MiB."),
    "time": ("最长运行时间，时:分:秒或天-时:分:秒，如 00:40:00 或 1-02:00:00。", "Wall time in HH:MM:SS or D-HH:MM:SS, e.g. 00:40:00 or 1-02:00:00."),
    "account": ("项目计费账号，按站点授权填写，如 project01。", "Project charge account from your site, e.g. project01."),
    "qos": ("服务质量名称，如 normal。按站点允许的队列策略选择。", "Site-approved quality of service, e.g. normal."),
    "constraint": ("节点特征，如 avx2。仅在需要指定硬件时使用。", "Node feature, e.g. avx2. Set for specific hardware requirements."),
    "workdir": ("作业工作目录，填绝对路径。省略时使用提交目录。Python 文件需放在这里。", "Absolute working directory containing the Python file. Default is the submission directory."),
    "log": ("标准输出路径，%x 为作业名，%j 为作业号。子目录需提前创建。", "Standard output path. %x is the job name, %j the job ID. Create parent folders first."),
    "error": ("标准错误路径，如 logs/%x-%j.err。省略时与标准输出合并。", "Error log path, e.g. logs/%x-%j.err. Omit to merge with stdout."),
    "module": ("按计算节点环境加载模块及版本，如 python/3.11。", "Load a site module and version, e.g. python/3.11."),
    "conda": ("初始化 Conda 的 Bash 函数，需先让 conda 命令可用。", "Initialize Conda in Bash. The conda command must already be available."),
    "env": ("Conda 环境名或路径，如 mace。环境需提供 ASE、MACE 和 PyTorch。", "Conda environment name or path, e.g. mace. It must provide ASE, MACE and PyTorch."),
    "venv": ("激活虚拟环境，路径指向该环境下的 bin/activate。", "Activate a virtual environment using its bin/activate script."),
    "OMP": ("OpenMP 线程数，正整数。单 GPU 作业可从 1 开始。", "OpenMP thread count, positive integer. Start with 1 for a single GPU."),
    "MKL": ("Intel MKL 线程数，正整数。小体系可用 1，避免线程争用。", "Intel MKL threads, positive integer. Use 1 for small systems to reduce contention."),
    "OPENBLAS": ("OpenBLAS 线程数，正整数。多线程时按 CPU 核数调整。", "OpenBLAS threads, positive integer. Scale to the allocated CPU cores."),
    "launch": ("按站点选择直接运行或加 srun。可换成指定 Python 解释器路径。-u 实时写日志。脚本名选 sp.py、relax.py 或 md.py。",
               "Run directly or prefix with srun as required. Use python or an interpreter path. -u flushes logs. Choose sp.py, relax.py or md.py."),
}


def shell_note(key, lang):
    return "# " + SHELL[key][lang == "en"]
