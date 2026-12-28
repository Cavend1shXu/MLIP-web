# MLIP-web request fields · 输入参数

Use one JSON object. Input keys and enum values are case-sensitive. Use JSON booleans for switches, numbers or numeric strings for quantities, and strings for paths, atom selections and seeds. Omit optional fields for defaults. Values below are examples for script generation.

## Common · 通用

| Key | Meaning and default |
| --- | --- |
| `task` | Required. `sp`, `relax` or `md` selects the Python filename and Slurm command. |
| `lang`, `comments` | `zh` (default) or `en`. Detailed comments default to `true`. |
| `device`, `dtype` | `cpu` or `cuda`, `float32` or `float64`. First values are defaults. |
| `model`, `head` | Required weight path for Python. Provide the exact head for multi-head weights. |
| `output` | Runtime results directory, default `.`. Prefer a distinct directory per calculation. |
| `structure`, `format` | Default `POSCAR`, `auto`. Explicit formats `vasp`, `cif`, `xyz`, `extxyz`. |
| `frame`, `frame_index` | `last` (default), `first` or `index` with a positive 1-based frame number. VASP uses frame 1. |
| `fixed` | Optional expected count of fully fixed atoms. Zero explicitly checks for none. The structure supplies constraints. Use VASP Selective Dynamics for fixed sites. Ordinary CIF lacks these flags. |
| `track` | Element symbol such as `"Cu"` or 1-based IDs such as `"1, 2"` in file order. |
| `slurm` | Set to `true` to include `run.sh`. See Slurm below for standalone generation. |

## Trajectories · 轨迹

For `relax` and `md` (including restarts), `save_traj`, `save_xyz` and `save_xdatcar` default to true. Set individual flags to false to omit a format. Files go under `trajectories/relax/` or `trajectories/md/` inside the result root. Use extended `.xyz` or `XDATCAR` for OVITO. XDATCAR requires a fully periodic 3D cell. The formats share `save_every`, restored from the checkpoint on continuation.

The script creates `tables/`, `structures/`, `logs/`, `checkpoints/`, `metadata/` and `initial_state/` as needed. For example, use `relax-out/structures/CONTCAR` to start MD after relaxation.

## Single point · 单点能

```json
{"task":"sp","model":"models/mace.model","output":"sp-out","pairs":"1-2, 2-3","summary":true}
```

- `forces` defaults to `both` (raw and constrained). Alternatives are `raw` and `constrained`. Omit `track` for all atoms.
- `pairs` is a comma-separated list of ID pairs. `distance` is `mic` (minimum image, default) or `direct`. `stress` is `off`, `GPa` or `eV/A3`.
- `csv` defaults to true. `per_atom`, `raw_max`, `summary` and `extxyz` default to false.

## Relaxation · 结构弛豫

```json
{"task":"relax","model":"models/mace.model","output":"relax-out","method":"BFGS","cell":"fixed","fmax":0.02}
```

- `method` is `BFGS` (default), `FIRE` or `LBFGS`. Optional method-specific fields are respectively `alpha` (eV/Å²), `fire_dt` (ASE units) and `memory` (steps).
- Defaults are `fmax` 0.02 eV/Å, `maxstep` 0.2 Å, `steps` 500 and `save_every` 1 step. `restart` saves optimizer state. `extxyz` saves an additional structure. Both default to false.
- `cell` defaults to `fixed`. Other modes require 3D periodicity and stress support. Use `full`, `plane` with `plane` set to `xy`, `xz` or `yz`, or `custom` with at least one true component among `xx yy zz yz xz xy`. Variable cells accept `pressure` in GPa (default 0). Fixed atoms follow cell deformation.

## Molecular dynamics · 分子动力学

```json
{"task":"md","model":"models/mace.model","output":"md-out","ensemble":"NVT","temperature":300,"dt":1,"length":2,"seed":"demo-01","track":"1","summary":true}
```

- `length` is required. `length_unit` is `ps` (default) or `steps`. Use a whole number of steps. `dt` defaults to 1 fs. At 1 fs, 2 ps gives 2,000 steps.
- `ensemble` defaults to `NVT` (Langevin, `friction` 0.01 fs⁻¹). `NPT` (MTK) needs an unconstrained, fully periodic 3D cell and stress support. Its defaults are `pressure` 0 GPa, `tdamp` 100 steps and `pdamp` 1,000 steps. Both require `temperature` in K. For `NVE` (Verlet), omit `temperature`.
- `velocity` is `thermal` (default) or `input` for a structure with momenta. Thermal initialization uses `initial` in K, defaulting to the target temperature. Thermal NVE requires `initial`. A blank `seed` generates a fresh value per render. Use a string of up to 128 UTF-8 bytes for reproducibility.
- Step intervals default to `log_every` 1, `save_every` 5, `checkpoint_every` 1,000 and `track_every` 1 when tracking. `save_init` and `summary` default to false.
- For relative height, select atoms with `track` and set `height` to true. Use `reference_mode` `indices` with `reference` such as `"2, 3"`, or `surface` with `surface` (element) and `count` (initial highest atoms). The group retains its IDs. The reference is its mean Z in each frame.

## MD restart · 检查点续算

```json
{"task":"md","resume":true,"checkpoint":"md-out/checkpoints/checkpoint.json","model":"models/mace.model","output":"md-out","length":3,"length_unit":"ps"}
```

Match the original model, head, device, precision and environment. Supply the cumulative target, e.g. 3 ps to add 1 ps to a 2 ps checkpoint. Leave out structure, thermostat, seed and other fresh-run settings. The script restores the saved state at runtime and writes a new segment under `output`.

## Slurm · 提交脚本

For a pair, add `"slurm":true` and any site parameters to the Python request. For `run.sh` alone, use `--slurm-only` with the target task and only the Slurm settings, language and device. A standalone request needs no model.

```json
{"task":"md","device":"cuda","job":"cu-md","partition":"gpu","cpus":2,"time":"00:30:00","gpu_mode":"gpus","env_mode":"conda","env":"mace"}
```

- One node, one task. `job` defaults to `mlip-<task>`, `cpus` to 2. Use site-specific `partition`, `account`, `qos`, `constraint`, `time` (HH:MM:SS or D-HH:MM:SS), `memory` (e.g. `8G`) and `mem_mode` (`node` or `cpu`) as applicable.
- For `device` `cuda`, one GPU is requested via `gpu_mode` `gpus` (default) or `gres`. Optional `gpu_type` names the site’s GPU type. Match the existing Python script when generating Slurm alone.
- `workdir` is an absolute POSIX path containing the script, defaulting to the submission directory. `log` defaults to `%x-%j.log`. Optional `error` separates stderr.
- Optional `module` loads a site module. `env_mode` is `default` (current Python), `conda`, `venv` or `python`. For the last three supply `env` as the environment name, virtual environment root or interpreter path respectively. `launch` is `python` (default) or `srun`. `OMP`, `MKL` and `OPENBLAS` default to one thread each.
