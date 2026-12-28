"use strict";

// Each selector uses its actual option values so the popup can reuse the visible labels.
const fieldNotes = {
  structure: [
    "填写计算机上运行脚本时能访问的结构文件。相对路径从 Python 脚本所在目录算起。导入核对只读本地副本。",
    "Use a file accessible where the script runs. Relative paths start at the Python file. Inspection reads a separate local copy.",
    "POSCAR  /  ../inputs/slab.vasp"
  ],
  format: {
    auto: ["适合标准文件名。扩展名不明确时手动指定。", "Use standard filenames. Choose a format manually for ambiguous names."],
    vasp: ["POSCAR、CONTCAR 或 .vasp。可读取 Selective Dynamics 固定标记。", "For POSCAR, CONTCAR or .vasp with optional Selective Dynamics flags."],
    cif: ["晶体结构与晶胞。常规 CIF 不保留 VASP 固定标记。", "For crystals and cells. Standard CIF omits VASP constraints."],
    xyz: ["普通分子坐标，无晶胞时按非周期体系计算。", "For plain coordinates. Without a cell the system is non-periodic."],
    extxyz: ["含晶胞、周期边界或额外属性的扩展 XYZ。", "For extended XYZ with cell, periodicity or extra properties."]
  },
  frame: {
    last: ["读取最终构型，适合弛豫或轨迹末态。", "Use the final geometry of a relaxation or trajectory."],
    first: ["使用初始构型。单帧文件与末帧相同。", "Use the starting geometry. Single-frame files have one shared frame."],
    index: ["选取多帧文件中的特定构型，按文件顺序从 1 编号。", "Pick a specific snapshot in file order, starting at 1."]
  },
  frame_index: ["填写正整数，不能超过文件帧数。单帧 POSCAR 填 1。", "Enter a positive integer within the frame count. Use 1 for a single POSCAR.", "3"],
  model: [
    "填写运行环境中的 MACE 权重文件路径。预训练、微调和自训练模型均可。相对路径以 Python 脚本所在目录为准。",
    "Enter a MACE weight file on the execution host. Pretrained, fine-tuned and custom models use the same field. Relative paths start at the script directory.",
    "models/mace-mh-1.model"
  ],
  head: [
    "多头模型必须填写权重中实际存在的 Head 名称，区分大小写。单头模型可留空。续算时沿用原设置。",
    "For multi-head weights, enter the exact case-sensitive head name. Leave blank for a single head. Match the original setting on resume.",
    "MACE-MH-1 → omat_pbe"
  ],
  device: {
    cpu: ["适合小体系、调试或没有 CUDA 的环境。Slurm 不申请 GPU。", "For small jobs, debugging or hosts without CUDA. Slurm requests no GPU."],
    cuda: ["适合 GPU 上的批量计算和长轨迹。使用首张可见 GPU，需有 CUDA 版 PyTorch。", "For GPU workloads and long trajectories. Uses the first visible GPU and requires CUDA-enabled PyTorch."]
  },
  dtype: {
    float32: ["单精度，适合快速筛选和常规 MD，通常节省显存。", "Single precision for screening and routine MD, usually with lower memory use."],
    float64: ["双精度，适合检查微小能量差、严格收敛或能量漂移。计算和内存开销通常更高。", "Double precision for small energy differences, tight convergence or drift checks. Typically costs more time and memory."]
  },
  fixed: [
    "核对完全固定的原子数。只统计三个方向均固定的原子。填 0 要求没有完全固定的原子，留空跳过数量核对。",
    "Check the number of atoms fixed in all three directions. Enter 0 to require none, or leave blank to skip the count check.",
    "8"
  ],
  output: [
    "填写结果根目录。相对路径以脚本所在目录为基准。脚本按用途创建结构、表格、轨迹、日志和检查点等子目录。每次计算请用独立目录。",
    "Choose the result root relative to the script or use an absolute path. The script creates subfolders for structures, tables, trajectories, logs and checkpoints as needed. Use a separate root per run.",
    "./results/test-01"
  ],
  comments: ["勾选后在脚本开头增加单位和任务说明。取消后保留简短标题。", "Enable units and task notes in the script header. Clear for a shorter header."],
  forces: {
    both: ["同时检查模型预测和约束生效后的受力，适合有固定层的结构。", "Compare predictions with forces after constraints, useful for slabs with fixed layers."],
    raw: ["保留每个原子的模型预测，用于查看固定原子受力或与同构型 DFT 比较。", "Inspect forces on fixed sites or compare with DFT at the same geometry."],
    constrained: ["应用固定约束后的力。完全固定原子的分量为零，用于检查可动部分。", "Forces after constraints. Fully fixed atoms have zero components. Useful for checking mobile sites."]
  },
  stress: {
    off: ["只计算能量和力，适合孤立分子或不提供应力的模型。", "Use energy and forces only for isolated molecules or models without stress."],
    GPa: ["用于周期晶体的宏观应力。需支持应力的模型和有效晶胞。", "For bulk stress in a periodic cell. Requires a stress-capable model and a valid cell."],
    "eV/A3": ["使用 ASE 的能量密度单位，适合核对原始数值。六分量依次为 xx、yy、zz、yz、xz、xy。", "ASE energy density units. Components follow xx, yy, zz, yz, xz, xy."]
  },
  track: ["输入从 1 开始的原子编号，用逗号或空格分隔。也可输入一个元素符号，选择该元素的所有原子。", "Enter one-based atom IDs separated by commas or spaces, or one element symbol to select all its atoms.", "1, 2   /   Cu"],
  pairs: ["用连字符连接两个编号，多组用英文逗号隔开。编号从 1 开始，距离单位为 Å。留空关闭测距。", "Join two one-based IDs with a hyphen. Separate pairs with commas. Distances are in Å. Leave blank to skip.", "1-2, 1-3"],
  distance: {
    mic: ["按周期边界取最近镜像，适合跨晶胞的近邻距离。", "Use the nearest periodic image for neighbors across a cell boundary."],
    direct: ["按文件中两点的笛卡尔坐标直接计算，适合已展开的坐标。", "Use the Cartesian coordinates as stored, useful for unwrapped positions."]
  },
  per_atom: ["在总势能之外输出总势能除以原子数，单位 eV/原子。适合比较相同组成的不同尺寸体系。", "Add total potential energy divided by atom count in eV/atom. Useful for different system sizes with the same composition."],
  raw_max: ["额外报告全体原子中最大的原始合力及编号，包含固定层。", "Add the largest raw force magnitude and its atom ID, including fixed layers."],
  csv: ["将所选原子的力分量和合力写入 tables/forces.csv。关闭时在终端打印。", "Write force components and magnitudes to tables/forces.csv. Clear to print them to the console."],
  summary: ["保存能量、最大受力及所选距离或应力，便于批量汇总。", "Save energy, peak forces and selected distances or stress for batch analysis."],
  extxyz: ["在 structures/ 中额外保存单帧扩展 XYZ，包含结构和计算结果。", "Save a single extended XYZ snapshot with geometry and results under structures/."],
  save_traj: ["保存 ASE 二进制轨迹，便于读取约束和计算结果。", "Save the ASE binary trajectory with constraints and calculator results."],
  save_xyz: ["保存可用 OVITO 打开的多帧扩展 XYZ，包含原子坐标、晶胞、周期边界和步号。", "Save a multi-frame extended XYZ for OVITO with positions, cell, periodicity and step numbers."],
  save_xdatcar: ["以分数坐标保存 VASP 轨迹，可用 OVITO 打开。缺少完整三维周期晶胞时自动跳过。", "Save a VASP trajectory in fractional coordinates for OVITO. Skipped without a fully periodic 3D cell."],
  method: {
    BFGS: ["通用选择，适合中小体系和接近平衡的结构。利用历史信息估计曲率。", "General choice for small to medium systems near equilibrium. Estimates curvature from past steps."],
    FIRE: ["适合初始受力较大或离平衡较远的结构。通过调整优化步长逐步消除大力。", "Useful for large initial forces or geometries far from equilibrium. Adjusts its step during optimization."],
    LBFGS: ["只保存有限的更新历史，适合原子较多、内存有限的体系。", "Stores limited update history. Useful for large systems or limited memory."]
  },
  cell: {
    fixed: ["只优化允许移动的原子，适合表面吸附、固定晶格的缺陷与异质结。", "Relax mobile atoms at fixed cell, useful for adsorption, defects and epitaxial interfaces."],
    full: ["同时优化原子和晶胞形状、体积，适合周期块体。", "Relax atoms, cell shape and volume for periodic bulk materials."],
    plane: ["仅放开面内应变。适合带真空的二维结构，需核对表面法向。", "Relax in-plane strain for 2D slabs with vacuum. Check the surface normal."],
    custom: ["逐项选择允许变化的应变分量。至少选一项，模型须支持应力。", "Select strain components individually. Choose at least one and use a model with stress support."]
  },
  fmax: ["正数，单位 eV/Å。固定晶胞时用约束后的最大原子力判断收敛。变胞优化还考虑晶胞自由度。", "Positive threshold in eV/Å. Fixed-cell relaxation uses the largest constrained force. Cell relaxation also includes cell degrees of freedom.", "0.05  /  0.02  /  0.01"],
  steps: ["正整数。达到步数上限仍未收敛时，脚本会标记未收敛的末态。", "Positive integer. If the limit is reached first, the final geometry is marked unconverged.", "500"],
  plane: {
    xy: ["放开 xx、yy 和 xy，适合真空沿 Z 的表面。", "Allow xx, yy and xy for vacuum along Z."],
    xz: ["放开 xx、zz 和 xz，适合真空沿 Y 的表面。", "Allow xx, zz and xz for vacuum along Y."],
    yz: ["放开 yy、zz 和 yz，适合真空沿 X 的表面。", "Allow yy, zz and yz for vacuum along X."]
  },
  maxstep: ["每轮优化的位移上限，单位 Å。若优化振荡，可尝试缩小步长。", "Maximum displacement per optimization step in Å. Reduce it if the relaxation oscillates.", "0.2  /  0.10"],
  alpha: ["BFGS 初始 Hessian 的对角值，单位 eV/Å²。较大值通常使初始步更保守。留空使用 ASE 默认值。", "Initial BFGS Hessian diagonal in eV/Å². Larger values generally make early steps more conservative. Leave blank for the ASE default.", "70"],
  fire_dt: ["FIRE 的初始优化步长，使用 ASE 内部单位。若初期振荡可减小。", "Initial FIRE optimizer step in internal ASE units. Reduce it for early oscillations.", "0.1"],
  memory: ["L-BFGS 保留的历史更新次数，填正整数。较小值可降低大体系的内存占用。", "Number of L-BFGS history updates to retain. Use a positive integer. Smaller values reduce memory usage.", "100"],
  restart: ["保存优化器内部状态，便于配合同一步结构重新启动。需保持优化器和晶胞模式一致。", "Save optimizer state for use with the matching geometry. Keep the optimizer and cell mode consistent."],
  resume: ["从已有 MD 检查点恢复坐标、速度、随机状态和积分器。填写累计目标，保持模型、Head、设备和精度一致。", "Restore geometry, velocities, RNG and integrator from a checkpoint. Enter the cumulative target and match the original weights, head, device and precision."],
  checkpoint: ["填写完整检查点的路径。可以选择上一个有效检查点。相对路径以脚本目录为准。", "Enter a complete checkpoint or the previous valid copy. Paths are relative to the script.", "md-out/checkpoints/checkpoint.json"],
  ensemble: {
    NVT: ["固定晶胞，Langevin 控温。适合指定温度下的表面扩散或含固定层的体系。", "Fixed cell with Langevin temperature control. Useful for surface diffusion or fixed layers at a target temperature."],
    NVE: ["固定晶胞，无恒温器。适合从已平衡结构出发，检查总能量漂移。", "Fixed cell without a thermostat. Start from an equilibrated state to check total energy drift."],
    NPT: ["MTK 同时控温和控压，适合无约束三维块体。需要应力输出，避免用于含真空的表面。", "MTK controls temperature and pressure for unconstrained 3D bulk systems. Requires stress. Avoid slabs with vacuum."]
  },
  temperature: ["目标热浴温度，填正数，单位 K。瞬时温度会波动。按研究条件选择。", "Target bath temperature in K. Use a positive value. Instantaneous temperature fluctuates.", "300  /  1000"],
  dt: ["积分时间步长，单位 fs。轻元素、高温或强振动时可用较短步长，检查能量漂移。", "Time step in fs. For light atoms, high temperatures or fast vibrations, try a shorter step and check energy drift.", "1  /  0.5"],
  length_unit: {
    ps: ["按物理时长填写。总时长必须对应整数步。", "Specify physical duration. It must correspond to a whole number of steps."],
    steps: ["直接指定整数步数，适合短程测试或精确控制终止步。", "Use an integer step count for short tests or precise stopping points."]
  },
  seed: ["输入非负整数或不超过 128 字节的文本。固定种子便于复查初速度和随机热浴。留空时每次生成预览都会随机取值。", "Use nonnegative digits or text up to 128 bytes. A fixed seed helps reproduce velocities and the random bath. Blank generates a fresh value on each preview.", "42  /  demo-01"],
  velocity: {
    thermal: ["按初始温度随机分配速度，适合从静态结构启动。", "Draw velocities at the initial temperature when starting from a static geometry."],
    input: ["读取结构中的速度，适合已有初态。输入文件必须携带速度或动量。", "Use an existing initial state. The structure must contain velocities or momenta."]
  },
  initial: ["随机赋速的温度，单位 K。NVT 和 NPT 留空沿用目标温度，NVE 需明确填写。", "Temperature in K for random velocities. Leave blank to use the target in NVT or NPT. Required for NVE.", "300"],
  friction: ["Langevin 热浴耦合强度，单位 fs⁻¹。常用范围 0.001–0.1。较大值阻尼更强，可能影响扩散动力学。", "Langevin coupling in fs⁻¹. A typical range is 0.001–0.1. Stronger damping may affect diffusion.", "0.01  →  100 fs"],
  tdamp: ["MTK 恒温器的特征时间，以积分步数填写。常用起点为 100 步。", "MTK thermostat time in integration steps. A typical starting value is 100 steps.", "100  ×  1 fs = 100 fs"],
  pdamp: ["MTK 恒压器的特征时间，以积分步数填写。较长时间使晶胞响应较慢。", "MTK barostat time in integration steps. Longer times slow the cell response.", "1000  ×  1 fs = 1 ps"],
  log_every: ["每隔多少步记录温度、势能、动能和总能量。填正整数，末步也会记录。", "Positive step interval for temperature and potential, kinetic and total energies. The last step is recorded too.", "1"],
  checkpoint_every: ["每隔多少步保存完整状态。检查点越密，意外中断时需要重算的步数越少。", "Steps between complete state snapshots. Shorter intervals reduce recomputation after interruption.", "1000"],
  track_every: ["设置指定原子坐标、位移和受力的记录间隔。填写跟踪原子后启用。", "Steps between records of selected positions, displacements and forces. Enabled after selecting atoms.", "1"],
  height: ["将跟踪原子的 Z 坐标减去参考组当帧的平均 Z 坐标。适合表面法向沿 Z 的吸附体系。", "Subtract the current mean reference Z from each tracked Z. Use for adsorption with surface normal along Z."],
  reference_mode: {
    indices: ["按原子编号固定参考组，适合跟踪特定局部位点。", "Use a fixed set of atom IDs to monitor a particular site."],
    surface: ["从初始结构中选出指定元素最高的若干原子，后续沿用这些编号。", "Select the highest atoms of one element in the initial frame and keep their IDs."]
  },
  reference: ["填参考原子的编号，多个编号用逗号或空格分隔，从 1 开始。", "Enter one-based reference IDs separated by commas or spaces.", "1, 2, 3"],
  surface: ["填一个元素符号，大小写与结构一致。适合按表面元素选取参考组。", "Enter one case-sensitive element symbol to select reference sites from the surface.", "Cu"],
  count: ["选取初始 Z 坐标最高的几个同种原子。填写正整数，不能超过该元素的原子总数。", "Number of atoms with the highest initial Z for this element. Use a positive integer within the element count.", "9"],
  save_init: ["额外导出初速度与初始化后的随机状态，用于核对不同模型的起点。", "Export initial velocities and RNG state after initialization to compare starting conditions across models."],
  slurm: ["生成配套 run.sh，调用当前 Python 文件。适合使用 Slurm 的集群。", "Generate run.sh for the selected Python file on a Slurm cluster."],
  job: ["队列中显示的作业名称。使用简短的英文、数字、下划线或连字符。", "Job name in the queue. Use a short name with letters, digits, underscores or hyphens.", "cu-md"],
  partition: ["填写集群提供的分区名。留空由站点选择默认分区。GPU 任务需选支持 GPU 的分区。", "Use a partition provided by the site. Blank uses its default. Choose a GPU partition for CUDA jobs.", "gpu"],
  cpus: ["每个任务申请的 CPU 核数，填正整数。当前脚本运行一个 Python 进程。", "CPU cores requested per task. Use a positive integer. This script runs one Python process.", "2"],
  time: ["作业最长运行时间，填时:分:秒或天-时:分:秒。留空使用分区默认值。", "Wall time as HH:MM:SS or days-HH:MM:SS. Leave blank for the partition default.", "00:40:00  /  1-02:00:00"],
  gpu_mode: {
    gpus: ["适合支持 --gpus 的站点，申请一张 GPU。", "Request one GPU on sites supporting --gpus."],
    gres: ["适合通过通用资源 GRES 管理 GPU 的站点。", "Use the generic resource interface on sites allocating GPUs through GRES."]
  },
  gpu_type: ["填写集群注册的 GPU 类型，留空申请任意可用型号。只填型号，数量由脚本指定。", "Enter the GPU type registered by the site. Leave blank for any available type. The script supplies the count.", "a100"],
  memory: ["填正整数和可选单位 K、M、G 或 T。省略单位按 MiB 处理。留空使用站点默认值。", "Positive integer with optional K, M, G or T suffix. Bare values use MiB. Leave blank for the site default.", "8G"],
  mem_mode: {
    node: ["填写整个节点的内存总量，适合单进程任务。", "Total memory for the node, convenient for a single process."],
    cpu: ["填写每个分配 CPU 的内存。两个 CPU 各 4G 合计 8G。", "Memory per allocated CPU. Two CPUs at 4G each request 8G total."]
  },
  env_mode: {
    default: ["直接使用作业环境中的 python，适合已配置好的环境。", "Use python from the job environment when dependencies are already configured."],
    conda: ["按环境名激活 Conda。计算节点需要可用的 Conda 命令。", "Activate a named Conda environment. The conda command must be available on the node."],
    venv: ["指定 Linux 虚拟环境目录，脚本加载其中的 bin/activate。", "Provide a Linux virtual environment directory containing bin/activate."],
    python: ["直接调用指定解释器，适合已知完整路径的环境。", "Call a specific interpreter when its path is known."]
  },
  module: ["计算节点需要先加载模块时填写模块名及版本。留空跳过模块加载。", "Enter the site module and version when required before Python setup. Leave blank to skip loading.", "python/3.11"],
  workdir: ["填集群上的绝对目录，当前 Python 文件应放在这里。留空使用提交目录。", "Absolute cluster directory containing the Python script. Blank uses the submission directory.", "/home/user/jobs/md01"],
  launch: {
    python: ["在分配的节点直接启动一个 Python 进程。", "Start one Python process directly on the allocated node."],
    srun: ["适合要求以 Slurm 作业步启动程序的集群。", "Use on sites that require a Slurm job step to launch the program."]
  },
  account: ["填写集群分配的项目计费账号。非必需时留空。", "Enter the project account assigned by the cluster. Leave blank when optional.", "project01"],
  qos: ["按站点填写允许使用的服务质量名称，影响队列优先级和资源限制。", "Use an authorized site QoS name. It can affect scheduling priority and resource limits.", "normal"],
  constraint: ["指定集群定义的节点特征。只在需要特定硬件或软件时填写。", "Request a registered node feature for specific hardware or software requirements.", "avx2"],
  log: ["标准输出文件名。%x 表示作业名，%j 表示作业号。使用子目录时需提前创建。", "Standard output filename. %x is the job name and %j the job ID. Create any parent directory first.", "logs/%x-%j.log"],
  error: ["单独保存标准错误。留空时与标准输出合并。使用子目录时需提前创建。", "Separate standard error log. Leave blank to combine with stdout. Create any parent directory first.", "logs/%x-%j.err"]
};

function notesFor(key) {
  if (standalone && key === "structure") {
    return [t("填写计算环境中的结构路径。相对路径从导出的 Python 脚本目录算起。需要核对结构时请使用 Python 版。",
      "Enter the structure path on the execution host. Relative paths start at the exported script. Use the Python edition to inspect a file."), "POSCAR  /  ../inputs/slab.vasp"];
  }
  if (key === "track") {
    const purpose = {
      sp: t("留空输出全部原子的力。", "Leave blank to report forces for all atoms."),
      relax: t("选中后记录坐标和位移。", "Record positions and displacements for selected atoms."),
      md: t("选中后记录坐标、位移和原始力。", "Record positions, displacements and raw forces.")
    };
    const [zh, en, sample] = fieldNotes.track;
    return [t(zh, en) + " " + purpose[task], sample];
  }
  if (key === "summary" && task === "md") {
    return [t("在 metadata/ 保存模拟配置、总步数与累计时间，便于核对计算条件。", "Save settings, step count and elapsed simulation time under metadata/."), "settings.json  /  summary.json"];
  }
  if (key === "save_every") {
    return task === "md"
      ? [t("所有选中的格式共用同一保存间隔，单位为积分步。末步也会保存。", "All selected formats share the same interval in integration steps. The last step is always saved."), "5 × 1 fs = 5 fs"]
      : [t("所有选中的格式共用同一保存间隔，单位为优化步。初态和末态均保存。", "All selected formats share the same interval in optimization steps. Initial and final geometries are saved."), "1"];
  }
  if (key === "pressure") {
    return [task === "md"
      ? t("MTK 的目标外压，单位 GPa。常压附近可用 0。正值表示压缩。", "MTK target external pressure in GPa. Use 0 near ambient pressure. Positive values indicate compression.")
      : t("变胞优化的外压，单位 GPa。填 0 表示零外压，正值表示压缩。", "External pressure for cell relaxation in GPa. Zero means no external pressure. Positive values indicate compression."), "0  /  1.5"];
  }
  if (key === "length") {
    const total = values.resume
      ? t("填从初始时刻算起的累计目标。脚本会扣除已完成的部分。", "Enter the cumulative target from the start. Completed steps are subtracted automatically.")
      : t("填写总模拟长度。", "Enter the total simulation length.");
    const byTime = values.length_unit === "ps";
    const unit = byTime ? t("时长需对应整数步。", "Duration must correspond to whole steps.") : t("步数为正整数。", "Use a positive integer.");
    const sample = values.resume ? (byTime ? "2 ps → 3 ps (+1 ps)" : "2000 → 3000 (+1000)") :
      (byTime ? t("10 ps ÷ 1 fs = 10000 步", "10 ps ÷ 1 fs = 10000 steps") : "10000");
    return [total + " " + unit, sample];
  }
  if (key === "env") {
    const env = {
      conda: [t("填写计算节点已有的 Conda 环境名。", "Enter an existing Conda environment name on the node."), "mace"],
      venv: [t("填写含 bin/activate 的虚拟环境根目录。", "Enter the virtual environment root containing bin/activate."), "/home/user/venvs/mace"],
      python: [t("填写能导入 ASE 和 MACE 的 Python 解释器路径。", "Enter the path to a Python executable with ASE and MACE installed."), "/home/user/venvs/mace/bin/python"]
    };
    return env[values.env_mode];
  }
  if (["xx","yy","zz","xy","xz","yz"].includes(key)) {
    const axis = key.toUpperCase();
    return [key[0] === key[1]
      ? t("允许沿 " + axis[0] + " 轴伸缩。关闭时固定该正应变分量。", "Allow extension and compression along " + axis[0] + ". Clear to fix this normal strain.")
      : t("允许 " + axis + " 平面内的剪切形变。关闭时固定该剪切分量。", "Allow shear in the " + axis + " plane. Clear to fix this shear component.")];
  }
  if (["OMP","MKL","OPENBLAS"].includes(key)) {
    const library = {OMP:"OpenMP", MKL:"Intel MKL", OPENBLAS:"OpenBLAS"}[key];
    return [t("设置 " + library + " 的线程数。填正整数。单 GPU 计算可先用 1，避免多个线程池争用 CPU。", "Set the " + library + " thread count. Use a positive integer. Start with 1 for a single GPU to limit CPU contention."), "1"];
  }
  const [zh, en, example] = fieldNotes[key];
  return [t(zh, en), example];
}

const popup = document.getElementById("field-help");
let anchor = null;
let hideTimer;

function closeHelp() {
  clearTimeout(hideTimer);
  if (anchor) anchor.setAttribute("aria-expanded", "false");
  anchor = null;
  popup.hidden = true;
}

function placeHelp() {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const margin = 12;
  if (rect.bottom < 0 || rect.top > innerHeight) return closeHelp();
  const width = popup.offsetWidth;
  const height = popup.offsetHeight;
  const right = rect.right + 8;
  const fitsRight = right + width <= innerWidth - margin;
  const left = fitsRight ? right : Math.min(rect.left, innerWidth - width - margin);
  const below = rect.bottom + 8;
  const top = fitsRight ? rect.top : below + height <= innerHeight - margin ? below : rect.top - height - 8;
  popup.style.left = Math.max(margin, left) + "px";
  popup.style.top = Math.max(margin, Math.min(top, innerHeight - height - margin)) + "px";
}

function showHelp(button, key, title, choices) {
  clearTimeout(hideTimer);
  if (anchor === button) return;
  closeHelp();
  anchor = button;
  button.setAttribute("aria-expanded", "true");
  popup.replaceChildren(element("strong", title));
  if (choices) {
    for (const [value, label] of Object.entries(choices)) {
      const line = element("p");
      line.append(element("b", label), t(...fieldNotes[key][value]));
      popup.append(line);
    }
  } else {
    const [description, example] = notesFor(key);
    popup.append(element("p", description));
    if (example) {
      const line = element("p", "", "example");
      line.append(element("b", t("示例", "Example")), element("code", example));
      popup.append(line);
    }
  }
  popup.hidden = false;
  placeHelp();
}

function scheduleClose() {
  hideTimer = setTimeout(closeHelp, 160);
}

function helpButton(key, title, choices) {
  const button = element("button", "?", "help-button");
  button.type = "button";
  button.setAttribute("aria-label", t(title + "的帮助", "Help for " + title));
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", "field-help");
  const show = () => showHelp(button, key, title, choices);
  button.onpointerenter = event => { if (event.pointerType === "mouse") show(); };
  button.onpointerleave = event => { if (event.pointerType === "mouse") scheduleClose(); };
  button.onfocus = show;
  button.onblur = closeHelp;
  button.onclick = show;
  return button;
}

popup.onpointerenter = () => clearTimeout(hideTimer);
popup.onpointerleave = event => { if (event.pointerType === "mouse") scheduleClose(); };
document.addEventListener("pointerdown", event => {
  if (event.target !== anchor && !popup.contains(event.target)) closeHelp();
});
document.addEventListener("keydown", event => { if (event.key === "Escape") closeHelp(); });
window.addEventListener("scroll", placeHelp);
window.addEventListener("resize", placeHelp);
