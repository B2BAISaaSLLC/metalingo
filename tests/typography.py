"""Ensure Hebrew words stay intact in prompts and answers, including large type."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
html = (root / "target/Metalingo.html").read_text()
# Export the production renderer only to the isolated test document.
fixture = """
window.renderSamples = () => {
    document.body.classList.add("still", "large");
    const rows = book.items.map(({he}) => {
        const word = displayWord(he);
        return '<div class="onAir ' + stageSize(he) + '"><div class="prompt">' +
            word + '</div></div><div class="options"><button class="option">' +
            word + '</button></div>';
    });
    root.innerHTML = '<main class="lesson">' + rows.join('') + '</main>';
    return rows.length;
};
"""
measure = r"""() => {
    const broken = new Set();
    const range = new Range();
    for (const word of document.querySelectorAll('.prompt b, .option b')) {
        for (const part of word.textContent.matchAll(/\S+/gu)) {
            range.setStart(word.firstChild, part.index);
            range.setEnd(word.firstChild, part.index + part[0].length);
            if (range.getClientRects().length > 1)
                broken.add(part[0]);
        }
    }
    return [...broken];
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(offline=True)
    page.set_content(html.replace("</script>", fixture + "</script>"))
    page.wait_for_selector(".hero")
    count = page.evaluate("renderSamples()")
    assert count > 0
    assert page.locator('.prompt b, .option b').count() == count * 2
    page.evaluate("document.fonts.ready")
    for width in (320, 360, 390, 660):
        page.set_viewport_size({"width":width, "height":630})
        broken = page.evaluate(measure)
        assert not broken, (width, broken)
    print(f"{count} entries in prompts and choices at 4 large-type widths OK")
    browser.close()
