# MLIP-web

**English** | [简体中文](README_zh.md)

[Releases](https://github.com/Cavend1shXu/MLIP-web/releases) · [MIT License](LICENSE) · [Contributor](CONTRIBUTORS.md) · [Cite MLIP-web](CITATION.cff)

[Quick start](#quick-start) · [AI agent skill](#ai-agent-skill) · [Command line](#command-line) · [Output files](#output-files) · [Copper example](#copper-example) · [Restart and troubleshooting](#restart-and-troubleshooting) · [ASE and MACE](#ase-and-mace)

MLIP-web generates **ASE and MACE input scripts**. Use the online trial, the offline HTML page, the Python WebUI, the [mlip-inputs skill](skills/mlip-inputs/SKILL.md) or the command line.

Generate `sp.py` for single-point energy and forces, `relax.py` for structural relaxation, `md.py` for molecular dynamics, and an optional Slurm `run.sh`. The interface supports English and Chinese, light and dark themes, and help for individual fields.

You can generate scripts with just the paths to your structure and model. You run the scripts in your own computing environment and submit any Slurm jobs yourself.

## Quick start

### Online trial · no installation

Open [MLIP-web in your browser](https://mlip-web-trial.aceticgrackle512.chatgpt.site/). Anyone with the link can use it without signing in or installing Python. The GitHub repository remains private for now.

Choose a task, enter the structure and model paths, then preview, copy or download the script. **Your browser handles the parameters and generates the scripts locally.** The page does not send your inputs or generated scripts to the server. To check a structure file with ASE, use the Python edition below.

### Offline HTML · open in a browser

1. Download **`MLIP-web.html`** from the [release assets](https://github.com/Cavend1shXu/MLIP-web/releases/latest) or save the [standalone file](MLIP-web.html) from this repository. Double-click it to open it in a modern browser. A local copy works offline without installation.
2. Select **Single point**, enter `POSCAR` and `models/mace.model` as example paths and check the preview. The actual files can be on a different computer.
3. Click **Download** to save `sp.py`. To add Slurm, enable **Generate Slurm script** and download `run.sh` from its tab. If the browser blocks clipboard access, use **Download** or copy the selected text manually.

Both editions generate all four scripts with the same templates, bilingual comments, trajectory options and MD restart settings. The HTML edition runs entirely in the browser. Enter structure paths manually. For file inspection, we recommend the **Python edition**. Click the link below the MLIP-web title in the HTML page for setup instructions.

| Feature | Offline HTML | Python edition |
| --- | --- | --- |
| Generate scripts | Browser only | Python 3.11+ and ASE for the WebUI |
| Check a local structure | Enter its path and format | **Inspect file** reads elements, cell, periodic boundaries and constraints with ASE |
| Automation | Interactive browser | JSON CLI and repository agent skill |

### Python edition · recommended for structure checks

Download the wheel from the release and run the commands below from its directory. Alternatively, extract the release source archive (`.zip` or `.tar.gz`) or clone the repository and use the launchers.

```sh
python -m pip install mlip_web-0.1.0-py3-none-any.whl
python -m mlip_web
```

| Platform | Launcher |
| --- | --- |
| Windows | Double-click [start.bat](start.bat) or run `.\start.bat` in PowerShell |
| Linux / macOS | Run `./start.sh` or `sh start.sh` |

The launcher prefers the project's `.venv` and otherwise uses an available Python installation. If it needs a compatible ASE version (≥ 3.29 and < 4), it creates a local virtual environment and installs the dependencies with pip. This first installation usually needs internet access.

The browser opens automatically. If it stays closed, use the loopback address printed in the terminal. Press Ctrl+C to stop the server. Pass `--port 8765` to select a port or `--no-browser` to print the address without opening a tab.

<details>
<summary>Install as a Python package</summary>

```sh
python -m pip install .
mlip-web
```

You can also launch an installed copy with `python -m mlip_web`.

</details>

![English dark theme with a 300 K Langevin run, trajectory settings and the md.py preview](docs/images/copper-md-en.png)

## AI agent skill

Clone the repository and open its root directory in your agent. Agents that read [AGENTS.md](AGENTS.md) can find the skill there. You can also point the agent directly to `skills/mlip-inputs/SKILL.md`. Generating the files requires only Python 3.11 or later.

**Copy this prompt into your agent**

> Read `skills/mlip-inputs/SKILL.md` and generate `md.py` and `run.sh` for `POSCAR` using the single-head model at `models/mace.model`. Use CUDA and NVT Langevin dynamics at 300 K with a 1 fs time step, a total duration of 2 ps and seed `cu-01`. For Slurm, use partition `gpu`, request one GPU, two CPU cores and 30 minutes, and activate the Conda environment `mace`. Preview both scripts, then export them to `jobs/cu-md/`. Set the calculation output directory to `md-out`. Only generate the files.

The agent uses `python -m mlip_web.generate` and checks that `run.sh` calls `md.py`. Replace the example partition and environment name with those at your site. A fixed seed keeps the preview and export identical across separate commands.

| Repository file | Purpose |
| --- | --- |
| [skills/mlip-inputs/SKILL.md](skills/mlip-inputs/SKILL.md) | Instructions for confirming parameters, previewing scripts, exporting files and handling name conflicts |
| [skills/mlip-inputs/references/parameters.md](skills/mlip-inputs/references/parameters.md) | Parameters, defaults and JSON examples for single point, relaxation, MD, checkpoint restarts and Slurm |

## Command line

Run the commands from the repository root. Save this UTF-8 JSON as `jobs/request.json` or omit the filename and pass the JSON on standard input.

```json
{"task":"sp","structure":"POSCAR","model":"models/mace.model","pairs":"1-2","output":"sp-out"}
```

```sh
python -m mlip_web.generate jobs/request.json --preview
python -m mlip_web.generate jobs/request.json --dest jobs/cu-sp
```

The first command prints a JSON map of filenames to source. The second creates `jobs/cu-sp/sp.py`. Add `"slurm":true` to the request to include `run.sh`. For Slurm alone, use `--slurm-only` with the target task and resource settings. Existing files are protected. Relative runtime paths start at the exported script directory.

## Using the interface

1. Select **Single point**, **Relaxation** or **Molecular dynamics**. Use the controls in the upper right to switch language and theme. Hover over, focus or click a `?` to see units, examples and available options.
2. Enter **Structure path** and **Model weights**. Relative paths start in the directory containing the exported Python file. Enter the exact head name for a multi-head model. Leave it blank for a single-head model.
3. In the Python WebUI, optionally use **Inspect file** to check the elements, cell, periodic boundaries and constraints. The script keeps the path you typed. In the HTML edition or for a structure on a cluster, enter its runtime path directly.
4. Set the calculation parameters and choose an output directory under **Directory and comments**. With **Detailed comments** enabled, the `C` dictionary at the top of each Python file explains how to edit the settings.
5. Review the preview and use **Copy** or **Download** for the current script. To include Slurm, enable **Generate Slurm script** under **Slurm · run.sh**. Select each tab to export the Python file and `run.sh` separately. Check the settings for each task before exporting.

**Constraints** come from the structure. POSCAR, CONTCAR and `.vasp` files can carry Selective Dynamics flags. Ordinary CIF files omit these flags. XYZ files without a cell describe a nonperiodic system. **Expected fixed atoms** checks only the number of fully fixed atoms. The interface counts partially constrained atoms separately.

## Output files

Each tree shows an example `output` directory for a completed calculation with optional outputs enabled. The default `.` places the subdirectories next to the Python script. The script creates directories as needed. Use separate output directories for each task to keep files such as `atoms.csv` and `CONTCAR` from being overwritten.

### Single point · sp.py

```text
sp-out/
├── tables/
│   └── forces.csv
├── metadata/
│   └── summary.json
└── structures/
    └── sp.extxyz
```

The script prints the total energy and maximum mobile force to standard output. The force table is enabled by default. Leave **Atoms** blank to include every atom, or select IDs or an element to limit the rows. Enable `summary` for the JSON report and `extxyz` for a single structure with results.

### Relaxation · relax.py

```text
relax-out/
├── logs/
│   └── relax.log
├── tables/
│   └── atoms.csv
├── checkpoints/
│   └── optimizer.restart
├── structures/
│   ├── CONTCAR
│   └── relax.extxyz
└── trajectories/
    └── relax/
        ├── relax.traj
        ├── relax.xyz
        └── XDATCAR
```

Check `Converged: True` in standard output before using `structures/CONTCAR` as the next input. If the step limit is reached without convergence, the final geometry is `CONTCAR.unconverged`. The script writes `atoms.csv` when you select atoms to track. Enable `restart` for the optimizer state and `extxyz` for the final snapshot.

### Molecular dynamics · md.py

```text
md-out/
├── logs/
│   └── md.log
├── tables/
│   ├── steps.csv
│   └── atoms.csv
├── checkpoints/
│   ├── checkpoint.json
│   └── checkpoint.previous.json
├── initial_state/
│   ├── initial_velocities.npy
│   └── rng_after_init.json
├── metadata/
│   ├── settings.json
│   └── summary.json
├── structures/
│   └── CONTCAR
└── trajectories/
    └── md/
        ├── md.traj
        ├── md.xyz
        └── XDATCAR
```

The thermodynamic table follows `log_every`. Selecting atoms adds `atoms.csv` at the independent `track_every` interval. The previous checkpoint appears after the second save. Enable `save_init` for the initial state and `summary` for both metadata files. Each continuation writes a new segment under `resume-<step>/` without repeating the initial-state files.

For both relaxation and MD, systems without a fully periodic 3D cell use `CONTCAR.extxyz` or `CONTCAR.unconverged.extxyz` for the final geometry. Slurm writes its own log separately. The default `%x-%j.log` uses the job name and ID. Check the last command in `run.sh` to identify which Python script runs.

For OVITO, open `trajectories/md/md.xyz` or `trajectories/md/XDATCAR`. The XYZ file stores Cartesian positions, cell, periodicity and step. XDATCAR uses fractional coordinates and updates the header when the cell changes. The script skips XDATCAR with a message for systems without a fully periodic 3D cell. Use ASE for `.traj`.

All three formats are enabled by default and share the `save_every` interval. Use the checkboxes or edit `save_traj`, `save_xyz` and `save_xdatcar` in the script's `C` dictionary. The last step is always included. A continuation starts after the checkpoint step to avoid duplicating the boundary frame.

## Copper example

Use an ideal face-centered cubic copper crystal to generate all four files. For a quick offline trial, skip step 1 and enter the example paths in step 2. Use ASE to build the structure if you plan to run the scripts.

### 1. Build and inspect the structure

Run [make_structure.py](examples/copper/make_structure.py) from the repository root using Python with ASE installed.

```sh
python examples/copper/make_structure.py
```

If the launcher created `.venv`, replace `python` with `.\.venv\Scripts\python.exe` on Windows or `.venv/bin/python` on Linux and macOS. The generator creates `examples/copper/POSCAR` and stops if that file already exists.

In the Python WebUI, choose **Inspect file** and open the new POSCAR. Check for **32 Cu atoms** with 0 fixed, 0 partially fixed and 32 free. The cube has 7.2 Å edges and periodic boundaries in all three directions. Atom IDs start at 1.

[View the Chinese light theme with the inspected structure and sp.py preview](docs/images/copper-sp-zh.png).

### 2. Set the common fields

| Field | Example |
| --- | --- |
| Structure path | `POSCAR` |
| Format and frame | Auto, Last |
| Expected fixed atoms | `0` |
| Model weights | `models/mace.model` |
| Head | Blank for a single-head model, exact name for a multi-head model |
| Device and precision | CPU for single point and relaxation, CUDA for MD. FP32 throughout |

This example assumes a single-head model that supports Cu. The path is a placeholder. Supply your own weights before running the scripts. See the [MACE model catalog](https://github.com/ACEsuit/mace-foundations) for available models and their licenses.

### 3. Export single-point and relaxation scripts

- In **Single point**, choose **Raw + constrained** forces and enter `1` under **Atoms · IDs or element**. In **Distances and output**, enter `1-2` under **Atom pairs**, choose **Minimum image** and keep `forces.csv` enabled. Set the output directory to `sp-out` and download `sp.py`. The initial distance `distance_1_2_A` should be about **2.545584 Å**, matching the distance printed by the structure generator.
- In **Relaxation**, choose BFGS and a fixed cell. Set the force threshold to `0.02` eV/Å, the maximum number of steps to `500` and the maximum displacement per step to `0.2` Å. Set the output directory to `relax-out` and download `relax.py`. The script writes `structures/CONTCAR` on convergence or `structures/CONTCAR.unconverged` if it reaches the step limit without converging.

### 4. Export the molecular dynamics script

Choose **Molecular dynamics**. Start from `POSCAR` or use `relax-out/structures/CONTCAR` after a converged relaxation. Choose CPU if you have no GPU.

| Field | Example |
| --- | --- |
| Ensemble | NVT · Langevin |
| Temperature, time step and total time | 300 K, 1 fs, 2 ps (2,000 steps) |
| Velocities, friction and random seed | Maxwell–Boltzmann, 0.01 fs⁻¹, `cu-01` |
| Log, trajectory, checkpoint and tracking intervals | 1, 5, 1,000 and 1 steps respectively |
| Track atoms | `1` |
| Settings and summary | Enabled |
| Output directory | `md-out` |

Download `md.py`. The script records positions, displacements and raw forces for atom 1 in `md-out/tables/atoms.csv`. A complete run should produce 401 frames in each file under `md-out/trajectories/md/` and 2,001 data rows in `md-out/tables/steps.csv`, including the initial and final states. Change `seed_label` to select a different random seed. With `initial` set to `None`, the initial velocities use the target temperature.

### 5. Optionally export a Slurm script

On the MD page, expand **Slurm · run.sh** and enable **Generate Slurm script**. Use job name `cu-md`, partition `gpu`, 2 CPU cores, one GPU via `--gpus`, a time limit of `00:30:00` and Conda environment `mace`. Adapt the resource request and environment to your site.

Select the `run.sh` tab, check that it calls `python -u md.py` and download it. [View the Slurm settings and preview](docs/images/copper-slurm-en.png).

### 6. Run the scripts in your computing environment

Place the exported scripts alongside the structure and put the weights at the path you entered. The example uses this directory layout.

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

The calculation environment needs ASE, PyTorch and MACE. For CUDA, use a working CUDA environment. From the example directory, run the command for the task you need.

```sh
python sp.py
python relax.py
python md.py
```

For Slurm, transfer the structure, weights, `md.py` and `run.sh` to the cluster working directory. Check the environment and resource request, then submit with `sbatch run.sh`. This example runs only `md.py`.

## Restart and troubleshooting

- **Continue an MD run.** Select **Resume checkpoint** and enter `md-out/checkpoints/checkpoint.json`. For an older run, use its original checkpoint path. Keep the same model, head, precision and device. To extend a completed 2 ps run to 3 ps, set the cumulative target to `3` ps. Keep `md-out` as the output directory. The new segment goes into `md-out/resume-2000/`. For MTK restarts, keep the same ASE version and computing environment.
- **Model loading fails.** Check the path relative to the script and verify the head name. The **Ready** status confirms form validation. The script checks file access and model compatibility at runtime.
- **Unexpected fixed atom count.** Check Selective Dynamics flags in the actual input file and compare it with the inspected copy.
- **Repeat a run.** Use a fresh output directory to preserve earlier results. If clipboard access fails, use **Download**.

## ASE and MACE

For MLIP-web itself, use the [software citation](CITATION.cff). The [MIT license](LICENSE) covers MLIP-web. Model weights and dependencies have their own licenses.

The exported scripts use **ASE** for structure I/O, constraints, optimization and dynamics, and **MACE** for energies, forces and stress. To run them, install ASE, PyTorch and `mace-torch` in the calculation environment and supply compatible weights. For a new system, check element coverage, training data, the selected head and the model license. Compare energies and forces with reference data for representative structures before a long run.

- **ASE** · A. H. Larsen et al., *The atomic simulation environment—a Python library for working with atoms*, J. Phys. Condens. Matter **29**, 273002 (2017). [Paper](https://doi.org/10.1088/1361-648X/aa680e) · [ASE project](https://ase-lib.org/)
- **MACE** · I. Batatia et al., *MACE: Higher Order Equivariant Message Passing Neural Networks for Fast and Accurate Force Fields*, NeurIPS (2022). [Paper](https://arxiv.org/abs/2206.07697) · [ASE calculator guide](https://mace-docs.readthedocs.io/en/latest/guide/ase.html) · [MACE project](https://github.com/ACEsuit/mace)
- **Pretrained models** · Cite the specific model or training dataset as requested by its authors. [MACE foundation models and licenses](https://github.com/ACEsuit/mace-foundations)

## Development and verification

After changing the UI, templates or annotations, run `python -m tools.build_html` from the repository root to regenerate `MLIP-web.html`. The build uses only the Python standard library.

See the [project guidelines](AGENTS.md). Run `python -m unittest discover -s tests -v` from the repository root. The tests use synthetic structures and an ASE Lennard-Jones calculator to exercise generated scripts and checkpoint recovery. With Playwright and Chromium or Edge installed, run `python -m tests.browser_check` for the Python WebUI and `python -m tests.browser_check --offline` for the HTML edition. Set `MLIP_BROWSER` to the browser executable path if needed.
