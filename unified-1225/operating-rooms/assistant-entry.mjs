// Reuse the authenticated operating assistant. Do not install legacy DEV commands.
export function bindAssistantCreateEntries(host, openAssistant) {
  for (const button of host.querySelectorAll('[data-bw-create="assistant"]')) {
    button.addEventListener('click', () => openAssistant());
  }
}
