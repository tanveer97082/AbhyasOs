// ---- Safe DOM Helpers ----
function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  const appendChildSafe = (c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) {
      for (const sub of c) appendChildSafe(sub);
      return;
    }
    if (typeof c === 'string' || typeof c === 'number') {
      node.appendChild(document.createTextNode(String(c)));
    } else if (c && typeof c.nodeType === 'number') {
      node.appendChild(c);
    } else {
      node.appendChild(document.createTextNode(String(c)));
    }
  };
  for (const c of children) appendChildSafe(c);
  return node;
}

function svgIcon(name, sizeClass = 'wp-svg wp-svg-sm') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', sizeClass);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const raw = ICONS[name] || ICONS.alert;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<svg xmlns="${SVG_NS}">${raw}</svg>`, 'image/svg+xml');
  Array.from(doc.documentElement.childNodes).forEach((n) => svg.appendChild(document.importNode(n, true)));
  return svg;
}

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

// ---- Toast Notifications (success/error/loading/warn; optional retry; auto-dismiss) ----
function showToast(message, type = 'info', { retry, dismissMs } = {}) {
  const sr = document.getElementById('wpStatus');
  if (sr) sr.textContent = message;
  const region = document.getElementById('wpToastRegion');
  if (!region) return;
  const normalized = type === 'ok' ? 'success' : type;
  const iconName = normalized === 'success' ? 'check' : 'alert';
  const typeClass = {
    success: 'wp-toast--success',
    error: 'wp-toast--error',
    loading: 'wp-toast--loading',
    warn: 'wp-toast--warn',
    info: '',
  }[normalized] || '';
  const closeBtn = el('button', { type: 'button', class: 'wp-toast-close', 'aria-label': 'Dismiss' }, svgIcon('x', 'wp-svg wp-svg-sm'));
  let retryBtn = null;
  if (retry && typeof retry === 'function') {
    retryBtn = el('button', {
      type: 'button',
      class: 'wp-toast-retry',
      text: t('btn_retry'),
      onclick: (ev) => { ev.stopPropagation(); try { retry(); } catch { /* ignore */ } },
    });
  }
  const spinner = normalized === 'loading' ? el('span', { class: 'wp-spinner', 'aria-hidden': 'true' }) : null;
  const card = el('div', { class: `wp-toast ${typeClass}`.trim(), role: 'status', 'aria-live': 'polite' },
    spinner,
    svgIcon(iconName, 'wp-svg wp-svg-sm'),
    el('div', { class: 'wp-toast-msg', text: message }),
    retryBtn,
    closeBtn
  );
  const remove = () => {
    card.classList.remove('is-open');
    setTimeout(() => card.remove(), 220);
  };
  closeBtn.addEventListener('click', remove);
  region.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-open'));
  if (normalized !== 'loading') {
    setTimeout(remove, dismissMs ?? (normalized === 'error' ? 6800 : 4200));
  }
  return { remove };
}

function toast(msg, type = 'info') {
  showToast(msg, type);
}

function setStatus(msg, type = '') {
  toast(msg, type || 'info');
}

// ---- Button busy / loading state ----
function setBtnBusy(btn, busy) {
  if (!btn) return;
  if (busy) {
    btn.setAttribute('aria-busy', 'true');
    btn.disabled = true;
    if (btn.dataset.wpBtnHtml === undefined) btn.dataset.wpBtnHtml = btn.innerHTML;
    btn.innerHTML = '';
    btn.appendChild(el('span', { class: 'wp-spinner', 'aria-hidden': 'true' }));
    btn.appendChild(el('span', { text: t('saving') }));
  } else {
    btn.removeAttribute('aria-busy');
    btn.disabled = false;
    if (btn.dataset.wpBtnHtml !== undefined) {
      btn.innerHTML = btn.dataset.wpBtnHtml;
      delete btn.dataset.wpBtnHtml;
    }
  }
}

// ---- Inline field validation ----
function clearFieldError(field) {
  if (!field) return;
  field.removeAttribute('aria-invalid');
  const described = field.getAttribute('aria-describedby');
  if (described) {
    field.removeAttribute('aria-describedby');
    const err = document.getElementById(described);
    if (err) err.remove();
  }
  const wrap = field.closest('.wp-field');
  if (wrap) {
    const err = wrap.querySelector('.wp-field-error');
    if (err) err.remove();
  }
}

function showFieldError(field, message) {
  if (!field) return;
  field.setAttribute('aria-invalid', 'true');
  const wrap = field.closest('.wp-field');
  if (!wrap) return;
  clearFieldError(field);
  const errId = 'wp-field-error-' + String(++fieldErrorUid);
  const err = el('span', { id: errId, class: 'wp-field-error', text: message, role: 'alert', 'aria-live': 'assertive' });
  field.setAttribute('aria-describedby', errId);
  wrap.appendChild(err);
}

function validateForm(form) {
  if (!form) return true;
  let valid = true;
  let firstInvalid = null;
  for (const field of form.elements) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) continue;
    if (field.disabled || field.hidden) continue;
    if (field.hasAttribute('required') && !String(field.value || '').trim()) {
      showFieldError(field, t('field_required'));
      valid = false;
      if (!firstInvalid) firstInvalid = field;
    } else {
      clearFieldError(field);
    }
  }
  if (!valid && firstInvalid) {
    firstInvalid.focus({ preventScroll: false });
    firstInvalid.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  return valid;
}

// ---- Skeletons & Empty States ----
function renderSkeletonRows(container, count = 5) {
  clear(container);
  const wrap = el('div', { class: 'wp-stack' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-row' }));
  container.appendChild(wrap);
}

function renderSkeletonCards(container, count = 3) {
  clear(container);
  const wrap = el('div', { class: 'wp-stack' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-card' }));
  container.appendChild(wrap);
}

function renderEmpty(title, desc, actionNode = null) {
  return el('div', { class: 'wp-empty' }, el('strong', { text: title }), el('span', { text: desc }), actionNode);
}

function renderErrorEmpty(title, desc, onRetry) {
  const retry = el('button', {
    type: 'button',
    class: 'wp-btn wp-btn-sm wp-btn-primary',
    text: t('btn_retry'),
    onclick: onRetry ? () => { onRetry(); } : undefined,
  });
  return el('div', { class: 'wp-empty' },
    el('strong', { text: title }),
    el('span', { text: desc }),
    retry
  );
}

function renderPagination(container, page, total, perPage, onPage) {
  clear(container);
  if (total <= 0) return;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage + 1;
  const end = Math.min(total, page * perPage);
  const info = el('span', { class: 'wp-tabular', text: `Showing ${start}–${end} of ${total}` });
  const btns = el('div', { class: 'wp-page-btns' });

  const addBtn = (label, target, disabled, active) => {
    btns.appendChild(el('button', {
      type: 'button',
      class: `wp-page-btn${active ? ' is-active' : ''}`,
      text: label,
      disabled,
      onclick: () => onPage(target),
    }));
  };

  addBtn(t('pg_prev'), page - 1, page <= 1, false);
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, from + 4);
  for (let p = from; p <= to; p++) addBtn(String(p), p, false, p === page);
  addBtn(t('pg_next'), page + 1, page >= totalPages, false);

  container.appendChild(info);
  container.appendChild(btns);
}

// ---- Modals ----
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  lastFocusedEl = document.activeElement;
  modal.hidden = false;
  // Focus trap: keep Tab cycling inside the modal while it is open.
  const focusables = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  if (focusables.length) {
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    modalTrapHandler = (e) => {
      if (e.key !== 'Tab') return;
      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === modal) { e.preventDefault(); last.focus(); }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    modal.addEventListener('keydown', modalTrapHandler, true);
  }
  const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea, button:not(.wp-modal-close)');
  if (firstInput) setTimeout(() => firstInput.focus(), 20);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  if (modalTrapHandler) {
    modal.removeEventListener('keydown', modalTrapHandler, true);
    modalTrapHandler = null;
  }
  modal.hidden = true;
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
  if (id === 'wpConfirmModal' && typeof confirmResolve === 'function' && !confirmDone) {
    confirmDone = true;
    confirmResolve(false);
    confirmResolve = null;
  }
}

let confirmResolve = null;
let confirmDone = false;

function askConfirm(title, message, okLabel, onConfirm) {
  return new Promise((resolve) => {
    document.getElementById('wpConfirmTitle').textContent = title;
    document.getElementById('wpConfirmBody').textContent = message;
    const okBtn = document.getElementById('wpConfirmOkBtn');
    okBtn.textContent = okLabel || t('confirm_btn');
    confirmCallback = onConfirm;
    confirmResolve = resolve;
    confirmDone = false;
    openModal('wpConfirmModal');
  });
}

function askPrompt(title, message, opts = {}) {
  return new Promise((resolve) => {
    let modal = document.getElementById('wpPromptModal');
    if (!modal) {
      modal = el('div', {
        id: 'wpPromptModal',
        class: 'wp-modal',
        hidden: true,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'wpPromptTitle',
      },
        el('div', { class: 'wp-modal-backdrop', onclick: () => finish(null) }),
        el('form', { id: 'wpPromptForm', class: 'wp-modal-card wp-stack' },
          el('div', { class: 'wp-modal-head' },
            el('h2', { id: 'wpPromptTitle' }),
            el('button', { type: 'button', class: 'wp-modal-close', 'aria-label': 'Close modal', onclick: () => finish(null) }, svgIcon('x'))
          ),
          el('p', { id: 'wpPromptBody', class: 'wp-muted' }),
          el('input', { id: 'wpPromptInput', type: 'text', class: 'wp-input', autocomplete: 'off' }),
          el('div', { class: 'wp-row-end' },
            el('button', { type: 'button', id: 'wpPromptCancelBtn', class: 'wp-btn wp-btn-ghost', text: t('users_cancel') || 'Cancel', onclick: () => finish(null) }),
            el('button', { type: 'submit', id: 'wpPromptOkBtn', class: 'wp-btn wp-btn-primary', text: t('confirm_btn') || 'Submit' })
          )
        )
      );
      document.body.appendChild(modal);
    }

    const titleEl = document.getElementById('wpPromptTitle');
    const bodyEl = document.getElementById('wpPromptBody');
    const inputEl = document.getElementById('wpPromptInput');
    const okBtn = document.getElementById('wpPromptOkBtn');
    const formEl = document.getElementById('wpPromptForm');

    titleEl.textContent = title || 'Input Required';
    bodyEl.textContent = message || '';
    inputEl.type = opts.type || 'text';
    inputEl.value = opts.defaultValue != null ? String(opts.defaultValue) : '';
    inputEl.placeholder = opts.placeholder || '';
    inputEl.inputMode = opts.inputMode || 'text';
    if (opts.maxLength) inputEl.maxLength = Number(opts.maxLength);
    else inputEl.removeAttribute('maxlength');
    okBtn.textContent = opts.okLabel || t('confirm_btn') || 'Submit';

    let done = false;
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(null);
      }
    }
    function onSubmit(e) {
      e.preventDefault();
      finish(inputEl.value);
    }
    function finish(val) {
      if (done) return;
      done = true;
      formEl.removeEventListener('submit', onSubmit);
      modal.removeEventListener('keydown', onKey);
      closeModal('wpPromptModal');
      resolve(val);
    }

    formEl.addEventListener('submit', onSubmit);
    modal.addEventListener('keydown', onKey);
    openModal('wpPromptModal');
    setTimeout(() => { inputEl.focus(); inputEl.select(); }, 30);
  });
}

// ---- Mobile Drawer Helpers ----
function setMobileDrawer(open) {
  const sb = document.getElementById('wpSidebar');
  const bd = document.getElementById('wpSidebarBackdrop');
  const toggle = document.getElementById('wpSidebarToggle');
  sb?.classList.toggle('is-open', open);
  toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (bd) {
    if (open) {
      bd.hidden = false;
      requestAnimationFrame(() => bd.classList.add('is-visible'));
    } else {
      bd.classList.remove('is-visible');
      setTimeout(() => { bd.hidden = true; }, 200);
    }
  }
}
