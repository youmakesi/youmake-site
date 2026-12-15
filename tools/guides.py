"""Question-matched guide pages: src/guides/*.json -> page dicts and HTML bodies for build.py.

Each guide file holds the question (h1/title), a two sentence answer, 5 to 8 FAQ items, tool cards and extra links.
Answers use [label](target) links. A target that is not http(s) or a {{placeholder}} is an internal clean path.
"""
import glob, json, os, re, html

esc = lambda s: html.escape(s, quote=True)
LINK = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')


def load_guides(src):
    """Published guides only. A guide with "published": false is checked but left out of every output."""
    out = [json.load(open(p, encoding='utf-8')) for p in glob.glob(os.path.join(src, 'guides', '*.json'))]
    out.sort(key=lambda g: g['order'])
    for g in out:
        assert 5 <= len(g['faq']) <= 8, (g['slug'], len(g['faq']))
    questions = [f['q'] for g in out for f in g['faq']] + [g['h1'] for g in out]
    assert len(questions) == len(set(questions)), 'duplicate question across guides'
    return [g for g in out if g.get('published', True)]


def llms_lines(guides):
    return '\n'.join('- [%s](https://youmake.ai/%s): %s' % (g['h1'], g['slug'], g['desc']) for g in guides)


def href(target):
    """Internal targets become {{root}}-relative like every other page; external ones stay absolute."""
    if target.startswith(('http://', 'https://', '{{')):
        return target
    return '{{root}}' + target


def link(label, target):
    ext = target.startswith(('http://', 'https://')) or target.startswith('{{app_url')
    attrs = ' target="_blank" rel="noopener"' if ext else ''
    return '<a href="%s"%s>%s</a>' % (esc(href(target)) if not target.startswith('{{') else target, attrs, esc(label))


def rich(text):
    """HTML for an answer: escape text, turn [label](target) into links."""
    out, pos = [], 0
    for m in LINK.finditer(text):
        out.append(esc(text[pos:m.start()]))
        out.append(link(m.group(1), m.group(2)))
        pos = m.end()
    out.append(esc(text[pos:]))
    return ''.join(out)


def plain(text):
    """Visible text of an answer, which is what the FAQPage JSON-LD mirrors."""
    return LINK.sub(lambda m: m.group(1), text)


def page_entry(g):
    return {
        'key': 'guide-' + g['slug'], 'out': g['slug'] + '.html', 'path': '/' + g['slug'] + '.html', 'depth': 0,
        'content': None, 'body': body(g), 'gate': True, 'og_type': 'website', 'robots': 'index,follow',
        'title': g['title'], 'desc': g['desc'], 'h1': g['h1'], 'jsonld': ['webpage', 'faq'],
        'updated': g['updated'], 'faq': [{'q': f['q'], 'a': plain(f['a'])} for f in g['faq']],
    }


def faq_graph(p, url, base):
    return {'@type': 'FAQPage', '@id': url + '#faq', 'url': url, 'name': p['title'],
            'isPartOf': {'@id': base + '/#website'}, 'inLanguage': 'en',
            'mainEntity': [{'@type': 'Question', 'name': f['q'],
                            'acceptedAnswer': {'@type': 'Answer', 'text': f['a']}} for f in p['faq']]}


def body(g):
    qa = ''.join('\n  <section class="qa" aria-labelledby="q%d">\n    <h2 id="q%d">%s</h2>\n    <p>%s</p>\n  </section>' % (
        i, i, esc(f['q']), rich(f['a'])) for i, f in enumerate(g['faq'], 1))
    extra = ''.join('<li>%s: %s</li>' % (link(l['label'], l['href']), esc(l['desc'])) for l in g['links'])
    return ('<main id="main" class="wrap narrow guide">\n  <h1>%s</h1>\n  <p class="lead">%s</p>\n  <p class="cta-row"><a class="btn" href="{{play_url}}" target="_blank" rel="noopener">Open the App</a> '
            '<a class="btn btn-alt" href="{{root}}p/pics">Browse the Pics Gallery</a></p>%s\n'
            '  <section aria-labelledby="tools">\n    <h2 id="tools">Tools to try</h2>\n    <ul class="bots">{{items %s}}</ul>\n    <ul class="link-list">%s</ul>\n  </section>\n'
            '  <section aria-labelledby="more-guides">\n    <h2 id="more-guides">More guides</h2>\n    {{guide_links %s}}\n  </section>\n</main>\n') % (
        esc(g['h1']), rich(g['answer']), qa, g['cards'], extra, g['slug'])


def guide_links(guides, skip=None):
    """List of links to every guide (optionally leaving out the current one)."""
    return '<ul class="link-list">' + ''.join(
        '<li><a href="{{root}}%s">%s</a></li>' % (g['slug'], esc(g['h1'])) for g in guides if g['slug'] != skip) + '</ul>'
