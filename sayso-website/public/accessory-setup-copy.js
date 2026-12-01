export async function copyAccessoryLink(event) {
  const button = event.currentTarget;
  const status = button.parentElement.querySelector('[role="status"]');
  const url = button.parentElement.querySelector(".install-prompt").textContent;
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = button.dataset.copied;
  } catch {
    status.textContent = button.dataset.copyFailed;
  }
}

if (typeof document !== "undefined") {
  for (const button of document.querySelectorAll(".start-document [data-copy-accessory-link]")) {
    button.hidden = false;
    button.addEventListener("click", copyAccessoryLink);
  }
}
