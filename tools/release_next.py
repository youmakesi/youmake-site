#!/usr/bin/env python3
"""Release the next unpublished guide (lowest 'order' with published false).

Flips it to published true, stamps 'updated', bumps the site version letter, rebuilds docs/ and the zip,
then prints the slug, URL and matching blog post file. Prints NONE and exits 0 when nothing is left.
Does not commit, push or deploy. Env: ZIP_OUT (zip path), BLOG_DIR (blog posts folder).
"""
import datetime, glob, json, os, re, subprocess, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
sys.path.insert(0, TOOLS)
import zipdocs  # noqa: E402

ZIP_OUT = os.environ.get('ZIP_OUT', '/workspace/youmake-site/youmake-site-docs.zip')
BLOG_DIR = os.environ.get('BLOG_DIR', '/workspace/blogger-posts')
SITE_JSON = os.path.join(ROOT, 'src', 'data', 'site.json')


def next_version(v):
    m = re.match(r'^(\d{8})([a-z]+)$', v)
    assert m, 'unexpected version ' + v
    date, letters = m.groups()
    return date + (letters[:-1] + chr(ord(letters[-1]) + 1) if letters[-1] != 'z' else letters + 'a')


def bump_version():
    text = open(SITE_JSON, encoding='utf-8').read()
    old = re.search(r'"version":\s*"([^"]+)"', text).group(1)
    new = next_version(old)
    open(SITE_JSON, 'w', encoding='utf-8').write(text.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
    return new


def main():
    paths = glob.glob(os.path.join(ROOT, 'src', 'guides', '*.json'))
    guides = sorted(((json.load(open(p, encoding='utf-8')), p) for p in paths), key=lambda gp: gp[0]['order'])
    pending = [(g, p) for g, p in guides if g.get('published', True) is False]
    if not pending:
        print('NONE')
        return 0
    g, path = pending[0]
    g['published'] = True
    g['updated'] = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(g, f, indent=1, ensure_ascii=False)
        f.write('\n')
    version = bump_version()
    subprocess.run([sys.executable, os.path.join(TOOLS, 'build.py')], check=True, cwd=ROOT)
    entries, size = zipdocs.build_zip(os.path.join(ROOT, 'docs'), ZIP_OUT)
    print('RELEASED slug: %s' % g['slug'])
    print('URL: https://youmake.ai/%s' % g['slug'])
    print('TITLE: %s' % g['h1'])
    print('BLOG POST: %s' % os.path.join(BLOG_DIR, g['blog_post']))
    print('VERSION: %s' % version)
    print('ZIP: %s (%d entries, %d bytes)' % (ZIP_OUT, entries, size))
    print('REMAINING: %d' % (len(pending) - 1))
    return 0


if __name__ == '__main__':
    sys.exit(main())
