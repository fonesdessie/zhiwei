// Presentation only: never changes model selection, chat sessions or API settings.
const workspace = document.querySelector('.workspace');
const inspector = document.querySelector('#partInspector');
const handle = document.querySelector('#inspectorResizer');
const desktop = matchMedia('(min-width: 801px)');
const WIDTH_KEY = 'zhiwei-inspector-width-v1';
const DEFAULT_WIDTH = 380;
let preferred = DEFAULT_WIDTH;
try {
  const raw = localStorage.getItem(WIDTH_KEY);
  const value = Number(raw);
  if (raw !== null && Number.isFinite(value) && value >= 320 && value <= 760) preferred = value;
} catch { /* Resizing still works when browser storage is unavailable. */ }

let drag = null;
let frame = 0;
let pending = null;

function limits() {
  const styles = getComputedStyle(workspace);
  const available = workspace.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
  return { min: 320, max: Math.max(320, Math.floor(Math.min(760, available * .6, available - 16 - 360))) };
}
function apply(value = preferred) {
  const { min, max } = limits();
  const width = Math.round(Math.min(max, Math.max(min, value)));
  workspace.style.setProperty('--inspector-width', width + 'px');
  handle.setAttribute('aria-valuemin', String(min));
  handle.setAttribute('aria-valuemax', String(max));
  handle.setAttribute('aria-valuenow', String(width));
  handle.setAttribute('aria-valuetext', '知识侧栏宽度 ' + width + ' 像素');
  handle.dataset.width = String(width);
  handle.tabIndex = desktop.matches && inspector.classList.contains('inspector-open') ? 0 : -1;
  return width;
}
function persist() {
  try { localStorage.setItem(WIDTH_KEY, String(preferred)); } catch { /* Keep the current page usable. */ }
}
function schedule(value) {
  pending = value;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (pending !== null) apply(pending);
  });
}
function finish(cancel = false) {
  if (!drag) return;
  const previous = drag;
  drag = null;
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  preferred = cancel ? previous.preferred : apply(pending ?? previous.width);
  pending = null;
  apply();
  handle.removeAttribute('data-dragging');
  document.body.classList.remove('resizing-inspector');
  if (handle.hasPointerCapture(previous.pointerId)) handle.releasePointerCapture(previous.pointerId);
  if (!cancel) persist();
}

handle.addEventListener('pointerdown', event => {
  if (!desktop.matches || event.button !== 0 || !event.isPrimary || drag) return;
  event.preventDefault();
  handle.focus({ preventScroll: true });
  const width = apply();
  drag = { pointerId: event.pointerId, x: event.clientX, width, preferred };
  pending = width;
  handle.setPointerCapture(event.pointerId);
  handle.setAttribute('data-dragging', '');
  document.body.classList.add('resizing-inspector');
});
handle.addEventListener('pointermove', event => {
  if (drag?.pointerId !== event.pointerId) return;
  schedule(drag.width + drag.x - event.clientX);
});
handle.addEventListener('pointerup', event => {
  if (drag?.pointerId !== event.pointerId) return;
  pending = drag.width + drag.x - event.clientX;
  finish();
});
handle.addEventListener('pointercancel', () => finish(true));
handle.addEventListener('lostpointercapture', () => finish(true));
handle.addEventListener('dblclick', () => {
  preferred = DEFAULT_WIDTH;
  apply();
  persist();
});
handle.addEventListener('keydown', event => {
  const { min, max } = limits();
  const current = apply();
  const step = event.shiftKey ? 40 : 10;
  let value;
  if (event.key === 'ArrowLeft') value = current + step;
  else if (event.key === 'ArrowRight') value = current - step;
  else if (event.key === 'Home') value = min;
  else if (event.key === 'End') value = max;
  else return;
  event.preventDefault();
  event.stopPropagation();
  preferred = apply(value);
  persist();
});
window.addEventListener('keydown', event => {
  if (!drag || event.key !== 'Escape') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  finish(true);
}, true);
window.addEventListener('blur', () => finish(true));
desktop.addEventListener('change', () => { finish(true); apply(); });
new ResizeObserver(() => apply()).observe(workspace);
new MutationObserver(() => {
  if (!inspector.classList.contains('inspector-open')) finish(true);
  apply();
}).observe(inspector, { attributes: true, attributeFilter: ['class'] });
window.addEventListener('storage', event => {
  if (event.key && event.key !== WIDTH_KEY) return;
  finish(true);
  const value = Number(event.newValue);
  preferred = event.newValue !== null && Number.isFinite(value) && value >= 320 && value <= 760 ? value : DEFAULT_WIDTH;
  apply();
});
apply();
