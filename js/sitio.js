{
  document.documentElement.classList.add('js');
  const boton = document.querySelector('.abrir');
  const menu = document.getElementById('menu');

  const mostrar = (abierto) => {
    menu.classList.toggle('abierto', abierto);
    boton.setAttribute('aria-expanded', String(abierto));
    boton.textContent = abierto ? 'Cerrar' : 'Menú';
  };
  boton.addEventListener('click', () => mostrar(!menu.classList.contains('abierto')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) mostrar(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('abierto')) { mostrar(false); boton.focus(); }
  });

  const copiar = document.getElementById('copiar');
  const aviso = document.getElementById('aviso');
  copiar.hidden = false;
  copiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(document.getElementById('correo').textContent.trim());
      aviso.textContent = 'Correo copiado.';
    } catch {
      aviso.textContent = 'No se pudo copiar. Selecciona el correo y cópialo a mano.';
    }
  });
}
