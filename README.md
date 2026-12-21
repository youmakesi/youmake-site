# youmake-site

Source for the live youmake.ai site (YouMake AI). Plain HTML, CSS and a little JavaScript, with a small Python build script for the generated pages.

- Production: https://youmake.ai on Cloudflare Pages, connected to this GitHub repository. Every push to `main` auto-deploys, with `docs/` as the output directory and no build command, because `docs/` is committed.
- Functions: `functions/api/` holds the Cloudflare Pages Functions used by the site, including `/api/check-fetch`.

## Link & GitHub Checker

The home page opens the Link & GitHub Checker in a modal (`docs/assets/js/link-checker.js`). It checks GitHub repos and READMEs, pasted code snippets (static scan only, never executed), and any website, and returns a 1 to 5 verdict with the concrete signals behind it.

- Outside websites are read through the `/api/check-fetch` Pages Function.
- Domain age comes from RDAP, resolved through the IANA bootstrap registry.
- A hidden prompt-injection scan flags pages that try to instruct AI readers.
- Shareable verdict links use `?check=<url>`, which opens the checker and runs that scan.
- History is saved on the visitor's device only (localStorage).

## AI discovery files

`docs/llms.txt` and `docs/llm.txt` describe the site for AI readers and crawlers. `docs/_headers` serves both as `text/plain` with open CORS on Cloudflare Pages.

## Layout

    src/data/       site.json, pages.json (titles, descriptions, JSON-LD), bots.json, assets.json, llms.txt
    src/partials/   head, header, footer, chat, gate
    src/content/    one body file per page
    tools/build.py  renders src/ into docs/
    src/guides/     one JSON file per question-matched guide page (question, answer, FAQ items, tool links), rendered by tools/guides.py
    functions/api/  Cloudflare Pages Functions
    docs/           the published site (HTML, assets, atom.xml, sitemap.xml, robots.txt, llms.txt, llm.txt, 404.html)

## Build

    python3 tools/build.py

Paths match the old Blogger URLs (/, /2026/10/wwwyoumakeai.html, /p/*.html), so no redirects are needed. Links inside pages are relative; canonical, Open Graph and sitemap URLs use https://youmake.ai.

docs/_headers sets content types for the Atom feed at /feeds/posts/default and the llms files on Cloudflare Pages. Hand edits made directly in docs/ (such as the checker and the Featured bot thumbnails) are not regenerated from src/, so check before rerunning the build.

## Releasing guides

A guide with "published": false in src/guides/*.json is left out of every output. python3 tools/release_next.py publishes the next one (by order), bumps the version letter, rebuilds docs/ and the upload zip, and prints the URL and matching blog post path. It prints NONE when nothing is left. tools/zipdocs.py builds the zip.

## Retro AIrcade (/games/)

Hand-built static page in docs/games/ (index.html, games.css, games.js, tictactoe.js, dots.js, connect.js, mascot.svg); it is not rendered from src/. tools/build.py keeps /theme/ and /games/ in the sitemap (EXTRA_PAGES), and the header nav link comes from src/partials/header.html, with the home page button in src/content/home.html. Games are vanilla canvas modules with WebAudio sound (mute toggle saved in localStorage).
