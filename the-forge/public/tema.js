// Modo claro u oscuro. Se carga en <head>, antes de pintar, para que la página no parpadee al abrirla.
// localStorage.tema guarda lo elegido («claro» u «oscuro»); si no hay nada, manda el sistema.
(() => {
  const sistema = matchMedia('(prefers-color-scheme: light)');

  window.aplicaTema = () => {
    const elegido = localStorage.getItem('tema');
    const tema = elegido === 'claro' || elegido === 'oscuro' ? elegido : sistema.matches ? 'claro' : 'oscuro';
    document.documentElement.dataset.tema = tema;
    document.querySelector('meta[name="theme-color"]').content = tema === 'claro' ? '#faf4ea' : '#1c1611';
  };

  window.aplicaTema();
  sistema.addEventListener('change', window.aplicaTema);
  // Al cambiarlo en otra pestaña
  window.addEventListener('storage', window.aplicaTema);
})();
