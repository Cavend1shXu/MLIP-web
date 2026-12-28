"""Optional local browser smoke test. Requires Playwright and Chromium or Edge."""
from pathlib import Path
from http.server import ThreadingHTTPServer
from threading import Thread
import os

from playwright.sync_api import sync_playwright
from mlip_web.__main__ import Handler


def check_help(page):
    """Check dynamic fields, including every displayed select option."""
    missing = page.evaluate("""() => {
        const errors = [];
        for (const field of document.querySelectorAll('#form [id]:is(input,select)')) {
            const details = field.closest('details');
            if (details) details.open = true;
            const button = field.labels[0]?.parentElement.querySelector('.help-button');
            if (!button) { errors.push(field.id); continue; }
            button.scrollIntoView({block:'center'});
            button.click();
            const popup = document.querySelector('#field-help');
            const content = popup.innerText;
            if (!content || popup.hidden) errors.push(field.id);
            if (field.options && [...field.options].some(o => !content.includes(o.text))) {
                errors.push(field.id + ' options');
            }
            if (field.type === 'number' || field.type === 'text') {
                if (!popup.querySelector('code')) errors.push(field.id + ' example');
            }
        }
        document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
        return errors;
    }""")
    assert not missing, missing


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path=os.environ.get("MLIP_BROWSER"))
    page = browser.new_page(viewport={"width": 1360, "height": 900})
    page.context.grant_permissions(["clipboard-read","clipboard-write"])
    page.on("pageerror", lambda error: print("ERROR",error))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.locator(".field-caption:has(label[for=model]) button").hover()
    page.get_by_role("tooltip").get_by_text("models/mace-mh-1.model").wait_for()
    page.mouse.move(0, 0)
    page.locator("#field-help").wait_for(state="hidden")
    page.locator(".field-caption:has(label[for=model]) button").hover()
    page.keyboard.press("Escape")
    assert not page.locator("#field-help").is_visible()
    page.locator("#frame").select_option("index")
    check_help(page)
    page.locator("#frame").select_option("last")
    check_help(page)
    page.locator("#model").fill("example.model")
    page.locator("#download:enabled").wait_for()
    page.locator("#language").click()
    page.locator("#theme").click()
    page.get_by_role("button", name="Help for Device").focus()
    assert "CUDA" in page.get_by_role("tooltip").inner_text()
    page.keyboard.press("Escape")
    page.locator('input[type="file"]').set_input_files({
        "name": "POSCAR", "mimeType": "text/plain",
        "buffer": b"H\n1\n4 0 0\n0 4 0\n0 0 4\nH\n2\nSelective dynamics\nDirect\n0 0 0 F F F\n.5 .5 .5 F T T\n"})
    page.get_by_text("1 fixed", exact=False).wait_for()
    assert page.locator("#structure").input_value() == "POSCAR"
    assert page.locator("html").get_attribute("data-theme") == "dark"
    for name in ("sp.py","relax.py","md.py","run.sh"):
        if name == "relax.py":
            page.get_by_text("Relaxation", exact=True).click()
            page.locator("#cell").select_option("custom")
            page.locator("#xx").check()
            for method in ("BFGS", "FIRE", "LBFGS"):
                page.locator("#method").select_option(method)
                check_help(page)
            page.locator("#cell").select_option("plane")
            check_help(page)
        if name == "md.py":
            page.get_by_text("Molecular dynamics", exact=True).click()
            page.locator("#temperature").fill("1000")
            page.locator("#length").fill("10")
            page.locator("#seed").fill("demo-01")
            assert "10,000" in page.locator("#duration").inner_text()
            page.locator("#height").check()
            check_help(page)
            page.locator("#reference_mode").select_option("surface")
            check_help(page)
            page.locator("#height").uncheck()
            page.locator("#ensemble").select_option("NPT")
            check_help(page)
            page.locator("#ensemble").select_option("NVE")
            check_help(page)
            page.locator("#ensemble").select_option("NVT")
            page.locator("#resume").check()
            check_help(page)
            page.locator("#resume").uncheck()
        if name == "run.sh":
            page.locator("details").last.evaluate("el => el.open = true")
            page.locator("#slurm").check()
            page.locator("#device").select_option("cuda")
            for mode in ("conda", "venv", "python", "default"):
                page.locator("#env_mode").select_option(mode)
                check_help(page)
            page.locator("#tabs button").last.click()
        page.locator("#download:enabled").wait_for()
        with page.expect_download() as download:
            page.locator("#download").click()
        assert download.value.suggested_filename == name
        text = download.value.path().read_text(encoding="utf-8")
        assert page.locator("#code").text_content() == text
        page.locator("#copy").click()
        assert page.evaluate("navigator.clipboard.readText()").replace("\r\n", "\n") == text
        if name.endswith("py"):
            compile(text,name,"exec")
        else:
            assert "python -u md.py" in text
        print(name, "OK")
    page.set_viewport_size({"width": 390, "height": 844})
    page.get_by_role("button", name="Help for Ensemble").click()
    box = page.get_by_role("tooltip").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390
    assert box["y"] >= 0 and box["y"] + box["height"] <= 844
    page.keyboard.press("Escape")
    page.locator("#mobile button").last.click()
    assert page.locator("#code").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.reload()
    assert page.locator("html").get_attribute("data-theme") == "dark"
    assert page.locator("html").get_attribute("lang") == "en"
    browser.close()
    server.shutdown()
