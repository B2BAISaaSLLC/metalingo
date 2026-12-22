"""Check the first graded turns inside a dark host and with motion disabled."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os

dist=Path(__file__).resolve().parents[1]/"dist"
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(dist)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page(viewport={"width":408,"height":633},color_scheme="dark",is_mobile=True,has_touch=True)
    page.set_default_timeout(12000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    page.goto(f"http://127.0.0.1:{server.server_port}")
    page.wait_for_selector(".hero")
    page.add_style_tag(content="html,body{background:black!important;color:white!important}")
    def click(action):
        page.locator('[data-do="'+action+'"]').first.tap()
    def style(selector,prop):
        return page.locator(selector).first.evaluate("(el,k)=>getComputedStyle(el)[k]",prop)
    def animation(selector):
        return style(selector,"animationName")
    def answer(correct):
        glyph=page.locator('.prompt').inner_text()
        expected={'מ':'Мем','שׁ':'Шин'}[glyph]
        for el in page.locator(".option").all():
            if (el.inner_text()==expected)==correct:
                el.tap()
                return
        raise AssertionError(glyph)
    click('start')
    assert page.locator('.nikud svg').count()==1
    assert animation('.nHead')=='nNotice'
    click("motion")
    assert page.locator(".stepMotion").get_attribute("aria-pressed")=="false"
    assert animation('.nHead')=='none'
    assert animation('.bayFlag')=='none'
    click("motion")
    assert animation('.nHead')=='nNotice'
    assert page.locator(".prompt").inner_text()=="מ"
    click("wave")
    assert animation('.nRaised')=='nHello'
    click('learn')
    click('learn')
    assert style('#app','backgroundColor')=="rgb(255, 250, 240)"
    assert style('.prompt','backgroundColor')=="rgb(255, 254, 248)"
    for sel in ['.lessonTop b','.prompt .big','.exercise h1']:
        assert style(sel,'color') in ("rgb(34, 30, 60)","rgb(33, 29, 60)")
    before=page.locator('.prompt .big').bounding_box()
    answer(True)
    assert page.locator('.result.yes').is_visible()
    assert animation('.nBody')=='nCheer'
    assert page.locator('.nWin').is_visible()
    assert page.locator('.prompt .big').bounding_box()==before
    assert page.locator('.lessonTop progress').evaluate("el=>el.value")==1
    assert page.locator('[data-do="next"]').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
    click('next')
    answer(False)
    assert page.locator('.nOops').is_visible()
    assert animation('.nHead')=='nTilt'
    assert page.locator('.result.again').is_visible()
    for w,h in [(320,560),(360,720),(408,633),(768,1024),(1280,720)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),w
        assert page.locator(".nikud").evaluate("el=>el.getBoundingClientRect().right<=document.querySelector('.prompt').getBoundingClientRect().left+1"),w
    page.emulate_media(reduced_motion="reduce")
    assert animation('.nHead')=="none"
    assert animation('.bayFlag')=="none"
    assert page.locator('.nOops').is_visible()
    page.emulate_media(reduced_motion="no-preference")
    click("home")
    click("motion")
    click("start")
    assert page.locator('body.still').count()==1
    assert page.evaluate('document.getAnimations().length')==0
    click('home')
    click("motion")
    for voice, person in [('high','tamar'),('low','eitan')]:
        click('person')
        page.select_option("#voice",voice)
        click("practice")
        click("train:listen")
        assert page.locator('.presenter.'+person).is_visible()
        page.locator('.audioBtn').evaluate('e=>e.click()')
        assert page.locator('.onAir.listening .speakingMouth').is_visible()
        page.wait_for_selector('.onAir:not(.listening)')
        assert not page.locator('.speakingMouth').is_visible()
        click('home')
    assert not errors,errors
    browser.close()
server.shutdown()
print("Dark embedding, mobile taps, response poses, fixed glyph, two presenters and reduced motion OK")
