export function createDoctorAnimation(container, mode) {
  container.dataset.mode = mode;
  const art = document.querySelector('#doctor-art').content.cloneNode(true);
  container.replaceChildren(art);
  return {
    setSpeaking(speaking) {
      container.toggleAttribute('data-speaking', speaking);
    },
    dispose() {
      container.removeAttribute('data-speaking');
      container.replaceChildren();
    },
  };
}
