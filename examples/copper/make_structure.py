"""Generate an ideal copper crystal for the input-generation tutorial."""
from pathlib import Path

from ase.build import bulk
from ase.io import write


def main():
    atoms = bulk("Cu", "fcc", a=3.6, cubic=True).repeat((2, 2, 2))
    path = Path(__file__).with_name("POSCAR")
    with path.open("x", encoding="utf-8") as output:
        write(output, atoms, format="vasp", direct=True, sort=False)
    print(f"{path.name}: {len(atoms)} Cu atoms, no constraints")
    print(f"Distance 1-2: {atoms.get_distance(0, 1, mic=True):.6f} Angstrom")


if __name__ == "__main__":
    main()
