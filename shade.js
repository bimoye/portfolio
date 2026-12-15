/* The shade picker. Every colour on the page hangs off one number, --h, so changing it recolours everything. */
const root = document.documentElement, slider = document.getElementById('hue'), swatches = [...document.querySelectorAll('[data-hue]')];
const HOME = 155;
let settle;
function set(h, save) {
  root.style.setProperty('--h', h);
  slider.value = h;
  swatches.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.hue === +h)));
  dispatchEvent(new Event('shade'));
  clearTimeout(settle);
  settle = setTimeout(() => dispatchEvent(new Event('shade-settled')), 200);   // the 3D instrument redraws once you stop
  if (save) try { if (+h === HOME) localStorage.removeItem('shade'); else localStorage.setItem('shade', h); } catch { /* private mode: the colour just is not remembered */ }
}
slider.addEventListener('input', () => set(slider.value, true));
swatches.forEach((b) => b.addEventListener('click', () => set(b.dataset.hue, true)));
set(getComputedStyle(root).getPropertyValue('--h').trim() || HOME, false);
