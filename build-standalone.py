"""Optional: package the same game into a single HTML file with embedded art."""
from pathlib import Path
import base64, sys, json, re
root=Path(__file__).resolve().parent
def build(output,is_developer=False,developer_appearance_enabled=False):
    html=(root/'index.html').read_text(encoding='utf-8')
    css=(root/'style.css').read_text(encoding='utf-8')
    js=(root/'offline.js').read_text(encoding='utf-8')
    developer_flag='const LOCAL_IS_DEVELOPER=false;'
    appearance_flag='const LOCAL_DEVELOPER_APPEARANCE_ENABLED=false;'
    if js.count(developer_flag)!=1 or js.count(appearance_flag)!=1:
        raise RuntimeError('Developer appearance build flags are missing or duplicated')
    if is_developer:
        js=js.replace(developer_flag,'const LOCAL_IS_DEVELOPER=true;')
    if developer_appearance_enabled:
        js=js.replace(appearance_flag,'const LOCAL_DEVELOPER_APPEARANCE_ENABLED=true;')
    sky=base64.b64encode((root/'assets/sunset-sky.png').read_bytes()).decode()
    clouds=base64.b64encode((root/'assets/sunset-clouds.png').read_bytes()).decode()
    emotes=json.dumps({p.stem:'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in sorted((root/'assets/emotes').glob('*.png'))},separators=(',',':'))
    char_dir=root/'assets/characters'
    characters=json.dumps({p.stem:'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in sorted(char_dir.glob('*.png'))} if char_dir.exists() else {},separators=(',',':'))
    favicon=base64.b64encode((root/'assets/favicon.png').read_bytes()).decode()
    html=html.replace('href="assets/favicon.png"','href="data:image/png;base64,'+favicon+'"')
    html=re.sub(r'<link rel="stylesheet" href="style\.css(?:\?v=\d+)?">',lambda _:'<style>'+css+'</style>',html,count=1)
    for script_name in ['assets/hamster-player-native.js','assets/dev-fox-native.js','assets/dev-fox-teacher-hd.js']:
        script_path=root/script_name
        if script_path.exists():
            inlined='<script>'+script_path.read_text(encoding='utf-8').replace('</script','<\\/script')+'</script>'
            html=re.sub(r'<script src="'+re.escape(script_name)+r'(?:\?v=\d+)?"></script>',lambda _,s=inlined:s,html,count=1)
    html=html.replace('src="assets/emotes/happy.png"','src="'+json.loads(emotes)['happy']+'"')
    html=html[:html.rfind('<script>')]+'<script>globalThis.ANIMALIA_OFFLINE=true;globalThis.ANIMALIA_SKY="data:image/png;base64,'+sky+'";globalThis.ANIMALIA_CLOUDS="data:image/png;base64,'+clouds+'";globalThis.ANIMALIA_EMOTE_ASSETS='+emotes+';globalThis.ANIMALIA_CHARACTER_ASSETS='+characters+';\n'+js.replace('</script','<\\/script')+'</script></body></html>'
    Path(output).write_text(html,encoding='utf-8')

if __name__=='__main__':
    build(sys.argv[1] if len(sys.argv)>1 else root/'Animalia_Play.html')
