/*! (c) 2026 Merkshire and its licensors. All rights reserved. https://epicfury.dev/ai-notice */
/* A task link, handed to the Merkshire Hub app on this Mac.
 * The id after the # is the only thing read. It must be exactly a task's id, and
 * nothing is sent, stored or logged: no fetch, no analytics, no other parameter. */
(function () {
  'use strict';
  var ID = /^#([a-z]{1,4}_[A-Za-z0-9_-]{1,60})$/;
  var at = function (id) { return document.getElementById(id); };
  /* the app is for Macs; an iPad calls itself one, but has a touch screen */
  var phone = /iPhone|iPad|iPod|Android|Mobile/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  function read() {
    var m = ID.exec(window.location.hash), open = at('open');
    at('good').hidden = !m;
    at('bad').hidden = !!m;
    open.hidden = at('get').hidden = phone;
    at('phone').hidden = !phone;
    if (!m || phone) { open.removeAttribute('href'); return; }
    open.href = 'merkshire-hub://task?id=' + m[1];
  }
  /* once by itself; the button is for a browser that asks first */
  function go() {
    var to = at('open').getAttribute('href');
    if (to) window.location.href = to;
  }
  window.addEventListener('hashchange', function () { read(); go(); });
  window.addEventListener('load', go);      // the page is whole before the app is asked for
  read();
})();
