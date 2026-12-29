/**
 * Shared SSR first-paint anti-FOUC theme bootstrap helpers.
 *
 * Critical architecture invariant for React 18 full-document hydration:
 * 1. `CRITICAL_THEME_BG_CSS` runs at the top of `<head>` with zero-specificity
 *    `:where(...)` rules so dark OS/browser environments never flash `#ffffff`
 *    before external stylesheets arrive, while yielding cleanly to `app.css`
 *    and preset stylesheets once loaded.
 * 2. `buildThemeInitScript` runs before `<link rel="stylesheet" href={appCss}>`
 *    and ONLY mutates `document.documentElement` attributes and inline styles.
 *    It MUST NEVER insert or append nodes into `<head>` (doing so shifts
 *    following `<head>` siblings and triggers React 18 #418/#423 root teardown
 *    that wipes `.dark` and flashes a white/light screen on reload).
 * 3. `buildThemePresetsInitScript` runs as the VERY LAST child of `<head>` so
 *    any dynamically appended `<link id="cnc-theme-presets-css">` is a trailing
 *    tail sibling of `<head>` (ignored by React 18 hydration via
 *    `shouldDeleteUnhydratedTailInstances('head') === false`) and sits AFTER
 *    `app.css` in the CSS cascade.
 */

export const CRITICAL_THEME_BG_CSS =
  ':where(:root){background-color:#f2f2f7;color:#1c1c1e;color-scheme:light}@media(prefers-color-scheme:dark){:where(:root:not([data-theme-preset])){background-color:#07080c;color:#f5f5f7;color-scheme:dark}}:where(.dark){background-color:#07080c;color:#f5f5f7;color-scheme:dark}';

export const THEME_PRESET_BOOT_FALLBACK_KEYS = [
  '--color-01',
  '--color-11',
  '--background',
  '--foreground',
  '--surface-card',
  '--card',
] as const;

export const THEME_BOOT_INLINE_PROPS = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--primary',
  '--primary-foreground',
  '--muted',
  '--muted-foreground',
  '--border',
  '--color-01',
  '--color-02',
  '--color-03',
  '--color-05',
  '--color-11',
  '--color-12',
  '--color-13',
  '--border-color-01',
  '--ink-accent',
  '--ink-muted',
  '--surface-page',
  '--surface-card',
  '--surface-elevated',
  '--surface-glass',
  '--surface-accent-soft',
  '--surface-media-placeholder',
  '--border-subtle',
  '--border-strong',
  '--brand-accent-ink',
  '--brand-bracket-start',
  '--brand-bracket-end',
  '--brand-amp',
] as const;

export function buildThemeInitScript(presets: Record<string, string>): string {
  const m = JSON.stringify(presets);
  return `(function(){try{var l=localStorage,t=l.getItem('theme'),d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches),p=l.getItem('themePreset'),m=${m},pr=p&&Object.prototype.hasOwnProperty.call(m,p)?p:'apple-glass',r=document.documentElement,s=r.style;r.classList.toggle('dark',d);r.setAttribute('data-theme-preset',pr);s.colorScheme=d?'dark':'light';var n=new Date(),mo=n.getMonth()+1,dy=n.getDate();if(((mo===12&&dy>=10)||(mo===1&&dy<=6))&&l.getItem('snowfallEnabled')!=='false')r.setAttribute('data-winter-snow','1');else r.removeAttribute('data-winter-snow');if(pr==='apple-glass'){s.backgroundColor=d?'#07080c':'#f2f2f7';s.color=d?'#f5f5f7':'#1c1c1e';return;}r.setAttribute('data-cnc-booting','1');var c=l.getItem('cncThemeBootCache'),ok=0;if(c){try{var j=JSON.parse(c);if(j&&j.p===pr&&j.d===(d?1:0)&&j.v){for(var x in j.v)s.setProperty(x,j.v[x]);if(j.v['--color-11'])s.backgroundColor=j.v['--color-11'];if(j.v['--color-01'])s.color=j.v['--color-01'];ok=1;}}catch(_){}}if(!ok){var v=m[pr].split('|'),o=d?6:0,fg=v[o],bg=v[o+1],bh=v[o+2],fh=v[o+3],sc=v[o+4],ch=v[o+5];if(fg){s.setProperty('--color-01',fg);s.color=fg;}if(bg){s.setProperty('--color-11',bg);s.setProperty('--surface-page',bg);s.backgroundColor=bg;}if(bh)s.setProperty('--background',bh);if(fh)s.setProperty('--foreground',fh);if(sc)s.setProperty('--surface-card',sc);if(ch)s.setProperty('--card',ch);}}catch(_){try{document.documentElement.removeAttribute('data-cnc-booting');}catch(__){}}})();`;
}

export function buildThemePresetsInitScript(
  tokensPresetsCssUrl: string,
  linkId: string,
): string {
  const h = JSON.stringify(tokensPresetsCssUrl);
  const id = JSON.stringify(linkId);
  const props = JSON.stringify(THEME_BOOT_INLINE_PROPS);
  return `(function(){try{var r=document.documentElement,pr=r.getAttribute('data-theme-preset');if(!pr||pr==='apple-glass')return;var s=r.style,ps=${props},done=0,fin=function(ok){if(done)return;done=1;if(ok&&r.getAttribute('data-theme-preset')===pr){s.backgroundColor='';s.color='';for(var i=0;i<ps.length;i++)s.removeProperty(ps[i]);s.colorScheme=r.classList.contains('dark')?'dark':'light';void getComputedStyle(r).color;}requestAnimationFrame(function(){r.removeAttribute('data-cnc-booting');});};var h=${h},lk=document.getElementById(${id})||document.querySelector('link[rel="stylesheet"][href="'+h+'"]');if(!lk){lk=document.createElement('link');lk.id=${id};lk.rel='stylesheet';lk.href=h;document.head.appendChild(lk);}if(lk.sheet){fin(1);}else{lk.addEventListener('load',function(){fin(1);},{once:true});lk.addEventListener('error',function(){fin(0);},{once:true});setTimeout(function(){fin(lk.sheet?1:0);},4000);}}catch(_){try{document.documentElement.removeAttribute('data-cnc-booting');}catch(__){}}})();`;
}
