"""Headless browser integration test. Install Playwright and Chromium first."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
html=Path(sys.argv[1]).read_text()
needle='async function boot(){'
assert html.count(needle) == 1
# Keep rendering live, but advance fixed steps explicitly for reproducible keyboard tests.
auto_tick = "if(state.status==='playing'&&!ui.menuOpen()&&!farmUI?.isOpen()&&!changing){acc+=dt;"
assert html.count(auto_tick) == 1, 'The standalone game loop changed'
html = html.replace(auto_tick, "if(false){acc+=dt;")
html=html.replace(needle,needle+'''
  globalThis.__tutorialTest={state:()=>({status:state.status,mode:state.mode,tutorial:state.tutorial,p:state.player,cam:{...cam},developerAppearance:!!developerSkin}),advance:n=>{for(let i=0;i<n;i++)tick();ui.update(state);},rig:{spawnPlayer,bodyRect,createHamsterRig,drawHamsterRig,localDeveloperSkin,config}};
''')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1280,'height':800});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("""() => { window.__paintedDeveloperFur=false; const fill=CanvasRenderingContext2D.prototype.fill;
      CanvasRenderingContext2D.prototype.fill=function(...args){if(this.canvas.id==='canvas'&&this.fillStyle==='#f1f5ff')window.__paintedDeveloperFur=true;return fill.apply(this,args);}; }""")
    page.set_content(html);page.wait_for_function("document.getElementById('loading').hidden")
    state=lambda:page.evaluate('window.__tutorialTest.state()')
    developer_enabled='const LOCAL_IS_DEVELOPER=true;' in html and 'const LOCAL_DEVELOPER_APPEARANCE_ENABLED=true;' in html
    assert state()['developerAppearance']==developer_enabled
    if developer_enabled:page.wait_for_function("window.__paintedDeveloperFur")
    else:assert not page.evaluate('window.__paintedDeveloperFur')
    assert 'skin' not in state()['p'] and 'isDeveloper' not in state()['p']
    def advance(n):page.evaluate('(n)=>window.__tutorialTest.advance(n)',n)
    def hold(k,n):
        page.keyboard.down(k);advance(n);page.keyboard.up(k)
    assert state()['tutorial']['phase']=='intro';assert page.locator('#tutorialNext').is_visible()
    hold('d',180);assert state()['p']['x']==850
    if os.getenv('INTRO_SHOT'):page.wait_for_timeout(400);page.screenshot(path=os.environ['INTRO_SHOT'])
    page.locator('#tutorialNext').click();assert state()['tutorial']['phase']=='controls';advance(1)
    assert page.locator('#ghostLesson').is_visible();assert 'Dev Fox' in page.locator('#ghostLesson').inner_text();assert page.locator('#mentorPreview').is_visible()
    # Holding a key across rendered frames should only move the player after explicit steps.
    page.keyboard.down('d')
    page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
    page.keyboard.up('d')
    assert state()['p']['x'] == 850
    hold('Space',20);assert state()['p']['y']==390
    hold('a',135);hold('d',140);assert state()['tutorial']['left']>=1.999 and state()['tutorial']['right']>=1.999
    # Move to the first jump target, then release and settle.
    for _ in range(60):
        x=state()['p']['x']
        if abs(x-990)<15:break
        hold('d' if x<990 else 'a',3)
    advance(20);hold('w',65);assert state()['tutorial']['jumps'][0],state()
    if os.getenv('TASK_SHOT'):page.wait_for_timeout(200);page.screenshot(path=os.environ['TASK_SHOT'])
    page.keyboard.down('w');page.keyboard.down('d')
    for _ in range(75):
        if state()['p']['x']>=1160:page.keyboard.up('d')
        advance(1)
        if state()['tutorial']['phase']=='reveal':break
    page.keyboard.up('d');page.keyboard.up('w');assert state()['tutorial']['phase']=='reveal',state()
    advance(45);assert state()['tutorial']['foodVisible'] and not state()['tutorial']['holeVisible'];page.wait_for_timeout(120)
    if os.getenv('REVEAL_SHOT'):page.screenshot(path=os.environ['REVEAL_SHOT'])
    advance(120);assert state()['tutorial']['holeVisible'];advance(180);assert state()['tutorial']['phase']=='food';page.wait_for_timeout(100)
    # Dispatch keyboard transitions inside the page to avoid hundreds of browser round trips.
    page.evaluate("""()=>{const t=window.__tutorialTest;const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));key('keydown','KeyD');for(let i=0;i<220&&!t.state().p.carrying;i++)t.advance(1);key('keyup','KeyD');}""")
    assert state()['p']['carrying'],state()
    page.evaluate("""()=>{const t=window.__tutorialTest;const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));let jumped=false;key('keydown','KeyA');for(let i=0;i<650&&t.state().tutorial.phase!=='complete';i++){const p=t.state().p;if(!jumped&&p.x<1320&&p.onGround){key('keydown','KeyW');jumped=true;}if(jumped&&p.x<=1050)key('keyup','KeyW');t.advance(1);}key('keyup','KeyA');key('keyup','KeyW');}""")
    assert state()['tutorial']['phase']=='complete',state();assert page.locator('#tutorialTitle').inner_text()=='You did it!'
    page.locator('#tutorialNext').click()
    page.wait_for_function("window.__tutorialTest.state().tutorial.phase === 'terrain-intro'")
    assert not state()['p']['carrying']
    page.locator('#tutorialNext').click()
    assert state()['tutorial']['phase']=='terrain'
    page.keyboard.press('/');page.keyboard.type('Hello Animalia');page.keyboard.press('Enter');assert 'Hello Animalia' in page.locator('#chatLog').inner_text()
    assert page.locator('#emoteButtons img').count()==10;page.locator('#emoteButtons button').nth(7).click();page.keyboard.press('Tab');assert state()['mode']=='hamster'
    page.keyboard.press('F1');assert page.locator('#sliders input').count()>0;page.keyboard.press('Escape')
    page.keyboard.press('r');assert state()['tutorial']['phase']=='terrain-intro';assert not state()['tutorial']['foodVisible']
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(200);assert page.locator('#tutorialNext').is_visible();assert page.locator('[data-touch=jump]').is_visible();assert not errors,errors
    page.evaluate('''() => {
      const {spawnPlayer, bodyRect, createHamsterRig, drawHamsterRig, localDeveloperSkin, config} = window.__tutorialTest.rig;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      const player = Object.freeze({...spawnPlayer({x: 64, y: 99}), onGround: true});
      const skin = {fur: '#7792b8', eyes: '#275c44', eyeStyle: 'narrow',
        hat: {color: '#714f83'}, clothing: {id: 'dress', color: '#dc87a4'},
        accessory: {color: '#f5c563'}};
      const collision = JSON.stringify(bodyRect(player));
      const developer = localDeveloperSkin({isDeveloper:true,enabled:true});
      if (!developer || developer.variant !== 'dev-fox' || localDeveloperSkin({isDeveloper:false,enabled:true})) {
        throw Error('Developer appearance flag is not local and explicit');
      }
      ctx.clearRect(0,0,128,128);
      drawHamsterRig(ctx,player,config,null,{time:.1,skin});
      const normalPixels=ctx.getImageData(0,0,128,128).data.slice();
      ctx.clearRect(0,0,128,128);
      drawHamsterRig(ctx,player,config,null,{time:.1,skin:developer});
      const developerPixels=ctx.getImageData(0,0,128,128).data;
      if (normalPixels.every((value,index)=>value===developerPixels[index])) throw Error('Developer art is not distinct');
      if (JSON.stringify(bodyRect(player))!==collision) throw Error('Appearance changed collision bounds');
      const cases = [
        ['idle', {}], ['walk', {vx: 80}], ['run', {vx: config.maxSpeed}],
        ['jump', {onGround: false, vy: -350}],
        ['wallJump', {onGround: false, vy: -480, wallLock: .1}],
        ['wallSlide', {onGround: false, vy: 50, wallSliding: true, wallSide: 1}],
        ['fall', {onGround: false, vy: 300}], ['land', {}],
        ['wave', {}, 'happy'], ['sleep', {}, 'sleeping'], ['sit', {}, 'sad'],
        ['dance', {}, 'laughing'], ['celebrate', {}, 'cheer'], ['cry', {}, 'crying'],
        ['vine', {onGround: false, vineId: 'vine'}], ['roll', {rolling: true}],
      ];
      for (const appearance of [skin,developer]) {
        const rig = createHamsterRig();
        for (const [clip, motion, emote] of cases) {
          const sample = Object.freeze({...player, ...motion});
          for (let frame = 0; frame < (emote ? 12 : 1); frame++) {
            drawHamsterRig(ctx, sample, config, rig, {dt: 1/60, skin:appearance, emote});
          }
          if (rig.clip !== clip) throw Error('Expected ' + clip + ', got ' + rig.clip);
          if (JSON.stringify(bodyRect(sample)) !== collision) throw Error('Collision bounds changed');
          ctx.clearRect(0, 0, 128, 128);
          drawHamsterRig(ctx, sample, config, null, {clip, time: .15, skin:appearance});
          const pixels = ctx.getImageData(0, 0, 128, 128).data;
          if (!pixels.some((alpha, index) => index % 4 === 3 && alpha > 0)) {
            throw Error('Blank frame for ' + clip);
          }
        }
      }
      // A spin must fit above the feet pivot with earned or developer layers.
      for (const rollSkin of [skin,developer]) for (const facing of [-1, 1]) {
        const rig = createHamsterRig();
        for (let frame = 0; frame < 32; frame++) {
          ctx.clearRect(0, 0, 128, 128);
          const sample = Object.freeze({...player, facing, rolling: true, carrying: true,
            rotation: frame * Math.PI / 16});
          drawHamsterRig(ctx, sample, config, rig, {dt: 1/60, skin:rollSkin});
          const belowFeet = ctx.getImageData(0, player.y + 1, 128, 128 - player.y - 1).data;
          if (belowFeet.some((alpha, index) => index % 4 === 3 && alpha >= 128)) {
            throw Error('Opaque roll art crossed the floor at frame ' + frame);
          }
        }
      }
    }''')
    print('PASS: 16 hamster clips, layered rendering, stable collision bounds, and grounded rolls')
    print('PASS: browser intro/Next, Space disabled, walk and jump tasks, cinematic reveals, food delivery, Tutorial 02 transition, reset, chat, emotes, onboarding mode lock, tuning, mobile layout.');browser.close()
