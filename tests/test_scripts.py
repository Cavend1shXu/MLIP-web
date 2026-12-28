"""Run the exported scripts with ASE and a small deterministic calculator."""
import ast
import csv
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

import numpy as np
from ase import Atoms
from ase.constraints import FixAtoms, FixScaled
from ase.io import read, write

from mlip_web.__main__ import inspect_structure
from mlip_web.generator import previews, render, slurm
from tools.build_html import build

STUB = """
from ase.calculators.lj import LennardJones
class MACECalculator(LennardJones):
    def __init__(self, model_paths, device, default_dtype, head):
        super().__init__(epsilon=0.01, sigma=2.8, rc=4.0)
        self.head = head
"""


class ScriptDocumentation(unittest.TestCase):
    def test_standalone_release_matches_sources(self):
        html = Path(__file__).resolve().parents[1] / "MLIP-web.html"
        self.assertEqual(html.read_text(encoding="utf-8"), build(), "Run python -m tools.build_html")

    def test_each_python_parameter_has_a_localized_comment(self):
        cases = [
            dict(task="sp", pairs="1-2", stress="GPa"),
            dict(task="relax", cell="custom", xx=True, method="FIRE"),
            dict(task="md", temperature="300", length="10", seed="demo-01"),
            dict(task="md", resume=True, checkpoint="checkpoint.json", length="20"),
        ]
        for case in cases:
            for lang in ("zh", "en"):
                with self.subTest(case=case, lang=lang):
                    script = render(dict(case, model="test.model", lang=lang))
                    settings = ast.parse(script).body[0].value
                    for key in settings.keys:
                        line = script.splitlines()[key.lineno - 1]
                        self.assertIn("  # ", line, key.value)
                        note = line.partition("  # ")[2]
                        self.assertEqual(any("\u4e00" <= c <= "\u9fff" for c in note), lang == "zh")
                    plain = render(dict(case, model="test.model", lang=lang, comments=False))
                    self.assertNotIn("  # ", plain)
                    self.assertEqual(ast.literal_eval(settings), ast.literal_eval(ast.parse(plain).body[0].value))

    def test_slurm_notes_follow_directives_without_changing_commands(self):
        data = dict(task="md", device="cuda", gpu_mode="gres", gpu_type="a100", time="00:40:00",
                    memory="8G", partition="gpu", env_mode="conda", env="mace", launch="srun")
        for lang in ("zh", "en"):
            lines = slurm(dict(data, lang=lang)).splitlines()
            for i, line in enumerate(lines):
                if line.startswith("#SBATCH "):
                    self.assertNotIn("#", line[1:])
                    self.assertTrue(lines[i+1].startswith("# "))
            self.assertEqual([line for line in lines if not line.startswith("# ")],
                             slurm(dict(data, lang=lang, comments=False)).splitlines())


class CommandLine(unittest.TestCase):
    def invoke(self, data, *args):
        return subprocess.run([sys.executable, "-S", "-m", "mlip_web.generate", *args],
                              input=json.dumps(data).encode(), capture_output=True)

    def test_export_matches_preview(self):
        request = dict(task="md", model="models/test.model", temperature=300, length=2,
                       seed="demo-01", device="cuda", slurm=True, time="00:30:00")
        form = dict(request, temperature="300", length="2")
        expected = previews(form)
        with TemporaryDirectory() as folder:
            result = self.invoke(request, "--dest", folder)
            self.assertEqual(result.returncode, 0, result.stderr)
            for name, key in (("md.py", "python"), ("run.sh", "slurm")):
                self.assertEqual((Path(folder) / name).read_bytes(), expected[key]["text"].encode())

    def test_invalid_or_conflicting_pair_leaves_no_partial_export(self):
        with TemporaryDirectory() as folder:
            request = dict(task="relax", model="test.model", slurm=True)
            script = Path(folder) / "run.sh"
            for invalid in ({"time": "bad"}, {"fmaxx": 0.02}, {"slurm": "false"}):
                result = self.invoke({**request, **invalid}, "--dest", folder)
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(list(Path(folder).iterdir()))
            script.write_bytes(b"existing")
            result = self.invoke(request, "--dest", folder)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(script.read_bytes(), b"existing")
            self.assertFalse((Path(folder) / "relax.py").exists())


class Scripts(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        (self.root / "mace").mkdir()
        (self.root / "mace/calculators.py").write_text(STUB)
        (self.root / "mace/__init__.py").touch()
        (self.root / "test.model").touch()
        self.atoms = Atoms("Ar4", positions=[[1,1,1],[4,1,1],[1,4,1],[4,4,1]],
                           cell=[9,9,9], pbc=True)
        self.atoms.set_constraint([FixAtoms([0]), FixScaled(1, mask=[True,False,False])])
        write(self.root / "POSCAR", self.atoms, format="vasp")
        self.data = {"model":"test.model", "fixed":"1", "track":"1, 2"}

    def execute(self, task, **params):
        source = render({**self.data, "task":task, **params})
        script = self.root / (task+".py")
        script.write_text(source, encoding="utf-8")
        p = subprocess.run([sys.executable, str(script)], capture_output=True, text=True,
                           encoding="utf-8", env={**os.environ, "PYTHONUTF8":"1"})
        self.assertEqual(p.returncode, 0, p.stderr)
        return p.stdout

    def test_structure_and_sp(self):
        summary = inspect_structure(dict(name="POSCAR", format="auto", frame="last",
                                         text=(self.root/"POSCAR").read_text()))
        self.assertEqual((summary["fixed"], summary["partial"]), ([1],[2]))
        self.execute("sp", pairs="1-2", summary=True, stress="GPa", extxyz=True)
        result = json.loads((self.root/"metadata/summary.json").read_text())
        self.assertTrue((self.root / "structures/sp.extxyz").exists())
        self.assertAlmostEqual(result["distance_1_2_A"], 3)
        with (self.root/"tables/forces.csv").open() as f:
            rows = list(csv.DictReader(f))
        self.assertGreater(float(rows[0]["raw_norm_eV_A"]), 0)
        self.assertEqual(float(rows[0]["constrained_norm_eV_A"]), 0)
        self.assertEqual(float(rows[1]["constrained_Fx_eV_A"]), 0)

    def check_trajectories(self, output, name, steps):
        folder = output / "trajectories" / name
        reference = read(folder / (name + ".traj"), index=":")
        self.assertEqual([frame.info["step"] for frame in reference], steps)
        for path, fmt in ((name + ".xyz", "extxyz"), ("XDATCAR", "vasp-xdatcar")):
            frames = read(folder / path, index=":", format=fmt)
            self.assertEqual(len(frames), len(reference))
            for actual, expected in zip(frames, reference):
                np.testing.assert_array_equal(actual.numbers, expected.numbers)
                np.testing.assert_array_equal(actual.pbc, expected.pbc)
                np.testing.assert_allclose(actual.positions, expected.positions, atol=1e-8)
                np.testing.assert_allclose(actual.cell, expected.cell, atol=1e-8)
        return reference[-1]

    def test_relax(self):
        for mode in ("fixed", "plane", "custom", "full"):
            with self.subTest(mode=mode):
                self.execute("relax", output=mode, cell=mode, xx=True, steps="2", fmax="1e-8",
                             save_every="3", restart=True)
                output = self.root / mode
                last = self.check_trajectories(output, "relax", [0, 2])
                self.assertTrue((output / "structures/CONTCAR.unconverged").exists())
                self.assertTrue((output / "logs/relax.log").exists())
                self.assertTrue((output / "checkpoints/optimizer.restart").exists())
                self.assertTrue((output / "tables/atoms.csv").exists())
                if mode == "fixed":
                    np.testing.assert_allclose(last.positions[0], self.atoms.positions[0])
                if mode == "plane":
                    np.testing.assert_allclose(last.cell[2], self.atoms.cell[2])

    def test_nonperiodic_trajectory_and_format_selection(self):
        molecule = Atoms(self.atoms, constraint=[], cell=None, pbc=False)
        write(self.root / "molecule.xyz", molecule, format="xyz")
        result = self.execute("relax", structure="molecule.xyz", fixed="0", steps="1",
                              save_traj=False, output="molecule")
        folder = self.root / "molecule/trajectories/relax"
        self.assertIn("XDATCAR skipped", result)
        self.assertEqual({p.name for p in folder.iterdir()}, {"relax.xyz"})
        self.assertFalse(read(folder / "relax.xyz").pbc.any())
        self.assertTrue((self.root / "molecule/structures/CONTCAR.unconverged.extxyz").exists())

    def test_checkpoint(self):
        write(self.root / "bulk.vasp", Atoms(self.atoms, constraint=[]), format="vasp")
        for ensemble in ("NVE", "NVT", "NPT"):
            with self.subTest(ensemble=ensemble):
                settings = dict(ensemble=ensemble, seed="demo-01", temperature="100",
                                initial="100", length_unit="steps", checkpoint_every="10",
                                track="2", height=True, reference="1,3")
                if ensemble == "NPT":
                    settings.update(structure="bulk.vasp", fixed="0")
                self.execute("md", **settings, output=ensemble+"-full", length="100")
                self.execute("md", **settings, output=ensemble, length="37")
                self.execute("md", resume=True, output=ensemble, length="100", length_unit="steps",
                             checkpoint=ensemble+"/checkpoints/checkpoint.json")
                full = self.root/(ensemble+"-full")
                part = self.root/ensemble
                continued = part/"resume-37"
                self.check_trajectories(part, "md", [*range(0, 36, 5), 37])
                self.check_trajectories(continued, "md", list(range(40, 101, 5)))
                def state(folder):
                    return json.loads((folder/"checkpoints/checkpoint.json").read_text())
                a, b = state(full), state(continued)
                self.assertEqual(a["rng"], b["rng"])
                self.assertEqual(b["step"], 100)
                for key in ("positions", "momenta", "cell"):
                    np.testing.assert_allclose(a["atoms"][key], b["atoms"][key], atol=1e-11)
                for name, fields in a["internal"].items():
                    for key, value in fields.items():
                        np.testing.assert_allclose(value, b["internal"][name][key], atol=1e-11)
                def steps(folder):
                    with (folder/"tables/steps.csv").open() as f:
                        return [int(row["step"]) for row in csv.DictReader(f)]
                self.assertEqual(steps(part)+steps(continued), list(range(101)))

    def test_editing_exported_seed_and_temperature(self):
        source = render(dict(self.data, task="md", temperature="300", seed="42", length="1",
                             length_unit="steps", summary=True))
        source = source.replace("'seed_label': '42'", "'seed_label': 'demo-01'")
        source = source.replace("'temperature': 300.0", "'temperature': 600.0")
        script = self.root / "md.py"
        script.write_text(source, encoding="utf-8")
        subprocess.run([sys.executable, str(script)], check=True, capture_output=True)
        config = json.loads((self.root / "metadata/settings.json").read_text())
        self.assertEqual(config["seed"], int.from_bytes(b"demo-01", "big"))
        self.assertEqual(config["temperature"], 600)
        self.assertIsNone(config["initial"])

    def test_validation_and_slurm(self):
        data = {"task":"md", "slurm":True, "device":"cuda", "time":"00:40:00", "partition":"gpu"}
        output = previews(data)
        self.assertEqual(output["python"]["field"], "model")
        self.assertIn("#SBATCH --gpus=1", output["slurm"]["text"])
        self.assertIn("python -u md.py", output["slurm"]["text"])
        self.assertEqual(previews({**data, "time":"bad"})["slurm"]["field"],"time")
        self.assertEqual(previews({**data,"model":"test.model","temperature":"100","length":"1.0001"})["python"]["reason"],"fraction")
        self.assertNotIn("--gpus",slurm({"task":"relax"}))
        self.assertIn("python -u relax.py",slurm({"task":"relax"}))
