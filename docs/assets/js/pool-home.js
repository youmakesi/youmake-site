// Home page: fill the rotating Featured bots slots with a random pick from assets/pool.json on every load.
// Pinned and never replaced: the six Featured slots, Tooken Lyrics Bot, OctopAI Vid, Corporate-Coder, the Mureka affiliate ad card, Meme-Movies, and the Watch video card.
// The hardcoded cards in the HTML stay as the no-JS and crawler fallback.
(function () {
  var root = document.documentElement;
  function reveal() { root.classList.remove('ym-pool'); }
  var list = document.querySelector('section[aria-labelledby="featured"] ul.bots');
  if (!list || !window.fetch) { reveal(); return; }
    var PINNED = { octopai: 1, tooken: 1, mureka: 1, 'corporate-coder': 1, 'meme-movies': 1, photogenerator: 1 };

  var slots = [].filter.call(list.children, function (li) {
    return li.classList.contains('bot') && !li.classList.contains('bot-video') && !PINNED[li.getAttribute('data-bot')];
  });
  if (!slots.length) { reveal(); return; }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u); }
  function safeImg(u) { return typeof u === 'string' && /^assets\/img\/[A-Za-z0-9._\/-]+$/.test(u); }

  function fill(li, item) {
    var a = document.createElement('a');
    a.className = 'bot-link';
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener';
    if (safeImg(item.image)) {
      var img = document.createElement('img');
      img.src = item.image;
      img.width = 320; img.height = 320;
      img.alt = item.name + ' cover';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', function () {
        var ph = document.createElement('span');
        ph.className = 'bot-noimg';
        ph.setAttribute('aria-hidden', 'true');
        img.replaceWith(ph);
      });
      a.appendChild(img);
    } else {
      var ph = document.createElement('span');
      ph.className = 'bot-noimg';
      ph.setAttribute('aria-hidden', 'true');
      a.appendChild(ph);
    }
    var text = document.createElement('span');
    text.className = 'bot-text';
    var h = document.createElement('h3');
    h.className = 'bot-title';
    h.textContent = item.name;
    var d = document.createElement('span');
    d.className = 'bot-desc';
    d.textContent = item.description || '';
    text.appendChild(h); text.appendChild(d);
    a.appendChild(text);
    li.textContent = '';
    li.className = 'bot';
    li.setAttribute('data-bot', 'pool-' + item.url.split('/').pop().toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    li.appendChild(a);
  }

  var inAndroidApp = root.classList.contains('ym-android-app');
  function isOutsideAdUrl(u) {
    return typeof u === 'string' && /^https?:\/\/(?:[^\/?#]*\.)?(?:mureka\.ai|photogenerator\.ai)(?:[\/:?#]|$)/i.test(u);
  }
  function isOutsideAd(node) {
    if (!inAndroidApp) return false;
    if (node.classList.contains('ad-pair')) return true;
    var id = node.getAttribute('data-bot');
    if (id === 'mureka' || id === 'photogenerator') return true;
    return [].some.call(node.querySelectorAll('a.bot-link'), function (a) { return isOutsideAdUrl(a.getAttribute('href')); });
  }
  if (inAndroidApp) {
    [].slice.call(list.children).forEach(function (li) {
      if (isOutsideAd(li)) li.remove();
    });
  }

  var input = document.getElementById('ym-card-search');
  var empty = document.getElementById('ym-card-search-empty');
  var clearBtn = document.getElementById('ym-card-search-clear');
  var searchForm = document.getElementById('ym-card-search-form');
  var fullPool = null;
  var originalNodes = null;
  var createdCards = {};
  var previousQuery = '';
  var pinnedCards = [].filter.call(list.children, function (li) { return slots.indexOf(li) === -1; });
  var extras = [];

  function cardType(card) {
    var type = card.getAttribute('data-search-type');
    if (type) return type;
    var a = card.querySelector('a.bot-link');
    if (a && /^https:\/\/perchance\.org\//.test(a.getAttribute('href') || '')) return 'Perchance';
    return 'Bot';
  }

  function extraCard(it) {
    var li = document.createElement('li');
    li.className = 'bot';
    li.setAttribute('data-search-type', it.type);
    var a = document.createElement('a');
    a.className = 'bot-link';
    a.setAttribute('href', it.url);
    if (it.target) a.setAttribute('target', it.target);
    if (it.rel) a.setAttribute('rel', it.rel);
    var media;
    if (it.image) {
      media = document.createElement('img');
      media.src = it.image;
      media.width = 320; media.height = 320;
      media.alt = it.name + ' cover';
      media.loading = 'lazy';
      media.decoding = 'async';
    } else {
      media = document.createElement('span');
      media.className = 'bot-noimg';
      media.setAttribute('aria-hidden', 'true');
    }
    var text = document.createElement('span');
    text.className = 'bot-text';
    var title = document.createElement('h3');
    title.className = 'bot-title';
    title.textContent = it.name;
    text.appendChild(title);
    if (it.description) {
      var desc = document.createElement('span');
      desc.className = 'bot-desc';
      desc.textContent = it.description;
      text.appendChild(desc);
    }
    a.appendChild(media);
    a.appendChild(text);
    li.appendChild(a);
    return li;
  }

  function urlKey(u) { u = u.toLowerCase(); return u.slice(-1) === '/' ? u.slice(0, -1) : u; }
  // Search intents: add another word here to expand it into related searches.
  var MUSIC = ['music', 'song', 'lyrics', 'voice'];
  var ART = ['art', 'image', 'prompt', 'upscale'];
  var GAMES = ['game', 'rpg', 'dice', 'quest'];
  var WRITING = ['story', 'book', 'writing'];
  var CHAT = ['chat', 'companion'];
  var DESIGN = ['logo', 'icon', 'design'];
  var SYNONYMS = {
    music: MUSIC, song: MUSIC, rap: MUSIC, beat: MUSIC, lyrics: MUSIC,
    image: ART, picture: ART, pic: ART, art: ART, draw: ART, photo: ART,
    game: GAMES, play: GAMES, rpg: GAMES, fun: GAMES,
    story: WRITING, book: WRITING, write: WRITING, writer: WRITING,
    chat: CHAT, talk: CHAT, girlfriend: CHAT, friend: CHAT,
    logo: DESIGN, icon: DESIGN, design: DESIGN,
    video: ['video'], vid: ['video'], animate: ['video']
  };
  var STOP_WORDS = {};
  ('a an the and or of to in on at by for with from about is are am was be do does can could would ' +
   'i me my we you your it this that these those who what where when how which why want wants need needs ' +
   'please show find give get help let lets some something anything like ai bot bots make makes maker ' +
   'generate generator create tool tools').split(' ').forEach(function (w) { STOP_WORDS[w] = 1; });

  function words(text) {
    return String(text || '').toLowerCase().match(/[a-z0-9\u00c0-\uffff]+/g) || [];
  }
  var parsedQuery = null;
  function parseQuery(q) {
    if (parsedQuery && parsedQuery.q === q) return parsedQuery;
    var terms = [];
    words(q).forEach(function (w) {
      if (!Object.prototype.hasOwnProperty.call(STOP_WORDS, w) && terms.indexOf(w) === -1) terms.push(w);
    });
    parsedQuery = {
      q: q,
      normalized: words(q).join(' '),
      terms: terms.map(function (w) {
        return { word: w, synonyms: Object.prototype.hasOwnProperty.call(SYNONYMS, w) ? SYNONYMS[w] : [] };
      })
    };
    return parsedQuery;
  }

  // Includes adjacent transpositions, such as "dargon" for "dragon".
  function oneEdit(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0;
    while (i < a.length && i < b.length && a.charAt(i) === b.charAt(i)) i++;
    if (a.length === b.length) {
      if (a.slice(i + 1) === b.slice(i + 1)) return true;
      return a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) &&
        a.slice(i + 2) === b.slice(i + 2);
    }
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }

  var wordCache = new Map();
  function cachedWords(text) {
    text = String(text || '');
    if (!wordCache.has(text)) wordCache.set(text, words(text));
    return wordCache.get(text);
  }

  function termQuality(tokens, term) {
    var w = term.word;
    var best = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t === w) return 4;
      if (t.indexOf(w) === 0) best = Math.max(best, 3);
      for (var s = 0; s < term.synonyms.length; s++) {
        var syn = term.synonyms[s];
        if (t === syn || (syn.length >= 3 && t.indexOf(syn) === 0)) best = Math.max(best, 2);
      }
      if (!best && w.length >= 4 && t.length >= 3 && oneEdit(w, t)) best = 1;
    }
    // Preserve useful matches within joined titles, such as "YouMake" or "FlickerFly".
    if (!best && w.length >= 4) {
      for (var k = 0; k < tokens.length; k++) {
        if (tokens[k].indexOf(w) !== -1) return 3;
      }
    }
    return best;
  }

  function matches(fields, q) {
    var parsed = parseQuery(q);
    var name = cachedWords(fields.name);
    if (parsed.normalized && name.join(' ') === parsed.normalized) return 1000000;
    if (!parsed.terms.length) return -1;
    var other = [];
    [fields.description].concat(
      Array.isArray(fields.keywords) ? fields.keywords : typeof fields.keywords === 'string' ? [fields.keywords] : [],
      Array.isArray(fields.tags) ? fields.tags : typeof fields.tags === 'string' ? [fields.tags] : []
    ).forEach(function (v) {
      if (typeof v === 'string') other = other.concat(cachedWords(v));
    });
    var count = 0, titleCount = 0, quality = 0;
    parsed.terms.forEach(function (term) {
      var a = termQuality(name, term);
      var b = a === 4 ? 0 : termQuality(other, term);
      var best = Math.max(a, b);
      if (best) {
        count++;
        quality += best;
        if (a && a >= b) titleCount++;
      }
    });
    if (!count) return -1;
    return count * 10000 + titleCount * 100 + quality;
  }

  function restore() {
    if (!originalNodes) return;
    [].slice.call(list.childNodes).forEach(function (node) {
      if (originalNodes.indexOf(node) === -1) list.removeChild(node);
    });
    originalNodes.forEach(function (node, i) {
      if (list.childNodes[i] !== node) list.insertBefore(node, list.childNodes[i] || null);
    });
    originalNodes = null;
    if (empty) empty.hidden = true;
  }

  var popularFallback = false;
  function search(force) {
    if (!input) return;
    if (clearBtn) clearBtn.hidden = !input.value;
    var q = input.value.trim().toLowerCase();
    if (!force && q === previousQuery) return;
    previousQuery = q;
    popularFallback = false;
    if (!q) { restore(); return; }
    if (!originalNodes) originalNodes = [].slice.call(list.childNodes);

    var ranked = [];
    var existing = {};
    var byUrl = {};
    if (fullPool) fullPool.forEach(function (it) { byUrl[urlKey(it.url)] = it; });
    var sources = fullPool ? pinnedCards.slice() : [].filter.call(originalNodes, function (n) { return n.nodeType === 1; });
    if (fullPool) slots.forEach(function (li) {
      var a = li.querySelector('a.bot-link');
      if (a && !byUrl[urlKey(a.getAttribute('href') || '')]) sources.push(li);
    });

    function add(node, score, bot) {
      if (isOutsideAd(node)) return;
      if (score >= 0) ranked.push({ node: node, score: score, bot: bot, order: ranked.length });
    }
    sources.forEach(function (li) {
      var cards = li.classList.contains('ad-pair') ? [].slice.call(li.querySelectorAll('.bot')) : [li];
      var score = -1;
      cards.forEach(function (card) {
        var t = card.querySelector('.bot-title');
        var d = card.querySelector('.bot-desc');
        var current = matches({ name: t ? t.textContent : '', description: d ? d.textContent : '' }, q);
        var a = card.querySelector('a.bot-link');
        if (a) {
          var key = urlKey(a.getAttribute('href') || '');
          existing[key] = 1;
          if (byUrl[key]) current = Math.max(current, matches(byUrl[key], q));
        }
        score = Math.max(score, current);
      });
      add(li, score, cardType(cards[0]) === 'Bot');
    });

    if (fullPool) fullPool.forEach(function (it) {
      var key = urlKey(it.url);
      if (existing[key]) return;
      var score = matches(it, q);
      if (score === -1) return;
      if (!createdCards[key]) {
        var li = document.createElement('li');
        fill(li, it);
        createdCards[key] = li;
      }
      add(createdCards[key], score, cardType(createdCards[key]) === 'Bot');
    });

    var currentUrls = existing;
    extras.forEach(function (entry) {
      if (currentUrls[urlKey(entry.item.url)]) return;
      var score = matches(entry.item, q);
      if (score === -1) return;
      if (!entry.card) entry.card = extraCard(entry.item);
      add(entry.card, score, false);
    });

    ranked.sort(function (a, b) {
      return (b.score - a.score) || (Number(b.bot) - Number(a.bot)) || (a.order - b.order);
    });
    var results = ranked.map(function (r) { return r.node; });
    if (!results.length) {
      popularFallback = true;
      var count = 0;
      originalNodes.forEach(function (node) {
        if (node.nodeType !== 1 || count >= 5 || pinnedCards.indexOf(node) === -1) return;
        if (node.classList.contains('ad-pair')) return;
        results.push(node);
        count++;
      });
    }
    [].slice.call(list.childNodes).forEach(function (node) {
      if (results.indexOf(node) === -1) list.removeChild(node);
    });
    results.forEach(function (node, i) {
      if (list.childNodes[i] !== node) list.insertBefore(node, list.childNodes[i] || null);
    });
    if (empty) empty.hidden = results.length > 0;
  }

  var renderDropdown = function () {};
  if (input && searchForm) {
    var dropdown = document.createElement('div');
    dropdown.id = 'ym-card-search-dropdown';
    dropdown.hidden = true;
    dropdown.setAttribute('aria-label', 'Matching cards');
    searchForm.appendChild(dropdown);
    input.setAttribute('aria-controls', dropdown.id);

    function closeDropdown() { dropdown.hidden = true; }

    function positionDropdown() {
      if (dropdown.hidden) return;
      var anchor = input.getBoundingClientRect();
      var vv = window.visualViewport;
      var viewLeft = vv ? vv.offsetLeft : 0;
      var viewWidth = vv ? vv.width : window.innerWidth;
      var viewBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      var width = Math.min(Math.max(anchor.width, 300), viewWidth - 16);
      var top = anchor.bottom + 6;
      dropdown.style.width = width + 'px';
      dropdown.style.left = Math.max(viewLeft + 8, Math.min(anchor.right - width, viewLeft + viewWidth - width - 8)) + 'px';
      dropdown.style.top = top + 'px';
      var left = parseFloat(dropdown.style.left);
      var chat = document.getElementById('ym-chat-launcher');
      if (chat) {
        var cr = chat.getBoundingClientRect();
        if (cr.width && cr.height && cr.top > top && cr.left < left + width && cr.right > left) {
          viewBottom = Math.min(viewBottom, cr.top);
        }
      }
      var maxHeight = Math.max(0, Math.min(activeItem ? 420 : 320, viewBottom - top - 8)) + 'px';
      dropdown.style.maxHeight = maxHeight;
    }

    function goTo(target) {
      input.blur();
      closeDropdown();
      requestAnimationFrame(function () {
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({
          top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 12),
          behavior: reduced ? 'auto' : 'smooth'
        });
      });
    }

    var activeItem = null;

    function fillDetail(panel, card) {
      var title = card.querySelector('.bot-title');
      var desc = card.querySelector('.bot-desc');
      var source = card.querySelector('img');
      if (source) {
        var art = document.createElement('img');
        art.className = 'card-search-detail-art';
        art.src = source.getAttribute('src');
        art.alt = source.alt;
        art.addEventListener('error', function () { art.hidden = true; });
        panel.appendChild(art);
      }
      var heading = document.createElement('h3');
      heading.textContent = title.textContent;
      panel.appendChild(heading);
      if (desc && desc.textContent) {
        var description = document.createElement('p');
        [].forEach.call(desc.childNodes, function (n) { description.appendChild(n.cloneNode(true)); });
        panel.appendChild(description);
      } else {
        heading.style.marginBottom = '10px';
      }

      var link = card.querySelector('a.bot-link');
      var action = document.createElement('a');
      action.className = 'card-search-action';
      if (link) {
        ['href', 'target', 'rel'].forEach(function (attr) {
          if (link.hasAttribute(attr)) action.setAttribute(attr, link.getAttribute(attr));
        });
        action.textContent = card.classList.contains('ad-card') ?
          'Visit ' + new URL(link.href, location.href).hostname.replace(/^www\./, '') :
          cardType(card) === 'Game' ? 'Play Game' :
          cardType(card) === 'Perchance' ? 'Open on Perchance' : 'Chat with Bot';
      } else {
        var play = card.querySelector('[data-yt]');
        var id = play ? play.getAttribute('data-yt') :
          new URL(card.querySelector('iframe.yt-frame').src).pathname.split('/').pop();
        action.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
        action.target = '_blank';
        action.rel = 'noopener';
        action.textContent = 'Watch Video';
      }
      action.addEventListener('click', function () {
        input.blur();
        closeDropdown();
      });
      panel.appendChild(action);
    }

    function revealDetail() {
      if (!activeItem || dropdown.hidden) return;
      var d = dropdown.getBoundingClientRect();
      var top = d.top + dropdown.clientTop;
      var bottom = top + dropdown.clientHeight;
      var r = activeItem.getBoundingClientRect();
      if (r.height > dropdown.clientHeight) r = activeItem.querySelector('.card-search-detail').getBoundingClientRect();
      if (r.height > dropdown.clientHeight || r.top < top) dropdown.scrollTop += r.top - top;
      else if (r.bottom > bottom) dropdown.scrollTop += r.bottom - bottom;
    }

    renderDropdown = function (open) {
      if (!input.value.trim()) { closeDropdown(); dropdown.textContent = ''; return; }
      if (!open && dropdown.hidden) return;
      var fragment = document.createDocumentFragment();
      [].forEach.call(list.querySelectorAll('.bot'), function (card) {
        var title = card.querySelector('.bot-title');
        if (!title || isOutsideAd(card)) return;
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'card-search-row';
        var item = document.createElement('div');
        var panel = document.createElement('div');
        panel.id = 'ym-card-search-detail-' + fragment.childNodes.length;
        panel.className = 'card-search-detail';
        panel.hidden = true;
        row.setAttribute('aria-expanded', 'false');
        row.setAttribute('aria-controls', panel.id);
        var source = card.querySelector('img');
        var thumb = document.createElement(source ? 'img' : 'span');
        if (source) {
          thumb.src = source.getAttribute('src');
          thumb.alt = '';
          thumb.width = 32;
          thumb.height = 32;
          thumb.loading = 'lazy';
          thumb.decoding = 'async';
          thumb.addEventListener('error', function () { thumb.style.visibility = 'hidden'; });
        } else thumb.className = 'card-search-thumb';
        var label = document.createElement('span');
        label.className = 'card-search-label';
        label.textContent = title.textContent;
        var typeLabel = document.createElement('span');
        typeLabel.className = 'card-search-type';
        typeLabel.textContent = cardType(card);
        row.appendChild(thumb);
        row.appendChild(label);
        row.appendChild(typeLabel);
        row.addEventListener('click', function () {
          input.blur();
          var opening = panel.hidden;
          if (activeItem) {
            activeItem.querySelector('.card-search-detail').hidden = true;
            activeItem.querySelector('.card-search-row').setAttribute('aria-expanded', 'false');
          }
          activeItem = null;
          if (opening) {
            if (!panel.childNodes.length) fillDetail(panel, card);
            panel.hidden = false;
            row.setAttribute('aria-expanded', 'true');
            activeItem = item;
            positionDropdown();
            revealDetail();
          } else positionDropdown();
        });
        item.appendChild(row);
        item.appendChild(panel);
        fragment.appendChild(item);
      });
      var lookup = input.value.trim().toLowerCase();
      var brandLookup = ['youmake', 'you make', 'who is', 'what is', 'about', 'owner', 'founder', 'google'].some(function (term) {
        return lookup.indexOf(term) !== -1;
      });
      if (brandLookup || popularFallback || !fragment.childNodes.length) {
        var google = document.createElement('a');
        google.className = 'card-search-row card-search-google';
        google.href = 'https://www.google.com/search?q=youmake.ai';
        google.target = '_blank';
        google.rel = 'noopener';
        var ns = 'http://www.w3.org/2000/svg';
        var icon = document.createElementNS(ns, 'svg');
        icon.setAttribute('viewBox', '0 0 24 24');
        icon.setAttribute('width', '20');
        icon.setAttribute('height', '20');
        icon.setAttribute('fill', 'none');
        icon.setAttribute('stroke', 'currentColor');
        icon.setAttribute('stroke-width', '2');
        icon.setAttribute('stroke-linecap', 'round');
        icon.setAttribute('aria-hidden', 'true');
        icon.setAttribute('focusable', 'false');
        var circle = document.createElementNS(ns, 'circle');
        circle.setAttribute('cx', '10.5');
        circle.setAttribute('cy', '10.5');
        circle.setAttribute('r', '6.5');
        var handle = document.createElementNS(ns, 'path');
        handle.setAttribute('d', 'M15.5 15.5 21 21');
        icon.appendChild(circle);
        icon.appendChild(handle);
        var googleLabel = document.createElement('span');
        googleLabel.className = 'card-search-label';
        googleLabel.textContent = 'Search Google for youmake.ai';
        google.appendChild(icon);
        google.appendChild(googleLabel);
        google.addEventListener('click', function () {
          input.blur();
          closeDropdown();
        });
        fragment.insertBefore(google, fragment.firstChild);
      }
      if (popularFallback) {
        var popular = document.createElement('div');
        popular.className = 'card-search-popular';
        popular.textContent = 'Popular picks';
        fragment.insertBefore(popular, fragment.firstChild ? fragment.firstChild.nextSibling : null);
      }
      activeItem = null;
      dropdown.textContent = '';
      dropdown.appendChild(fragment);
      dropdown.hidden = false;
      positionDropdown();
    };

    input.addEventListener('input', function () {
      search(false);
      renderDropdown(true);
      dropdown.scrollTop = 0;
    });
    input.addEventListener('focus', function () { renderDropdown(true); });
    input.addEventListener('click', function () {
      if (dropdown.hidden) renderDropdown(true);
    });
    function syncSearch() {
      search(false);
      if (!input.value.trim()) closeDropdown();
    }
    input.addEventListener('search', syncSearch);
    window.addEventListener('pageshow', syncSearch);
    if (clearBtn) clearBtn.addEventListener('click', function () {
      input.value = '';
      syncSearch();
    });
    searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      search(false);
      closeDropdown();
      input.blur();
      if (input.value.trim()) goTo(empty && !empty.hidden ? empty : list);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!dropdown.hidden && !searchForm.contains(e.target)) {
        input.blur();
        closeDropdown();
      }
    });
    searchForm.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDropdown();
    });
    searchForm.addEventListener('focusout', function (e) {
      if (e.relatedTarget && !searchForm.contains(e.relatedTarget)) closeDropdown();
    });
    dropdown.addEventListener('mousedown', function (e) { e.preventDefault(); });
    window.addEventListener('resize', positionDropdown);
    window.addEventListener('scroll', positionDropdown, { passive: true });
    function viewportResized() {
      positionDropdown();
      revealDetail();
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', viewportResized);
      window.visualViewport.addEventListener('scroll', positionDropdown);
    }
  }

  var timer = setTimeout(reveal, 2500);
  fetch('assets/pool.json?v=20261228f', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('pool ' + r.status); return r.json(); })
    .then(function (pool) {
      if (!Array.isArray(pool)) return;
      var seen = {};
      var items = pool.filter(function (it) {
        if (!it || typeof it.name !== 'string' || !safeUrl(it.url)) return false;
        if (inAndroidApp && isOutsideAdUrl(it.url)) return false;
        var key = it.url.toLowerCase().replace(/\/$/, '');
        var handle = key.split('/').pop();
        if (seen[key] || PINNED[handle] || key === 'https://perchance.org/sinfinite' || /mureka\.ai/.test(key)) return false;
        seen[key] = 1;
        return true;
      });
      shuffle(items);
      slots.forEach(function (li, i) { if (items[i]) fill(li, items[i]); });
      var searchSeen = {};
      fullPool = pool.filter(function (it) {
        if (!it || typeof it.name !== 'string' || !safeUrl(it.url)) return false;
        if (inAndroidApp && isOutsideAdUrl(it.url)) return false;
        var key = urlKey(it.url);
        if (searchSeen[key]) return false;
        searchSeen[key] = 1;
        return true;
      });
      if (input && input.value.trim()) { search(true); renderDropdown(); }
    })
    .catch(function () {})
    .then(function () { clearTimeout(timer); reveal(); });
  if (input) {
    fetch('assets/search-extra.json?v=20261230h')
      .then(function (r) { if (!r.ok) throw new Error('search index ' + r.status); return r.json(); })
      .then(function (items) {
        if (!Array.isArray(items)) return;
        extras = items.filter(function (it) {
          return it && typeof it.name === 'string' && !(inAndroidApp && isOutsideAdUrl(it.url)) && (it.type === 'Game' || it.type === 'Perchance') &&
            typeof it.url === 'string' && (safeUrl(it.url) || /^games\/#[a-z]+$/.test(it.url)) &&
            !/^https:\/\/(?:[^/]*\.)?youmake\.si(?:[/:?#]|$)/i.test(it.url);
        }).map(function (it) { return { item: it, card: null }; });
        if (input.value.trim()) { search(true); renderDropdown(); }
      })
      .catch(function () {});
  }
  search(false);
})();
