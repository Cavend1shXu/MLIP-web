# MLIP-web

[English](README.md) | **简体中文**

[快速启动](#快速启动) · [AI Agent 技能](#ai-agent-技能) · [命令行](#命令行) · [输出文件](#输出文件) · [铜晶体示例](#铜晶体示例) · [续算与排查](#续算与排查)

MLIP-web 是一个本地运行的 **ASE / MACE 输入脚本生成器**。你可以在 WebUI 中填写参数，也可以让 AI Agent 使用仓库自带的 [mlip-inputs 技能](skills/mlip-inputs/SKILL.md)，或直接通过命令行生成文件。三种方式共用参数校验和脚本模板。

支持单点能、结构弛豫和机器学习分子动力学（MLMD）。界面提供中英文、深浅主题和逐项参数帮助。生成脚本只需要结构和模型的路径。计算由你在自己的 Python 环境中运行，集群作业由你自行提交。

![中文浅色界面，左侧显示铜晶体的元素、晶胞和约束，右侧预览带注释的 sp.py](docs/images/copper-sp-zh.png)

## 快速启动

下载或克隆仓库，用 **Python 3.11 或更新版本**启动。首次使用时，以下命令在仓库根目录执行。

| 系统 | 启动方式 |
| --- | --- |
| Windows | 双击 [start.bat](start.bat)，或在 PowerShell 执行 `.\start.bat` |
| Linux / macOS | 执行 `./start.sh`，也可用 `sh start.sh` |

启动器优先使用项目的 `.venv`，其次使用现有 Python 环境。缺少兼容的 ASE（≥ 3.29，< 4）时，会在项目目录创建 `.venv` 并通过 pip 安装依赖，首次安装通常需要联网。

浏览器会自动打开。若未打开，访问终端打印的 `http://127.0.0.1:端口号/`。按 Ctrl+C 停止服务。需要固定端口时可传入 `--port 8765`，仅打印地址时加 `--no-browser`。

<details>
<summary>通过 Python 包安装</summary>

```sh
python -m pip install .
mlip-web
```

也可在已安装的环境中执行 `python -m mlip_web`。

</details>

## AI Agent 技能

克隆仓库后，在 Agent 中打开项目根目录。支持读取 [AGENTS.md](AGENTS.md) 的 Agent 可以沿仓库指引找到技能。也可以直接在对话中指定 `skills/mlip-inputs/SKILL.md`。只需 Python 3.11 或更新版本即可生成文件，无需启动网页或安装计算依赖。

**可以直接复制给 Agent 的请求**

> 请读取 `skills/mlip-inputs/SKILL.md`，用 `POSCAR` 和单头模型 `models/mace.model` 生成 `md.py` 和 `run.sh`。采用 CUDA、NVT Langevin、300 K、1 fs 步长、总时长 2 ps，种子用 `cu-01`。Slurm 分区用 `gpu`，申请 1 张 GPU、2 个 CPU 核和 30 分钟，激活 Conda 环境 `mace`。先预览，再导出到 `jobs/cu-md/`，计算结果目录填 `md-out`。只生成文件。

Agent 会按技能说明整理参数，调用 `python -m mlip_web.generate`，并核对 `run.sh` 是否调用 `md.py`。示例中的分区和环境名请按实际站点修改。固定种子可让两次独立生成的预览和导出内容保持一致。

| 仓库文件 | 用途 |
| --- | --- |
| [skills/mlip-inputs/SKILL.md](skills/mlip-inputs/SKILL.md) | 技能入口，说明如何确认参数、预览、导出和处理同名文件 |
| [skills/mlip-inputs/references/parameters.md](skills/mlip-inputs/references/parameters.md) | 单点能、弛豫、MD、检查点续算和 Slurm 的参数、默认值与 JSON 示例 |

## 命令行

在仓库根目录执行。将下列内容保存为 UTF-8 的 `jobs/request.json`，或省略文件名，通过标准输入传入 JSON。

```json
{"task":"sp","structure":"POSCAR","model":"models/mace.model","pairs":"1-2","output":"sp-out"}
```

```sh
python -m mlip_web.generate jobs/request.json --preview
python -m mlip_web.generate jobs/request.json --dest jobs/cu-sp
```

第一条命令打印文件名和脚本内容，第二条在 `jobs/cu-sp/` 中创建 `sp.py`。加上 `"slurm":true` 可同时生成 `run.sh`。单独生成 Slurm 脚本时用 `--slurm-only` 并提供对应任务和资源参数。导出时会保留已有同名文件。相对路径以导出脚本所在目录为准。

## 使用界面

1. 在顶部选择**单点能**、**结构弛豫**或**分子动力学**。右上角切换语言和主题。悬停、聚焦或点击参数旁的 `?` 可查看单位、示例及选项说明。
2. 填写**结构文件路径**和**模型权重路径**。相对路径以导出的 Python 文件所在目录为准。多头模型需要填写对应的 Head，单头模型可留空。
3. 可选**导入核对**，检查元素、晶胞、周期边界和固定原子数量。本地副本只用于核对，脚本仍使用上方填写的路径。若结构只在集群上，直接填写运行时路径即可。
4. 设置计算参数。在**目录与脚本注释**中指定输出目录。默认启用详细注释，下载后可在脚本顶部的 `C` 字典中逐项修改。
5. 核对右侧预览，单独复制或下载当前脚本。启用 **Slurm · run.sh** 后，切换标签分别导出 Python 脚本和 `run.sh`。每个脚本的参数独立检查。

**固定原子**由结构文件中的约束决定。POSCAR、CONTCAR 和 `.vasp` 可携带 Selective Dynamics 标记，常规 CIF 不保留这些标记。普通 XYZ 缺少晶胞时按非周期体系处理。填写「预期固定原子数」只会核对完全固定的数量，部分固定原子另计。

## 输出文件

生成的 Python 脚本会在 `output` 指定的结果目录下按需创建子目录。下表列出相对路径。MD 续算在 `resume-步号/` 下使用相同的目录结构。

| 目录 | 文件 |
| --- | --- |
| `structures/` | 末态结构 `CONTCAR`、`CONTCAR.unconverged`，以及可选的单帧 `sp.extxyz` 或 `relax.extxyz` |
| `trajectories/relax/` 或 `trajectories/md/` | 全原子轨迹，包含 ASE `.traj`、扩展 `.xyz` 和 VASP `XDATCAR` |
| `tables/` | 受力表 `forces.csv`、热力学记录 `steps.csv` 和指定原子记录 `atoms.csv` |
| `logs/` | `relax.log` 或 `md.log` |
| `checkpoints/` | MD 检查点及上一次副本，或可选的 `optimizer.restart` |
| `metadata/` | 可选的 `summary.json` 和 MD 的 `settings.json` |
| `initial_state/` | 可选的 MD 初速度和随机数状态 |

在 OVITO 中打开 `trajectories/md/md.xyz` 或 `trajectories/md/XDATCAR`。XYZ 保存笛卡尔坐标、晶胞、周期边界和步号。XDATCAR 保存分数坐标，晶胞变化时更新文件头。体系缺少完整三维周期晶胞时，脚本会提示并跳过 XDATCAR。用 ASE 读取 `.traj`。

三种格式默认同时开启，共用 `save_every` 保存间隔。可在界面中分别勾选，也可修改脚本顶部 `C` 字典里的 `save_traj`、`save_xyz`、`save_xdatcar`。末步始终保存。续算从检查点之后开始记录，避免重复边界帧。

## 铜晶体示例

用一个理想的面心立方铜晶体练习生成四个文件。只需 ASE 就能完成结构生成、核对和脚本导出。示例参数用于演示操作，运行计算时请按模型和硬件调整。

### 1. 生成结构并核对

在仓库根目录，用安装了 ASE 的 Python 运行 [make_structure.py](examples/copper/make_structure.py)。

```sh
python examples/copper/make_structure.py
```

若启动器创建了 `.venv`，Windows 用 `.\.venv\Scripts\python.exe`，Linux / macOS 用 `.venv/bin/python` 替换上述 `python`。脚本在 `examples/copper/` 下创建 `POSCAR`，已有同名文件时会停止以保留原文件。

在「导入核对」中选择该文件。应看到 **Cu × 32、固定 0、部分固定 0、自由 32**。晶胞边长为 7.2 Å，三个方向均为周期边界。原子编号从 1 开始。

### 2. 设置共用参数

| 字段 | 示例值 |
| --- | --- |
| 结构文件路径 | `POSCAR` |
| 格式、结构帧 | 自动识别、末帧 |
| 预期固定原子数 | `0` |
| 模型权重路径 | `models/mace.model` |
| 模型头 | 单头留空，多头填写实际 Head |
| 设备、精度 | 单点和弛豫用 CPU，MD 示例用 CUDA。均用 FP32 |

这里假定使用支持 Cu 的单头模型。权重路径是示例，可替换为实际文件。运行前自行准备权重，模型选择和许可见 [MACE 官方模型目录](https://github.com/ACEsuit/mace-foundations)。

### 3. 导出单点能和弛豫脚本

- **单点能**选择「原始力 + 约束后力」，关注原子填 `1`。展开「原子间距与输出」，填 `1-2`，选「最小镜像」并保留 `forces.csv`。在「目录与脚本注释」中将输出目录设为 `sp-out`，下载 `sp.py`。初始距离 `distance_1_2_A` 应约为 **2.545584 Å**，可与结构生成脚本打印的距离核对。
- **结构弛豫**选择 BFGS、固定晶胞、受力阈值 `0.02` eV/Å、最大步数 `500`、单步最大位移 `0.2` Å。输出目录设为 `relax-out`，下载 `relax.py`。收敛时生成 `structures/CONTCAR`，到达步数上限仍未收敛时生成 `structures/CONTCAR.unconverged`。

### 4. 导出分子动力学脚本

选择「分子动力学」，保留 `POSCAR` 作为起点。也可以改填已收敛的 `relax-out/structures/CONTCAR`。没有 GPU 时选择 CPU。

| 字段 | 示例值 |
| --- | --- |
| 系综与算法 | NVT · Langevin |
| 目标温度、步长、总时长 | 300 K、1 fs、2 ps，共 2,000 步 |
| 初速度、摩擦系数、种子 | Maxwell–Boltzmann、0.01 fs⁻¹、`cu-01` |
| 热力学、全原子轨迹、检查点、跟踪间隔 | 分别为 1、5、1,000、1 步 |
| 跟踪原子、参数与摘要 | 填 `1`，勾选「参数与摘要」 |
| 输出目录 | `md-out` |

下载 `md.py`。脚本在 `md-out/tables/atoms.csv` 中记录第 1 个原子的坐标、位移和原始力。按上述设置完成模拟后，`md-out/trajectories/md/` 下的三种轨迹各有 401 帧，`md-out/tables/steps.csv` 有 2,001 条数据记录，均包含初态和末态。修改 `seed_label` 即可改变随机种子，`initial` 为 `None` 时随机赋速沿用目标温度。

![英文深色界面，设置 300 K、2 ps 的 NVT 模拟和轨迹保存间隔](docs/images/copper-md-en.png)

### 5. 可选生成 Slurm 脚本

在 MD 页面展开 **Slurm · run.sh**，勾选「生成提交脚本」。示例使用作业名 `cu-md`、分区 `gpu`、2 个 CPU 核、1 张 GPU（`--gpus`）、时限 `00:30:00` 和 Conda 环境 `mace`。按实际站点修改分区、GPU 申请方式、时限和环境名。

切换到 `run.sh` 标签，确认末尾调用 `python -u md.py` 后下载。[查看 Slurm 设置截图](docs/images/copper-slurm-en.png)。

### 6. 在计算环境中使用文件

把生成的脚本与结构放在同一目录，并按填写的路径准备权重。示例目录如下。

```text
examples/copper/
├── make_structure.py
├── POSCAR
├── models/
│   └── mace.model
├── sp.py
├── relax.py
├── md.py
└── run.sh
```

运行 Python 脚本需要安装 ASE、PyTorch 和 MACE。选择 CUDA 时还需要可用的 CUDA 环境。以下命令分别运行三个任务，按需选择。

```sh
python sp.py
python relax.py
python md.py
```

也可将结构、权重、`md.py` 和 `run.sh` 放到集群工作目录，检查环境和资源后自行执行 `sbatch run.sh`。本示例的 `run.sh` 只调用 `md.py`。

## 续算与排查

- **续算**时勾选「从检查点续算」，输入 `md-out/checkpoints/checkpoint.json`。旧版任务可直接填写原检查点路径。保持原模型、Head、精度和设备。若已完成 2 ps，想延长至 3 ps，累计目标填 `3` ps。输出目录仍填 `md-out`，新结果写入 `md-out/resume-2000/`。MTK 续算请沿用相同的 ASE 版本和计算环境。
- **模型加载失败**时检查路径是否相对于脚本目录，Head 是否与权重一致。预览就绪表示表单通过检查，文件可读性和模型兼容性在运行时验证。
- **固定层数量不符**时检查实际运行文件的 Selective Dynamics 标记。确认结构副本与运行路径指向的文件一致。
- **重复计算**时使用新的输出目录，保留已有结果。若浏览器无法访问剪贴板，使用下载按钮。

## 开发与验证

见 [项目开发规范](AGENTS.md)。在仓库根目录执行 `python -m unittest discover -s tests -v`。测试使用合成结构和 ASE Lennard-Jones 测试势检查生成脚本及续算。安装 Playwright 并准备 Chromium 或 Edge 后，可运行 `python -m tests.browser_check`。通过 `MLIP_BROWSER` 指定浏览器可执行文件路径。
