const CLAVE = 'pendientes';
const $ = (id) => document.getElementById(id);

let tareas = cargar();

function cargar() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || []; }
  catch { return []; }
}

function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(tareas));
  pintar();
}

// Días entre hoy y la fecha, usando hora local
function diasRestantes(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((new Date(a, m - 1, d) - hoy) / 86400000);
}

function textoPlazo(dias) {
  if (dias < 0) return 'Vencida';
  if (dias === 0) return 'Es hoy';
  if (dias === 1) return 'Es mañana';
  return `Faltan ${dias} días`;
}

function pintar() {
  const lista = $('lista');
  lista.replaceChildren();
  const ordenadas = [...tareas].sort((x, y) => x.hecha - y.hecha || x.fecha.localeCompare(y.fecha));

  for (const t of ordenadas) {
    const dias = diasRestantes(t.fecha);
    const li = document.createElement('li');
    li.className = t.hecha ? 'hecha' : dias <= 2 ? 'vencida' : dias <= 5 ? 'pronto' : '';

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = t.hecha;
    check.setAttribute('aria-label', 'Marcar como hecha');
    check.onchange = () => { t.hecha = check.checked; guardar(); };

    const info = document.createElement('div');
    info.className = 'info';
    const titulo = document.createElement('strong');
    titulo.textContent = t.titulo;
    const detalle = document.createElement('small');
    detalle.textContent = `${t.materia} · ${t.fecha.split('-').reverse().join('/')} · ${t.hecha ? 'Hecha' : textoPlazo(dias)}`;
    info.append(titulo, detalle);

    const borrar = document.createElement('button');
    borrar.className = 'borrar';
    borrar.textContent = 'Borrar';
    borrar.onclick = () => {
      if (!confirm('¿Borrar esta tarea?')) return;
      tareas = tareas.filter((x) => x.id !== t.id);
      guardar();
    };

    li.append(check, info, borrar);
    lista.append(li);
  }
  $('vacio').hidden = tareas.length > 0;
}

$('formulario').addEventListener('submit', (e) => {
  e.preventDefault();
  const materia = $('materia').value.trim();
  const titulo = $('titulo').value.trim();
  if (!materia || !titulo) return;
  tareas.push({ id: Date.now(), materia, titulo, fecha: $('fecha').value, hecha: false });
  e.target.reset();
  guardar();
});

// Aviso de conexión
function revisarConexion() { $('sinConexion').hidden = navigator.onLine; }
addEventListener('online', revisarConexion);
addEventListener('offline', revisarConexion);

// Botón de instalación
let promptInstalar = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  promptInstalar = e;
  $('btnInstalar').hidden = false;
});
$('btnInstalar').onclick = async () => {
  if (!promptInstalar) return;
  promptInstalar.prompt();
  await promptInstalar.userChoice;
  promptInstalar = null;
  $('btnInstalar').hidden = true;
};
addEventListener('appinstalled', () => { $('btnInstalar').hidden = true; });

// Notificaciones locales: avisan al abrir la app
async function avisar() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const urgentes = tareas.filter((t) => !t.hecha && [0, 1].includes(diasRestantes(t.fecha)));
  if (!urgentes.length) return;
  const registro = await navigator.serviceWorker.ready;
  registro.showNotification('Entregas para hoy o mañana', {
    body: urgentes.map((t) => `${t.materia}: ${t.titulo}`).join('\n'),
    icon: 'icons/icon-192.png',
    tag: 'entregas'
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(avisar).catch(console.error);
  if ('Notification' in window && Notification.permission === 'default') {
    $('btnAvisos').hidden = false;
    $('btnAvisos').onclick = async () => {
      await Notification.requestPermission();
      $('btnAvisos').hidden = true;
      avisar();
    };
  }
}

revisarConexion();
pintar();
