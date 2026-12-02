"""Optional: package the same game into a single HTML file with embedded art."""
from pathlib import Path
import base64, sys, json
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
    emotes=json.dumps({p.stem:'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in (root/'assets/emotes').glob('*.png')},separators=(',',':'))
    favicon=base64.b64encode((root/'assets/favicon.png').read_bytes()).decode()
    html=html.replace('href="assets/favicon.png"','href="data:image/png;base64,'+favicon+'"')
    html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
    html=html.replace('src="assets/emotes/happy.png"','src="'+json.loads(emotes)['happy']+'"')
    html=html[:html.rfind('<script>')]+'<script>globalThis.ANIMALIA_OFFLINE=true;globalThis.ANIMALIA_SKY="data:image/png;base64,'+sky+'";globalThis.ANIMALIA_CLOUDS="data:image/png;base64,'+clouds+'";globalThis.ANIMALIA_EMOTE_ASSETS='+emotes+';\n'+js.replace('</script','<\\/script')+'</script></body></html>'
    Path(output).write_text(html,encoding='utf-8')

if __name__=='__main__':
    build(sys.argv[1] if len(sys.argv)>1 else root/'Animalia_Play.html')
