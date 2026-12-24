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

  var timer = setTimeout(reveal, 2500);
  fetch('assets/pool.json?v=20261221i', { cache: 'no-cache' })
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
    })
    .catch(function () {})
    .then(function () { clearTimeout(timer); reveal(); });
})();
