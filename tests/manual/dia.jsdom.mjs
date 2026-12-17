import { JSDOM } from 'jsdom';
import fs from 'node:fs';
const dist = process.argv[2];
const js = fs.readFileSync(fs.readdirSync(dist + '/assets').filter(f => f.endsWith('.js')).map(f => dist + '/assets/' + f)[0], 'utf8');
const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom; const { document } = window;
const errors = []; window.addEventListener('error', e => errors.push(e.message));
window.console.error = (...a) => errors.push(a.join(' '));
window.eval(js);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tick = () => sleep(30);
let n = 0, bad = 0; const ok = (cond, msg) => { n++; if (!cond) { bad++; console.log('FAIL', msg); process.exitCode = 1; } else console.log('ok', msg); };
const btn = (t, root = document) => [...root.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(t));
async function click(t, root) { const b = typeof t === 'string' ? btn(t, root) : t; if (!b) throw new Error('No button ' + t + ' | ' + [...(root ?? document).querySelectorAll('button')].map(b => b.textContent.trim()).join(' / ')); b.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); await tick(); }
async function type(el, value) { const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value); el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); await tick(); }
const byLabel = l => document.querySelector(`[aria-label="${l}"]`);
const text = () => document.body.textContent;
const li = (name, sel = 'li') => [...document.querySelectorAll(sel)].find(t => t.textContent.includes(name));
const checks = () => [...document.querySelectorAll('.cp-checks .checks li')].map(l => l.classList.contains('ok'));
const store = () => JSON.parse(window.localStorage.getItem('cardiotrack:consultorio:dia:v2'));
const dialog = () => document.querySelector('.dlg');
async function login(user, mode) { if (btn('Salir')) await click('Salir'); await type(document.querySelector('.login input'), user); await click(mode, document.querySelector('.modes')); }
async function home() { await click('CardioTrack'); }

await tick();
ok(document.querySelector('.login') && text().includes('Mismo usuario para CardioTrack y CardioAgenda'), 'ingreso como en la propuesta');
ok(document.getElementById('cp-fonts'), 'carga la letra de la propuesta');
const modes = [...document.querySelectorAll('.modes .mode')];
ok(modes.length === 4 && !modes[0].disabled && !modes[1].disabled && modes[2].disabled && modes[3].disabled, 'Quiroga: consultorio y ecografista habilitados');
ok(checks().length === 9 && checks().every(x => !x), 'recorrido 0/9');

// ---- Secretaría
await login('lacosta', 'Secretaría');
ok(text().includes('Llegadas (la agenda completa está en CardioAgenda)') && text().includes('Turnos que pidieron los médicos'), 'inicio de secretaría');
ok(li('Benítez, Hugo', '.day li').textContent.includes('Revisar'), 'falta autorización marcada para revisar');
ok(!btn('Plantillas'), 'secretaría sin plantillas');
await click('Llegó', li('Ibáñez, Carlos', '.day li'));
ok(checks()[0], 'c1 llegada de Ibáñez');
ok(li('Ferreyra', '.pend li')?.textContent.includes('No realizado'), 'laboratorio de Ferreyra vencido a los 60 días');
await type(byLabel('Buscar paciente por apellido, nombre o DNI'), '99412876');
await click('Datos', document.querySelector('.res'));
ok(text().includes('Turno hoy') && !text().includes('Medicación habitual') && !text().includes('Apixabán'), 'secretaría no ve historia clínica');

// ---- Técnica
await login('prios', 'Técnica');
ok(text().includes('Estudios de hoy') && text().includes('Mis informes sin firmar'), 'inicio de técnica');
await click('Registrar colocación', li('Vera', '.day li')); await click('Guardar', li('Vera', '.day li'));
ok(checks()[1], 'c2 colocación del MAPA de Vera');

// ---- Sosa ecografista
await login('msosa', 'Ecografista');
ok(text().includes('hay uno previo del') && text().includes('requiere ayuno'), 'eco: previo para comparar y aviso de ayuno');
await click('Ibáñez, Carlos');
ok(text().includes('Práctica 1 · Eco Doppler cardíaco') && text().includes('Práctica 2'), 'dos prácticas en pestañas');
await click('Empezar informe');
const fevi = byLabel('FEVI'); ok(fevi, 'tabla de medidas'); await type(fevi, '57');
ok(document.querySelector('.mtab').textContent.includes('60 %'), 'previo con el mismo método (Simpson 60)');
await type(byLabel('Método de la FEVI'), 'Teichholz');
ok(document.querySelector('.mtab').textContent.includes('55 %'), 'al cambiar método muestra el previo Teichholz 55');
await type(byLabel('Método de la FEVI'), 'Simpson');
let ta = document.querySelector('textarea.doc'); await type(ta, ta.value.replaceAll('***', 'normal'));
await click('Firmar');
ok(document.querySelector('.ctoast.err')?.textContent.includes('vista previa'), 'no firma sin vista previa');
await click('Vista previa');
ok(dialog()?.querySelector('.pdf .stamp'), 'vista previa con sello de borrador');
await click('×', dialog());
await click('Firmar');
ok(checks()[2], 'c3 eco firmado desde la visita con vista previa');
await click('Práctica 2');
await click('Empezar informe');
await click('Terminar estudio');
ok(dialog()?.textContent.includes('sin firmar'), 'avisa que vasos de cuello queda sin firmar');
await click('Terminar igual', dialog());
ok(checks()[3], 'c4 vasos de cuello sin firmar y atención terminada');

// ---- Quiroga consultorio
await login('aquiroga', 'Consultorio');
ok(text().includes('Mis turnos (de CardioAgenda)') && text().includes('Bandeja de informes'), 'inicio de consultorio');
const cnt = document.querySelector('.cnt').textContent;
ok(/1 crítico sin leer/.test(cnt) && /2 borradores/.test(cnt) && /3 para firmar/.test(cnt) && /1 estudio sin resultado/.test(cnt), 'bandeja 1/2/3/1: ' + cnt);
ok(li('Ferreyra', '.day li').textContent.includes('ficha preparada'), 'Ferreyra con ficha preparada');
await click('Molina, Estela');
await click('Firmar');
ok(document.querySelector('.ctoast.err')?.textContent.includes('crítico'), 'no firma sin leer el crítico');
await click('Confirmar lectura'); await click('Firmar');
await home();
for (const p of ['Castro', 'Rivas']) { await click(btn('2 informes de técnica') ?? btn('1 informe de técnica')); await click(p, document.querySelector('.pend ul')); await click('Firmar'); await home(); }
ok(checks()[4], 'c5 crítico leído y 3 informes de técnica firmados');
await home();
await click('Ferreyra, Marta Inés', document.querySelector('.day'));
ok(document.querySelector('.banner .alert') && text().includes('Preparado para hoy') && text().includes('Factores de riesgo') && text().includes('Apixabán'), 'ficha con resumen fijo a la izquierda');
ok(document.querySelector('.tl .k.e') && document.querySelector('.tl .k.c'), 'historia con consultas y estudios');
await click(document.querySelector('.tl .dots'));
const menu = document.querySelector('.ctx')?.textContent ?? '';
ok(menu.includes('Abrir informe en PDF') || menu.includes('Ver evolución completa'), 'menú ⋯ de la historia');
ok(!menu.includes('IA'), 'sin Copiar para IA');
await click('+ Nueva evolución');
await click('Traer antecedentes y medicación');
ok(document.querySelector('.rev') && document.querySelector('textarea.doc').value.includes('[revisar]'), 'trae antecedentes marcados para revisar');
await click('Firmar y cerrar');
ok(document.querySelector('.ctoast.err')?.textContent.includes('revis'), 'no firma con [revisar]');
await click('Ya lo revisé');
ta = document.querySelector('textarea.doc');
await type(ta, ta.value.replace('CONCLUSIÓN\n***', 'CONCLUSIÓN\nControl en 3 meses con laboratorio.'));
await click('Firmar y cerrar');
if (dialog()) await click('Firmar igual', dialog());
ok(checks()[5], 'c6 evolución de Ferreyra firmada con control');

// ---- Secretaría da turno
await login('lacosta', 'Secretaría');
const ctlRow = li('Lo escribió la Dra. Quiroga', '.pend li');
ok(ctlRow, 'el control llega a secretaría');
await click('Dar turno', ctlRow); await click('Guardar turno', li('Lo escribió', '.pend li'));
ok(checks()[6], 'c7 turno dado al control'); if (!checks()[6]) console.log(JSON.stringify(store().orders.filter(o => o.patientId === 'p-ferreyra')), document.querySelector('.ctoast')?.textContent);

// ---- Sosa Dirección
await login('msosa', 'Consultorio');
await click('Plantillas');
ta = document.getElementById('tpl'); await type(ta, ta.value + '\nNueva línea v4.');
await click('Publicar v4');
ok(checks()[7], 'c8 plantilla v4 y el eco firmado conserva la v3');

// ---- Secretaría entrega
await login('lacosta', 'Secretaría');
const deliv = li('Ibáñez, Carlos', '.wide li');
ok(deliv && !li('Vasos de cuello', '.wide li'), 'para entregar solo lo firmado');
await click('Ver PDF', deliv); ok(dialog()?.textContent.includes('Firmado por'), 'PDF firmado'); await click('×', dialog());
await click('Entregar', li('Ibáñez, Carlos', '.wide li'));
ok(checks()[8], 'c9 eco entregado');

// ---- tema
const before = document.documentElement.dataset.theme;
await click('Tema'); await click('Tema');
ok(document.documentElement.dataset.theme === 'dark' && before === undefined, 'modo oscuro');

ok(errors.length === 0, 'sin errores en consola' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
console.log(`\n${n - bad}/${n} ok · recorrido ${checks().filter(Boolean).length}/9`);
