// Opens the answer named in the address, also under the names it had before the page was shortened.
const renamed = {
  "faq-pairing": "faq-accessory", "faq-end-sharing": "faq-stop", "faq-free-sessions": "faq-tapping",
  "faq-service-deleted": "faq-connect", "faq-delete": "faq-retention",
};
function open() {
  const name = location.hash.slice(1);
  const answer = document.getElementById(renamed[name] ?? name);
  if (!answer?.matches("details")) return;
  answer.open = true;
  answer.scrollIntoView();
}
open();
addEventListener("hashchange", open);
