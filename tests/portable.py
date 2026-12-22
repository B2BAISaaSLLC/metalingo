"""Boot the standalone page without a server, storage or network."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
html = (root / "target/Metalingo.html").read_text()
assert '<link rel=' not in html
assert html.count("data:audio/mpeg") == len(list((root / "assets/speech").glob("*.mp3")))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    context = browser.new_context(offline=True, viewport={"width":360,"height":740})
    page = context.new_page()
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: requests.append(r.url[:80]) if r.url.startswith("http") else None)
    page.set_content(html)
    page.locator('[data-do="start"]').click()
    assert page.locator('.big').inner_text() == 'מ'
    page.locator('.phoneme').click()
    page.wait_for_selector('.phoneme.playing')
    for _ in range(2):
        page.locator('[data-do="learn"]').click()
    page.locator('.option').first.click()
    page.wait_for_selector('.result')
    assert not errors, errors
    assert not requests, requests
    print("Standalone course, first two letters and answer without network OK")
    browser.close()
