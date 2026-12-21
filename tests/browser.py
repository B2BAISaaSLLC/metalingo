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
    ctx.set_offline(True)
    page.reload()
    click("start")
    assert page.locator('.big').inner_text()=='מ'
    page.locator('.voice').click()
    page.wait_for_function("document.querySelector('.playing')!==null")
    click("learn")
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
    click("book")
    page.fill('#query','мем')
    assert page.locator('.entry:visible').count()==2
    click('filter:Слова')
    page.fill('#query','שלום')
    assert page.locator('.entry:visible').count()==1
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
    assert not errors,errors
    print("Offline session, audio, reload, search, backup, import and 5 layouts OK")
    browser.close()
server.shutdown()
