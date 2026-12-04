export function jumpToExecutiveSection(id) {
  if (!id || typeof document === "undefined") return false;
  const target = document.getElementById(id);
  if (!target) return false;
  window.dispatchEvent(new CustomEvent("voterspheres:reveal-section", { detail: { id } }));
  window.requestAnimationFrame(() => {
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: "auto", block: "start" });
  });
  return true;
}
