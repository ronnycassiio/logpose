/*
 * GPTracking: script de UTMs para páginas de vendas.
 * Guarda a origem do visitante, repassa as UTMs ao checkout e registra a jornada.
 *
 * Atributos opcionais nos links da página:
 *   data-gptracking="checkout"  trata o link como ida ao checkout
 *   data-gptracking="ignore"    não altera o link
 *   (data-trackr, do nome anterior, continua valendo)
 */
(function () {
  "use strict";
  if (window.__trackrUtm) return;
  window.__trackrUtm = true;

  var script = document.currentScript;
  var ENDPOINT = new URL("/api/jornada", script ? script.src : location.href).href;
  var UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  var KEYS = UTMS.concat(["utm_id", "src", "sck", "fbclid", "gclid", "ttclid"]);
  var TTL = 7 * 24 * 60 * 60 * 1000;
  var CHECKOUT_HOST = /(^|\.)(pay|payment|checkout|seguro|secure)\.|(^|\.)(kiwify|payt|hotmart|perfectpay|yampi|zedy|appmax|cartpanda|mycartpanda|ticto|monetizze|eduzz|braip|kirvano|cakto|greenn|lastlink)\./i;
  var CHECKOUT_PATH = /\/(checkout|checkouts|pay)(\/|$)/i;

  // Armazenamento pode estar bloqueado; a memória mantém a página funcionando.
  var memory = {};
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || memory[key] || null; } catch (e) { return memory[key] || null; }
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* sem armazenamento */ }
  }

  function visitorId() {
    var id = read("_trackr_id");
    if (typeof id === "string" && /^[a-f0-9]{32}$/.test(id)) return id;
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    id = Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    write("_trackr_id", id);
    return id;
  }

  // Uma nova campanha substitui a anterior; sem UTM na URL, vale a última guardada.
  function attribution() {
    var query = new URLSearchParams(location.search);
    var found = {};
    KEYS.forEach(function (key) {
      var value = (query.get(key) || "").trim();
      if (value && value.indexOf("{{") < 0) found[key] = value.slice(0, 500);
    });
    var saved = read("_trackr_utm");
    var current = saved && saved.data && Date.now() - saved.at < TTL ? saved.data : {};
    if (!Object.keys(found).length) return current;
    var next = UTMS.some(function (key) { return found[key]; }) ? found : Object.assign({}, current, found);
    write("_trackr_utm", { at: Date.now(), data: next });
    return next;
  }

  var visitor = visitorId();
  var params = attribution();

  function parse(href) {
    try {
      var url = new URL(href, location.href);
      return /^https?:$/.test(url.protocol) ? url : null;
    } catch (e) { return null; }
  }
  function marked(element, value) { return (element.getAttribute("data-gptracking") || element.getAttribute("data-trackr")) === value; }
  function isCheckout(url, element) {
    return marked(element, "checkout") || CHECKOUT_PATH.test(url.pathname) ||
      (url.hostname !== location.hostname && CHECKOUT_HOST.test(url.hostname));
  }
  function leavesSite(url, element) { return url.origin !== location.origin || isCheckout(url, element); }

  // Quem chega sem UTM nem código de clique segue para o checkout como orgânico.
  function paramsFor(url, element) {
    var hasOrigin = KEYS.some(function (key) { return params[key]; });
    var tagged = UTMS.some(function (key) { return url.searchParams.get(key); });
    return !hasOrigin && !tagged && isCheckout(url, element) ? { utm_source: "organic" } : params;
  }

  // A origem real do visitante vale mais que uma UTM fixa no botão; o resto do link fica como estava.
  function withParams(url, element) {
    var source = paramsFor(url, element);
    var replaces = UTMS.some(function (key) { return source[key]; });
    var wanted = KEYS.filter(function (key) {
      return source[key] && ((replaces && UTMS.indexOf(key) >= 0) || !url.searchParams.get(key));
    });
    var stale = replaces ? UTMS.filter(function (key) { return url.searchParams.has(key) && url.searchParams.get(key) !== source[key]; }) : [];
    var missing = wanted.filter(function (key) { return url.searchParams.get(key) !== source[key]; });
    if (!stale.length && !missing.length) return null;
    var kept = url.search.slice(1).split("&").filter(function (part) {
      return part && stale.indexOf(part.split("=")[0]) < 0;
    });
    var added = missing.map(function (key) { return key + "=" + encodeURIComponent(source[key]); });
    return url.origin + url.pathname + "?" + kept.concat(added).join("&") + url.hash;
  }

  function decorateLink(link) {
    var url = link.getAttribute("href") && parse(link.href);
    // Âncoras da própria página não recarregam nada.
    if (!url || marked(link, "ignore") || (url.origin === location.origin && url.hash)) return;
    var next = withParams(url, link);
    if (next) link.setAttribute("href", next);
  }

  function decorateForm(form) {
    var action = form.getAttribute("action");
    var url = action && parse(action);
    if (!url || marked(form, "ignore") || !leavesSite(url, form)) return;
    if ((form.getAttribute("method") || "get").toLowerCase() !== "get") {
      var next = withParams(url, form);
      if (next) form.setAttribute("action", next);
      return;
    }
    var source = paramsFor(url, form);
    KEYS.forEach(function (key) {
      if (!source[key] || form.querySelector('[name="' + key + '"]')) return;
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = source[key];
      form.appendChild(input);
    });
  }

  function decorateAll() {
    document.querySelectorAll("a[href]").forEach(decorateLink);
    document.querySelectorAll("form[action]").forEach(decorateForm);
  }

  var lastCheckout = 0;
  var ignored = null;
  function checkout(url) {
    // O mesmo clique pode passar por mais de um caminho (link, formulário, navegação).
    if (Date.now() - lastCheckout < 1500) return;
    lastCheckout = Date.now();
    send("checkout", url);
  }

  function send(step, target) {
    var body = {
      visitor: visitor, step: step,
      page: location.hostname + location.pathname,
      target: target ? target.hostname + target.pathname : null,
      referrer: document.referrer ? (parse(document.referrer) || {}).hostname || null : null
    };
    UTMS.forEach(function (key) { body[key] = params[key] || null; });
    var text = JSON.stringify(body);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, text)) return;
      fetch(ENDPOINT, { method: "POST", body: text, mode: "no-cors", credentials: "omit", keepalive: true }).catch(function () {});
    } catch (e) { /* o registro nunca pode atrapalhar a venda */ }
  }

  function onClick(event) {
    var link = event.target && event.target.closest && event.target.closest("a[href]");
    if (!link || (event.type === "auxclick" && event.button !== 1)) return;
    decorateLink(link);
    var url = parse(link.href);
    ignored = url && marked(link, "ignore") ? url.href : null;
    if (url && !marked(link, "ignore") && isCheckout(url, link)) checkout(url);
  }
  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || !form.getAttribute || !form.getAttribute("action")) return;
    decorateForm(form);
    var url = parse(form.getAttribute("action"));
    if (url && !marked(form, "ignore") && isCheckout(url, form)) checkout(url);
  }, true);

  // Botões que abrem o checkout por código em nova aba.
  var open = window.open;
  window.open = function (href) {
    var args = Array.prototype.slice.call(arguments);
    var url = href && parse(String(href));
    if (url) {
      args[0] = withParams(url, document.documentElement) || args[0];
      if (isCheckout(url, document.documentElement)) checkout(url);
    }
    return open.apply(window, args);
  };

  // Lojas que levam ao checkout por código na mesma aba (navegadores com Navigation API).
  if (window.navigation && navigation.addEventListener) {
    navigation.addEventListener("navigate", function (event) {
      if (event.hashChange || event.destination.sameDocument || event.formData || event.downloadRequest || event.navigationType === "traverse" || event.navigationType === "reload") return;
      var url = parse(event.destination.url);
      if (!url || url.href === ignored || !isCheckout(url, document.documentElement)) return;
      checkout(url);
      var next = withParams(url, document.documentElement);
      if (!next || !event.cancelable) return;
      event.preventDefault();
      setTimeout(function () { location.assign(next); }, 0);
    });
  }

  // Lojas que trocam de página sem recarregar.
  var lastPath = null;
  function pageView() {
    if (lastPath === location.pathname) return;
    lastPath = location.pathname;
    params = attribution();
    send("page_view");
  }
  var push = history.pushState;
  history.pushState = function () {
    var result = push.apply(history, arguments);
    setTimeout(pageView, 0);
    return result;
  };
  window.addEventListener("popstate", pageView);

  var pending;
  function start() {
    decorateAll();
    new MutationObserver(function () {
      clearTimeout(pending);
      pending = setTimeout(decorateAll, 150);
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "action"] });
  }
  pageView();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
