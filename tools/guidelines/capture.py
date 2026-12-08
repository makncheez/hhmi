"""Capture reference images of each page's sections for guidelines.html.
Run with a local server on the rendered site (see README in this folder):
    python3 tools/guidelines/capture.py http://localhost:8767/
Writes assets/guidelines/<page>-<section>.webp"""
import asyncio, sys, os, io
from PIL import Image
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8767/'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'guidelines')
SHOTS = {
  'build_3': [('hero', '.hero'), ('units', '.units'), ('mission', '.mj-section'), ('glance', '.vs'),
              ('roles', '.grid-section'), ('teams', '.fwimg'), ('join', '.hfs'), ('leadership', '.lead'), ('stories', '.hs')],
  'careers_2': [('hero', '.ch-top'), ('roles', '.roles'), ('life', '.mj-section'), ('explore', '.ep')],
  'AI': [('hero', '.ai-top'), ('network', '.ai-net'), ('projects', '.hs'), ('qa', '.ai-qa'), ('join', '.hfs'), ('community', '.ai-cm')],
}
MAXH = 1000
CDN = os.environ.get('CDN_DIR')   # optional local copy of npm packages when jsdelivr is unreachable
async def route(r):
    u = r.request.url
    if u.startswith(BASE): return await r.continue_()
    if CDN and u.startswith('https://cdn.jsdelivr.net/npm/'):
        pkg, rest = u.split('/npm/', 1)[1].split('/', 1)
        f = os.path.join(CDN, pkg.rsplit('@', 1)[0], rest)
        if os.path.exists(f): return await r.fulfill(path=f)
    if CDN: return await r.abort()
    return await r.continue_()
def save(png, name):
    im = Image.open(io.BytesIO(png)).convert('RGB')
    im = im.resize((1200, round(im.height * 1200 / 1440)), Image.LANCZOS)
    path = os.path.join(OUT, name + '.webp')
    im.save(path, 'WEBP', quality=72, method=6)
    print(os.path.relpath(path), im.size, os.path.getsize(path)//1024, 'KB')
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        for page, items in SHOTS.items():
            ctx = await b.new_context(viewport={'width': 1440, 'height': MAXH})
            pg = await ctx.new_page()
            await pg.route('**/*', route)
            await pg.goto(BASE + page + '.html', wait_until='load'); await pg.wait_for_timeout(1500)
            await pg.add_style_tag(content='.site-bar{visibility:hidden!important}')
            for name, sel in items:
                el = pg.locator(sel).first
                await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(600)
                await pg.evaluate('(s)=>{const e=document.querySelector(s);window.scrollTo(0,e.getBoundingClientRect().top+scrollY)}', sel)
                await pg.wait_for_timeout(2500)
                box = await el.bounding_box()
                h = min(box['height'], MAXH - max(box['y'], 0))
                png = await pg.screenshot(clip={'x': 0, 'y': max(box['y'], 0), 'width': 1440, 'height': h})
                save(png, f'{page.lower()}-{name}')
            if page == 'build_3':   # shared chrome, captured once
                await pg.evaluate('window.scrollTo(0,0)'); await pg.wait_for_timeout(600)
                await pg.add_style_tag(content='.site-bar{visibility:visible!important}')
                await pg.click('.explore'); await pg.wait_for_timeout(1200)
                png = await pg.screenshot(); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
                save(png, 'shared-menu')
                await pg.evaluate("document.querySelector('.nl').scrollIntoView()"); await pg.wait_for_timeout(1500)
                box = await pg.locator('.nl').bounding_box()
                png = await pg.screenshot(clip={'x': 0, 'y': max(box['y'], 0), 'width': 1440, 'height': MAXH - max(box['y'], 0)})
                save(png, 'shared-footer')
            await ctx.close()
        await b.close()
asyncio.run(main())
