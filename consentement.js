(function () {
  'use strict';

  const VERSION = '2026-12-07';
  const STORAGE_KEY = 'codex-prime-consentement';
  const empty = () => ({ image: false, catalogue: false });
  let choices = empty();
  let saved = false;
  let panel;
  let previousFocus;

  try {
    const record = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const now = Date.now();
    if (record && record.version === VERSION &&
        Number.isFinite(Date.parse(record.date)) &&
        Number.isFinite(Date.parse(record.expiresAt)) &&
        Date.parse(record.date) <= now && now < Date.parse(record.expiresAt) &&
        typeof record.choices?.image === 'boolean' &&
        typeof record.choices?.catalogue === 'boolean') {
      choices = { image: record.choices.image, catalogue: record.choices.catalogue };
      saved = true;
    }
  } catch (_) {
    // Storage can be unavailable; the panel still works for this page.
  }

  function has(usage) { return saved && choices[usage] === true; }
  function notify() {
    document.dispatchEvent(new CustomEvent('consentement:change', { detail: { ...choices } }));
    document.querySelectorAll('[data-consent-image]').forEach((figure) => {
      const image = figure.querySelector('img[data-src]');
      const button = figure.querySelector('[data-show-image]');
      if (!image || !button) return;
      if (has('image')) {
        if (!image.src) image.src = image.dataset.src;
        image.hidden = false;
        button.hidden = true;
      } else {
        image.removeAttribute('src');
        image.hidden = true;
        button.hidden = false;
      }
    });
  }

  function closePanel() {
    panel.hidden = true;
    document.body.classList.remove('consentement-ouvert');
    if (previousFocus?.isConnected) previousFocus.focus();
    previousFocus = null;
  }

  function save(next) {
    choices = { image: next.image === true, catalogue: next.catalogue === true };
    saved = true;
    const date = new Date();
    const expires = new Date(date);
    const day = expires.getUTCDate();
    expires.setUTCDate(1);
    expires.setUTCMonth(expires.getUTCMonth() + 6);
    const lastDay = new Date(Date.UTC(expires.getUTCFullYear(), expires.getUTCMonth() + 1, 0)).getUTCDate();
    expires.setUTCDate(Math.min(day, lastDay));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: VERSION, date: date.toISOString(), expiresAt: expires.toISOString(), choices
      }));
    } catch (_) {
      // The choice remains active until this page is closed.
    }
    closePanel();
    notify();
  }

  function showScreen(customize) {
    panel.querySelector('[data-consent-first]').hidden = customize;
    panel.querySelector('[data-consent-customize]').hidden = !customize;
    if (customize) {
      panel.querySelector('[name="image"]').checked = has('image');
      panel.querySelector('[name="catalogue"]').checked = has('catalogue');
    }
    panel.querySelector(customize ? '[name="image"]' : '[data-consent-reject]').focus();
  }

  function openPanel(trigger) {
    previousFocus = trigger || null;
    panel.hidden = false;
    document.body.classList.add('consentement-ouvert');
    showScreen(false);
  }

  window.consentement = { has, open: openPanel };

  document.addEventListener('DOMContentLoaded', () => {
    panel = document.createElement('div');
    panel.className = 'consentement-overlay';
    panel.hidden = true;
    panel.innerHTML = `
      <section class="consentement-dialog" role="dialog" aria-modal="true" aria-labelledby="consentement-title" aria-describedby="consentement-description">
        <h2 id="consentement-title">Paramétrer vos choix</h2>
        <p id="consentement-description">Ce site propose une image externe et des fonctions interactives. Vous pouvez choisir de les activer.</p>
        <p><a href="donnees-personnelles.html">Cookies / Données personnelles</a></p>
        <div data-consent-first>
          <div class="consentement-actions">
            <button type="button" data-consent-reject>Tout refuser</button>
            <button type="button" data-consent-personalize>Personnaliser</button>
            <button type="button" data-consent-accept>Tout accepter</button>
          </div>
        </div>
        <form data-consent-customize hidden>
          <label class="consentement-option"><span>Image externe du catalogue <small>formations.mehdiguiraud.com</small></span><input type="checkbox" name="image" role="switch"></label>
          <label class="consentement-option"><span>Fonctions interactives du catalogue <small>API Cloudflare Worker et Cloudflare Turnstile</small></span><input type="checkbox" name="catalogue" role="switch"></label>
          <button type="submit" class="consentement-save">Enregistrer mes choix</button>
        </form>
      </section>`;
    document.body.append(panel);
    panel.querySelector('[data-consent-reject]').addEventListener('click', () => save(empty()));
    panel.querySelector('[data-consent-accept]').addEventListener('click', () => save({ image: true, catalogue: true }));
    panel.querySelector('[data-consent-personalize]').addEventListener('click', () => showScreen(true));
    panel.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      save({ image: event.currentTarget.elements.image.checked, catalogue: event.currentTarget.elements.catalogue.checked });
    });
    document.querySelectorAll('[data-open-consent]').forEach((link) => link.addEventListener('click', (event) => {
      event.preventDefault();
      openPanel(link);
    }));
    document.querySelectorAll('[data-show-image]').forEach((button) => button.addEventListener('click', () => openPanel(button)));
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        save(empty());
      }
      if (event.key !== 'Tab') return;
      const focusable = [...panel.querySelectorAll('a, button, input')].filter((item) => item.getClientRects().length);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    notify();
    if (!saved) openPanel();
  });
})();
