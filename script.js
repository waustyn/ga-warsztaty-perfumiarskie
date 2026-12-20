/*
 * Warsztaty perfumiarskie - zachowanie strony.
 * Formularz jest demonstracją: nie wysyła żadnych danych na serwer.
 * Sygnały trafiają tylko do lokalnej tablicy window.dataLayer (wejście dla GTM).
 */
(function () {
  'use strict';

  window.dataLayer = window.dataLayer || [];

  function pushSignal(payload) {
    window.dataLayer.push(payload);
  }

  /* ---------- CTA: cta_click ---------- */
  // Jeden sygnał na każde rzeczywiste kliknięcie przycisku "Zarezerwuj miejsce".
  document.addEventListener('click', function (event) {
    var cta = event.target.closest('[data-cta-location]');
    if (!cta) { return; }
    pushSignal({
      event: 'cta_click',
      cta_location: cta.getAttribute('data-cta-location')
    });
    // Po przewinięciu przenosimy fokus na nagłówek formularza (dla klawiatury i czytników).
    var heading = document.getElementById('rezerwacja-tytul');
    if (heading) { heading.focus({ preventScroll: true }); }
  });

  /* ---------- Formularz ---------- */
  var form = document.getElementById('lead-form');
  var submitBtn = document.getElementById('submit-btn');
  var statusBox = document.getElementById('form-status');
  var FORM_ID = 'lead-form';

  var formStarted = false;   // form_start najwyżej raz na wyświetlenie strony
  var leadSent = false;      // lead_success najwyżej raz na wyświetlenie strony

  var radios = Array.prototype.slice.call(form.querySelectorAll('input[name="termin"]'));
  var calSet = form.querySelector('.cal');
  var dateInfo = document.getElementById('termin-wybor');
  var endInfo = document.getElementById('termin-koniec');
  var peopleSel = document.getElementById('osoby');
  var PRICE = 350;

  function peopleLabel(n) {
    if (n === 1) { return '1 osoba'; }
    if (n >= 2 && n <= 4) { return n + ' osoby'; }
    return n + ' osób';
  }
  function updateTotal() {
    var n = parseInt(peopleSel.value, 10) || 1;
    Array.prototype.forEach.call(document.querySelectorAll('.js-total'), function (el) {
      el.textContent = (n * PRICE) + ' zł';
    });
    document.getElementById('osoby-opis').textContent = '(' + peopleLabel(n) + ')';
  }
  peopleSel.addEventListener('change', updateTotal);
  var dialog = document.getElementById('potwierdzenie');

  var fields = {
    termin: { el: radios[0], err: document.getElementById('termin-blad') },
    imie:   { el: document.getElementById('imie'),   err: document.getElementById('imie-blad') },
    email:  { el: document.getElementById('email'),  err: document.getElementById('email-blad') }
  };

  function selectedRadio() {
    return form.querySelector('input[name="termin"]:checked');
  }
  function dateLabel(radio) {
    return radio.parentNode.querySelector('.sr').textContent;
  }

  // form_start: pierwsza zmiana wartości dowolnego pola.
  function onFirstChange() {
    if (formStarted || leadSent) { return; }
    formStarted = true;
    pushSignal({ event: 'form_start', form_id: FORM_ID });
  }
  form.addEventListener('input', onFirstChange);
  form.addEventListener('change', onFirstChange);

  // Wybrany termin pokazujemy w podsumowaniu.
  radios.forEach(function (r) {
    r.addEventListener('change', function () {
      dateInfo.textContent = 'Termin: ' + dateLabel(r);
      endInfo.textContent = 'Szacowane zakończenie: ' + r.getAttribute('data-end');
      endInfo.hidden = false;
    });
  });

  /* ----- Walidacja (tu NIE wysyłamy sygnału sukcesu) ----- */
  function validate() {
    var errors = [];

    if (!selectedRadio()) {
      errors.push({ key: 'termin', msg: 'Wybierz termin warsztatu w kalendarzu.' });
    }

    var name = fields.imie.el.value.trim();
    if (name.length < 2) {
      errors.push({ key: 'imie', msg: 'Wpisz imię (minimum 2 znaki).' });
    }

    var email = fields.email.el.value.trim();
    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    if (!emailOk) {
      errors.push({ key: 'email', msg: 'Wpisz poprawny adres e-mail.' });
    }

    return errors;
  }

  function clearErrors() {
    Object.keys(fields).forEach(function (key) {
      fields[key].err.hidden = true;
      fields[key].err.textContent = '';
    });
    fields.imie.el.removeAttribute('aria-invalid');
    fields.email.el.removeAttribute('aria-invalid');
    calSet.classList.remove('is-invalid');
    radios.forEach(function (r) { r.removeAttribute('aria-invalid'); });
    statusBox.hidden = true;
    statusBox.textContent = '';
  }

  function showErrors(errors) {
    errors.forEach(function (item) {
      var f = fields[item.key];
      if (item.key === 'termin') {
        calSet.classList.add('is-invalid');
        radios.forEach(function (r) { r.setAttribute('aria-invalid', 'true'); });
      } else {
        f.el.setAttribute('aria-invalid', 'true');
      }
      f.err.textContent = item.msg;
      f.err.hidden = false;
    });
    statusBox.textContent = 'Formularz zawiera błędy. Popraw zaznaczone pola i spróbuj ponownie.';
    statusBox.hidden = false;
    fields[errors[0].key].el.focus();
  }

  /* ----- Sukces: potwierdzenie w oknie ----- */
  function showSuccess() {
    var chosen = selectedRadio();
    document.getElementById('potwierdzenie-termin').textContent = dateLabel(chosen);
    document.getElementById('potwierdzenie-koniec').textContent = chosen.getAttribute('data-end');
    document.getElementById('potwierdzenie-osoby').textContent = peopleLabel(parseInt(peopleSel.value, 10));

    // Blokada: przycisk i pola nie pozwalają na drugi sukces.
    submitBtn.disabled = true;
    submitBtn.textContent = 'Zapisano';
    Array.prototype.forEach.call(form.elements, function (el) { el.disabled = true; });

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  // Po zamknięciu okna fokus wraca do podsumowania z terminem.
  dialog.addEventListener('close', function () {
    dateInfo.setAttribute('tabindex', '-1');
    dateInfo.focus();
  });
  // Kliknięcie w tło zamyka okno.
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) { dialog.close(); }
  });

  form.addEventListener('submit', function (event) {
    // Brak żądania do serwera i brak dopisywania pól do adresu URL.
    event.preventDefault();
    if (leadSent) { return; }

    clearErrors();
    var errors = validate();
    if (errors.length) {
      showErrors(errors);
      return;
    }

    // Walidacja przeszła: dopiero tutaj potwierdzamy sukces i wysyłamy sygnał.
    leadSent = true;
    showSuccess();
    pushSignal({ event: 'lead_success', form_id: FORM_ID });
  });

  /* ---------- Stały pasek na telefonie ---------- */
  // Pokazuje się po minięciu formularza (sekcje 3-6); CSS ukrywa go na komputerze.
  var pasek = document.getElementById('pasek');
  var pasekLink = document.getElementById('cta-pasek');
  var ticking = false;

  function updatePasek() {
    ticking = false;
    var rect = form.getBoundingClientRect();
    var pastForm = rect.bottom < 0;
    pasek.classList.toggle('is-visible', pastForm);
    pasekLink.setAttribute('tabindex', pastForm ? '0' : '-1');
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updatePasek);
    }
  }, { passive: true });
  window.addEventListener('resize', updatePasek);
  updatePasek();

  /* ---------- Zgody (Cookiebot) ---------- */
  // Przycisk "Ustawienia prywatności" ponownie otwiera baner Cookiebot.
  var privacyBtn = document.getElementById('ustawienia-prywatnosci');
  privacyBtn.addEventListener('click', function () {
    if (window.Cookiebot && typeof window.Cookiebot.renew === 'function') {
      window.Cookiebot.renew();
    }
  });

  // Po cofnięciu wcześniej udzielonej kategorii przeładowujemy stronę, żeby
  // załadowane wcześniej biblioteki przestały działać. Pierwsze zdarzenie po
  // wczytaniu strony tylko zapisuje stan, więc nie powstaje pętla odświeżania.
  var CATEGORIES = ['preferences', 'statistics', 'marketing'];
  var lastConsent = null;

  function readConsent() {
    var c = (window.Cookiebot && window.Cookiebot.consent) || {};
    var state = {};
    CATEGORIES.forEach(function (k) { state[k] = c[k] === true; });
    return state;
  }

  window.addEventListener('CookiebotOnConsentReady', function () {
    var current = readConsent();
    if (lastConsent) {
      var revoked = CATEGORIES.some(function (k) {
        return lastConsent[k] && !current[k];
      });
      if (revoked) {
        window.location.reload();
        return;
      }
    }
    lastConsent = current;
  });
})();
