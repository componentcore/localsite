/*******************************************

LOCALSITE.JS LITE - for the core and net pages of the Georgia webroot

A small version of ModelEarth/localsite js/localsite.js with no dependencies, except that loadMarkdown() loads
showdown.min.js when it's first called. Left out: site navigation, headers, maps, themes, settings and sign-in.
The functions and how they differ from the full version are in ../AGENTS.md.

Options on the script tag:
  material_icons=true   Loads the icon font from /core/css/materialicons/ (used by core/item/menu/EditMenu.ascx)
  sitelook=computer     Dark or light like the computer. Also sitelook=dark or light. A sitelook cookie comes first.
*/
(function () {
  'use strict';

  var script = document.currentScript;
  var scriptUrl = new URL((script && script.src) || '/localsite/js/localsite.js', location.href);
  var root = new URL('../', scriptUrl).href; // The localsite folder, wherever it's served from
  var options = new URLSearchParams(scriptUrl.search);

  // ---------- URL hash ----------

  var RESERVED_KEYS = ['__proto__', 'constructor', 'prototype']; // Ignored as hash keys

  function isObject(value) {
    return Object.prototype.toString.call(value) === '[object Object]';
  }
  function isBlank(value) {
    return value === null || value === undefined || value === '';
  }
  function keyPath(key) {
    var keys = String(key).split('.');
    return keys.some(function (k) { return RESERVED_KEYS.indexOf(k) >= 0; }) ? null : keys;
  }
  // Sets a value in hash, or removes it when blank. "a.b" is b within a.
  function setKey(hash, key, value) {
    var keys = keyPath(key);
    if (!keys) return;
    var last = keys.pop();
    var parent = hash;
    for (var i = 0; i < keys.length; i++) {
      if (!isObject(parent[keys[i]])) {
        if (isBlank(value)) return;
        parent[keys[i]] = {};
      }
      parent = parent[keys[i]];
    }
    if (isBlank(value)) delete parent[last];
    else parent[last] = value;
  }
  function addKeys(hash, values, prefix) {
    Object.keys(values || {}).forEach(function (key) {
      var value = values[key];
      if (isObject(value)) addKeys(hash, value, prefix + key + '.');
      else setKey(hash, prefix + key, value);
    });
  }

  // The URL hash as an object: "#a=1&b.c=2" is {a: "1", b: {c: "2"}}. A value with no key ("#intro") has the key "".
  // Only "%26" is decoded (to "&"), as in the full version and core/js/lite.js.
  function getHash() {
    var hash = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var eq = pair.indexOf('=');
      if (eq < 0) {
        if (!hash['']) hash[''] = pair;
      } else {
        setKey(hash, pair.slice(0, eq), pair.slice(eq + 1).replace(/%26/g, '&'));
      }
    });
    return hash;
  }

  // The reverse of getHash(), without the "#". Blank values are left out.
  function getHashString(hash) {
    var parts = [];
    (function add(values, prefix) {
      Object.keys(values || {}).forEach(function (key) {
        var value = values[key];
        if (isBlank(value)) return;
        if (isObject(value)) return add(value, prefix + key + '.');
        var text = String(value).replace(/&/g, '%26');
        if (prefix + key === '') parts.unshift(text);
        else parts.push(prefix + key + '=' + text);
      });
    })(hash, '');
    return parts.join('&');
  }

  function writeHash(addToHash, addToExisting, removeFromHash, newHistoryEntry) {
    var hash = addToExisting === false ? {} : getHash();
    var remove = typeof removeFromHash === 'string' ? removeFromHash.split(',') : removeFromHash || [];
    remove.forEach(function (key) { setKey(hash, key.trim(), null); });
    addKeys(hash, addToHash, '');
    var hashString = getHashString(hash);
    var before = location.href;
    var url = before.split('#')[0] + (hashString ? '#' + hashString : '');
    if (url === before) return false;
    if (newHistoryEntry) history.pushState(null, '', url);
    else history.replaceState(history.state, '', url);
    return location.href !== before;
  }

  // Changes the hash without an event or a new Back button step. A null or '' value removes its key.
  // addToExisting false drops the keys that aren't in addToHash.
  function updateHash(addToHash, addToExisting, removeFromHash) {
    writeHash(addToHash, addToExisting, removeFromHash, false);
  }
  // Changes the hash, adds a Back button step and triggers hashChangeEvent.
  function goHash(addToHash, removeFromHash) {
    if (writeHash(addToHash, true, removeFromHash, true)) triggerHashChangeEvent();
  }
  // The same without the Back button step.
  function goHashNoHistory(addToHash, removeFromHash) {
    if (writeHash(addToHash, true, removeFromHash, false)) triggerHashChangeEvent();
  }

  // window.priorHash is the hash as of the event before this one. updateHash() doesn't change it.
  var currentHash = getHash();
  window.priorHash = window.priorHash || {};
  function triggerHashChangeEvent() {
    window.priorHash = currentHash;
    currentHash = getHash();
    document.dispatchEvent(new CustomEvent('hashChangeEvent'));
  }
  window.addEventListener('hashchange', triggerHashChangeEvent); // Back, Forward, links and the address bar

  // ---------- Waiting and loading ----------

  function findElm(selector) {
    try {
      return document.querySelector(selector);
    } catch (e) { // Such as an id starting with a number
      return document.getElementById(String(selector).replace(/^#/, ''));
    }
  }
  // Resolves with the element once it's in the page, however long that takes.
  function waitForElm(selector) {
    return new Promise(function (resolve) {
      var elm = findElm(selector);
      if (elm) return resolve(elm);
      var observer = new MutationObserver(function () {
        var added = findElm(selector);
        if (!added) return;
        observer.disconnect();
        resolve(added);
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    });
  }
  // Runs callback right away if the element exists, otherwise once it does.
  function onElmReady(selector, callback) {
    var elm = findElm(selector);
    if (elm) callback(elm);
    else waitForElm(selector).then(callback);
  }

  // Loads a script once, then runs callback. Calls made while it loads wait for it too.
  var scripts = {};
  function loadScript(url, callback) {
    var src = new URL(url, location.href).href;
    if (!scripts[src]) {
      scripts[src] = new Promise(function (resolve, reject) {
        var inPage = Array.prototype.some.call(document.scripts, function (s) { return s.src === src; });
        if (inPage) return resolve();
        var elm = document.createElement('script');
        elm.src = src;
        elm.onload = resolve;
        elm.onerror = function () {
          delete scripts[src]; // So a later call tries again
          reject(new Error('Could not load ' + src));
        };
        document.head.appendChild(elm);
      });
    }
    scripts[src].then(function () { if (callback) callback(); }, function (error) { console.warn(error.message); });
  }
  // Adds a stylesheet once.
  function includeCSS3(url) {
    var href = new URL(url, location.href).href;
    var inPage = Array.prototype.some.call(document.querySelectorAll('link[rel~="stylesheet"]'), function (l) { return l.href === href; });
    if (inPage) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }

  // ---------- README files ----------

  // What a Markdown file may add to the page. Other tags are replaced by their contents, or removed if in DROP_TAGS.
  var ALLOWED_TAGS = ('a abbr b blockquote br code del details div em figcaption figure h1 h2 h3 h4 h5 h6 hr i img input ' +
    'kbd li ol p pre s small span strong sub summary sup table tbody td tfoot th thead tr u ul').split(' ');
  var DROP_TAGS = ('audio base button embed form frame frameset iframe link math meta noscript object script select ' +
    'style svg template textarea title video').split(' ');
  var ALLOWED_ATTRIBUTES = 'align alt checked class colspan disabled height href open rowspan src start title type width'.split(' ');
  var ALLOWED_LINKS = ['http:', 'https:', 'mailto:', 'tel:'];

  function cleanUrl(elm, name, baseUrl) {
    var value = elm.getAttribute(name);
    if (value === null || (name === 'href' && value.charAt(0) === '#')) return;
    var url = null;
    try { url = new URL(value, baseUrl); } catch (e) { /* Removed below */ }
    if (url && (name === 'href' ? ALLOWED_LINKS : ['http:', 'https:']).indexOf(url.protocol) >= 0) {
      elm.setAttribute(name, url.href); // Relative to the Markdown file, not the page
    } else {
      elm.removeAttribute(name);
    }
  }
  function cleanHtml(html, baseUrl, target) {
    var body = new DOMParser().parseFromString(html, 'text/html').body;
    Array.prototype.forEach.call(body.querySelectorAll('*'), function (elm) {
      var tag = elm.localName;
      if (DROP_TAGS.indexOf(tag) >= 0 || (tag === 'input' && elm.type !== 'checkbox')) return elm.remove();
      if (ALLOWED_TAGS.indexOf(tag) < 0) return elm.replaceWith.apply(elm, Array.prototype.slice.call(elm.childNodes));
      Array.prototype.slice.call(elm.attributes).forEach(function (attribute) {
        var name = attribute.name;
        var headingId = name === 'id' && /^h[1-6]$/.test(tag); // For links to a section
        if (!headingId && ALLOWED_ATTRIBUTES.indexOf(name) < 0) elm.removeAttribute(name);
      });
      cleanUrl(elm, 'href', baseUrl);
      cleanUrl(elm, 'src', baseUrl);
      var href = elm.getAttribute('href');
      if (tag === 'a' && target && href && href.charAt(0) !== '#') {
        elm.target = target;
        elm.rel = 'noopener';
      }
    });
    return body;
  }
  // Wraps each h2 and what follows it in .bucket and .bucketcontent, which base.css styles as panels.
  function formatBuckets(body) {
    var content = null;
    Array.prototype.slice.call(body.childNodes).forEach(function (node) {
      if (node.localName === 'h2') {
        var bucket = document.createElement('div');
        bucket.className = 'bucket';
        content = document.createElement('div');
        content.className = 'bucketcontent';
        body.insertBefore(bucket, node);
        bucket.appendChild(node);
        bucket.appendChild(content);
      } else if (content) {
        content.appendChild(node);
      }
    });
  }

  // Adds a Markdown file from this site to the element with the id divID, then runs callback.
  // target is for links: "_parent", "_blank" or "_top". attempts isn't used, and keeps the full version's argument order.
  function loadMarkdown(pagePath, divID, target, attempts, callback) {
    var url = new URL(pagePath, location.href);
    var failed = function (error) { console.warn('loadMarkdown could not load ' + pagePath + ': ' + error.message); };
    if (url.origin !== location.origin) return failed(new Error('only files on this site are shown'));
    var linkTarget = ['_parent', '_blank', '_top'].indexOf(target) >= 0 ? target : '';
    loadScript(root + 'js/showdown.min.js', function () {
      fetch(url.href).then(function (response) {
        if (!response.ok) throw new Error(response.status + ' ' + response.statusText);
        // Such as a sign-in or error page sent in place of the file
        if (/html/i.test(response.headers.get('content-type') || '')) throw new Error('the response is a web page');
        return response.text();
      }).then(function (markdown) {
        var converter = new window.showdown.Converter({
          tables: true, metadata: true, simpleLineBreaks: true, tasklists: true, literalMidWordUnderscores: true
        });
        var body = cleanHtml(converter.makeHtml(markdown), url.href, linkTarget);
        formatBuckets(body);
        return waitForElm('#' + String(divID).replace(/^#/, '')).then(function (div) {
          while (body.firstChild) div.appendChild(body.firstChild);
          div.style.display = 'block';
          if (typeof callback === 'function') callback();
        });
      }).catch(failed);
    });
  }

  // ---------- Page setup ----------

  // Adds .material-icons-loaded once the icon font is ready. base.css hides the icon names until then.
  // core/js/browserutil.js does the same: whichever runs first sets the flag, and the other leaves it alone.
  function showIcons() {
    document.documentElement.classList.add('material-icons-loaded');
    document.dispatchEvent(new CustomEvent('materialIconsLoaded'));
  }
  if (options.get('material_icons') === 'true' && !window.materialIconsFontCheckStarted) {
    window.materialIconsFontCheckStarted = true;
    var iconLink = document.createElement('link');
    iconLink.rel = 'stylesheet';
    iconLink.href = '/core/css/materialicons/icon.css';
    iconLink.onload = function () { document.fonts.load("1rem 'Material Symbols Outlined'").then(showIcons, showIcons); };
    iconLink.onerror = showIcons;
    document.head.appendChild(iconLink);
  }

  // Dark mode is the "dark" class on body. Pages stay light unless a sitelook cookie or option says otherwise.
  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  function applySitelook() {
    var cookie = document.cookie.match(/(?:^|;\s*)sitelook=([^;]*)/);
    var look = (cookie && cookie[1]) || options.get('sitelook');
    if (look === 'dark' || (look === 'computer' && darkQuery.matches)) document.body.classList.add('dark');
    else if (look) document.body.classList.remove('dark');
  }
  darkQuery.addEventListener('change', applySitelook);

  // A link to the list of local sites (desktop/localhost.mjs), only on localhost and *.localhost.
  function isLocalhostPage() {
    return /^(localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/i.test(location.hostname);
  }
  function addLocalhostLink() {
    if (!isLocalhostPage() || window.top !== window.self || document.getElementById('localhostLink')) return;
    var style = document.createElement('style');
    style.textContent = '#localhostLink{position:fixed;left:12px;bottom:12px;z-index:1000;padding:4px 12px;border-radius:14px;' +
      'border:1px solid #8a8f98;background:#1b1d21;color:#fff;font:13px/20px system-ui,sans-serif;text-decoration:none}' +
      '#localhostLink:hover,#localhostLink:focus-visible{border-color:#fff}@media print{#localhostLink{display:none}}';
    document.head.appendChild(style);
    var link = document.createElement('a');
    link.id = 'localhostLink';
    link.href = 'http://localhost/';
    link.textContent = 'Localhost';
    link.title = 'All local sites';
    document.body.appendChild(link);
  }
  onElmReady('body', applySitelook);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLocalhostLink);
  else addLocalhostLink();

  // ---------- Available to pages ----------

  window.getHash = getHash;
  window.getHashString = getHashString;
  window.updateHash = updateHash;
  window.goHash = goHash;
  window.goHashNoHistory = goHashNoHistory;
  window.waitForElm = waitForElm;
  window.onElmReady = onElmReady;
  window.loadScript = loadScript;
  window.includeCSS3 = includeCSS3;
  window.loadMarkdown = loadMarkdown;
  window.isLocalhostPage = isLocalhostPage;
})();
