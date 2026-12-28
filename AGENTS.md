# MLIP-web

## Scope

- This is a local ASE/MACE input generator. Keep the Chinese and English UI and light and dark themes in sync.
- For user requests to generate or preview input files, read [skills/mlip-inputs/SKILL.md](skills/mlip-inputs/SKILL.md) and use `python -m mlip_web.generate` from the repository root. The CLI and WebUI share the same renderer. Keep private requests and generated files out of Git.
- Generate standalone sp.py, relax.py, md.py and optional Slurm run.sh. Every preview must match the copied and downloaded text. Users run their own scripts.
- Keep cluster connections, submissions, job management, model downloads and result analysis outside this release. Never execute user scripts, load model weights or contact a cluster from the UI.
- Preserve the approved parameter defaults and complete MD checkpoint recovery. Keep structure inspection optional and read-only. Imported files must never replace the user-entered runtime path.

## Development

- Python 3.11+ with ASE. Install with `python -m pip install -e .` and start with `mlip-web` or `python -m mlip_web`.
- Keep the server on loopback. Use packaged local assets and avoid remote dependencies. Validate values server-side and quote user strings for the target language. Never interpolate user content as executable code.
- The UI uses one-based indices. Convert once for ASE. Preserve file constraints, distinguish raw and constrained forces, and respect units and periodic boundaries.
- Keep the UI free of PyTorch/MACE runtime imports. Scripts are self-contained. Test generated files in an isolated temporary directory using synthetic inputs.
- Run `python -m unittest discover -s tests -v` and `git diff --check`. Test both languages and themes, script switching, exports and narrow screens for UI changes.
- Check NVE, Langevin and MTK restart equivalence after changing MD code. Version-check integrator internals. Do not silently initialize a failed restart.

## Git and research data

- Inspect git status before editing and committing. Stage explicit paths. Keep commits focused. Do not push or rewrite history without a request.
- Never commit real structures, datasets, model weights, calculation outputs, credentials, private paths or generated job files. Build synthetic examples in tests. Check new patterns with `git check-ignore -v`.
- Keep source templates under mlip_web/templates and static assets under mlip_web/static. Avoid blanket ignores for Python source, JSON configuration or documentation.
