"""Maven Toon entry point for the Cairo +5 film: registers cairo_sets, then runs the CLI."""
from pathlib import Path
import os
import sys
import multiprocessing

PROJECT = Path(__file__).resolve().parent


def locate_engine():
    candidates = []
    if os.environ.get('MAVEN_TOON_HOME'):
        candidates.append(Path(os.environ['MAVEN_TOON_HOME']))
    for parent in [PROJECT, *PROJECT.parents]:
        candidates.extend((parent / 'maven-toon', parent / 'engine-root' / 'maven-toon'))
    candidates.append(PROJECT)                       # engine/ vendored next to this file
    for p in candidates:
        if (p / 'toon.py').is_file() and (p / 'engine' / 'sets.py').is_file():
            return p
        if (p / 'engine' / 'sets.py').is_file() and (p / 'engine' / 'cli.py').is_file():
            return p.parent if (p.parent / 'toon.py').is_file() else p
    raise SystemExit('Maven Toon not found. Set MAVEN_TOON_HOME to the maven-toon folder.')


ENGINE = locate_engine()
sys.path.insert(0, str(ENGINE))
sys.path.insert(0, str(PROJECT))
from cairo_sets import install          # noqa: E402
install()                               # also runs inside spawn workers; safe before any render

if __name__ == '__main__':
    multiprocessing.freeze_support()
    from engine.cli import main
    if len(sys.argv) < 2:
        print('Usage: run_project.py doctor | plan | stills | render | join | check')
        sys.exit(2)
    cmd = sys.argv[1]
    sys.exit(main([cmd] + ([] if cmd == 'doctor' else [str(PROJECT)]) + sys.argv[2:]))
