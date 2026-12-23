// WhatsApp chat button. Put the number here (country code, no + or spaces), e.g. '919876543210'.
var HALO_WHATSAPP = '919789560910';
(function () {
  var b = document.getElementById('waBtn');
  if (!b || !HALO_WHATSAPP) return;
  b.href = 'https://wa.me/' + HALO_WHATSAPP + '?text=' + encodeURIComponent('Hi Halo Sync, I have a question: ');
  b.hidden = false;
})();
