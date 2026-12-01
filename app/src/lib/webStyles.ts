// Styles globaux du site (web uniquement), DA Piste : fond crème, petites animations sobres.
import { ACCENT, C, IS_DARK } from './theme';

export const GLOBAL_CSS = `
html, body { background: ${C.bg}; color-scheme: ${IS_DARK ? 'dark' : 'light'}; }
body { font-variant-numeric: tabular-nums; }
::selection { background: ${ACCENT}; color: #fff; }
:root { --ease-out: cubic-bezier(0.23, 1, 0.32, 1); }

/* Apparition des pages, éléments en cascade */
@keyframes kkIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
[data-kk="page"] > * { animation: kkIn .4s var(--ease-out) both; }
[data-kk="page"] > *:nth-child(2) { animation-delay: .04s; }
[data-kk="page"] > *:nth-child(3) { animation-delay: .08s; }
[data-kk="page"] > *:nth-child(4) { animation-delay: .12s; }
[data-kk="page"] > *:nth-child(5) { animation-delay: .16s; }
[data-kk="page"] > *:nth-child(n+6) { animation-delay: .2s; }

/* Boutons et cartes : réaction douce au survol, petit écrasement au clic */
[data-kk="btn"], [data-kk="btn-ghost"], [data-kk="chip"], [data-kk="card"], [data-kk="tab"] {
  transition: transform .12s var(--ease-out), background-color .16s, filter .16s, box-shadow .2s;
  cursor: pointer;
}
[data-kk="btn"]:hover { filter: brightness(1.12); }
[data-kk="btn-ghost"]:hover, [data-kk="chip"]:not([aria-selected="true"]):hover { background-color: ${IS_DARK ? 'rgba(238,237,232,.08)' : 'rgba(28,28,26,.06)'}; }
[data-kk="btn"]:active, [data-kk="btn-ghost"]:active, [data-kk="chip"]:active { transform: scale(.97); }
[data-kk="card"]:hover { box-shadow: 0 6px 18px rgba(28,28,26,.10); }
[data-kk="tab"]:hover div + div { color: #fff !important; }
:focus-visible { outline: 3px solid ${ACCENT}; outline-offset: 2px; }

/* Coureur qui avance dans son couloir (barres de score) */
@keyframes kkRun { from { transform: translateX(-100%); } to { transform: none; } }
[data-kk="fill"] { animation: kkRun .9s var(--ease-out) both; }
@keyframes kkGrow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
[data-kk="bar"] { transform-origin: bottom; animation: kkGrow .5s var(--ease-out) both; }
@keyframes kkPop { from { transform: scale(.9); opacity: 0; } }
[data-kk="pop"] { animation: kkPop .26s var(--ease-out) both; }

/* Bandeau défilant horizontal */
@keyframes kkMarquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
.kk-marquee { display: flex; width: max-content; animation: kkMarquee 38s linear infinite;
  font-family: Archivo, sans-serif; font-weight: 800; font-stretch: 120%; font-size: 12px; letter-spacing: .6px; white-space: pre; }
.kk-marquee:hover { animation-play-state: paused; }

/* Point "live" qui pulse */
@keyframes kkPulse { 0%,100% { opacity: 1; } 50% { opacity: .25; } }
.kk-pulse { animation: kkPulse 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

export function injectWebChrome() {
  if (typeof document === 'undefined' || document.getElementById('kk-css')) return;
  const st = document.createElement('style');
  st.id = 'kk-css'; st.textContent = GLOBAL_CSS;
  document.head.appendChild(st);
}
