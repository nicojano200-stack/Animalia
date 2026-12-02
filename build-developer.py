"""Build a private local game with the developer POV appearance configured."""
from argparse import ArgumentParser
from os import name as os_name
from pathlib import Path
from runpy import run_path
from shutil import which
from subprocess import run

root=Path(__file__).resolve().parent
developer_login='nicojano200-stack'
parser=ArgumentParser()
parser.add_argument('output',nargs='?',default=root/'Animalia_Developer_Play.html')
parser.add_argument('--enabled',choices=('true','false'),default='true')
args=parser.parse_args()
if not which('gh'):
    parser.error('GitHub CLI is required. Install it, then run gh auth login.')
identity=run(['gh','api','user','--jq','.login'],capture_output=True,text=True)
if identity.returncode or identity.stdout.strip()!=developer_login:
    parser.error('This private build requires GitHub authentication as '+developer_login+'.')
output=Path(args.output)
run_path(str(root/'build-standalone.py'))['build'](
    output,
    is_developer=True,
    developer_appearance_enabled=args.enabled=='true',
)
# Avoid an accidentally world-readable private build on POSIX systems. Windows
# keeps the file under the current account's normal directory ACLs.
if os_name!='nt':
    output.chmod(0o600)
print('Built private developer appearance:',output.resolve())
