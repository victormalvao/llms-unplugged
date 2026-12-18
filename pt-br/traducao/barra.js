// Reutiliza os links e a indicação da página atual do Sidebar original.
const sidebar = document.querySelector('.at-sidebar');
if (sidebar) {
  const nav = sidebar.querySelector('nav');
  const wide = matchMedia('(width > 1200px)');
  const toggle = document.createElement('button');
  toggle.className = 'alternar-atividades';
  toggle.type = 'button';
  nav.id = 'lista-atividades';
  toggle.setAttribute('aria-controls', nav.id);
  toggle.innerHTML = '<span>Atividades</span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>';
  function setOpen(open) {
    nav.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Recolher atividades' : 'Mostrar atividades');
    toggle.title = toggle.getAttribute('aria-label');
  }
  toggle.onclick = () => setOpen(nav.hidden);
  sidebar.prepend(toggle);
  setOpen(wide.matches);
  wide.addEventListener('change', e => setOpen(e.matches));
}
