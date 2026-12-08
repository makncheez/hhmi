"""Build guidelines.html from the real source files.

    python3 tools/guidelines/build.py

Reads assets/css/hhmi.css, build_3.html, careers_2.html and AI.html, and fills
tools/guidelines/template.html:
  <!--GL:css-->            component CSS the demos need that is not in hhmi.css yet,
                           copied rule for rule from the page that owns it
  <!--GL:code NAME-->      markup snippet NAME, HTML-escaped, in a copyable code block
  <!--GL:demo NAME-->      the same snippet as live markup
  <!--GL:pages-->          page-specific styles: screenshots + class families
  <!--GL:diff-->           rules that exist on more than one page but differ
  <!--GL:stats-->          counts, source commit and build date
Re-run after changing any page or shared file. Section images come from
capture.py (run that first if a page's look changed).
"""
import os, re, sys, html, subprocess, collections, datetime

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
    ('AI.html', r'^\.hframe( |$)|^\.hf-x$|^\.hf-(tl|tr|bl|br)$|^\.hfs \.hf-x$'),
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

def code(name, text=None):
    text = SNIP[name] if text is None else text
    cid = 'gl-code-' + name
    return ('<div class="gl-code"><button class="gl-copy" type="button" data-copy="%s">Copy</button>'
            '<pre><code id="%s">%s</code></pre></div>') % (cid, cid, html.escape(text))

# ---------------------------------------------------------------- page-specific styles
FAMILY_NOTES = {
    'build_3.html': [
        ('hero', 'hero', 'Full-screen video hero: sticky unmask on scroll, centred headline, Watch button.'),
        ('watch', None, 'Hero video player overlay.'),
        ('units / unit', 'units', 'Four units: Biology / AI / Tools / Theory tabs, media panel and Explore button.'),
        ('mj', 'mission', 'Mission and journey grid with Read More expanders.'),
        ('vs / vcell / sc', 'glance', 'Janelia at a Glance: image mosaic and key figures.'),
        ('grid / gcell / role', 'roles', 'Three lead scientist roles: card grid.'),
        ('fw / fwimg', 'teams', 'Project Teams: image wall with copy cell.'),
        ('hfs / hf / cfa / hframe', 'join', 'Call for Applications: crosshair frame with the word drum.'),
        ('lead / lcell / person', 'leadership', 'Senior Leadership grid.'),
        ('lm / lmodal', None, 'Leader profile modal.'),
        ('hs', 'stories', 'Highlighted Stories carousel with goo dots.'),
    ],
    'careers_2.html': [
        ('ch', 'hero', 'Careers hero: photo collage with pop-in intro and overlay headline.'),
        ('jn', None, 'Intro copy under the hero with Read More.'),
        ('roles / cgrid / role', 'roles', 'Career paths: four cards with colour bars.'),
        ('mj / lc / benefits', 'life', 'Life at Janelia carousel and photo viewer; Benefits list.'),
        ('ep', 'explore', 'Explore where you could contribute: accordion cards over the WebGL duotone stage.'),
    ],
    'AI.html': [
        ('ai (top / col / title)', 'hero', 'Hero: page title with pill, Now / The Future columns.'),
        ('ai-net / hhmi-net / hl', 'network', 'Collaborations list with highlight sweep, and the animated node network.'),
        ('hs', 'projects', 'Projects carousel with grid view switch and Show More.'),
        ('ai-qa / qa / ai-who', 'qa', 'Open research questions accordion and Who we are card.'),
        ('hfs / hf / cfa / hframe', 'join', 'Join AI@HHMI on the light background: drum, openings list.'),
        ('ai-cm / ep', 'community', 'AI@HHMI community cards on the WebGL stage.'),
    ],
}

def class_prefix(sel):
    m = re.search(r'\.([a-z]+)', sel)
    return m.group(1) if m else None

def page_families(page):
    """rules not in hhmi.css, grouped by first class prefix; whether the page's markup uses it"""
    body = SRC[page][SRC[page].index('</style>'):]
    used_classes = set()
    for m in re.finditer(r'class="([^"]+)"', body):
        used_classes.update(m.group(1).split())
    for m in re.finditer(r"classList\.(?:add|toggle)\('([a-z0-9-]+)'", body):
        used_classes.add(m.group(1))
    fam = collections.Counter()
    for r in RULES[page]:
        if (r['prefix'], r['sel']) in SHARED_KEYS:
            continue
        p = class_prefix(r['sel'])
        if p:
            fam[p] += 1
    rows = []
    for p, n in fam.most_common():
        used = any(c == p or c.startswith(p + '-') for c in used_classes)
        others = [PAGES[o] for o in PAGES if o != page and any(class_prefix(r['sel']) == p for r in RULES[o])]
        rows.append((p, n, used, others))
    return rows

def pages_html():
    out = []
    for page, label in PAGES.items():
        slug = page.split('.')[0].lower()
        own = sum(1 for r in RULES[page] if (r['prefix'], r['sel']) not in SHARED_KEYS)
        out.append('<section class="gl-page" id="page-%s">' % slug)
        out.append('<div class="gl-page-head"><h3 class="gl-h3">%s <span class="gl-file">%s</span></h3>'
                   '<a class="gl-link" href="%s">Open page</a></div>' % (label, page, page))
        out.append('<p class="gl-note">%d rules of its own, plus the %d shared rules in <code>hhmi.css</code>.</p>'
                   % (own, len(SHARED_RULES)))
        out.append('<div class="gl-shots">')
        for fams, shot, desc in FAMILY_NOTES[page]:
            img = ''
            if shot:
                src = 'assets/guidelines/%s-%s.webp' % (slug, shot)
                if os.path.exists(os.path.join(ROOT, src)):
                    img = '<img src="%s" alt="" loading="lazy" width="1200" height="800">' % src
            out.append('<figure class="gl-shot%s">%s<figcaption><code>%s</code><span>%s</span></figcaption></figure>'
                       % ('' if img else ' gl-shot--text', img, html.escape(fams), html.escape(desc)))
        out.append('</div>')
        rows = page_families(page)
        out.append('<details class="gl-details"><summary>Class families in this page\'s own CSS (%d)</summary>'
                   '<table class="gl-table"><thead><tr><th>Prefix</th><th>Rules</th><th>Used here</th><th>Also on</th></tr></thead><tbody>' % len(rows))
        for p, n, used, others in rows:
            out.append('<tr%s><td><code>.%s-</code></td><td>%d</td><td>%s</td><td>%s</td></tr>'
                       % ('' if used else ' class="gl-unused"', p, n, 'Yes' if used else 'No: copied, unused', ', '.join(others) or '—'))
        out.append('</tbody></table></details></section>')
    return '\n'.join(out)

# ---------------------------------------------------------------- differences
def decls(body):
    out = collections.OrderedDict()
    for d in re.split(r';(?![^(]*\))', body):
        if ':' in d:
            k, v = d.split(':', 1)
            out[k.strip()] = v.strip()
    return out

DIFF_NOTES = {
    '.unit-tag': 'Build 3 has the agreed pill. AI\'s base rule is an older deep navy tag, but every heading on AI overrides it with the agreed values (.ai-title, .hs-title-main, .hfs .unit-tag). Use Build 3\'s.',
    '.hs': 'Intentional: Build 3\'s stories sit on black, AI\'s projects on #fbfbfb. Becomes a light modifier when the carousel is shared.',
    '.hs-card::before, .hs-card::after': 'Follows the dark / light carousel difference.',
    '.hs-dots button:focus-visible': 'Follows the dark / light carousel difference.',
    '.hs-goo b': 'Follows the dark / light carousel difference.',
    '.hs-goo i': 'Follows the dark / light carousel difference.',
    '.hs-img': 'Image placeholder colour: dark vs light carousel.',
    '.hs-link img': 'Image placeholder colour: dark vs light carousel.',
    '.hs-link:hover .hs-img': 'Image placeholder colour: dark vs light carousel.',
    '.hs-link:focus-visible': 'Follows the dark / light carousel difference.',
    '.hf-x': 'Same result: Build 3 draws deep navy crosshairs directly; AI draws white and switches to deep navy inside .hfs.',
    '.hfs-band': 'Colour band position on the Join section: 60% in on Build 3, from the left edge on AI. Pick one.',
    '.cfa-word': 'Drum word grey: AI is darker for the light Join section (agreed).',
    '.ep-acc': 'Card colour: AI\'s community cards are deep navy (agreed); Careers keeps black.',
    '.cta .deco': 'Careers 2 doesn\'t use .cta; the round mask is the agreed look.',
    '.role': 'Build 3\'s lead-scientist cards use lime bars; Careers 2 and AI use the career-path cyan.',
    '.role li': 'Build 3\'s cards use a fluid list size; settle on one.',
    '.role::before': 'Bar width: 20% on Build 3, 75px on Careers 2 and AI. Settle on one.',
}

def diff_html():
    by = collections.defaultdict(dict)
    for page in PAGES:
        for r in RULES[page]:
            k = (r['prefix'], r['sel'])
            if k in SHARED_KEYS:
                continue
            by[k].setdefault(page, r['body'])
    rows = []
    for k, per in by.items():
        if len(per) < 2 or len(set(per.values())) < 2:
            continue
        ds = {p: decls(b) for p, b in per.items()}
        props = []
        for p in ds.values():
            for prop in p:
                if prop not in props:
                    props.append(prop)
        changed = [prop for prop in props if len({ds[p].get(prop) for p in ds}) > 1]
        rows.append((k, per, ds, changed))
    out = ['<p class="gl-note">%d rules have the same selector on more than one page but different values. '
           'Only the differing properties are shown; <em>—</em> means the page doesn\'t set it. '
           'Unless noted, AI@HHMI holds the latest agreed version.</p>' % len(rows)]
    out.append('<div class="gl-table-wrap"><table class="gl-table gl-diff"><thead><tr><th>Selector</th><th>Property</th>%s<th>Note</th></tr></thead><tbody>'
               % ''.join('<th>%s</th>' % PAGES[p] for p in PAGES))
    for (prefix, sel), per, ds, changed in sorted(rows, key=lambda x: x[0][1]):
        sel_txt = (' '.join(prefix) + ' ' if prefix else '') + sel
        for i, prop in enumerate(changed):
            cells = []
            for p in PAGES:
                if p not in ds:
                    cells.append('<td class="gl-na">not on page</td>')
                else:
                    v = ds[p].get(prop)
                    cells.append('<td>%s</td>' % (html.escape(v) if v is not None else '—'))
            head = ('<td rowspan="%d"><code>%s</code></td>' % (len(changed), html.escape(sel_txt))) if i == 0 else ''
            note = ('<td class="gl-why" rowspan="%d">%s</td>' % (len(changed), html.escape(DIFF_NOTES.get(sel_txt, '')))) if i == 0 else ''
            out.append('<tr>%s<td><code>%s</code></td>%s%s</tr>' % (head, html.escape(prop), ''.join(cells), note))
    out.append('</tbody></table></div>')
    return '\n'.join(out)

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
    t = t.replace('<!--GL:pages-->', pages_html())
    t = t.replace('<!--GL:diff-->', diff_html())
    t = t.replace('<!--GL:stats-->', stats_html())
    assert '<!--GL:' not in t
    t = ('---\n# Generated by tools/guidelines/build.py. Edit tools/guidelines/template.html, not this file.\n---\n' + t)
    open(os.path.join(ROOT, 'guidelines.html'), 'w', encoding='utf-8').write(t)
    print('wrote guidelines.html', len(t) // 1024, 'KB')

if __name__ == '__main__':
    main()
