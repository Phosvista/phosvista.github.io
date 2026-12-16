/* The screenshot opens in a pop-up over the page instead of as a bare image file. Without script, or without
   <dialog> support, the link still opens the picture. Closes on Escape, the Close button, or a click anywhere. */
(function () {
  var link = document.querySelector('.shot a'), box = document.getElementById('shot-view');
  if (!link || !box || typeof box.showModal !== 'function') return;
  var img = box.querySelector('img');
  link.addEventListener('click', function (e) {
    e.preventDefault();
    if (!img.getAttribute('src')) img.setAttribute('src', link.getAttribute('href'));
    box.showModal();
  });
  box.addEventListener('click', function () { box.close(); });
  box.addEventListener('close', function () { link.focus(); });
})();
