/* Template 03 — Digital Marketplace Pro — Interactive Helper */
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.faq-question').forEach(function (btn) {
      if (btn.dataset.lpBound) return;
      btn.dataset.lpBound = '1';
      btn.addEventListener('click', function () {
        var item = btn.closest('.faq-item');
        if (!item) return;
        var isOpen = item.classList.toggle('open');
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    });
    document.querySelectorAll('.ngw-faq-trigger').forEach(function (btn) {
      if (btn.dataset.lpBound) return;
      btn.dataset.lpBound = '1';
      btn.addEventListener('click', function () {
        var card = btn.closest('.ngw-faq-card');
        if (card) card.classList.toggle('open');
      });
    });
    document.querySelectorAll('.ngw-faq-q').forEach(function (el) {
      if (el.dataset.lpBound) return;
      el.dataset.lpBound = '1';
      el.addEventListener('click', function () {
        var item = el.closest('.ngw-faq-item');
        if (item) item.classList.toggle('active');
      });
    });
  });
})();
