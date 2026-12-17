import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/consultorio/data.ts';
const [quiroga, sosa, rios, acosta] = D.ACCOUNTS;
const day = '2026-12-17';
const fresh = () => D.seed(day);
const rep = (s, id) => s.reports.find(r => r.id === id);

test('las cuatro cuentas de la propuesta, con sus modos', () => {
  assert.deepEqual(D.ACCOUNTS.map(a => a.user), ['aquiroga', 'msosa', 'prios', 'lacosta']);
  assert.deepEqual(sosa.modes, ['consultorio', 'ecografista']);
  assert.equal(sosa.direccion, true);
  assert.equal(D.accountByUser(' AQUIROGA '), quiroga);
});
test('permisos por cuenta, no por pantalla', () => {
  const s = fresh();
  assert.throws(() => D.saveNote(s, rios, 'p-ferreyra', 'x'), D.PermissionError);
  assert.throws(() => D.saveNote(s, acosta, 'p-ferreyra', 'x'), D.PermissionError);
  assert.throws(() => D.signReport(s, rios, 'r-castro-holter'), D.PermissionError);
  assert.throws(() => D.markArrival(s, quiroga, 'v-ibanez-eco', 'llego'), D.PermissionError);
  assert.throws(() => D.publishTemplate(s, quiroga, 'eco_doppler', 'x'), D.PermissionError);
  assert.doesNotThrow(() => D.publishTemplate(s, sosa, 'eco_doppler', 'x'));
});
test('secretaría no ve evoluciones ni informes sin firmar', () => {
  const s = fresh();
  assert.equal(D.timeline(s, acosta, 'p-ferreyra').some(i => i.kind === 'c'), false);
  assert.equal(D.timeline(s, quiroga, 'p-ferreyra').some(i => i.kind === 'c'), true);
  assert.equal(D.canSeeReport(acosta, rep(s, 'r-castro-holter')), false);
  assert.equal(D.canSeeReport(acosta, rep(s, 'r-fe-eco')), true);
});
test('bandeja de la Dra. Quiroga como en la propuesta', () => {
  const b = D.reportInbox(fresh(), quiroga);
  assert.deepEqual([b.critico.length, b.borrador.length, b.pendiente_firma.length, b.sin_resultado.length], [1, 2, 3, 1]);
  assert.equal(b.critico[0].id, 'r-molina-holter');
  assert.equal(b.sin_resultado[0].id, 'o-be-ergo');
});
test('el crítico se lee antes de firmar', () => {
  let s = fresh();
  assert.throws(() => D.signReport(s, quiroga, 'r-molina-holter'));
  s = D.ackCritical(s, quiroga, 'r-molina-holter');
  s = D.signReport(s, quiroga, 'r-molina-holter');
  assert.equal(rep(s, 'r-molina-holter').status, 'firmado');
});
test('no se firma sin vista previa ni con *** pendientes', () => {
  const s = fresh();
  assert.throws(() => D.signReport(s, quiroga, 'r-luna-eco'), /vista previa/);
  assert.throws(() => D.signReport(s, quiroga, 'r-ortiz-vc'), /\*\*\*/);
});
test('la plantilla nueva no cambia un informe firmado', () => {
  let s = fresh();
  const before = rep(s, 'r-fe-eco');
  s = D.publishTemplate(s, sosa, 'eco_doppler', 'Plantilla v4 ***');
  assert.equal(D.activeTemplate(s, 'eco_doppler').version, 4);
  assert.equal(rep(s, 'r-fe-eco').templateVersion, before.templateVersion);
  assert.equal(rep(s, 'r-fe-eco').frozenText, before.frozenText);
});
test('el previo se muestra solo con la misma medida y el mismo método', () => {
  let s = fresh();
  s = D.markArrival(s, acosta, 'v-ibanez-eco', 'llego');
  s = D.createReport(s, sosa, 'p-ibanez', 'eco_doppler', 'v-ibanez-eco');
  const r = s.reports.at(-1);
  assert.equal(D.previousMeasure(s, r, 'fevi').value, '60');
  s = D.editReport(s, sosa, r.id, { measures: r.measures.map(m => m.key === 'fevi' ? { ...m, method: 'Teichholz' } : m) });
  assert.equal(D.previousMeasure(s, s.reports.at(-1), 'fevi').value, '55');
});
test('un pedido sin turno a los 60 días queda como no realizado', () => {
  const s = fresh();
  const o = id => s.orders.find(o => o.id === id);
  assert.equal(D.effectiveOrderStatus(o('o-fe-lab'), day), 'no_realizado');
  assert.equal(D.effectiveOrderStatus(o('o-be-ergo'), day), 'solicitado');
});
test('búsqueda por DNI con o sin puntos', () => {
  const s = fresh();
  assert.equal(D.searchPatients(s, '99412876')[0].id, 'p-ferreyra');
  assert.equal(D.searchPatients(s, '99.412')[0].id, 'p-ferreyra');
  assert.equal(D.searchPatients(s, 'ibáñez')[0].id, 'p-ibanez');
});
test('firmar evolución: bloquea [revisar] y crea el control para secretaría', () => {
  let s = fresh();
  const text = D.NOTE_TEMPLATE.replace('CONCLUSIÓN\n***', 'CONCLUSIÓN\nControl en 3 meses con laboratorio.');
  s = D.saveNote(s, quiroga, 'p-ferreyra', '[revisar] HTA\n' + text);
  assert.throws(() => D.signNote(s, quiroga, 'p-ferreyra'), /revis/i);
  s = D.saveNote(s, quiroga, 'p-ferreyra', text);
  const n = s.orders.length;
  s = D.signNote(s, quiroga, 'p-ferreyra');
  const made = s.orders.slice(n);
  assert.ok(made.some(o => o.practice === 'consulta' && o.fromNote));
  assert.ok(!s.notes.find(x => x.patientId === 'p-ferreyra' && x.status === 'firmada' && x.date === day).text.includes('***'));
});
test('PDF válido con tabla de referencias', () => {
  const pdf = D.reportPdf(fresh(), rep(fresh(), 'r-fe-eco'));
  const txt = typeof pdf === 'string' ? pdf : new TextDecoder('latin1').decode(pdf);
  assert.ok(txt.startsWith('%PDF-1.'));
  const xref = Number(txt.match(/startxref\s+(\d+)/)[1]);
  assert.equal(txt.slice(xref, xref + 4), 'xref');
});
test('el recorrido arranca pendiente', () => {
  const c = D.dayChecks(fresh());
  assert.equal(c.length, 9);
  assert.ok(c.every(x => !x.done));
});
test('una sección vacía no se lleva el texto de la siguiente', () => {
  const t = 'ESTUDIOS SOLICITADOS\n\nCONCLUSIÓN\nControl en 3 meses con laboratorio.';
  assert.equal(D.sectionText(t, 'ESTUDIOS SOLICITADOS'), '');
  assert.equal(D.sectionText(t, 'CONCLUSIÓN'), 'Control en 3 meses con laboratorio.');
});
