// Achat de la licence : aucun module Stripe n'est chargé sur le site. Le clic sur
// « Acheter », case de consentement cochée, ouvre directement la page de paiement
// hébergée par Stripe (Payment Link, le même que celui de l'app) — la politique de
// confidentialité (section 7) décrit ce comportement. Toute modification doit y être
// répercutée.
(function () {
  var triggers = document.querySelectorAll('[data-stripe-buy]');
  for (var i = 0; i < triggers.length; i++) {
    triggers[i].addEventListener('click', function (e) {
      e.preventDefault();
      var btn = e.currentTarget;
      // Renoncement exprès au droit de rétractation (CGV art. 7) : sans la case cochée,
      // le paiement ne s'ouvre pas.
      var scope = btn.parentNode;
      var box = scope.querySelector('[data-buy-consent]');
      var err = scope.querySelector('[data-buy-consent-error]');
      if (box && !box.checked) {
        if (err) err.hidden = false;
        box.focus();
        return;
      }
      if (err) err.hidden = true;
      window.location.href = btn.getAttribute('data-buy-url');
    });
  }
})();
