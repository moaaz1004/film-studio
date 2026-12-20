"""Maven Toon entry point for Gulf Freeze. Only runs the command supplied by the owner."""
from pathlib import Path
import os, sys, multiprocessing

PROJECT=Path(__file__).resolve().parent

def locate_engine():
    candidates=[]
    if os.environ.get('MAVEN_TOON_HOME'):
        candidates.append(Path(os.environ['MAVEN_TOON_HOME']))
    for parent in [PROJECT,*PROJECT.parents]:
        candidates.extend((parent/'MavenToonSkill'/'maven-toon',parent/'maven-toon'))
    candidates.append(Path.home()/'Documents'/'ChatGPT'/'m10'/'MavenToonSkill'/'maven-toon')
    for p in candidates:
        if (p/'toon.py').is_file() and (p/'engine'/'sets.py').is_file():
            return p
    raise SystemExit('Maven Toon not found. Set MAVEN_TOON_HOME to the existing maven-toon folder.')

sys.path.insert(0,str(locate_engine()))
from gulf_sets import install
install()  # also runs inside Windows spawn workers; safe before any render

if __name__=='__main__':
    multiprocessing.freeze_support()
    from engine.cli import main
    if len(sys.argv)<2:
        print('Usage: run_project.py doctor | plan | render | join | check')
        sys.exit(2)
    cmd=sys.argv[1]
    sys.exit(main([cmd]+([] if cmd=='doctor' else [str(PROJECT)])+sys.argv[2:]))
