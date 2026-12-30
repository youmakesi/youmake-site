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

  var input = document.getElementById('ym-card-search');
  var empty = document.getElementById('ym-card-search-empty');
  var clearBtn = document.getElementById('ym-card-search-clear');
  var searchForm = document.getElementById('ym-card-search-form');
  var fullPool = null;
  var originalNodes = null;
  var createdCards = {};
  var previousQuery = '';
  var pinnedCards = [].filter.call(list.children, function (li) { return slots.indexOf(li) === -1; });

  function urlKey(u) { u = u.toLowerCase(); return u.slice(-1) === '/' ? u.slice(0, -1) : u; }
  function matches(fields, q) {
    if (fields.name.toLowerCase().indexOf(q) !== -1) return 0;
    var other = [fields.description];
    [fields.keywords, fields.tags].forEach(function (v) {
      if (Array.isArray(v)) other = other.concat(v);
      else if (typeof v === 'string') other.push(v);
    });
    return other.some(function (v) {
      return typeof v === 'string' && v.toLowerCase().indexOf(q) !== -1;
    }) ? 1 : -1;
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

  function search(force) {
    if (!input) return;
    if (clearBtn) clearBtn.hidden = !input.value;
    var q = input.value.trim().toLowerCase();
    if (!force && q === previousQuery) return;
    previousQuery = q;
    if (!q) { restore(); return; }
    if (!originalNodes) originalNodes = [].slice.call(list.childNodes);

    var first = [], second = [];
    var existing = {};
    var byUrl = {};
    if (fullPool) fullPool.forEach(function (it) { byUrl[urlKey(it.url)] = it; });
    var sources = fullPool ? pinnedCards.slice() : [].filter.call(originalNodes, function (n) { return n.nodeType === 1; });
    if (fullPool) slots.forEach(function (li) {
      var a = li.querySelector('a.bot-link');
      if (a && !byUrl[urlKey(a.getAttribute('href') || '')]) sources.push(li);
    });

    function add(node, score) {
      if (score === 0) first.push(node);
      else if (score === 1) second.push(node);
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
          if (byUrl[key]) {
            var s = matches(byUrl[key], q);
            if (s !== -1 && (current === -1 || s < current)) current = s;
          }
        }
        if (current !== -1 && (score === -1 || current < score)) score = current;
      });
      add(li, score);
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
      add(createdCards[key], score);
    });

    var results = first.concat(second);
    [].slice.call(list.childNodes).forEach(function (node) {
      if (results.indexOf(node) === -1) list.removeChild(node);
    });
    results.forEach(function (node, i) {
      if (list.childNodes[i] !== node) list.insertBefore(node, list.childNodes[i] || null);
    });
    if (empty) empty.hidden = results.length > 0;
  }

  if (input) {
    var autoScroll = false;
    var autoTimer = null;
    function resultsTop() {
      var target = empty && !empty.hidden ? empty : list;
      return Math.max(0, target.getBoundingClientRect().top + window.scrollY - 12);
    }
    function stopAutoScroll() {
      autoScroll = false;
      clearTimeout(autoTimer);
    }
    function scrollToResults() {
      if (!autoScroll || !input.value.trim()) { stopAutoScroll(); return; }
      var top = resultsTop();
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (Math.abs(window.scrollY - Math.min(top, max)) <= 2) { stopAutoScroll(); return; }
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: top, behavior: reduced ? 'auto' : 'smooth' });
    }
    function resumeAutoScroll() {
      if (!input.value.trim()) { stopAutoScroll(); return; }
      if (!autoScroll) return;
      clearTimeout(autoTimer);
      // Typing in the non-sticky header can interrupt a smooth scroll.
      autoTimer = setTimeout(scrollToResults, 100);
    }
    input.addEventListener('input', function () {
      var starting = !previousQuery && !!input.value.trim();
      search(false);
      if (starting && searchForm) {
        autoScroll = true;
        scrollToResults();
      } else {
        resumeAutoScroll();
      }
    });
    input.addEventListener('keyup', resumeAutoScroll);
    window.addEventListener('scroll', function () {
      if (!autoScroll) return;
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (Math.abs(window.scrollY - Math.min(resultsTop(), max)) <= 2) stopAutoScroll();
    }, { passive: true });
    window.addEventListener('wheel', stopAutoScroll, { passive: true });
    window.addEventListener('touchmove', stopAutoScroll, { passive: true });
    input.addEventListener('search', function () { search(false); });
    window.addEventListener('pageshow', function () { search(false); });
    if (clearBtn) clearBtn.addEventListener('click', function () {
      input.value = '';
      stopAutoScroll();
      search(false);
    });
    if (searchForm) searchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      search(false);
      input.blur();
    });
  }

  var timer = setTimeout(reveal, 2500);
  fetch('assets/pool.json?v=20261228f', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('pool ' + r.status); return r.json(); })
    .then(function (pool) {
      if (!Array.isArray(pool)) return;
      var seen = {};
      var items = pool.filter(function (it) {
        if (!it || typeof it.name !== 'string' || !safeUrl(it.url)) return false;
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
        var key = urlKey(it.url);
        if (searchSeen[key]) return false;
        searchSeen[key] = 1;
        return true;
      });
      if (input && input.value.trim()) search(true);
    })
    .catch(function () {})
    .then(function () { clearTimeout(timer); reveal(); });
  search(false);
})();
