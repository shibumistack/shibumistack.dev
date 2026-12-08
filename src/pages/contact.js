// Shibumi Forms redirects back to ?sent=1 after a successful post. Static HTML
// cannot branch on a query string, hence one line of script.
if (new URLSearchParams(location.search).has("sent")) {
  document.querySelector(".contact-form")?.remove();
  document.querySelector(".contact-sent")?.removeAttribute("hidden");
}
