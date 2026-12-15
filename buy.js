// Achat de la licence : le module Stripe (js.stripe.com) n'est chargé qu'au clic sur
// « Acheter », jamais à l'affichage de la page — la politique de confidentialité
// (section 7) décrit ce comportement. Toute modification doit y être répercutée.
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
      if (box) box.disabled = true;
      var el = document.createElement('stripe-buy-button');
      el.setAttribute('buy-button-id', btn.getAttribute('data-buy-button-id'));
      el.setAttribute('publishable-key', btn.getAttribute('data-publishable-key'));
      btn.parentNode.replaceChild(el, btn);
      if (!document.querySelector('script[data-stripe-buy-js]')) {
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://js.stripe.com/v3/buy-button.js';
        s.setAttribute('data-stripe-buy-js', '');
        document.head.appendChild(s);
      }
    });
  }
})();
