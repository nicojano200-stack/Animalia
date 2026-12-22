"""Optional maintainer helper; no build is needed to play the shipped project."""
from pathlib import Path
import re,json
root=Path(__file__).resolve().parent
level=root/'src/level.js'
maps=[json.loads((root/'levels'/f'{name}.json').read_text(encoding='utf-8')) for name in ['tutorial-01','tutorial-02','tutorial-03','tutorial-04','home']]
level.write_text(re.sub(r'/\* MAP_DATA_START \*/.*?/\* MAP_DATA_END \*/',lambda _: '/* MAP_DATA_START */ '+json.dumps(maps,separators=(',',':'),ensure_ascii=False)+' /* MAP_DATA_END */',level.read_text(encoding='utf-8'),flags=re.S),encoding='utf-8')
order='config paw-coin input physics player level parkour adventure shaman camera emotes chat bubbles background audio particles debug tutorial economy ui hamster local-character main'.split()

def classic_module(name):
    source = (root / 'src' / f'{name}.js').read_text(encoding='utf-8')
    source = re.sub(r'^import .*?;\s*$', '', source, flags=re.M)
    source = re.sub(r'\bexport\s+(?=(?:async\s+)?(?:const|function|let|class)\b)', '', source)
    return f'\n// ===== {name}.js =====\n'+source

game = ''.join(classic_module(name) for name in order)
preview = classic_module('hamster-atlas') + classic_module('hamster-preview')
launch_game = 'boot().catch(e=>{console.error(e);document.getElementById("loading").textContent="Unable to start Animalia.";});'
(root/'offline.js').write_text(
    '(function(){"use strict";\n' + game +
    '\nif (document.currentScript?.dataset.entry === "hamster-preview") {\n' + preview +
    '\n} else {\n' + launch_game + '\n}\n})();\n',
    encoding='utf-8',
)
