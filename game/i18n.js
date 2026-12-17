// Browser locale boot with live switching for a standalone package. Rules only emit stable message keys.
(() => {
  const inlineScript = document.currentScript?.src?.startsWith('data:') || !document.currentScript?.src;
  const scriptUrl = inlineScript ? document.baseURI : document.currentScript.src;
  const requested = new URLSearchParams(location.search).get('lang');
  const initial = (requested ?? document.documentElement.getAttribute('lang')) === 'zh-CN' ? 'zh-CN' : 'en';
  const listeners = new Set();
  let current = initial;
  let table = null;

  function makeT(tbl, lang) {
    return function t(key, vars = {}) {
      if (!Object.hasOwn(tbl, key)) throw new Error(`Missing ${lang} translation: ${key}`);
      return tbl[key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`));
    };
  }

  async function load(lang) {
    const target = lang === 'zh-CN' ? 'zh-CN' : 'en';
    const response = await fetch(new URL(`i18n/${target}.json`, scriptUrl));
    if (!response.ok) throw new Error(`Cannot load locale ${target}: HTTP ${response.status}`);
    table = await response.json();
    current = target;
    document.documentElement.lang = target;
    const base = makeT(table, target);
    const t = function (key, vars) { return base(key, vars); };
    for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = t(element.dataset.i18n);
    for (const element of document.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', t(element.dataset.i18nLabel));
    for (const fn of listeners) fn(t, target);
    return t;
  }

  const ready = load(initial).then((t) => {
    const wrapped = function (key, vars) { return t(key, vars); };
    wrapped.setLang = (lang) => load(lang);
    wrapped.getLang = () => current;
    wrapped.onChange = (fn) => { listeners.add(fn); };
    wrapped.table = () => table;
    return wrapped;
  });
  window.GAI18n = ready;
})();
