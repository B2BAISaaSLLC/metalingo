"""Smoke test for the packaged scene. Run build.sh before this file."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

html = Path(__file__).with_name("Metalingo.html").read_text()
assert "{{" not in html and "<!--studio-->" not in html
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for width in (320, 390, 1024):
        page = browser.new_page(viewport={"width": width, "height": 844})
        page.set_default_timeout(3000)
        page.context.set_offline(True)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_content(html)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        scene = page.locator(".scene svg")
        page.locator("#motion").click()
        assert page.evaluate("document.getAnimations().every(a => a.playState === 'paused')")
        page.locator("#motion").click()
        page.locator(".choice").first.click()
        assert page.locator("#next").is_hidden()
        heard = set()
        for turn in range(2):
            word = page.evaluate("current")
            heard.add(word)
            page.locator("#listen").click()
            page.wait_for_function("document.getElementById(current).currentTime > .1")
            page.locator(f'.choice:not([data-value="{word}"])').click()
            assert "retry" in scene.get_attribute("class")
            page.locator(f'[data-value="{word}"]').click()
            assert "good" in scene.get_attribute("class")
            page.locator("#next").click()
        assert heard == {"shem", "sham"}
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_function("document.getAnimations().length === 0")
        page.locator("#hint").click()
        assert page.evaluate("ready")
        assert not errors, errors
        print(width, "px: offline playback, retry, success, pause and reduced motion OK")
        page.close()
    browser.close()
