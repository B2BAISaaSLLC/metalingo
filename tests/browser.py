"""Integration test for the production PWA. No external server required."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
import os,json
from playwright.sync_api import sync_playwright

dist=Path(__file__).resolve().parents[1]/"dist"
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(dist)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    ctx=browser.new_context(viewport={"width":375,"height":812},accept_downloads=True)
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.set_default_timeout(5000)
    def click(action):
        page.locator('[data-do="'+action+'"]').first.click()
    def fit():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(f"http://127.0.0.1:{server.server_port}")
    page.wait_for_selector('.hero')
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    stored=page.evaluate("""async () => {
      const cache = await caches.open((await caches.keys()).find(key=>key.startsWith('metalingo-')));
      return (await cache.keys()).map(req=>new URL(req.url).pathname);
    }""")
    assert '/index.html' in stored and '/' not in stored, stored
    ctx.set_offline(True)
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html?from=app")
    page.wait_for_selector('.hero')
    page.goto(f"http://127.0.0.1:{server.server_port}/?from=shortcut")
    page.wait_for_selector('.hero')
    page.reload()
    click('practice')
    assert page.locator('[data-do^="train:"]').count()==0
    assert page.locator('.firstPractice').count()==1
    click("start")
    assert page.locator('.big').inner_text()=='מ'
    page.locator('.voice').click()
    page.wait_for_function("document.querySelector('.playing')!==null")
    page.locator('.phoneme').click()
    assert 'playing' in page.locator('.phoneme').get_attribute('class')
    assert not page.locator('details.explain').evaluate('(el)=>el.open')
    click("learn")
    assert page.locator('.phoneme').get_attribute('data-sound')=='unitshin'
    click("learn")
    page.wait_for_selector('.option')
    # The first wrong answer must be recorded before advancing.
    page.locator('.option').first.click()
    click("next")
    page.reload()
    assert 'Продолжить' in page.locator('.heroBody').inner_text()
    click("start")
    assert '1 / 8' in page.locator('.lessonTop').inner_text()
    for _ in range(24):
        fit()
        if page.locator('[data-do="learn"]').count():
            click('learn')
        elif page.locator('.option').count():
            if page.locator('[data-do="listen"]').count():click("listen")
            click("hint")
            solution=page.locator('#feedback b').inner_text()
            options=page.locator('.option')
            question=page.locator('.prompt').inner_text()
            if page.locator('.prompt [lang]').count():
                solution=page.locator('#feedback').inner_text().split(' · ')[2].split('.')[0]
            options.filter(has_text=solution).first.click()
            click("next")
        else:break
    assert "Дубль" in page.locator('main').inner_text()
    click("home")
    click("practice")
    assert page.locator('[data-do="train:read"]').count()==1
    assert page.locator('[data-do="train:agree"]').count()==0
    click("book")
    page.fill('#query','мем')
    assert page.locator('.entry:visible').count()==2
    click('filter:Слова')
    page.fill('#query','שלום')
    assert page.locator('.entry:visible').count()==1
    page.locator('.entry:visible').first.click()
    switch=page.locator('.partsSwitch')
    switch.click()
    page.wait_for_selector('.soundPart.playing')
    groups=page.locator('.soundPart')
    assert [g.locator('b').inner_text() for g in groups.all()]==['שָׁ','לוֹם']
    assert groups.first.bounding_box()['x']>groups.last.bounding_box()['x']
    groups.last.click()
    assert 'playing' in groups.last.get_attribute('class')
    switch.click()
    assert not groups.first.is_visible()
    click('book')
    assert page.input_value('#query')=='שלום'
    page.fill('#query','восемь')
    page.locator('.entry:visible').first.click()
    assert page.locator('svg.fruit circle').count()==8
    click('book')
    click('filter:Фразы')
    page.fill('#query','6:30')
    page.locator('.entry:visible').first.click()
    assert page.locator('svg.dial').count()==1
    click('book')
    click("person")
    page.locator('#voice').select_option('low')
    page.locator('[data-setting="large"]').check()
    page.locator('[data-setting="motion"]').uncheck()
    with page.expect_download() as output:click('save')
    data=json.loads(output.value.path().read_text())
    assert data["voice"]=="low" and len(data["history"])==8 and data["large"]
    page.on("dialog",lambda alert:alert.accept())
    page.locator('#file').set_input_files(str(output.value.path()))
    page.wait_for_selector(".hero")
    for w in [320,390,800,1024,1440]:
        page.set_viewport_size({"width":w,"height":830})
        for tab in ["home","book","practice","person"]:
            click(tab);fit()
    click('book')
    click('filter:Грамматика')
    page.locator('#verbForms summary').click()
    for gender in ['m','f']:
        page.locator('#verbSubject').select_option(gender)
        for verb in ['read','send','write']:
            page.locator('#verbRoot').select_option(verb)
            assert page.locator('.tenseRow b').count()==3
            fit()
    assert page.locator('.tenseRow b').all_inner_texts()==['כָּתְבָה','כּוֹתֶבֶת','תִּכְתֹּב']
    page.locator('.tenseRow .voice').last.click()
    click('person')
    # Fixture of a learner who knows the entire source vocabulary.
    assert data['format']=='metalingo-id' and 'mem' in data['progress']['seen']
    data['format']='metalingo-1'
    data['history']=[]
    data['progress']['last']=None
    data['progress'].update({'step':500,'seen':list(range(111)),'skills':{}})
    for i in range(111):
        for mode in ('read','reverse'):
            data['progress']['skills'][f'{i}:{mode}']=dict(due=30000,last=20000,step=i+1,
                 correct=1,errors=0,retry=False,confused=None,weights=[2.,4.,2.])
    page.set_viewport_size({"width":320,"height":780})
    page.locator('#file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    page.wait_for_selector(".hero")
    for mode in ['dictate','plain','write','contrast','agree','blend']:
        click('practice')
        click('train:'+mode)
        fit()
        if mode=='blend':
            assert page.locator('.option').count()==4
            click('hint')
            answer=page.locator('#feedback strong').inner_text()
            page.locator('.option').filter(has_text=answer).click()
            page.wait_for_selector('.yes')
            page.locator('.yes .phoneme').click()
            assert 'playing' in page.locator('.yes .phoneme').get_attribute('class')
            assert page.locator('.prompt b').inner_text()==page.locator('.yes b').inner_text()
        if mode in ('contrast','agree'):
            assert page.locator('.option').count()==2
            click('hint')
            answer=page.locator('#feedback b').inner_text()
            page.locator('.option').filter(has_text=answer).first.click()
            page.wait_for_selector('.yes')
            if mode=='agree':
                assert page.locator('.gap b').inner_text()==answer
                page.locator('.yes .voice').click()
            fit()
        if mode=='dictate':
            click('listen')
            page.locator('.key').first.click()
            click('erase')
            assert page.locator('#dictate').input_value()==''
            click('hint')
            for key in page.locator('#feedback b').inner_text():click('key:'+key)
            click('check')
            page.wait_for_selector('.yes')
        if mode=='write':
            for tile in page.locator('.tile').all():tile.click()
            click('check')
            page.wait_for_selector('.result')
        click('home')
    # Current content IDs exercise stories that postdate the numeric backup.
    click('person')
    with page.expect_download() as save:click('save')
    expanded=json.loads(save.value.path().read_text())
    expanded['session']=None
    expanded['progress']['seen']=[line.split('|')[0] for line in (dist.parent/'content/he.txt').read_text().splitlines() if not line.startswith(('#','@'))]
    page.locator('#file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(expanded).encode()})
    page.wait_for_selector(".hero")
    for n in range(7):
        click('practice')
        click('stories')
        click('story:'+str(n))
        fit()
        if n==4:
            assert page.locator('#balance').count()==1
            assert page.locator('.option svg.produce').count()==4
        for turn in range(2):
            fit()
            click('track')
            for choice in page.locator('.option').all():
                if choice.is_disabled():break
                choice.click()
            if turn==0:click('second')
        assert page.locator('.option').first.is_disabled()
    print('Dictation, keyboard, assembly, unpointed text paired exercises and seven stories OK')
    assert not errors,errors
    print("Offline session, audio, reload, search, backup, import and 5 layouts OK")
    browser.close()
server.shutdown()
