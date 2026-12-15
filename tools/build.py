#!/usr/bin/env python3
"""Build the static site from src/ into docs/. Usage: python3 tools/build.py"""
import json, re, html, os, shutil, sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guides as guide_mod

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'docs')


def load(*p):
    with open(os.path.join(SRC, *p), encoding='utf-8') as f:
        return f.read()


site = json.loads(load('data', 'site.json'))
pages = json.loads(load('data', 'pages.json'))
guides = guide_mod.load_guides(SRC)
pages += [guide_mod.page_entry(g) for g in guides]
bots = json.loads(load('data', 'bots.json'))
assets = json.loads(load('data', 'assets.json'))
LLMS = load('data', 'llms.txt')
LLMS = LLMS.replace('{{guides_llms}}', guide_mod.llms_lines(guides))
BASE = site['base']
esc = lambda s: html.escape(s, quote=True)


def img(rel, alt, cls='', eager=False):
    a = assets[rel]
    lazy = '' if eager else ' loading="lazy"'
    c = (' class="%s"' % cls) if cls else ''
    return '<img%s src="{{root}}assets/%s" width="%d" height="%d" alt="%s"%s decoding="async">' % (c, rel, a['w'], a['h'], esc(alt), lazy)


def card(b):
    rel = 'sponsored noopener' if b.get('sponsored') else 'noopener'
    if b.get('video'):
        media = ('<video class="lazy-video" width="320" height="%d" muted loop playsinline preload="none" '
                 'poster="{{root}}assets/img/octopai-poster.webp" data-src="{{root}}assets/video/octopai-320.mp4" '
                 'aria-label="%s"></video>') % (assets['img/octopai-poster.webp']['h'], esc(b['alt']))
    else:
        media = img('img/bots/%s.webp' % b['slug'], b['alt'])
    return ('<li class="bot" data-bot="%s"><a class="bot-link" href="%s" target="_blank" rel="%s">%s'
            '<span class="bot-text"><h3 class="bot-title">%s</h3><span class="bot-desc">%s</span></span></a></li>') % (
        b['slug'], esc(b['href']), rel, media, esc(b['title']), esc(b['desc']))


def banner(b):
    return '<li class="bot banner" data-bot="%s"><a href="%s" target="_blank" rel="noopener">%s</a></li>' % (
        b['slug'], esc(b['href']), img(b['img'], b['alt']))


def cards(group):
    items = []
    plain = group.endswith('-plain')
    group = group.replace('-plain', '')
    if group == 'gallery':
        sel = [b for b in bots['bots'] if b.get('pics')]
        return '<ul class="gallery">' + ''.join(
            '<li><a href="%s" target="_blank" rel="noopener">%s</a></li>' % (esc(b['href']), img('img/bots/%s.webp' % b['slug'], b['alt']))
            for b in sel) + '</ul>'
    for b in bots['bots']:
        if b['group'] != group:
            continue
        items.append(card(b))
        for bn in ([] if plain else bots['banners']):
            if bn['after'] == b['slug']:
                items.append(banner(bn))
    return '<ul class="bots">' + ''.join(items) + '</ul>'


def items(names):
    """Cards as bare <li> items, in the order given. Each name is a bot slug (a group name adds every bot in it)."""
    by_slug = {b['slug']: b for b in bots['bots']}
    out = []
    for n in names.split():
        out += [by_slug[n]] if n in by_slug else [b for b in bots['bots'] if b['group'] == n]
    return ''.join(card(b) for b in out)


def llms_sections():
    heads = re.findall(r'^## (.+)$', LLMS, re.M)
    return '<ul class="link-list">' + ''.join('<li>%s</li>' % esc(h) for h in heads) + '</ul>'


def clean_url(path):
    """Cloudflare Pages serves .html files at the clean URL (the .html URL 308-redirects), so public URLs drop .html."""
    if path.endswith('/index.html'):
        path = path[:-len('index.html')]
    elif path.endswith('.html'):
        path = path[:-len('.html')]
    return BASE + path


def jsonld(p):
    J = site['jsonld']
    url = clean_url(p['path'])
    graph = [J['org'], J['founder'], J['website']]
    for k in p['jsonld']:
        if k == 'app':
            graph.append(J['app'])
        elif k == 'webpage':
            graph.append({'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': p['title'],
                          'description': p['desc'], 'isPartOf': {'@id': BASE + '/#website'}, 'inLanguage': 'en'})
        elif k == 'faq':
            graph.append(guide_mod.faq_graph(p, url, BASE))
        elif k == 'blogposting':
            graph.append({'@type': 'BlogPosting', '@id': url + '#article', 'mainEntityOfPage': {'@id': url + '#webpage'},
                          'headline': p['title'], 'description': p['desc'], 'image': [BASE + '/' + site['og_image']],
                          'datePublished': p['published'], 'dateModified': p['updated'],
                          'author': {'@id': BASE + '/#organization'}, 'publisher': {'@id': BASE + '/#organization'},
                          'keywords': ['AI bots', 'vibe coding', 'AI art', 'AI music', 'AI games'], 'inLanguage': 'en'})
    return json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, separators=(',', ':'))



def site_map():
    """Human-readable site map: grouped <details> sections built from the page data, so new guides appear automatically."""
    by_key = {p['key']: p for p in pages}

    def rel(path):
        path = path[1:] if path.startswith('/') else path
        if path.endswith('/index.html'):
            path = path[:-len('index.html')]
        elif path.endswith('.html'):
            path = path[:-len('.html')]
        return '{{root}}' + path

    def li(href, label, ext=False, note=''):
        attrs = ' target="_blank" rel="noopener"' if ext else ''
        return '<li><a href="%s"%s>%s</a>%s</li>' % (esc(href) if not href.startswith('{{') else href, attrs, esc(label), note)

    def section(title, items, open_=False):
        return ('  <details class="sm-group"%s>\n    <summary>%s <span class="sm-count">(%d)</span></summary>\n'
                '    <ul class="link-list">\n      %s\n    </ul>\n  </details>\n') % (
            ' open' if open_ else '', esc(title), len(items), '\n      '.join(items))

    def page_li(key, label=None):
        p = by_key[key]
        return li(rel(p['path']), label or p['h1'])

    out = ['<div class="site-map-groups">']
    out.append(section('Home', [page_li('home', 'YouMake AI Home')], True))
    out.append(section('App', [page_li('app', 'YouMake AI for Android')]))
    out.append(section('Pics', [page_li('pics', 'YouMake AI Pics: AI Art Gallery')]))
    out.append(section('Retro AIrcade', [li('{{root}}games/', 'Retro AIrcade: Tic-Tac-Toe, Dots and Boxes, Connect the Dots')]))
    out.append(section('Guides', [li(rel(p['path']), p['h1']) for p in pages if p['key'].startswith('guide-')]))
    out.append(section('Bot Mall', [page_li('post', 'AI Bot Mall: Art, Music, Code and Game Helper Bots')]))
    themes = [('ymai-blog', 'YMAI Blog Theme'), ('parrot', 'Parrot Theme'), ('sinfinite', 'Sinfinite Theme'),
              ('retro-pc', 'Retro PC Theme'), ('italian', 'Italian Theme'), ('cockpit', 'Spaceship Cockpit Theme')]
    out.append(section('Themes', [li('{{root}}theme/', 'YouMake AI Themes gallery')] +
                       [li('{{root}}theme/#' + a, n) for a, n in themes]))
    p_keys = ['app', 'pics', 'feeds', 'llms', 'privacy', 'terms', 'affiliate', 'site-map']
    p_items = [page_li(k) for k in p_keys if k in by_key]
    p_items += [li(rel(p['path']), p['h1']) for p in pages
                if p['path'].startswith('/p/') and p['key'] not in p_keys]
    out.append(section('Site pages', p_items))
    out.append(section('Blog', [li('https://ymai-app.blogspot.com/', 'YouMake AI Blog (Blogger)', True)]))
    out.append(section('Elsewhere in the YouMake network', [
        li(site['play_url'], 'YouMake AI app on Google Play', True),
        li('https://ymai-app.blogspot.com/', 'YouMake AI Blog (Blogger)', True),
        li('https://poe.com/youmakeai', 'YouMake AI on Poe', True),
        li('https://poe.com/Future-HTML', 'Future-HTML Coder Assistant on Poe', True),
        li(site['report_url'], 'Report content or a safety concern', True),
        li('https://poe.com/pages/privacy', 'Poe Privacy', True),
        li('https://facebook.com/policies_center/', 'Meta TOS', True),
        li('https://openai.com/policies/terms-of-use/', 'OpenAI TOS', True),
        li('https://stability.ai/tos-api-ds', 'Stability AI TOS', True),
        li('https://bfl.ai/legal/terms-of-service', 'BFL/Flux TOS', True),
    ]))
    out.append('</div>\n')
    return ''.join(out)


def render(p):
    root = '' if p['depth'] == 0 else '../' * max(p['depth'], 0)
    base_tag = ''
    if p['depth'] < 0:  # 404: works at any depth on Pages or a subpath preview
        root = ''
        base_tag = '<script>(function(){var s=location.pathname.split("/")[1];var b=(location.hostname.endsWith("github.io")&&s)?"/"+s+"/":"/";document.write(\'<base href="\'+b+\'">\');})();</script>\n'
    scripts = ''
    if p.get('gate'):
        scripts += '<script src="{{root}}assets/js/gate.js?v={{v}}" defer></script>\n'
    if p['key'] == 'post':
        scripts += '<script src="{{root}}assets/js/swipe.js?v={{v}}" defer></script>\n'
    article = ''
    if p['og_type'] == 'article':
        article = '<meta property="article:published_time" content="%s">\n<meta property="article:modified_time" content="%s">\n' % (p['published'], p['updated'])
    body = p['body'] if p.get('body') else load('content', p['content'])
    body = re.sub(r'\{\{guide_links(?: ([\w-]+))?\}\}', lambda m: guide_mod.guide_links(guides, m.group(1)), body)
    body = re.sub(r'\{\{img src="([^"]+)" alt="([^"]*)"( eager)?\}\}', lambda m: img(m.group(1), m.group(2), eager=bool(m.group(3))), body)
    body = re.sub(r'\{\{cards ([\w-]+)\}\}', lambda m: cards(m.group(1)), body)
    body = re.sub(r'\{\{items ([\w -]+)\}\}', lambda m: items(m.group(1)), body)
    body = re.sub(r'</ul><!--slot-->(.*?)<!--/slot-->', r'\1</ul>', body, flags=re.S)
    body = body.replace('{{llms_sections}}', llms_sections())
    if '{{site_map}}' in body:
        body = body.replace('{{site_map}}', site_map())
    doc = (load('partials', 'head.html') + load('partials', 'header.html') + body
           + (load('partials', 'gate.html') if p.get('gate') else '')
           + load('partials', 'chat.html') + load('partials', 'footer.html') + load('partials', 'end.html'))
    vals = {
        'page_scripts': scripts, 'article_meta': article, 'base_tag': base_tag,
        'title': esc(p['title']), 'desc': esc(p['desc']), 'canonical': clean_url(p['path']) if p['path'] != '/404.html' else BASE + '/',
        'robots': p['robots'], 'og_type': p['og_type'], 'og_image': BASE + '/' + site['og_image'],
        'og_image_alt': esc(site['og_image_alt']), 'twitter': site['twitter'], 'jsonld': jsonld(p),
        'ga_id': site['ga_id'], 'ga_hosts': ','.join(site['ga_hosts']), 'v': site['version'],
        'app_url': site['app_url'], 'report_url': site['report_url'], 'play_url': site['play_url'],
    }
    for _ in range(2):
        for k, v in vals.items():
            doc = doc.replace('{{%s}}' % k, v)
        doc = doc.replace('{{root}}', root)
    left = re.findall(r'\{\{[^}]+\}\}', doc)
    assert not left, (p['key'], left)
    return doc


def write(rel, text):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)


def atom():
    post = [p for p in pages if p['key'] == 'post'][0]
    url = clean_url(post['path'])
    return ('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n'
            '<title>YouMake AI: Super Intelligence</title>\n<subtitle>Vibe coding platform and AI bot mall</subtitle>\n'
            '<link href="%s/atom.xml" rel="self" type="application/atom+xml"/>\n<link href="%s/" rel="alternate" type="text/html"/>\n'
            '<id>%s/</id>\n<updated>%s</updated>\n<author><name>YouMake AI</name><uri>%s/</uri></author>\n'
            '<icon>%s/assets/icons/icon-192.png</icon>\n'
            '<entry>\n<title>%s</title>\n<link href="%s" rel="alternate" type="text/html"/>\n<id>%s</id>\n'
            '<published>%s</published>\n<updated>%s</updated>\n<summary>%s</summary>\n'
            '<category term="AI Bots"/><category term="Vibe Coding"/><category term="AI Art"/><category term="AI Music"/><category term="AI Games"/>\n'
            '</entry>\n</feed>\n') % (BASE, BASE, BASE, post['updated'], BASE, BASE, esc(post['title']), url, url,
                                       post['published'], post['updated'], esc(post['desc']))


# Hand-built static pages that live only in docs/ (not rendered from src/): keep them in the sitemap.
EXTRA_PAGES = [('/theme/', '2026-12-15'), ('/games/', '2026-12-15')]


def sitemap():
    today = datetime.now(timezone.utc).strftime('%Y-%m-%d')
    rows = []
    for p in pages:
        if p['key'] == '404' or 'noindex' in p['robots']:
            continue
        lm = p.get('updated', today)[:10]
        rows.append('<url><loc>%s</loc><lastmod>%s</lastmod></url>' % (clean_url(p['path']), lm))
    for path, lm in EXTRA_PAGES:
        rows.append('<url><loc>%s</loc><lastmod>%s</lastmod></url>' % (BASE + path, lm))
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(rows) + '\n</urlset>\n'


def main():
    for p in pages:
        write(p['out'], render(p))
    feed = atom()
    write('atom.xml', feed)
    write('feeds/posts/default', feed)
    write('sitemap.xml', sitemap())
    write('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n' % BASE)
    write('llms.txt', LLMS)
    write('llm.txt', LLMS)
    print('built', len(pages), 'pages into docs/')


if __name__ == '__main__':
    main()
