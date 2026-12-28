---
name: mlip-inputs
description: Generate or preview standalone ASE/MACE single-point, relaxation, MD, checkpoint restart and Slurm input files from a cloned MLIP-web repository. 用于按用户参数生成或预览 sp.py、relax.py、md.py 和 run.sh，支持分子动力学续算。Scope ends at file generation.
---

# Generate MLIP-web inputs

Use the repository's Python 3.11+ generator from the checkout root. It uses the WebUI renderer and templates directly. It needs no server, model weights or simulation packages to generate files.

1. Identify the requested script, destination and runtime paths. Ask only for missing required values or choices that affect the intended calculation. Preserve supplied values, including the exact head and seed. Use the user's language for comments unless specified otherwise.
2. Read the relevant section of [the parameter reference](references/parameters.md). Build one flat JSON object per task. Use the form keys, not the exported Python `C` dictionary. Omit unused settings. Use separate destinations for different jobs that each need `run.sh`.
3. Pass UTF-8 JSON on stdin or supply a JSON file as the positional argument. Use an argument array and stdin when calling from Python. Keep private paths and settings out of Git.

   ```sh
   python -m mlip_web.generate request.json --preview
   python -m mlip_web.generate request.json --dest jobs/example
   python -m mlip_web.generate slurm.json --slurm-only --dest jobs/example
   ```

   Use `--preview` for a read-only JSON map of filenames to source. Use `--dest` to create the requested files. For a preview followed by an export, supply a fixed MD seed so the two renders match. If no seed was requested, the generator can choose one. Report the exported `seed_label`.

4. On a validation error, correct the input or ask about the named field. On a file collision, preserve the existing file and use an agreed new destination. Inspect the generated settings and the target of `run.sh` as text. Report the paths, key assumptions and any runtime checks still needed.

The destination is where scripts are written. The `output` field is where a future calculation will save results. Relative structure, model, checkpoint and output paths start at the Python script directory. A cluster path can be absent locally. Do not run the generated files, load weights, submit jobs or connect to a cluster.
