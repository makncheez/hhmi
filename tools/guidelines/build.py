"""Build guidelines.html from the real source files.

    python3 tools/guidelines/build.py

Reads assets/css/hhmi.css, build_3.html, careers_2.html and AI.html, and fills
tools/guidelines/template.html:
  <!--GL:css-->            component CSS the demos need that is not in hhmi.css yet,
                           copied rule for rule from the page that owns it
  <!--GL:code NAME-->      markup snippet NAME, HTML-escaped, in a copyable code block
  <!--GL:demo NAME-->      the same snippet as live markup
  <!--GL:stats-->          counts, source commit and build date
  <!--GL:script NAME-->    a page's script, copied as is (e.g. the drum)
Re-run after changing any page or shared file. The menu and footer images
come from capture.py.
"""
import os, re, sys, html, subprocess, datetime

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cssparse import parse, flat, style_of  # noqa: E402

def read(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()

PAGES = {'build_3.html': 'Build 3', 'careers_2.html': 'Careers 2', 'AI.html': 'AI@HHMI'}
SRC = {p: read(p) for p in PAGES}
CSS = {p: style_of(t)[1] for p, t in SRC.items()}
SHARED = read('assets/css/hhmi.css')
RULES = {p: list(flat(parse(c))) for p, c in CSS.items()}
SHARED_RULES = list(flat(parse(SHARED)))
SHARED_KEYS = {(r['prefix'], r['sel']) for r in SHARED_RULES}

# ---------------------------------------------------------------- borrowed CSS
# (page, selector regex). Rules are copied verbatim, in source order.
BORROW = [
    ('AI.html', r'^\.cta \.deco$'),
    ('AI.html', r'^\.cta\.cta--light|^\.cta--light'),
    ('AI.html', r'^\.ai-who-cta'),
    ('AI.html', r'\.hfs-jobs'),
    ('AI.html', r'^\.hframe( |$)|^\.hf-|^\.hfs \.hf-x$|^\.cfa|^\.hframe \.cfa'),   # frame + drum
    ('AI.html', r'^\.hs-title-main$|^\.hs-title-main \.unit-tag$'),
    ('AI.html', r'^\.ai-title$|^\.ai-title \.unit-tag$'),
    ('build_3.html', r'^\.unit-tag$'),
    ('careers_2.html', r'^\.mj-inline-more'),
    ('AI.html', r'^\.ai-net-more'),   # after .mj-inline-more: it's the on-black variant
    ('careers_2.html', r'^\.ep-browse'),
    ('build_3.html', r'^\.mj-more( |$|:|\[)|^\.mj-more-(box|label)'),
]

def emit(prefix, raw):
    raw = raw.strip()
    for p in reversed(prefix):
        raw = p + ' { ' + raw + ' }'
    return raw

def borrowed_css():
    out, seen = [], set()
    for page, rx in BORROW:
        r_ = re.compile(rx)
        block = [emit(r['prefix'], r['raw']) for r in RULES[page] if r_.search(r['sel'])]
        block = [b for b in block if b not in seen]
        seen.update(block)
        if block:
            out.append('/* from %s */\n%s' % (page, '\n'.join(block)))
    return '\n'.join(out)

# ---------------------------------------------------------------- snippets
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'path', 'circle', 'rect', 'polygon'}

def grab(page, needle, nth=0):
    """outerHTML of the nth element whose start tag contains needle"""
    t = SRC[page]
    body = t.index('</style>')
    i = body
    for _ in range(nth + 1):
        i = t.index(needle, i + 1)
    s = t.rindex('<', 0, i)
    tag = re.match(r'<([a-zA-Z0-9]+)', t[s:]).group(1)
    depth, j = 0, s
    rx = re.compile(r'<(/?)%s\b[^>]*?(/?)>' % tag)
    for m in rx.finditer(t, s):
        if m.group(1): depth -= 1
        elif not m.group(2): depth += 1
        if depth == 0:
            j = m.end(); break
    return dedent(t[s:j])

def dedent(s):
    lines = s.split('\n')
    if len(lines) > 1:
        ind = min((len(l) - len(l.lstrip()) for l in lines[1:] if l.strip()), default=0)
        lines = [lines[0]] + [l[ind:] for l in lines[1:]]
    return '\n'.join(lines).strip()

def demoize(s):
    """live copy of a snippet: no duplicate ids, no dangling aria-controls, inert links"""
    s = re.sub(r'\s(id|aria-controls|aria-labelledby)="[^"]*"', '', s)
    s = re.sub(r'\shref="[^"]*"', ' href="#"', s)
    s = re.sub(r'\starget="_blank"\s*rel="noopener"', '', s)
    s = re.sub(r'<(/?)h[1-6]\b', r'<\1p', s)   # examples aren't part of this page's heading outline
    return s

SNIP = {}
SNIP['cta'] = grab('build_3.html', 'class="cta" href="careers_2.html"')
SNIP['cta-light'] = grab('build_3.html', 'class="cta cta--light"')
SNIP['ai-who-cta'] = grab('AI.html', 'class="cta ai-who-cta"')
SNIP['jobs'] = grab('AI.html', 'class="hfs-jobs"')
SNIP['learn-more'] = grab('AI.html', 'class="mj-inline-more ai-net-more"')
SNIP['read-more'] = grab('build_3.html', 'class="mj-more"')
SNIP['inline-more'] = grab('careers_2.html', 'class="mj-inline-more"')
SNIP['browse'] = grab('careers_2.html', 'class="ep-browse"')
SNIP['section-heading'] = grab('AI.html', 'id="hsTitle"')
SNIP['page-title'] = grab('AI.html', 'class="ai-title"')
SNIP['deco'] = '<span class="deco" aria-hidden="true"><span></span><span></span><span></span><span></span></span>'
SNIP['drum'] = grab('AI.html', 'class="hframe">')
SNIP['hframe'] = '''<div class="hframe">
  <span aria-hidden="true" class="hf-x hf-tl"></span><span aria-hidden="true" class="hf-x hf-tr"></span>
  <span aria-hidden="true" class="hf-x hf-bl"></span><span aria-hidden="true" class="hf-x hf-br"></span>
  <!-- content -->
</div>'''
SNIP['page'] = '''---
# Front matter (two lines of dashes) tells GitHub Pages to build this page,
# which is what makes the {% include %} tags below work.
---
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page title | Janelia Research Campus</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
<link rel="stylesheet" href="assets/fonts.css">
<link rel="stylesheet" href="assets/css/hhmi.css">   <!-- shared: always before the page's own styles -->
<style>
  /* This page's own modules only. Prefix every class with the page's short name (e.g. ai-, ch-). */
</style>
</head>
<body>

{% include site-header.html current="my_page.html" %}

<main>
  <!-- sections -->

  {% include site-footer.html %}
</main>
{% include site-footer-stage.html %}

<script src="assets/js/site-footer.js"></script>
<script src="assets/js/site-menu.js"></script>
<script src="assets/js/stay-connected.js"></script>
<!-- this page's own scripts -->
</body>
</html>'''
SNIP['include-header'] = '{% include site-header.html current="build_3.html" %}'
SNIP['include-footer'] = '{% include site-footer.html %}\n</main>\n{% include site-footer-stage.html %}'

def script_block(page, marker):
    t = SRC[page]
    i = t.index(marker, t.index('</style>'))
    return t[t.rindex('<script>', 0, i):t.index('</script>', i) + len('</script>')]

SCRIPTS = {'cfa-drum': ('AI.html', 'Call for Applicants drum')}

def code(name, text=None):
    text = SNIP[name] if text is None else text
    cid = 'gl-code-' + name
    return ('<div class="gl-code"><button class="gl-copy" type="button" data-copy="%s">Copy</button>'
            '<pre><code id="%s">%s</code></pre></div>') % (cid, cid, html.escape(text))

# ---------------------------------------------------------------- stats
def stats_html():
    try:
        sha = subprocess.check_output(['git', '-C', ROOT, 'rev-parse', '--short', 'HEAD'], text=True).strip()
    except Exception:
        sha = 'unknown'
    today = datetime.date.today().strftime('%-d %B %Y')
    return ('Built %s from commit <code>%s</code>. %d shared rules in <code>hhmi.css</code>; '
            'own rules: %s.' % (today, sha, len(SHARED_RULES),
                                ', '.join('%s %d' % (PAGES[p], sum(1 for r in RULES[p] if (r['prefix'], r['sel']) not in SHARED_KEYS)) for p in PAGES)))

# ---------------------------------------------------------------- fill template
def main():
    t = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
    t = t.replace('<!--GL:css-->', borrowed_css())
    t = re.sub(r'<!--GL:code ([\w-]+)-->', lambda m: code(m.group(1)), t)
    t = re.sub(r'<!--GL:demo ([\w-]+)-->', lambda m: demoize(SNIP[m.group(1)]), t)
    t = t.replace('<!--GL:stats-->', stats_html())
    t = re.sub(r'<!--GL:script ([\w-]+)-->', lambda m: '<!-- from %s -->\n%s' % (SCRIPTS[m.group(1)][0], script_block(*SCRIPTS[m.group(1)])), t)
    assert '<!--GL:' not in t
    t = ('---\n# Generated by tools/guidelines/build.py. Edit tools/guidelines/template.html, not this file.\n---\n' + t)
    open(os.path.join(ROOT, 'guidelines.html'), 'w', encoding='utf-8').write(t)
    print('wrote guidelines.html', len(t) // 1024, 'KB')

if __name__ == '__main__':
    main()
