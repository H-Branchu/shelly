"""Reference screenshots of the real app at phone size (needs the demo backend on :8000)."""
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.goto("http://localhost:8000/")
    page.wait_for_timeout(1500)
    page.evaluate("localStorage.setItem('shelly.permissionsDone','1')")
    page.get_by_role("button", name="Shelly Demo").click()
    page.wait_for_timeout(3500)
    page.screenshot(path="ref/home.png")
    print("buttons:", page.evaluate("[...document.querySelectorAll('button')].map(b=>b.textContent.trim()||b.getAttribute('aria-label')).filter(Boolean)"))
    tabs = page.evaluate("[...document.querySelectorAll('nav button, nav a')].map(b=>b.getAttribute('aria-label')||b.textContent.trim())")
    print("tabs:", tabs)
    for i, name in enumerate(tabs):
        page.locator("nav button, nav a").nth(i).click()
        page.wait_for_timeout(2500)
        page.screenshot(path=f"ref/tab{i}.png", full_page=False)
        h = page.evaluate("document.querySelector('main')?.scrollHeight")
        print(i, name, h)
        if h and h > 900:
            page.evaluate("document.querySelector('main').scrollTo(0, 700); window.scrollTo(0,700)")
            page.wait_for_timeout(500)
            page.screenshot(path=f"ref/tab{i}b.png")
    b.close()
