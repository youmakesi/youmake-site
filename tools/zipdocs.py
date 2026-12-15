"""Zip the built docs/ folder (files only, sorted, dotfiles included) for Cloudflare Pages Direct Upload."""
import os, zipfile


def build_zip(docs_dir, out_path):
    files = sorted(os.path.join(d, x) for d, _, fs in os.walk(docs_dir) for x in fs)
    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(f, os.path.relpath(f, docs_dir))
    with zipfile.ZipFile(out_path) as z:
        assert z.testzip() is None
        return len(z.namelist()), os.path.getsize(out_path)


if __name__ == '__main__':
    import sys
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('ZIP_OUT', '/workspace/youmake-site/youmake-site-docs.zip')
    print('zip entries, bytes:', build_zip(os.path.join(root, 'docs'), out))
