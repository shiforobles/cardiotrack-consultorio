import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import * as D from './data.ts';
import type { Account, Mode, Store, Report, Practice, Patient, TimelineItem, Note, Visit } from './data.ts';
import { pdfDataUrl } from './pdf.ts';
import './consultorio.css';

// Misma letra que la propuesta. Si no carga (sin red), queda la del sistema.
if (typeof document !== 'undefined' && !document.getElementById('cp-fonts')) {
  const l = document.createElement('link'); l.id = 'cp-fonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700&family=Inter:wght@400;500;600&display=swap';
  document.head.appendChild(l);
}

const SESSION_KEY = 'cardiotrack:consultorio:sesion:v2';
const THEME_KEY = 'cardiotrack:consultorio:tema';
type View = { name: 'home' } | { name: 'chart'; patientId: string } | { name: 'note'; patientId: string } | { name: 'report'; id: string; back: View } | { name: 'study'; visitId: string } | { name: 'templates' } | { name: 'audit' };
type Session = { userId: string; mode: Mode };
type Toast = { text: string; undo?: () => void; error?: boolean };
type Dialog = { title: string; body: ReactNode; foot?: ReactNode };
type Theme = 'auto' | 'light' | 'dark';
const THEME_LABEL: Record<Theme, string> = { auto: 'Automático', light: 'Claro', dark: 'Oscuro' };

function load(): { store: Store; broken: boolean } { try { return { store: D.parseStore(localStorage.getItem(D.STORE_KEY)), broken: false }; } catch { return { store: D.seed(), broken: true }; } }
function readSession(): Session | null { try { const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null; return s && D.account(s.userId)?.modes.includes(s.mode) ? s : null; } catch { return null; } }
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hm = (t?: string) => (t ?? '').replace(/^0/, '');
const timeOf = (iso?: string) => iso && iso.length > 10 ? (iso.includes('Z') ? new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : iso.slice(11, 16)) : '';
const fem = (p: Practice) => p === 'ergometria' || p === 'consulta';

type Ctx = {
  store: Store; user: Account; mode: Mode;
  act: (fn: (s: Store, u: Account) => Store, message?: string | (() => string), undoable?: boolean) => boolean;
  go: (v: View) => void; openPatient: (id: string) => void;
  dialog: (d: Dialog | null) => void; toast: (text: string, error?: boolean) => void;
  confirm: (title: string, body: ReactNode, ok: string, onOk: () => void) => void;
};

export default function ConsultorioApp() {
  const [initial] = useState(load);
  const [store, setStore] = useState<Store>(initial.store);
  const [session, setSession] = useState<Session | null>(readSession);
  const [view, setView] = useState<View>({ name: 'home' });
  const [toast, setToast] = useState<Toast | null>(initial.broken ? { text: 'No se pudo leer el día guardado; arranqué uno nuevo.', error: true } : null);
  const [dlg, setDlg] = useState<Dialog | null>(null);
  const [showChecks, setShowChecks] = useState(true);
  const [theme, setTheme] = useState<Theme>(() => { try { return (localStorage.getItem(THEME_KEY) as Theme) || 'auto'; } catch { return 'auto'; } });
  const current = useRef(store);
  const user = session ? D.account(session.userId) : undefined;

  useEffect(() => { const el = document.documentElement; if (theme === 'auto') delete el.dataset.theme; else el.dataset.theme = theme; try { localStorage.setItem(THEME_KEY, theme); } catch { /* sin almacenamiento */ } }, [theme]);
  useEffect(() => { const onStorage = (e: StorageEvent) => { if (e.key === D.STORE_KEY && e.newValue) { try { const next = D.parseStore(e.newValue); current.current = next; setStore(next); } catch { /* otra pestaña con otro formato */ } } }; window.addEventListener('storage', onStorage); return () => window.removeEventListener('storage', onStorage); }, []);
  useEffect(() => { if (!toast || toast.undo) return; const t = setTimeout(() => setToast(null), 4500); return () => clearTimeout(t); }, [toast]);

  function save(next: Store) { current.current = next; setStore(next); try { localStorage.setItem(D.STORE_KEY, JSON.stringify(next)); } catch { setToast({ text: 'No se pudo guardar en este navegador. Los cambios siguen en pantalla.', error: true }); } }
  function act(fn: (s: Store, u: Account) => Store, message?: string | (() => string), undoable = false) {
    if (!user) return false;
    try {
      const before = current.current; const next = fn(before, user); save(next);
      if (message) setToast({ text: typeof message === 'function' ? message() : message, undo: undoable ? () => { save(before); setToast({ text: 'Deshecho.' }); } : undefined });
      return true;
    } catch (e) { setToast({ text: (e as Error).message, error: true }); return false; }
  }
  function login(userId: string, mode: Mode) { const s = { userId, mode }; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* sin sesión */ } setSession(s); setView({ name: 'home' }); }
  function logout() { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* sin sesión */ } setSession(null); setView({ name: 'home' }); }
  function openPatient(id: string) { act(s => D.openChart(s, user!, id)); setView({ name: 'chart', patientId: id }); }
  function confirm(title: string, body: ReactNode, ok: string, onOk: () => void) {
    setDlg({ title, body, foot: <><button className="btnb g" onClick={() => setDlg(null)}>Volver</button><button className="btnb" autoFocus onClick={() => { setDlg(null); onOk(); }}>{ok}</button></> });
  }
  function resetDay() { confirm('¿Empezar el día de prueba de nuevo?', 'Se borran los cambios de prueba de todas las cuentas en este navegador. Podés deshacerlo enseguida.', 'Empezar de nuevo', () => { const before = current.current; save(D.seed()); setView({ name: 'home' }); setToast({ text: 'Día reiniciado.', undo: () => { save(before); setToast({ text: 'Deshecho.' }); } }); }); }

  const checks = D.dayChecks(store);
  const checksPanel = showChecks && <aside className="cp-checks" aria-label="Recorrido del día">
    <h4>Recorrido del día</h4>
    <p className="meta" style={{ margin: 0 }}>Cada cuenta hace su parte. Abrí otra pestaña con otra cuenta: los cambios se ven en las dos.</p>
    <ul className="checks">{checks.map(c => <li key={c.id} className={c.done ? 'ok' : ''}><span className="st">{c.who}</span>{c.text}</li>)}</ul>
    <button className="btnb g s" onClick={resetDay}>Empezar el día de nuevo</button>
  </aside>;
  const overlays = <>
    {toast && <div className={'ctoast' + (toast.error ? ' err' : '')} role="status">{toast.text}{toast.undo && <button onClick={() => toast.undo!()}>Deshacer</button>}<button aria-label="Cerrar aviso" onClick={() => setToast(null)}>×</button></div>}
    {dlg && <Modal title={dlg.title} onClose={() => setDlg(null)}>{dlg.body}{dlg.foot && <div className="ft">{dlg.foot}</div>}</Modal>}
  </>;

  if (!user || !session) return <div className={'cp-page' + (showChecks ? ' wc' : '')}>
    <div><Login onLogin={login} /><p className="sample">Prueba con datos inventados. No se conecta a ninguna base real. <button className="lnk" onClick={() => setShowChecks(v => !v)}>{showChecks ? 'Ocultar' : 'Ver'} el recorrido del día</button></p></div>
    {checksPanel}{overlays}
  </div>;

  const ctx: Ctx = { store, user, mode: session.mode, act, go: setView, openPatient, dialog: setDlg, toast: (text, error) => setToast({ text, error }), confirm };
  const head = barFor(store, user, session.mode, view);
  return <div className={'cp-page' + (showChecks ? ' wc' : '')}>
    <div>
      <div className="app" data-role={user.role}>
        <div className="bar"><button className="logo" onClick={() => setView({ name: 'home' })} aria-label="CardioTrack, volver al inicio">CardioTrack</button><b>{head.title}</b>{head.meta && <span className="meta">{head.meta}</span>}<span className="who">{head.who}</span></div>
        <div className="sub">
          <Search ctx={ctx} />
          {user.modes.length > 1 && <div className="segb" role="group" aria-label="Modo de trabajo">{user.modes.map(m => <button key={m} aria-pressed={session.mode === m} onClick={() => login(user.id, m)}>{D.MODE_LABEL[m]}</button>)}</div>}
          <span className="sp" />
          {user.direccion && <><button className="lnk" onClick={() => setView({ name: 'templates' })}>Plantillas</button><button className="lnk" onClick={() => setView({ name: 'audit' })}>Accesos</button></>}
          <button className="lnk" aria-pressed={showChecks} onClick={() => setShowChecks(v => !v)}>Recorrido {checks.filter(c => c.done).length}/{checks.length}</button>
          <button className="lnk" onClick={() => setTheme(theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto')}>Tema: {THEME_LABEL[theme]}</button>
          <button className="lnk" onClick={logout}>Salir</button>
        </div>
        {view.name === 'home' && <Home ctx={ctx} />}
        {view.name === 'chart' && (D.can(user, 'readClinical') ? <Chart ctx={ctx} patientId={view.patientId} /> : <AdminChart ctx={ctx} patientId={view.patientId} />)}
        {view.name === 'note' && <NoteEditor key={view.patientId} ctx={ctx} patientId={view.patientId} />}
        {view.name === 'report' && <ReportEditor key={view.id} ctx={ctx} id={view.id} onBack={() => setView(view.back)} />}
        {view.name === 'study' && <StudyView ctx={ctx} visitId={view.visitId} />}
        {view.name === 'templates' && <Templates ctx={ctx} />}
        {view.name === 'audit' && <Audit ctx={ctx} />}
      </div>
      <p className="sample">Prueba con datos inventados, guardada solo en este navegador. No se conecta a ninguna base real.</p>
    </div>
    {checksPanel}{overlays}
  </div>;
}

function barFor(store: Store, user: Account, mode: Mode, view: View): { title: string; meta?: string; who: string } {
  const today = `Hoy, ${D.fmtToday(store.day)}`;
  const pmeta = (p: Patient) => `${D.ageOf(p.birth, store.day)} a · ${p.sex} · DNI ${p.dni} · ${p.insurance}`;
  switch (view.name) {
    case 'home': return { title: mode === 'ecografista' || mode === 'tecnica' ? 'Estudios de hoy' : today, who: `${D.MODE_LABEL[mode]} · ${user.role === 'secretaria' ? user.short : user.name}` };
    case 'chart': { const p = D.patientOf(store, view.patientId); return { title: p.name, meta: pmeta(p), who: user.name }; }
    case 'note': { const p = D.patientOf(store, view.patientId); const v = store.visits.find(v => v.patientId === p.id && v.practices.includes('consulta')); return { title: 'Nueva evolución', meta: `${p.name} · ${D.fmtDate(store.day)} ${v?.time ?? ''}`.trim(), who: user.name }; }
    case 'report': { const r = store.reports.find(r => r.id === view.id)!; return { title: D.PRACTICE_LABEL[r.practice], meta: `${D.patientOf(store, r.patientId).name} · ${D.fmtDate(r.date)}`, who: user.name }; }
    case 'study': { const v = store.visits.find(v => v.id === view.visitId)!; return { title: `${D.patientOf(store, v.patientId).name} · orden del ${D.fmtShort(store.day)}`, meta: v.practices.map(x => D.PRACTICE_LABEL[x]).join(' + '), who: user.name }; }
    case 'templates': return { title: 'Plantillas de informe', who: `Dirección · ${user.name}` };
    case 'audit': return { title: 'Accesos y acciones', who: `Dirección · ${user.name}` };
  }
}

// ---------------- Ingreso ----------------
function Login({ onLogin }: { onLogin: (id: string, mode: Mode) => void }) {
  const [name, setName] = useState('aquiroga'); const [pass, setPass] = useState('prueba-1234');
  const acc = D.accountByUser(name);
  const modes: Mode[] = ['consultorio', 'ecografista', 'tecnica', 'secretaria'];
  return <div className="app">
    <div className="bar"><span className="logo">CardioTrack</span><b>Ingresar</b><span className="who">{D.CENTER}</span></div>
    <div className="login">
      <div className="l">
        <label className="fld"><small>Usuario</small><input value={name} onChange={e => setName(e.target.value)} autoComplete="off" spellCheck={false} /></label>
        <label className="fld"><small>Contraseña</small><input type="password" value={pass} onChange={e => setPass(e.target.value)} autoComplete="off" /></label>
        <p className="meta" style={{ margin: 0 }}>Mismo usuario para CardioTrack y CardioAgenda. Cada ingreso queda registrado.</p>
        <p className="meta" style={{ margin: 0 }}>Cuentas de prueba (la contraseña no se controla en esta prueba):</p>
        <div className="accts">{D.ACCOUNTS.map(a => <button key={a.id} className="btnb g s" aria-pressed={acc?.id === a.id} onClick={() => setName(a.user)}>{a.user}</button>)}</div>
        <p className="meta" style={{ margin: 0 }}>{acc ? `${acc.name}${acc.direccion ? ', con permiso de Dirección' : ''}.` : 'Ese usuario no existe en la prueba.'}</p>
      </div>
      <div className="modes" role="group" aria-label="Modo de trabajo">
        {modes.map(m => { const has = !!acc?.modes.includes(m); return <button key={m} className={'mode' + (has ? '' : ' off')} disabled={!has} aria-pressed={has && acc!.modes[0] === m} onClick={() => acc && onLogin(acc.id, m)}>
          <b>{D.MODE_LABEL[m]}</b><small>{D.MODE_HELP[m]}{acc && !has ? `. ${cap(D.withArticle(acc.id))} no tiene este modo` : ''}</small></button>; })}
        <p className="meta" style={{ margin: 0, gridColumn: '1/-1' }}>Tocá un modo para entrar. El modo no es un permiso: ordena la pantalla. Lo que cada uno puede ver lo decide su rol.</p>
      </div>
    </div>
  </div>;
}

function Search({ ctx }: { ctx: Ctx }) {
  const [q, setQ] = useState(''); const results = D.searchPatients(ctx.store, q).slice(0, 6); const clinical = D.can(ctx.user, 'readClinical');
  const open = (id: string) => { ctx.openPatient(id); setQ(''); };
  return <div className="srch">
    <input aria-label="Buscar paciente por apellido, nombre o DNI" placeholder="Buscar por apellido o DNI" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && results[0]) open(results[0].id); if (e.key === 'Escape') setQ(''); }} />
    {q.length >= 2 && <ul className="res">{results.length ? results.map(p => { const v = ctx.store.visits.find(v => v.patientId === p.id); return <li key={p.id}><div><b>{p.name}</b><small>DNI {p.dni} · {D.ageOf(p.birth, ctx.store.day)} a · {v ? `turno hoy ${v.time}` : 'sin turno hoy'}</small></div><button className="btnb s" onClick={() => open(p.id)}>{clinical ? 'Ficha' : 'Datos'}</button></li>; }) : <li className="meta">Sin coincidencias.</li>}</ul>}
  </div>;
}

// ---------------- Inicio según el modo ----------------
function Home({ ctx }: { ctx: Ctx }) {
  if (ctx.mode === 'secretaria') return <SecretariaHome ctx={ctx} />;
  if (ctx.mode === 'tecnica') return <TecnicaHome ctx={ctx} />;
  if (ctx.mode === 'ecografista') return <EcoHome ctx={ctx} />;
  return <ConsultorioHome ctx={ctx} />;
}
function visitPill(v: Visit) {
  if (v.status === 'en_atencion') return <span className="st w">En consulta</span>;
  if (v.status === 'llego') return <span className="st ok">Llegó {hm(v.arrivedAt)}</span>;
  if (v.status === 'atendido') return <span className="st b">Atendido</span>;
  if (v.status === 'ausente') return <span className="st r">Ausente</span>;
  return <span className="st">{v.confirmed ? 'Confirmado' : 'Sin confirmar'}</span>;
}
const NEW_WORD: Partial<Record<Practice, string>> = { holter: 'Holter', eco_doppler: 'eco', mapa: 'MAPA', ergometria: 'ergometría', vasos_cuello: 'vasos de cuello', laboratorio: 'laboratorio' };
function newStudies(s: Store, pid: string) {
  const last = D.lastSignedNote(s, pid); const list = s.reports.filter(r => r.patientId === pid && D.isSigned(r) && (!last || r.date > last.date)).map(r => NEW_WORD[r.practice] ?? D.PRACTICE_LABEL[r.practice]);
  if (!list.length) return '';
  return ` · ficha preparada: ${list.length > 1 ? list.slice(0, -1).join(', ') + ' y ' + list.at(-1) + ' nuevos' : list[0] + ' nuevo'}`;
}

function ConsultorioHome({ ctx }: { ctx: Ctx }) {
  const { store, user, act } = ctx; const box = D.reportInbox(store, user); const [openTech, setOpenTech] = useState(false);
  const rows = store.visits.filter(v => v.professionalId === user.id && v.practices.includes('consulta')).sort((a, b) => a.time.localeCompare(b.time));
  const openVisit = (v: Visit) => { if (v.status === 'llego' && !act(s => D.startVisit(s, user, v.id))) return; ctx.openPatient(v.patientId); };
  const openReport = (id: string) => ctx.go({ name: 'report', id, back: { name: 'home' } });
  const tech = box.pendiente_firma.filter(r => D.account(r.preparedBy)?.role === 'tecnica');
  const otherSign = box.pendiente_firma.filter(r => !tech.includes(r));
  const byPractice = Object.entries(tech.reduce<Record<string, number>>((a, r) => { const k = NEW_WORD[r.practice] ?? r.practice; a[k] = (a[k] ?? 0) + 1; return a; }, {})).map(([k, n]) => `${n} ${k}`);
  const preparers = [...new Set(tech.map(r => D.shortName(r.preparedBy)))].join(' y ');
  const n = (k: number, one: string, many: string) => <span><b>{k}</b> {k === 1 ? one : many}</span>;
  return <div className="home">
    <div className="box"><h4>Mis turnos (de CardioAgenda)</h4><ul className="day">
      {rows.map(v => { const p = D.patientOf(store, v.patientId); return <li key={v.id}><span className="h">{v.time}</span><div><button className="name" onClick={() => openVisit(v)}>{p.name}</button><small>{v.reason}{newStudies(store, p.id)}</small></div><span className="r">{visitPill(v)}</span></li>; })}
      {!rows.length && <li className="none">No tenés turnos de consultorio hoy.</li>}
    </ul></div>
    <div className="box"><h4>Bandeja de informes</h4>
      <div className="cnt">{n(box.critico.length, 'crítico sin leer', 'críticos sin leer')}{n(box.borrador.length, 'borrador', 'borradores')}{n(box.pendiente_firma.length, 'para firmar', 'para firmar')}{n(box.sin_resultado.length, 'estudio sin resultado', 'estudios sin resultado')}</div>
      <ul className="pend">
        {box.critico.map(r => <li key={r.id}><span className="st r">Crítico</span> <button className="name" onClick={() => openReport(r.id)}>{D.patientOf(store, r.patientId).name}</button><small>{D.PRACTICE_LABEL[r.practice]} de {r.date === store.day ? 'hoy' : D.fmtShort(r.date)}: {r.critical!.charAt(0).toLowerCase() + r.critical!.slice(1)}. Avisó {D.account(r.preparedBy)?.role === 'tecnica' ? 'la técnica' : D.withArticle(r.preparedBy)}{r.criticalAt ? ` a las ${hm(timeOf(r.criticalAt))}` : ''}. Sin leer.</small></li>)}
        {tech.length > 0 && <li><span className="st w">Firmar</span> <button className="name" aria-expanded={openTech} onClick={() => setOpenTech(v => !v)}>{tech.length} {tech.length === 1 ? 'informe' : 'informes'} de técnica</button><small>{byPractice.join(' y ')} {tech.length === 1 ? 'preparado' : 'preparados'} por {preparers}</small>
          {openTech && <ul>{tech.map(r => <li key={r.id}><button className="lnk" onClick={() => openReport(r.id)}>{D.patientOf(store, r.patientId).name} · {D.PRACTICE_LABEL[r.practice]}</button></li>)}</ul>}</li>}
        {otherSign.map(r => <li key={r.id}><span className="st w">Firmar</span> <button className="name" onClick={() => openReport(r.id)}>{D.patientOf(store, r.patientId).name}</button><small>{D.PRACTICE_LABEL[r.practice]} preparado por {D.shortName(r.preparedBy)}</small></li>)}
        {box.borrador.map(r => <li key={r.id}><span className="st">Borrador</span> <button className="name" onClick={() => openReport(r.id)}>{D.patientOf(store, r.patientId).name}</button><small>{D.PRACTICE_LABEL[r.practice]} del {D.fmtShort(r.date)} · {D.REPORT_STATUS_LABEL[r.status].toLowerCase()}, solo lo ves vos</small></li>)}
        {box.sin_resultado.map(o => <li key={o.id}><span className="st b">Sin resultado</span> <button className="name" onClick={() => ctx.openPatient(o.patientId)}>{D.patientOf(store, o.patientId).name}</button><small>{D.PRACTICE_LABEL[o.practice]} {fem(o.practice) ? 'pedida' : 'pedido'} el {D.fmtShort(o.date)}, todavía no está en la ficha</small></li>)}
        {!box.critico.length && !box.pendiente_firma.length && !box.borrador.length && !box.sin_resultado.length && <li className="meta">Nada pendiente.</li>}
      </ul></div>
  </div>;
}

function EcoHome({ ctx }: { ctx: Ctx }) {
  const { store, user } = ctx;
  const rows = store.visits.filter(v => v.professionalId === user.id && v.practices.every(x => D.ECO_PRACTICES.includes(x))).sort((a, b) => a.time.localeCompare(b.time));
  function pill(v: Visit) {
    const reps = v.practices.map(x => store.reports.find(r => r.patientId === v.patientId && r.practice === x && r.date === store.day));
    if (reps.every(r => r && D.isSigned(r))) return <span className="st ok">Informado</span>;
    if (v.status === 'en_atencion') return <span className="st w">En curso</span>;
    if (v.status === 'atendido') return <span className="st w">Informe pendiente</span>;
    if (v.status === 'llego') return <span className="st">Llegó {hm(v.arrivedAt)}</span>;
    if (v.status === 'ausente') return <span className="st r">Ausente</span>;
    return <span className="st">{v.confirmed ? 'Confirmado' : 'Sin confirmar'}</span>;
  }
  return <>
    <ul className="day">
      {rows.map(v => { const p = D.patientOf(store, v.patientId); const prev = v.practices.map(x => store.reports.filter(r => r.patientId === p.id && r.practice === x && D.isSigned(r) && r.date < store.day && !r.external).sort((a, b) => b.date.localeCompare(a.date))[0]).find(Boolean);
        return <li key={v.id}><span className="h">{v.time}</span><div><button className="name" onClick={() => ctx.go({ name: 'study', visitId: v.id })}>{p.name}</button><small>{v.practices.map(x => D.PRACTICE_LABEL[x]).join(' + ')}{prev ? ` · hay uno previo del ${D.fmtMonth(prev.date)} para comparar` : ''}{v.adminNote ? ` · ${v.adminNote}` : ''}</small></div><span className="r">{pill(v)}</span></li>; })}
      {!rows.length && <li className="none">No tenés estudios de ecografía hoy.</li>}
    </ul>
    <p className="meta" style={{ padding: '10px 14px', margin: 0 }}>Al tocar un estudio se abre la calculadora que corresponde, con el paciente y la práctica ya elegidos. Al firmar, el informe entra en la ficha.</p>
  </>;
}

function TecnicaHome({ ctx }: { ctx: Ctx }) {
  const { store, user } = ctx;
  const rows = store.visits.filter(v => v.professionalId === user.id).sort((a, b) => a.time.localeCompare(b.time));
  const mine = store.reports.filter(r => r.preparedBy === user.id && !D.isSigned(r) && !r.external);
  const openReport = (id: string) => ctx.go({ name: 'report', id, back: { name: 'home' } });
  function right(v: Visit) {
    const rep = store.reports.find(r => r.patientId === v.patientId && v.practices.includes(r.practice) && r.date === store.day);
    if (rep) return <><span className={'st ' + (D.isSigned(rep) ? 'ok' : 'w')}>{D.REPORT_STATUS_LABEL[rep.status]}</span><button className="btnb g s" onClick={() => openReport(rep.id)}>Abrir informe</button></>;
    if (v.placement) return <span className="st ok">Colocado</span>;
    if ((v.practices.includes('mapa') || v.practices.includes('holter')) && v.status === 'llego') return <PlaceButton ctx={ctx} visit={v} />;
    if (v.status === 'llego' && v.practices.includes('ergometria')) return <><span className="st">Llegó {hm(v.arrivedAt)}</span><button className="btnb s" onClick={() => { let id = ''; if (ctx.act(s => { const next = D.createReport(s, user, v.patientId, 'ergometria', v.id); id = next.reports.at(-1)!.id; return next; })) openReport(id); }}>Preparar informe</button></>;
    return visitPill(v);
  }
  return <>
    <ul className="day">
      {rows.map(v => { const p = D.patientOf(store, v.patientId); return <li key={v.id}><span className="h">{v.time}</span><div><button className="name" onClick={() => ctx.openPatient(p.id)}>{p.name}</button><small>{v.reason}{v.placement ? ` · ${v.placement.device}, retiro ${v.placement.removeAt.slice(0, 10) === store.day ? 'hoy' : 'mañana'} ${v.placement.removeAt.slice(11)}` : ''}</small></div><span className="r">{right(v)}</span></li>; })}
      {!rows.length && <li className="none">No tenés estudios hoy.</li>}
    </ul>
    <div className="box" style={{ margin: 14 }}><h4>Mis informes sin firmar</h4><ul className="pend" style={{ padding: 0 }}>
      {mine.map(r => <li key={r.id}><span className={'st ' + (r.status === 'pendiente_firma' ? 'w' : '')}>{D.REPORT_STATUS_LABEL[r.status]}</span> <button className="name" onClick={() => openReport(r.id)}>{D.patientOf(store, r.patientId).name}</button><small>{D.PRACTICE_LABEL[r.practice]} del {D.fmtShort(r.date)}{r.critical ? ` · hallazgo crítico avisado a ${D.shortName(r.criticalTo)}` : ''}</small></li>)}
      {!mine.length && <li className="meta">Nada sin firmar.</li>}
    </ul></div>
    <p className="meta" style={{ padding: '0 14px 12px', margin: 0 }}>La técnica prepara el informe y lo deja en estado Pendiente de firma. Si ve algo grave, marca Hallazgo crítico y le llega al médico tratante.</p>
  </>;
}
function PlaceButton({ ctx, visit: v }: { ctx: Ctx; visit: Visit }) {
  const [open, setOpen] = useState(false); const [device, setDevice] = useState(v.practices.includes('mapa') ? 'MAPA N.º 1' : 'Holter N.º 3');
  if (!open) return <><span className="st ok">Llegó {hm(v.arrivedAt)}</span><button className="btnb s" onClick={() => setOpen(true)}>Registrar colocación</button></>;
  return <span className="inl"><input aria-label="Equipo colocado" value={device} onChange={e => setDevice(e.target.value)} /><button className="btnb s" onClick={() => ctx.act(s => D.recordPlacement(s, ctx.user, v.id, device), `Colocación registrada: ${device}, retiro mañana.`, true)}>Guardar</button><button className="btnb g s" onClick={() => setOpen(false)}>Cancelar</button></span>;
}

function SecretariaHome({ ctx }: { ctx: Ctx }) {
  const { store, user, act } = ctx;
  const rows = [...store.visits].sort((a, b) => a.time.localeCompare(b.time) || a.professionalId.localeCompare(b.professionalId));
  const orders = store.orders.filter(o => D.effectiveOrderStatus(o, store.day) === 'solicitado').sort((a, b) => b.date.localeCompare(a.date));
  const expired = store.orders.filter(o => D.effectiveOrderStatus(o, store.day) === 'no_realizado');
  const toDeliver = store.reports.filter(r => r.status === 'firmado' && !r.external).sort((a, b) => b.date.localeCompare(a.date));
  function right(v: Visit) {
    const revisar = v.adminNote?.includes('falta') ? <span className="st r">Revisar</span> : null;
    if (v.status === 'turno') return <>{revisar}<button className="btnb s" onClick={() => act(s => D.markArrival(s, user, v.id, 'llego'), `Llegó ${D.patientOf(store, v.patientId).name}.`, true)}>Llegó</button><button className="btnb g s" onClick={() => act(s => D.markArrival(s, user, v.id, 'ausente'), 'Marcado ausente.', true)}>Ausente</button></>;
    if (v.status === 'llego') return <>{revisar}<span className="st ok">Llegó {hm(v.arrivedAt)}</span></>;
    if (v.status === 'en_atencion') return <span className="st w">En atención</span>;
    if (v.status === 'atendido') return <span className="st b">Atendido</span>;
    return <span className="st r">Ausente</span>;
  }
  return <>
    <div className="home">
      <div className="box"><h4>Llegadas (la agenda completa está en CardioAgenda)</h4><ul className="day">
        {rows.map(v => { const p = D.patientOf(store, v.patientId); return <li key={v.id}><span className="h">{v.time}</span><div><button className="name" onClick={() => ctx.openPatient(p.id)}>{p.name}</button><small>{D.shortName(v.professionalId)} · {v.adminNote ?? v.practices.map(x => D.PRACTICE_LABEL[x]).join(' + ')}</small></div><span className="r">{right(v)}</span></li>; })}
      </ul></div>
      <div className="box"><h4>Turnos que pidieron los médicos</h4><ul className="pend">
        {orders.map(o => <li key={o.id}><button className="name" onClick={() => ctx.openPatient(o.patientId)}>{D.patientOf(store, o.patientId).name}</button>
          <small>{D.orderLabel(o)}{o.note && !/\.$/.test(o.note) ? '.' : ''}{!o.note ? '.' : ''} {o.fromNote && o.date === store.day ? `Lo escribió ${D.withArticle(o.requestedBy)} en la evolución de hoy.` : `${fem(o.practice) ? 'Pedida' : 'Pedido'} por ${D.withArticle(o.requestedBy)} el ${D.fmtShort(o.date)}.`}</small>
          <div className="row"><ScheduleButton day={store.day} months={D.controlIn(o.note ?? '')?.months} onDone={date => act(s => D.scheduleOrder(s, user, o.id, date), `Turno dado para el ${D.fmtDate(date)}.`, true)} /></div></li>)}
        {!orders.length && <li className="meta">No hay pedidos sin turno.</li>}
        {expired.map(o => <li key={o.id}><span className="st r">No realizado</span> {D.patientOf(store, o.patientId).name}<small>{D.orderLabel(o)}: pasaron {D.ORDER_EXPIRY_DAYS} días sin turno. Aparece en Preparado para hoy de la próxima consulta.</small></li>)}
      </ul></div>
      <div className="box wide"><h4>Informes para entregar</h4><ul className="pend">
        {toDeliver.map(r => <li key={r.id}><b>{D.patientOf(store, r.patientId).name}</b><small>{D.PRACTICE_LABEL[r.practice]} · firmó {D.shortName(r.signedBy)} el {D.fmtShort(r.signedAt!)}</small>
          <div className="row"><button className="btnb g s" onClick={() => showPdf(ctx, r)}>Ver PDF</button><button className="btnb s" onClick={() => act(s => D.deliver(s, user, r.id), 'Marcado como entregado.', true)}>Entregar</button></div></li>)}
        {!toDeliver.length && <li className="meta">Nada para entregar todavía. Solo aparecen informes firmados.</li>}
      </ul></div>
    </div>
    <p className="meta" style={{ padding: '0 14px 12px', margin: 0 }}>La secretaría no ve evoluciones ni informes en preparación. Ve quién llegó, qué papeles faltan y qué turnos pidió el médico.</p>
  </>;
}
function ScheduleButton({ onDone, day, months }: { onDone: (d: string) => void; day: string; months?: number }) {
  const [open, setOpen] = useState(false); const [date, setDate] = useState(months ? D.addMonths(day, months) : D.addDays(day, 7));
  return open ? <span className="inl"><input type="date" aria-label="Fecha del turno" value={date} onChange={e => setDate(e.target.value)} /><button className="btnb s" onClick={() => { onDone(date); setOpen(false); }}>Guardar turno</button><button className="btnb g s" onClick={() => setOpen(false)}>Cancelar</button></span> : <button className="btnb s" onClick={() => setOpen(true)}>Dar turno</button>;
}

// ---------------- Ficha ----------------
const RED_RISK = new Set(['HTA', 'Dislipemia', 'Diabetes', 'Tabaquismo']);
function Chart({ ctx, patientId }: { ctx: Ctx; patientId: string }) {
  const { store, user } = ctx; const p = D.patientOf(store, patientId);
  const prep = D.preparedToday(store, p.id, user);
  const hasDraft = store.notes.some(n => n.patientId === p.id && n.authorId === user.id && n.status === 'borrador');
  const list = (items: string[], last?: boolean) => items.length ? <ul style={last ? { margin: 0 } : undefined}>{items.map(x => <li key={x}>{x}</li>)}</ul> : <p className="meta" style={{ margin: last ? 0 : '0 0 10px' }}>Sin datos cargados.</p>;
  return <div className="main">
    <div className="banner"><div><h3>{p.name}</h3><div className="d">Paciente del consultorio{p.attending.length ? ` · la ${p.attending.length > 1 ? 'atienden' : 'atiende'} ${p.attending.map(D.shortName).join(' y ')}` : ''}</div></div>
      {p.alerts.map(a => <span key={a} className="alert">{a}</span>)}
      {D.can(user, 'writeNotes') && <button className="btn" onClick={() => ctx.go({ name: 'note', patientId: p.id })}>{hasDraft ? 'Seguir evolución' : '+ Nueva evolución'}</button>}</div>
    {prep.length > 0 && <div className="prep"><b>Preparado para hoy</b><ul>{prep.map((t, i) => <li key={i}>{t}</li>)}</ul><p className="meta" style={{ margin: '6px 0 0' }}>Sin IA: se arma con reglas fijas sobre lo que ya está cargado. No saca conclusiones.</p></div>}
    <div className="fic">
      <div className="box">
        <h4>Factores de riesgo</h4>
        {p.risks.length ? <div className="chips">{p.risks.map(r => <i key={r} className={RED_RISK.has(r) ? 'y' : ''}>{r}</i>)}</div> : <p className="meta" style={{ margin: '0 0 10px' }}>Sin datos cargados.</p>}
        <h4>Antecedentes cardiovasculares</h4>{list(p.history)}
        <h4>Otras enfermedades</h4>{list(p.other)}
        <h4>Medicación habitual</h4>{list(p.meds, true)}
      </div>
      <Timeline ctx={ctx} patient={p} />
    </div>
  </div>;
}

function Timeline({ ctx, patient: p }: { ctx: Ctx; patient: Patient }) {
  const { store, user } = ctx; const all = D.timeline(store, user, p.id);
  const [kind, setKind] = useState<'todo' | 'c' | 'e'>('todo'); const [prof, setProf] = useState('todos');
  const [menu, setMenu] = useState<string | null>(null); const [msg, setMsg] = useState('');
  useEffect(() => { if (!menu) return; const close = () => setMenu(null); const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); }; window.addEventListener('click', close); window.addEventListener('keydown', key); return () => { window.removeEventListener('click', close); window.removeEventListener('keydown', key); }; }, [menu]);
  const people = [...new Set(all.flatMap(i => i.people))];
  const items = all.filter(i => (kind === 'todo' || i.kind === kind) && (prof === 'todos' || i.people.includes(prof)));
  const readNotes = D.can(user, 'readNotes');
  function actions(i: TimelineItem): [string, () => void][] {
    const aclar: [string, () => void] = ['Agregar aclaración', () => setMsg('En esta prueba no se guardan aclaraciones. En la app real quedan debajo, con fecha y firma, sin tocar el original.')];
    if (i.kind === 'c') { const n = i.ref as Note; const show = () => ctx.dialog({ title: `Evolución del ${D.fmtDate(n.date)} · ${D.shortName(n.authorId)}`, body: <pre className="ntext">{n.text}</pre> }); return [['Ver evolución completa', show], aclar, ['Imprimir', show]]; }
    const r = i.ref as Report; const out: [string, () => void][] = [['Abrir informe en PDF', () => showPdf(ctx, r)]];
    if (!r.external && D.previousReport(store, r)) out.push(['Comparar con el anterior', () => ctx.dialog({ title: `Comparar · ${D.PRACTICE_LABEL[r.practice]}`, body: <Compare store={store} report={r} /> })]);
    if (D.can(user, 'editReport', r)) out.push(['Seguir informe', () => ctx.go({ name: 'report', id: r.id, back: { name: 'chart', patientId: p.id } })]);
    out.push(aclar, ['Imprimir', () => showPdf(ctx, r)]);
    return out;
  }
  function primary(i: TimelineItem) { const [, fn] = actions(i)[0]; fn(); }
  return <div className="box">
    <h4>Historia</h4>
    <div className="filters" role="group" aria-label="Filtrar la historia">
      {(['todo', 'c', 'e'] as const).filter(k => k !== 'c' || readNotes).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{({ todo: 'Todo', c: 'Consultas', e: 'Estudios' })[k]}</button>)}
      <span style={{ width: 8 }} />
      <button aria-pressed={prof === 'todos'} onClick={() => setProf('todos')}>Todos</button>
      {people.map(id => <button key={id} aria-pressed={prof === id} onClick={() => setProf(id)}>{D.shortName(id)}</button>)}
    </div>
    {!readNotes && <p className="meta" style={{ margin: '0 0 6px' }}>Tu cuenta no ve las evoluciones médicas.</p>}
    <ul className="tl">{items.map(i => <li key={i.id} onContextMenu={e => { e.preventDefault(); e.stopPropagation(); setMenu(i.id); }}>
      <span className="f">{D.fmtDate(i.date)}</span>
      <div className="act"><button className="open" onClick={() => primary(i)}><span className={'k ' + i.kind}>{i.tag}</span><b>{i.title}</b> · {i.who}<p>{i.brief}</p></button>
        <button className="dots" aria-label={`Acciones de ${i.tag} del ${D.fmtDate(i.date)}`} aria-haspopup="menu" aria-expanded={menu === i.id} onClick={e => { e.stopPropagation(); setMenu(menu === i.id ? null : i.id); }}>⋯</button></div>
      {menu === i.id && <div className="ctx" role="menu" onClick={e => e.stopPropagation()}>{actions(i).map(([label, fn]) => <button key={label} role="menuitem" onClick={() => { setMenu(null); fn(); }}>{label}</button>)}</div>}
    </li>)}{!items.length && <li className="meta" style={{ display: 'block' }}>Nada con estos filtros.</li>}</ul>
    <p className="toast" role="status">{msg}</p>
    <ExternalUpload ctx={ctx} patient={p} />
  </div>;
}

function ExternalUpload({ ctx, patient: p }: { ctx: Ctx; patient: Patient }) {
  const ref = useRef<HTMLInputElement>(null); const [practice, setPractice] = useState<Practice>('ergometria');
  if (!D.can(ctx.user, 'readClinical')) return null;
  return <div className="foot" style={{ marginTop: 6 }}><span className="meta">¿Se hizo un estudio en otro lado?</span>
    <select aria-label="Tipo de estudio externo" value={practice} onChange={e => setPractice(e.target.value as Practice)} className="btnb g s">{(['ergometria', 'holter', 'mapa', 'eco_doppler', 'vasos_cuello', 'laboratorio'] as Practice[]).map(x => <option key={x} value={x}>{D.PRACTICE_LABEL[x]}</option>)}</select>
    <button className="btnb g s" onClick={() => ref.current?.click()}>Subir PDF externo</button>
    <input ref={ref} hidden type="file" accept="application/pdf" aria-label="PDF externo" onChange={e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 1_500_000) { ctx.toast('El PDF de prueba supera 1,5 MB.', true); return; } const fr = new FileReader(); fr.onload = () => ctx.act(s => D.addExternalStudy(s, ctx.user, p.id, practice, 'otro centro (PDF subido)', String(fr.result)), 'PDF agregado. Si había un pedido abierto, quedó cerrado.', true); fr.readAsDataURL(f); e.target.value = ''; }} />
  </div>;
}

function AdminChart({ ctx, patientId }: { ctx: Ctx; patientId: string }) {
  const { store } = ctx; const p = D.patientOf(store, patientId);
  const visits = store.visits.filter(v => v.patientId === p.id); const orders = store.orders.filter(o => o.patientId === p.id);
  const studies = D.adminStudies(store, p.id);
  return <div className="main">
    <div className="banner"><div><h3>{p.name}</h3><div className="d">DNI {p.dni} · {D.ageOf(p.birth, store.day)} años · {p.insurance} · tel. {p.phone}</div></div></div>
    <div className="fic">
      <div className="box"><h4>Turno hoy</h4>{visits.length ? <ul>{visits.map(v => <li key={v.id}>{v.time} · {v.practices.map(x => D.PRACTICE_LABEL[x]).join(' + ')} · {D.shortName(v.professionalId)} · {D.VISIT_STATUS_LABEL[v.status]}{v.adminNote ? ` · ${v.adminNote}` : ''}</li>)}</ul> : <p className="meta">Sin turno hoy.</p>}
        <h4>Pedidos</h4>{orders.length ? <ul style={{ margin: 0 }}>{orders.map(o => <li key={o.id}>{D.orderLabel(o)} · {D.fmtShort(o.date)} · {D.ORDER_STATUS_LABEL[D.effectiveOrderStatus(o, store.day)]}</li>)}</ul> : <p className="meta" style={{ margin: 0 }}>Sin pedidos.</p>}</div>
      <div className="box"><h4>Estudios</h4><ul className="tl">{studies.map(s => <li key={s.report.id}><span className="f">{D.fmtDate(s.date)}</span><div className="act"><div><span className="k e">{s.label}</span>{s.ready ? <><b>{D.REPORT_STATUS_LABEL[s.report.status]}</b> · firmó {D.shortName(s.report.signedBy)}</> : <b>Pendiente · informe en preparación</b>}</div>{s.ready && <button className="btnb g s" onClick={() => showPdf(ctx, s.report)}>Ver PDF</button>}</div></li>)}
        {!studies.length && <li className="meta" style={{ display: 'block' }}>Sin estudios.</li>}</ul>
        <p className="meta" style={{ margin: '6px 0 0' }}>Tu cuenta no ve la historia clínica ni el contenido de los informes en preparación.</p></div>
    </div>
  </div>;
}

// ---------------- Evolución ----------------
function NoteEditor({ ctx, patientId }: { ctx: Ctx; patientId: string }) {
  const { store, user, act } = ctx; const p = D.patientOf(store, patientId);
  const draft = store.notes.find(n => n.patientId === p.id && n.authorId === user.id && n.status === 'borrador');
  const [text, setText] = useState(draft?.text ?? D.NOTE_TEMPLATE); const [saved, setSaved] = useState(!!draft);
  const [fold, setFold] = useState(false); const [rev, setRev] = useState('');
  const area = useRef<HTMLTextAreaElement>(null); const escaped = useRef(false);
  useEffect(() => { const el = area.current; if (!el) return; el.focus(); const i = el.value.indexOf('***'); if (i >= 0) el.setSelectionRange(i, i + 3); }, []);
  const last = D.lastSignedNote(store, p.id);
  const refs = store.reports.filter(r => r.patientId === p.id && D.isSigned(r)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  function write(t: string) { setText(t); setSaved(true); act(s => D.saveNote(s, user, p.id, t)); }
  function bring() {
    let t = text, n = 0, any = false;
    const fromChart: Record<string, string> = { [D.BROUGHT_HEADINGS[0]]: p.risks.join('. '), [D.BROUGHT_HEADINGS[1]]: p.history.join('. '), [D.BROUGHT_HEADINGS[2]]: p.other.join('. '), [D.BROUGHT_HEADINGS[3]]: p.meds.join('. ') };
    for (const h of D.BROUGHT_HEADINGS) {
      const src = last ? D.sectionText(last.text, h) : fromChart[h];
      if (!src || src === '-') continue; any = true;
      const r = D.noteSection(t, h); if (!r) continue;
      const cur = t.slice(r[0], r[1]).trim(); if (cur && cur !== '***' && cur !== '-') continue;
      t = t.slice(0, r[0]) + '[revisar] ' + src + t.slice(r[1]); n++;
    }
    if (n) { write(t); setRev(`${n} ${n === 1 ? 'sección traída' : 'secciones traídas'} de ${last ? `la evolución del ${D.fmtShort(last.date)}` : 'la ficha'} sin revisar. El examen físico no se copia.`); }
    else ctx.toast(any ? 'Esas secciones ya tienen texto tuyo, no las pisé.' : 'No hay antecedentes cargados para traer.');
  }
  function restart() { ctx.confirm('¿Empezar de nuevo?', 'Se borra lo escrito y vuelve la plantilla. Podés deshacerlo enseguida.', 'Empezar de nuevo', () => { write(D.NOTE_TEMPLATE); setRev(''); ctx.toast('Hoja vuelta a la plantilla.'); setTimeout(() => area.current?.focus(), 0); }); }
  function onKey(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    if (e.key === 'Escape') { escaped.current = true; return; }
    if (e.key === 'Tab') {
      if (escaped.current) { escaped.current = false; return; }
      const i = e.shiftKey ? text.lastIndexOf('***', Math.max(0, el.selectionStart - 1)) : text.indexOf('***', el.selectionEnd);
      if (i >= 0) { e.preventDefault(); el.setSelectionRange(i, i + 3); }
      return;
    }
    escaped.current = false;
    if (e.key === ' ') {
      const m = text.slice(0, el.selectionStart).match(/(?:^|\s)(\.[a-z]+)$/);
      if (m && D.PHRASES[m[1]]) {
        e.preventDefault(); const start = el.selectionStart - m[1].length; const ph = D.PHRASES[m[1]];
        write(text.slice(0, start) + ph + ' ' + text.slice(el.selectionEnd)); const j = ph.indexOf('***');
        setTimeout(() => { if (j >= 0) el.setSelectionRange(start + j, start + j + 3); else { const pos = start + ph.length + 1; el.setSelectionRange(pos, pos); } }, 0);
      }
    }
  }
  function sign() {
    if (text.includes('[revisar]')) { ctx.toast('Antes de firmar, revisá lo traído de la evolución anterior.', true); return; }
    const doIt = () => { let made: D.Order[] = []; const ok = act(s => { const before = s.orders.length; const next = D.signNote(D.saveNote(s, user, p.id, text), user, p.id); made = next.orders.slice(before); return next; }, () => `Evolución firmada.${made.length ? ` Le llegó a secretaría: ${made.map(D.orderLabel).join(', ')}.` : ''}`); if (ok) ctx.go({ name: 'chart', patientId: p.id }); };
    if (text.includes('***')) ctx.confirm('Quedan huecos *** sin completar', 'Los huecos vacíos se quitan del texto firmado. ¿Firmás igual?', 'Firmar igual', doIt); else doIt();
  }
  const showRev = text.includes('[revisar]');
  return <div className={'ed2' + (fold ? ' fold' : '')}>
    <div className="paper">
      <div className="tools">
        <button className="btnb g" onClick={bring}>Traer antecedentes y medicación</button>
        <button className="btnb g" onClick={restart}>Empezar de nuevo</button>
        <button className="btnb g" aria-expanded={!fold} aria-controls="refpanel" onClick={() => setFold(v => !v)}>{fold ? 'Mostrar estudios' : 'Ocultar estudios'}</button>
      </div>
      {showRev && <div className="rev" role="status"><span>{rev || 'Hay texto traído de la evolución anterior sin revisar.'}</span><button className="btnb" onClick={() => { write(text.replaceAll('[revisar] ', '').replaceAll('[revisar]', '')); setRev(''); }}>Ya lo revisé</button></div>}
      <label htmlFor="doc" className="keys">Hoja de evolución de {p.name}</label>
      <textarea className="doc" id="doc" ref={area} spellCheck value={text} onChange={e => write(e.target.value)} onKeyDown={onKey} />
      <p className="keys">Tab salta al siguiente ***, Shift+Tab vuelve, Esc y después Tab sale de la hoja. Frases cortas: <b>.sinsx</b> niega síntomas · <b>.efn</b> examen físico normal · <b>.ctl</b> control en meses · <b>.camina</b> capacidad funcional (escribila y un espacio).</p>
      <div className="foot"><span className="meta">{saved ? 'Borrador guardado en este navegador. Solo lo ves vos hasta que lo firmes.' : 'Hoja nueva con la plantilla de Cardiología.'}</span><button className="btnb g" onClick={() => ctx.go({ name: 'chart', patientId: p.id })}>Dejar como borrador</button><button className="btnb" onClick={sign}>Firmar y cerrar</button></div>
    </div>
    <aside className="ref" id="refpanel">
      <h4>Para consultar mientras escribe</h4>
      {last && <div className="q"><b>Última evolución · {D.fmtShort(last.date)} · {D.shortName(last.authorId)}</b>{D.noteBrief(last)}</div>}
      {refs.map(r => <div key={r.id} className="q"><b>{D.PRACTICE_LABEL[r.practice]} · {D.fmtShort(r.date)} · firmado</b>{D.reportHeadline(r)}. {D.reportBrief(r)} <button className="lnk" onClick={() => showPdf(ctx, r)}>Abrir PDF</button></div>)}
      <div className="q"><b>Al firmar</b>Si escribiste un control (por ejemplo «Control en 3 meses»), le llega a la secretaría para dar el turno. Lo que marques en Estudios solicitados queda como pedido.</div>
    </aside>
  </div>;
}

// ---------------- Informe ----------------
function ReportEditor({ ctx, id, onBack }: { ctx: Ctx; id: string; onBack: () => void }) {
  const { store, user, act } = ctx; const r = store.reports.find(x => x.id === id)!;
  const editable = D.can(user, 'editReport', r); const signed = D.isSigned(r); const tpl = D.activeTemplate(store, r.practice);
  const [critical, setCritical] = useState(r.critical ?? ''); const prev = D.previousReport(store, r);
  const last = D.can(user, 'readNotes') ? D.lastSignedNote(store, r.patientId) : undefined;
  function setMeasure(key: string, patch: Partial<D.Measure>) { act(s => D.editReport(s, user, r.id, { measures: r.measures.map(x => x.key === key ? { ...x, ...patch } : x) })); }
  function onKey(e: ReactKeyboardEvent<HTMLTextAreaElement>) { if (e.key !== 'Tab') return; const el = e.currentTarget, t = el.value; const i = e.shiftKey ? t.lastIndexOf('***', Math.max(0, el.selectionStart - 1)) : t.indexOf('***', el.selectionEnd); if (i >= 0) { e.preventDefault(); el.setSelectionRange(i, i + 3); } }
  function discard() { ctx.confirm('¿Volver el texto a la plantilla?', `Se reemplaza lo escrito por la plantilla v${r.templateVersion}. Podés deshacerlo enseguida.`, 'Volver a la plantilla', () => { const t = store.templates.find(t => t.practice === r.practice && t.version === r.templateVersion)?.text ?? ''; act(s => D.editReport(s, user, r.id, { text: t }), 'Texto vuelto a la plantilla.', true); }); }
  function preview() { if (editable) act(s => D.previewReport(s, user, r.id)); showPdf(ctx, r); }
  function sign() { if (r.critical && !r.criticalAckAt) { ctx.toast('Primero confirmá la lectura del hallazgo crítico.', true); return; } act(s => D.signReport(s, user, r.id), `Informe firmado. Entra en la ficha con este texto y la plantilla v${r.templateVersion}.`); }
  return <div className="ed2">
    <div className="paper">
      <div className="steps" aria-label="Estado del informe">{(['borrador', 'vista_previa', 'pendiente_firma', 'firmado', 'entregado'] as D.ReportStatus[]).map(s => <span key={s} className={s === r.status ? 'on' : ''}>{D.REPORT_STATUS_LABEL[s]}</span>)}</div>
      <p className="meta" style={{ margin: 0 }}>Plantilla v{r.templateVersion}{tpl && tpl.version !== r.templateVersion ? ` (hay v${tpl.version}; este informe conserva la suya)` : ''} · preparó {D.shortName(r.preparedBy)}{r.signedBy ? ` · firmó ${D.shortName(r.signedBy)}` : ''}</p>
      {r.measures.length > 0 && <table className="mtab"><thead><tr><th>Medida</th><th>Hoy</th><th>Método</th><th>Previo, misma medida y método</th></tr></thead><tbody>{r.measures.map(x => { const pv = D.previousMeasure(store, r, x.key); return <tr key={x.key}><td>{x.label}</td><td><input aria-label={x.label} inputMode="decimal" value={x.value} disabled={!editable} onChange={e => setMeasure(x.key, { value: e.target.value })} /> {x.unit}</td><td>{x.key === 'fevi' ? <select aria-label="Método de la FEVI" value={x.method} disabled={!editable} onChange={e => setMeasure(x.key, { method: e.target.value as D.Method })}><option>Simpson</option><option>Teichholz</option></select> : x.method || '—'}</td><td>{pv ? `${pv.value} ${x.unit} · ${D.fmtMonth(pv.date)}` : '—'}</td></tr>; })}</tbody></table>}
      <label htmlFor={'txt-' + r.id} className="keys">Texto del informe{editable ? '. Tab salta al siguiente ***.' : ''}</label>
      <textarea className="doc short" id={'txt-' + r.id} value={signed ? r.frozenText ?? r.text : r.text} readOnly={!editable} onChange={e => act(s => D.editReport(s, user, r.id, { text: e.target.value }))} onKeyDown={onKey} />
      {editable && <label className="crit">Hallazgo crítico: le llega al médico tratante y queda pendiente hasta que confirme que lo leyó<input value={critical} placeholder="Vacío si no hay" onChange={e => setCritical(e.target.value)} onBlur={() => { if ((critical.trim() || undefined) !== r.critical) act(s => D.editReport(s, user, r.id, { critical: critical.trim() || undefined })); }} /></label>}
      {r.critical && <div className={'critbox' + (r.criticalAckAt ? ' ok' : '')}>Hallazgo crítico: {r.critical}{r.criticalAckAt ? ` · leído por ${D.shortName(r.criticalAckBy)}` : r.criticalTo ? ` · avisado a ${D.shortName(r.criticalTo)}${r.criticalAt ? ' ' + hm(timeOf(r.criticalAt)) : ''}` : ''}{!r.criticalAckAt && D.can(user, 'signReport') && <button className="btnb s" onClick={() => act(s => D.ackCritical(s, user, r.id), 'Lectura confirmada.')}>Confirmar lectura</button>}</div>}
      <div className="foot"><span className="meta">{signed ? 'Firmado: el texto ya no cambia.' : editable ? 'Se guarda mientras escribís.' : 'Solo lectura.'}</span>
        <button className="btnb g" onClick={onBack}>Volver</button>
        {editable && <button className="btnb g" onClick={discard}>Volver a la plantilla</button>}
        {prev && <button className="btnb g" onClick={() => ctx.dialog({ title: `Comparar · ${D.PRACTICE_LABEL[r.practice]}`, body: <Compare store={store} report={r} /> })}>Comparar con el anterior</button>}
        <button className="btnb g" onClick={preview}>{signed ? 'Ver PDF' : 'Vista previa'}</button>
        {editable && user.role === 'tecnica' && r.status !== 'pendiente_firma' && <button className="btnb" onClick={() => act(s => D.sendToSign(s, user, r.id), 'Enviado a firma. El médico lo ve en su bandeja.', true)}>Enviar a firma</button>}
        {editable && D.can(user, 'signReport') && <button className="btnb" onClick={sign}>Firmar</button>}
      </div>
    </div>
    <aside className="ref">
      <h4>Para consultar mientras escribe</h4>
      {prev ? <div className="q"><b>{D.PRACTICE_LABEL[prev.practice]} anterior · {D.fmtShort(prev.date)}</b>{D.reportHeadline(prev)}. {D.reportBrief(prev)} <button className="lnk" onClick={() => showPdf(ctx, prev)}>Abrir PDF</button></div> : <div className="q"><b>Sin estudio anterior</b>No hay un informe firmado previo de esta práctica.</div>}
      {last && <div className="q"><b>Última evolución · {D.fmtShort(last.date)} · {D.shortName(last.authorId)}</b>{D.noteBrief(last)}</div>}
      <div className="q"><b>Al firmar</b>El PDF guarda este texto y la plantilla v{r.templateVersion}. Cambiar la plantilla después no lo toca. Hasta la firma, la secretaría no lo ve.</div>
    </aside>
  </div>;
}

function StudyView({ ctx, visitId }: { ctx: Ctx; visitId: string }) {
  const { store, user, act } = ctx; const v = store.visits.find(x => x.id === visitId)!; const p = D.patientOf(store, v.patientId);
  const [tab, setTab] = useState(0); const practice = v.practices[tab];
  const rep = store.reports.find(r => r.patientId === p.id && r.practice === practice && r.date === store.day && !r.external);
  const arrived = v.status === 'llego' || v.status === 'en_atencion' || v.status === 'atendido';
  const prev = store.reports.filter(r => r.patientId === p.id && r.practice === practice && D.isSigned(r) && !r.external).sort((a, b) => b.date.localeCompare(a.date))[0];
  function start() { act(s => D.createReport(s, user, p.id, practice, v.id), `Informe de ${D.PRACTICE_LABEL[practice]} empezado con la plantilla vigente.`); }
  function finish() {
    const pend = D.pendingForVisit(store, v.id); const doIt = () => { if (act(s => D.finishVisit(s, user, v.id), pend.length ? `Estudio terminado. ${pend.length === 1 ? 'Un informe queda' : `${pend.length} informes quedan`} en tu bandeja sin firmar.` : 'Estudio terminado.')) ctx.go({ name: 'home' }); };
    if (!pend.length) { doIt(); return; }
    ctx.confirm('¿Terminar el estudio con informes sin firmar?', <><p>La atención se cierra, pero esto sigue en tu bandeja hasta que lo firmes:</p><ul style={{ listStyle: 'disc', paddingLeft: 18 }}>{pend.map(r => <li key={r.id}>{D.PRACTICE_LABEL[r.practice]}: {D.REPORT_STATUS_LABEL[r.status].toLowerCase()}</li>)}</ul></>, 'Terminar igual', doIt);
  }
  return <div className="main">
    <div className="banner"><div><h3>{p.name}</h3><div className="d">{D.ageOf(p.birth, store.day)} a · {p.insurance} · turno {v.time} · {D.VISIT_STATUS_LABEL[v.status]}{v.arrivedAt ? ` ${hm(v.arrivedAt)}` : ''}</div></div>
      {p.alerts.map(a => <span key={a} className="alert">{a}</span>)}
      <button className="btnb g" style={{ marginLeft: 'auto' }} onClick={() => ctx.openPatient(p.id)}>Ver ficha</button>
      <button className="btnb" disabled={!arrived || v.status === 'atendido'} onClick={finish}>Terminar estudio</button></div>
    {!arrived && <div className="rev" role="status">Esperando la llegada. La marca la secretaría; hasta entonces no se puede empezar el informe.</div>}
    {v.practices.length > 1 && <div><div className="segb" role="group" aria-label="Prácticas de la orden">{v.practices.map((x, i) => <button key={x} aria-pressed={i === tab} onClick={() => setTab(i)}>Práctica {i + 1} · {D.PRACTICE_LABEL[x]}</button>)}</div></div>}
    {rep ? <div className="box" style={{ padding: 0, overflow: 'hidden' }}><ReportEditor key={rep.id} ctx={ctx} id={rep.id} onBack={() => ctx.go({ name: 'home' })} /></div>
      : <div className="box"><h4>{D.PRACTICE_LABEL[practice]}</h4><p style={{ margin: '0 0 10px' }}>La calculadora ya trae al paciente y la práctica: no hace falta volver a cargarlos.{prev ? ` Trae al lado el estudio del ${D.fmtMonth(prev.date)} para comparar, solo con la misma medida y el mismo método.` : ''}</p><button className="btnb" disabled={!arrived} onClick={start}>Empezar informe</button></div>}
  </div>;
}

function showPdf(ctx: Ctx, r: Report) { ctx.dialog({ title: `${D.PRACTICE_LABEL[r.practice]} · ${D.patientOf(ctx.store, r.patientId).name}`, body: <PdfView store={ctx.store} report={r} /> }); }
function PdfView({ store, report: r }: { store: Store; report: Report }) {
  const p = D.patientOf(store, r.patientId); const text = r.frozenText ?? r.text; const signed = D.isSigned(r);
  const url = useMemo(() => r.external ? r.external.pdf : pdfDataUrl(D.reportPdf(store, r)), [store, r]);
  const name = `${D.PRACTICE_LABEL[r.practice]} ${p.name} ${r.date}.pdf`.replace(/[^\w .-]/g, '');
  const rows = r.measures.filter(x => x.value).map(x => ({ x, pv: D.previousMeasure(store, r, x.key) }));
  const prevDate = rows.find(o => o.pv)?.pv?.date;
  return <div style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
    <div className="pdf" role="document" aria-label={`Informe de ${D.PRACTICE_LABEL[r.practice]}`} style={{ width: '100%' }}>
      <div className="hd"><div><h4>{D.PRACTICE_LABEL[r.practice]}</h4>{r.external ? r.external.place : D.CENTER}</div><div>{p.name} · {D.ageOf(p.birth, r.date)} a<br />{D.fmtDate(r.date)} {!signed && <span className="stamp">{r.status === 'pendiente_firma' ? 'PENDIENTE DE FIRMA' : 'BORRADOR'}</span>}</div></div>
      {rows.length > 0 && <table><thead><tr><th>Medida</th><th>Hoy</th><th>{prevDate ? `Previo ${D.fmtMonth(prevDate)}, mismo método` : 'Previo, mismo método'}</th></tr></thead><tbody>{rows.map(({ x, pv }) => <tr key={x.key}><td>{x.label}{x.key === 'fevi' ? ` (${x.method})` : ''}</td><td>{x.value}{x.unit ? ' ' + x.unit : ''}</td><td>{pv ? `${pv.value}${x.unit ? ' ' + x.unit : ''}${pv.date !== prevDate ? ` (${D.fmtMonth(pv.date)})` : ''}` : '—'}</td></tr>)}</tbody></table>}
      {text.split('\n').map((l, i) => <p key={i}>{l.startsWith('Conclusión:') ? <><b>Conclusión:</b>{l.slice(11)}</> : l}</p>)}
      {r.critical && <p><b>Hallazgo crítico avisado a {D.accountName(r.criticalTo)}{r.criticalAt ? ` ${hm(timeOf(r.criticalAt))}` : ''}{r.criticalAckAt ? `, leído por ${D.accountName(r.criticalAckBy)}` : ''}.</b></p>}
      <div className="sig">{r.external ? 'Estudio hecho en otro centro. El PDF original queda adjunto.' : signed ? `Firmado por ${D.accountName(r.signedBy)} · ${D.fmtDate(r.signedAt!)}${timeOf(r.signedAt) ? ' ' + timeOf(r.signedAt) : ''} · plantilla ${D.PRACTICE_LABEL[r.practice]} v${r.templateVersion}` : `${D.account(r.preparedBy)?.role === 'tecnica' ? `Preparó: ${D.accountName(r.preparedBy)}, técnica. ` : ''}Falta la firma de un médico`}</div>
    </div>
    <a className="lnk" href={url} download={name}>Descargar {r.external ? 'el PDF original' : 'este PDF'}</a>
  </div>;
}
function Compare({ store, report: r }: { store: Store; report: Report }) {
  const prev = D.previousReport(store, r); if (!prev) return <p className="meta">No hay un informe anterior firmado de esta práctica.</p>;
  return <div className="box"><table className="mtab"><thead><tr><th>Medida</th><th>{D.fmtShort(r.date)}</th><th>{D.fmtDate(prev.date)}</th></tr></thead><tbody>{r.measures.map(x => { const o = prev.measures.find(y => y.key === x.key); const same = o && o.method === x.method; return <tr key={x.key}><td>{x.label}{x.method && x.key === 'fevi' ? ` (${x.method})` : ''}</td><td>{x.value || '—'} {x.value && x.unit}</td><td>{o?.value ? (same ? `${o.value} ${x.unit}` : <span className="meta">{o.value} ({o.method}): otro método, no se compara</span>) : '—'}</td></tr>; })}</tbody></table>
    <p className="meta" style={{ margin: '8px 0' }}>Sin flechas ni colores automáticos: la lectura es del médico.</p>
    <h4>Conclusión anterior</h4><p style={{ margin: 0 }}>{(prev.frozenText ?? prev.text).split('\n').find(l => l.startsWith('Conclusión')) ?? prev.frozenText}</p></div>;
}

// ---------------- Dirección ----------------
function Templates({ ctx }: { ctx: Ctx }) {
  const { store } = ctx; const [practice, setPractice] = useState<Practice>('eco_doppler'); const cur = D.activeTemplate(store, practice)!;
  return <div className="main"><div className="box">
    <div className="filters" role="group" aria-label="Práctica">{([...D.ECO_PRACTICES, ...D.TECH_PRACTICES] as Practice[]).map(x => <button key={x} aria-pressed={practice === x} onClick={() => setPractice(x)}>{D.PRACTICE_LABEL[x]}</button>)}</div>
    <p className="meta">Versión vigente v{cur.version}, publicada por {D.shortName(cur.publishedBy)}. Publicar una versión nueva no cambia los informes firmados ni los empezados: cada uno conserva la suya.</p>
    <TemplateEditor key={practice + cur.version} ctx={ctx} practice={practice} current={cur} />
    <h4 style={{ marginTop: 12 }}>Versiones</h4><ul>{store.templates.filter(t => t.practice === practice).sort((a, b) => b.version - a.version).map(t => <li key={t.version}>v{t.version} · {D.fmtDate(t.publishedAt)} · {D.shortName(t.publishedBy)} · {store.reports.filter(r => r.practice === practice && r.templateVersion === t.version).length} informes</li>)}</ul>
  </div></div>;
}
function TemplateEditor({ ctx, practice, current: cur }: { ctx: Ctx; practice: Practice; current: D.Template }) {
  const [text, setText] = useState(cur.text);
  return <><label className="keys" htmlFor="tpl">Texto de la plantilla</label><textarea id="tpl" className="doc short" value={text} onChange={e => setText(e.target.value)} />
    <div className="foot" style={{ marginTop: 8 }}><span className="meta" /><button className="btnb" disabled={text === cur.text} onClick={() => ctx.act(s => D.publishTemplate(s, ctx.user, practice, text), `Publicada v${cur.version + 1}.`, true)}>Publicar v{cur.version + 1}</button></div></>;
}
function Audit({ ctx }: { ctx: Ctx }) {
  const rows = [...ctx.store.audit].reverse();
  return <div className="main"><div className="box"><table className="mtab"><thead><tr><th>Hora</th><th>Cuenta</th><th>Acción</th><th>Paciente</th></tr></thead><tbody>{rows.map((a, i) => <tr key={i}><td>{new Date(a.at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</td><td>{D.shortName(a.userId)}</td><td>{a.action}</td><td>{a.patientId ? D.patientOf(ctx.store, a.patientId).name : ''}</td></tr>)}{!rows.length && <tr><td colSpan={4} className="meta">Todavía no hay movimientos hoy.</td></tr>}</tbody></table></div></div>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return <div className="ovl" onClick={onClose}><div className="dlg" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}><div className="hd"><b>{title}</b><button className="btnb g s" aria-label="Cerrar" onClick={onClose}>×</button></div><div className="bd">{children}</div></div></div>;
}
