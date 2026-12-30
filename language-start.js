// Small blocking script before the first stylesheet. Do not change the design cookie.
(() => {
  const page = document.documentElement;
  const known = new Set('en fr ar tr es de it pt nl pl ru uk hi bn id vi ja ko zh ur'.split(' '));
  const query = new URLSearchParams(location.search).get('lang');
  let saved;
  try { saved = localStorage.getItem('loadout.language'); } catch {}
  const preferred = (navigator.languages || [navigator.language]).map(tag => tag.toLowerCase().split('-')[0]);
  const lang = [query, saved, ...preferred, 'en'].find(code => known.has(code));
  const set = code => {
    page.lang = code;
    page.dir = code === 'ar' || code === 'ur' ? 'rtl' : 'ltr';
  };
  const show = () => { delete page.dataset.arriving; };
  window.loadoutGet = async code => {
    if (!known.has(code) || code==='en') return null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),800);
    try {
      const response=await fetch('/locales/'+code+'.json',{credentials:'omit',signal:controller.signal});
      if (!response.ok) throw Error('Language ' + response.status);
      const data=await response.json();
      if (!data.words?.title || !data.words?.steps || data.lang !== code || controller.signal.aborted) throw Error('Language mismatch');
      return data;
    } catch {return null;}
    finally {clearTimeout(timeout);}
  };
  if (page.lang !== lang) page.dataset.arriving = '';
  set(lang);
  window.loadoutShow=show;
  window.loadoutWords=window.loadoutGet(lang).then(pack=>{
    if(!pack){set('en');show();}
    return pack;
  });
})();
