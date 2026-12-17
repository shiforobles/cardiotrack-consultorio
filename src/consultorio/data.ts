// Consultorio de prueba: un día completo con cuentas separadas y datos inventados.
// Copia las personas, casos y pantallas de la propuesta aprobada. Nada se conecta a Supabase ni a datos reales.
import { buildPdf, wrapLines, pdfDataUrl } from './pdf.ts';
import type { PdfLine } from './pdf.ts';

export type Role = 'medico' | 'tecnica' | 'secretaria';
export type Mode = 'consultorio' | 'ecografista' | 'tecnica' | 'secretaria';
export type Account = { id: string; name: string; short: string; user: string; role: Role; modes: Mode[]; direccion?: boolean };
export type Practice = 'consulta' | 'eco_doppler' | 'vasos_cuello' | 'venoso_mmii' | 'renal' | 'ete' | 'holter' | 'mapa' | 'ergometria' | 'laboratorio';
export type VisitStatus = 'turno' | 'llego' | 'en_atencion' | 'atendido' | 'ausente';
export type ReportStatus = 'borrador' | 'vista_previa' | 'pendiente_firma' | 'firmado' | 'entregado';
export type OrderStatus = 'solicitado' | 'turno' | 'realizado' | 'informado' | 'no_realizado';
export type Method = '' | 'Simpson' | 'Teichholz' | 'Doppler' | 'Holter 24 h' | 'MAPA 24 h';
export type Measure = { key: string; label: string; unit: string; value: string; method: Method };
export type Patient = { id: string; name: string; dni: string; birth: string; sex: 'F' | 'M'; insurance: string; phone: string; attending: string[]; alerts: string[]; risks: string[]; history: string[]; other: string[]; meds: string[] };
export type Note = { id: string; patientId: string; authorId: string; date: string; text: string; status: 'borrador' | 'firmada'; signedAt?: string; title?: string; brief?: string };
export type Report = { id: string; patientId: string; practice: Practice; orderId?: string; visitId?: string; date: string; status: ReportStatus; templateVersion: number; text: string; measures: Measure[]; preparedBy: string; previewed?: boolean; signedBy?: string; signedAt?: string; frozenText?: string; deliveredAt?: string; deliveredBy?: string; critical?: string; criticalTo?: string; criticalAt?: string; criticalAckBy?: string; criticalAckAt?: string; headline?: string; brief?: string; external?: { place: string; pdf: string } };
export type Order = { id: string; patientId: string; practice: Practice; requestedBy: string; date: string; status: OrderStatus; scheduledFor?: string; note?: string; fromNote?: boolean };
export type Visit = { id: string; patientId: string; time: string; practices: Practice[]; professionalId: string; status: VisitStatus; reason: string; confirmed: boolean; arrivedAt?: string; adminNote?: string; placement?: { device: string; at: string; removeAt: string; by: string } };
export type Template = { practice: Practice; version: number; text: string; publishedAt: string; publishedBy: string };
export type AuditEntry = { at: string; userId: string; action: string; patientId?: string };
export type Store = { schema: 2; day: string; patients: Patient[]; notes: Note[]; reports: Report[]; orders: Order[]; visits: Visit[]; templates: Template[]; audit: AuditEntry[] };

export const STORE_KEY = 'cardiotrack:consultorio:dia:v2';
export const CENTER = 'Consultorio Cardio Norte';
export const ACCOUNTS: Account[] = [
  { id: 'u-quiroga', name: 'Dra. Ana Quiroga', short: 'Dra. Quiroga', user: 'aquiroga', role: 'medico', modes: ['consultorio', 'ecografista'] },
  { id: 'u-sosa', name: 'Dr. Martín Sosa', short: 'Dr. Sosa', user: 'msosa', role: 'medico', modes: ['consultorio', 'ecografista'], direccion: true },
  { id: 'u-rios', name: 'Paula Ríos', short: 'P. Ríos', user: 'prios', role: 'tecnica', modes: ['tecnica'] },
  { id: 'u-acosta', name: 'Laura Acosta', short: 'Laura', user: 'lacosta', role: 'secretaria', modes: ['secretaria'] },
];
export const MODE_LABEL: Record<Mode, string> = { consultorio: 'Consultorio', ecografista: 'Ecografista', tecnica: 'Técnica', secretaria: 'Secretaría' };
export const MODE_HELP: Record<Mode, string> = { consultorio: 'Turnos del día, ficha y nueva evolución', ecografista: 'Estudios del día y calculadora de cada uno', tecnica: 'Holter, MAPA y ergometría', secretaria: 'Llegadas y pendientes de turno' };
export const PRACTICE_LABEL: Record<Practice, string> = { consulta: 'Consulta', eco_doppler: 'Eco Doppler cardíaco', vasos_cuello: 'Doppler de vasos de cuello', venoso_mmii: 'Doppler venoso de miembros inferiores', renal: 'Doppler renal', ete: 'Ecocardiograma transesofágico', holter: 'Holter 24 h', mapa: 'MAPA 24 h', ergometria: 'Ergometría', laboratorio: 'Laboratorio' };
const PRACTICE_SHORT: Record<Practice, string> = { consulta: 'la consulta', eco_doppler: 'el ecocardiograma', vasos_cuello: 'el Doppler de vasos de cuello', venoso_mmii: 'el Doppler venoso', renal: 'el Doppler renal', ete: 'el transesofágico', holter: 'el Holter', mapa: 'el MAPA', ergometria: 'la ergometría', laboratorio: 'el laboratorio' };
export const ECO_PRACTICES: Practice[] = ['eco_doppler', 'vasos_cuello', 'venoso_mmii', 'renal', 'ete'];
export const TECH_PRACTICES: Practice[] = ['holter', 'mapa', 'ergometria'];
export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = { borrador: 'Borrador privado', vista_previa: 'Vista previa', pendiente_firma: 'Pendiente de firma', firmado: 'Firmado', entregado: 'Entregado' };
export const VISIT_STATUS_LABEL: Record<VisitStatus, string> = { turno: 'Con turno', llego: 'Llegó', en_atencion: 'En atención', atendido: 'Atendido', ausente: 'Ausente' };
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = { solicitado: 'Para dar turno', turno: 'Con turno', realizado: 'Realizado', informado: 'Informado', no_realizado: 'No realizado' };
export const ORDER_EXPIRY_DAYS = 60;
export const account = (id: string) => ACCOUNTS.find(a => a.id === id);
export const accountByUser = (user: string) => ACCOUNTS.find(a => a.user === user.trim().toLowerCase());
export const accountName = (id?: string) => (id && account(id)?.name) || 'Sin asignar';
export const shortName = (id?: string) => (id && account(id)?.short) || 'Sin asignar';
export const withArticle = (id?: string) => { const s = shortName(id); return s.startsWith('Dra.') ? `la ${s}` : s.startsWith('Dr.') ? `el ${s}` : s; };
export const isSigned = (r: Report) => r.status === 'firmado' || r.status === 'entregado';

// ---------- Permisos: dependen del rol, no del modo ni de la pantalla ----------
export type Action = 'readNotes' | 'writeNotes' | 'readClinical' | 'editReport' | 'signReport' | 'createOrder' | 'scheduleOrder' | 'markArrival' | 'deliver' | 'placeDevice' | 'publishTemplate' | 'readAudit' | 'attendVisit';
export function can(user: Account, action: Action, report?: Report): boolean {
  const r = user.role;
  switch (action) {
    case 'readNotes': case 'writeNotes': case 'signReport': case 'createOrder': case 'attendVisit': return r === 'medico';
    case 'readClinical': return r === 'medico' || r === 'tecnica';
    case 'editReport':
      if (!report || isSigned(report) || report.external) return false;
      return r === 'medico' || (r === 'tecnica' && TECH_PRACTICES.includes(report.practice));
    case 'placeDevice': return r === 'tecnica' || r === 'medico';
    case 'scheduleOrder': case 'markArrival': case 'deliver': return r === 'secretaria';
    case 'publishTemplate': case 'readAudit': return r === 'medico' && !!user.direccion;
  }
}
export class PermissionError extends Error { constructor(what: string) { super(`Tu cuenta no puede ${what}.`); this.name = 'PermissionError'; } }
function need(user: Account, action: Action, what: string, report?: Report) { if (!can(user, action, report)) throw new PermissionError(what); }
export function canSeeReport(user: Account, rep: Report) { return can(user, 'readClinical') || isSigned(rep); }

// ---------- Fechas ----------
export const todayIso = () => new Date().toLocaleDateString('en-CA');
export function addDays(iso: string, days: number) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); }
export function addMonths(iso: string, months: number) { const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + months); return d.toLocaleDateString('en-CA'); }
export function daysBetween(a: string, b: string) { return Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 86400000); }
export const fmtDate = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
export const fmtShort = (iso: string) => fmtDate(iso).slice(0, 5);
export const fmtMonth = (iso: string) => fmtDate(iso).slice(3);
const WEEKDAY = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const fmtToday = (iso: string) => `${WEEKDAY[new Date(iso + 'T12:00:00').getDay()]} ${fmtShort(iso)}`;
export const ageOf = (birth: string, on: string) => { const b = new Date(birth + 'T12:00:00'), t = new Date(on + 'T12:00:00'); let a = t.getFullYear() - b.getFullYear(); if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--; return a; };
const nowTime = () => new Date().toTimeString().slice(0, 5);
const stamp = () => new Date().toISOString();
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

// ---------- Plantillas ----------
export const NOTE_HEADINGS = ['FACTORES DE RIESGO', 'ANTECEDENTES PATOLÓGICOS CARDIOVASCULARES', 'OTRAS ENFERMEDADES', 'MEDICACIÓN HABITUAL', 'MOTIVO DE CONSULTA', 'ACTIVIDAD DIARIA', 'SÍNTOMAS CARDIOVASCULARES', 'SIGNOS VITALES', 'EXAMEN FÍSICO', 'EVOLUCIÓN', 'ESTUDIOS SOLICITADOS', 'CONCLUSIÓN'];
const NOTE_BODY: Record<string, string> = { 'ACTIVIDAD DIARIA': 'Camina *** cuadras. Capacidad funcional *** METs.', 'SIGNOS VITALES': 'TA *** mmHg · FC *** lpm · SatO2 *** % · Peso *** kg' };
export const NOTE_TEMPLATE = NOTE_HEADINGS.map(h => h + '\n' + (NOTE_BODY[h] ?? '***')).join('\n\n');
export const BROUGHT_HEADINGS = NOTE_HEADINGS.slice(0, 4);
export const PHRASES: Record<string, string> = {
  '.sinsx': 'Niega disnea, angor, palpitaciones y síncope.',
  '.efn': 'R1 R2 normofonéticos, sin soplos. Sin ingurgitación yugular. Pulsos periféricos presentes y simétricos. Sin edemas.',
  '.ctl': 'Control en *** meses con ***.',
  '.camina': 'Camina *** cuadras sin síntomas. Sube *** pisos por escalera.',
};
export function noteSection(text: string, heading: string): [number, number] | null {
  const s = text.indexOf(heading + '\n'); if (s < 0) return null;
  const a = s + heading.length + 1; let b = text.indexOf('\n\n', a - 1); if (b < 0) b = text.length; return [a, Math.max(a, b)];
}
export const sectionText = (text: string, heading: string) => { const r = noteSection(text, heading); return r ? text.slice(r[0], r[1]).trim() : ''; };
const noteText = (parts: Partial<Record<string, string>>) => NOTE_HEADINGS.map(h => h + '\n' + (parts[h] ?? '-')).join('\n\n');

const TEMPLATE_TEXT: Record<Practice, string> = {
  consulta: '', laboratorio: '',
  eco_doppler: `Ventrículo izquierdo de diámetros ***. Espesores parietales ***.
Función sistólica global ***. Motilidad parietal: ***.
Patrón de llenado diastólico ***.
Aurícula izquierda ***. Cavidades derechas ***.
Válvulas: ***.
Pericardio: ***.
Conclusión: ***`,
  vasos_cuello: `Arterias carótidas comunes: ***.
Bifurcaciones y carótidas internas: ***.
Arterias vertebrales: flujo anterógrado ***.
Conclusión: ***`,
  venoso_mmii: `Sistema venoso profundo: ***.
Sistema venoso superficial: ***.
Conclusión: ***`,
  renal: `Arterias renales: ***.
Índices de resistencia: ***.
Conclusión: ***`,
  ete: `Orejuela izquierda: ***.
Septum interauricular: ***.
Válvulas: ***.
Conclusión: ***`,
  holter: `Ritmo de base: ***.
Frecuencia cardíaca: ***.
Extrasistolia ventricular: ***. Extrasistolia supraventricular: ***.
Pausas: ***.
Correlación con síntomas del diario: ***.
Conclusión: ***`,
  mapa: `Registro válido con *** lecturas.
Promedio de 24 horas: *** mmHg. Diurno: *** mmHg. Nocturno: *** mmHg.
Descenso nocturno: ***.
Conclusión: ***`,
  ergometria: `Protocolo: ***.
Carga máxima: *** METs. FC máxima: *** % de la teórica.
Síntomas y cambios del ST: ***.
Conclusión: ***`,
};
const MEASURES: Record<Practice, Omit<Measure, 'value'>[]> = {
  consulta: [], laboratorio: [], venoso_mmii: [],
  eco_doppler: [
    { key: 'ddvi', label: 'DDVI', unit: 'mm', method: '' }, { key: 'siv', label: 'Septum', unit: 'mm', method: '' }, { key: 'pp', label: 'Pared posterior', unit: 'mm', method: '' },
    { key: 'fevi', label: 'FEVI', unit: '%', method: 'Simpson' }, { key: 'ai', label: 'Aurícula izquierda', unit: 'mm', method: '' },
    { key: 'ee', label: "E/e' promedio", unit: '', method: 'Doppler' }, { key: 'psap', label: 'PSAP', unit: 'mmHg', method: 'Doppler' },
  ],
  vasos_cuello: [{ key: 'vps_aci_d', label: 'VPS ACI derecha', unit: 'cm/s', method: 'Doppler' }, { key: 'vps_aci_i', label: 'VPS ACI izquierda', unit: 'cm/s', method: 'Doppler' }, { key: 'eim', label: 'EIM máximo', unit: 'mm', method: '' }],
  renal: [{ key: 'ir_d', label: 'IR riñón derecho', unit: '', method: 'Doppler' }, { key: 'ir_i', label: 'IR riñón izquierdo', unit: '', method: 'Doppler' }],
  ete: [{ key: 'fevi', label: 'FEVI', unit: '%', method: 'Simpson' }, { key: 'v_or', label: 'Velocidad de la orejuela', unit: 'cm/s', method: 'Doppler' }],
  holter: [{ key: 'fc_media', label: 'FC media', unit: 'lpm', method: 'Holter 24 h' }, { key: 'ev', label: 'EV', unit: '%', method: 'Holter 24 h' }, { key: 'pausa', label: 'Pausa máxima', unit: 's', method: 'Holter 24 h' }],
  mapa: [{ key: 'pa24', label: 'PA 24 h', unit: 'mmHg', method: 'MAPA 24 h' }, { key: 'pan', label: 'PA nocturna', unit: 'mmHg', method: 'MAPA 24 h' }],
  ergometria: [{ key: 'mets', label: 'Carga máxima', unit: 'METs', method: '' }, { key: 'fcmax', label: 'FC máxima', unit: '%', method: '' }],
};
export const emptyMeasures = (p: Practice): Measure[] => MEASURES[p].map(m => ({ ...m, value: '' }));
export function activeTemplate(s: Store, practice: Practice): Template | undefined { return s.templates.filter(t => t.practice === practice).sort((a, b) => b.version - a.version)[0]; }

// ---------- Datos inventados (los mismos de la propuesta) ----------
const m = (p: Practice, values: Record<string, string>, method?: Partial<Record<string, Method>>): Measure[] => emptyMeasures(p).map(x => ({ ...x, value: values[x.key] ?? '', method: method?.[x.key] ?? x.method }));
const P = (id: string, name: string, dni: string, birth: string, sex: 'F' | 'M', insurance: string, extra: Partial<Patient> = {}): Patient => ({ id, name, dni, birth, sex, insurance, phone: '11 5555-0' + dni.slice(-3), attending: [], alerts: [], risks: [], history: [], other: [], meds: [], ...extra });
export function seed(day = todayIso()): Store {
  const d = (n: number) => addDays(day, n);
  const patients: Patient[] = [
    P('p-ferreyra', 'Ferreyra, Marta Inés', '99.412.876', '1958-03-09', 'F', 'Ejemplo Salud', { attending: ['u-quiroga', 'u-sosa'], alerts: ['Alergia: penicilina', 'Anticoagulada'], risks: ['HTA', 'Dislipemia', 'Ex tabaquista', 'Sedentarismo'], history: ['FA paroxística (2025)', 'HVI leve'], other: ['Hipotiroidismo', 'Colecistectomía (2010)'], meds: ['Apixabán 5 mg c/12 h', 'Bisoprolol 5 mg/día', 'Losartán 50 mg c/12 h', 'Atorvastatina 20 mg/día', 'Levotiroxina 50 mcg/día'] }),
    P('p-ferrari', 'Ferrari, Juan Pablo', '99.230.114', '1971-08-02', 'M', 'Ejemplo Salud', { attending: ['u-quiroga'], risks: ['Tabaquismo'] }),
    P('p-benitez', 'Benítez, Hugo', '99.118.402', '1956-05-21', 'M', 'Plan Ejemplo 210', { attending: ['u-quiroga'], risks: ['HTA', 'Diabetes'], history: ['Angioplastia con stent a DA (2026)'], meds: ['AAS 100 mg/día', 'Clopidogrel 75 mg/día', 'Rosuvastatina 20 mg/día', 'Metformina 850 mg c/12 h'] }),
    P('p-rossi', 'Rossi, Clara', '99.507.661', '1998-11-14', 'F', 'Particular', { attending: ['u-quiroga'] }),
    P('p-molina', 'Molina, Estela', '99.044.390', '1952-02-27', 'F', 'Ejemplo Salud', { attending: ['u-quiroga'], risks: ['HTA'], history: ['Mareos y presíncope (2026)'], meds: ['Amlodipina 5 mg/día'] }),
    P('p-castro', 'Castro, Elena', '99.331.027', '1963-07-30', 'F', 'Plan Ejemplo 210', { attending: ['u-sosa'], risks: ['HTA'] }),
    P('p-rivas', 'Rivas, Oscar', '99.274.815', '1969-12-05', 'M', 'Ejemplo Salud', { attending: ['u-sosa'], risks: ['HTA', 'Obesidad'] }),
    P('p-vera', 'Vera, Ángel', '99.620.448', '1975-04-18', 'M', 'Particular', { attending: ['u-sosa'], risks: ['HTA'] }),
    P('p-ibanez', 'Ibáñez, Carlos', '99.187.553', '1959-04-11', 'M', 'Ejemplo Salud', { attending: ['u-sosa'], risks: ['HTA', 'Dislipemia', 'Ex tabaquista'], history: ['Cardiopatía hipertensiva'], other: ['Hipotiroidismo'], meds: ['Enalapril 10 mg c/12 h', 'Atorvastatina 40 mg/día', 'Levotiroxina 75 mcg/día'] }),
    P('p-paz', 'Paz, Néstor', '99.377.888', '1961-09-08', 'M', 'Particular', { attending: ['u-sosa'], risks: ['Tabaquismo', 'Dislipemia'], history: ['Soplo carotídeo derecho (2026)'] }),
    P('p-correa', 'Correa, Lidia', '99.402.119', '1966-01-25', 'F', 'Ejemplo Salud', { attending: ['u-sosa'] }),
    P('p-suarez', 'Suárez, Ramiro', '99.215.734', '1960-06-12', 'M', 'Plan Ejemplo 210', { attending: ['u-sosa'], risks: ['HTA'] }),
    P('p-gomez', 'Gómez, Elsa', '99.098.276', '1950-10-03', 'F', 'Ejemplo Salud', { attending: ['u-sosa'], alerts: ['Anticoagulada'], history: ['FA persistente'] }),
    P('p-luna', 'Luna, Graciela', '99.455.902', '1957-03-22', 'F', 'Particular', { attending: ['u-quiroga'] }),
    P('p-ortiz', 'Ortiz, Ramón', '99.161.340', '1954-08-19', 'M', 'Ejemplo Salud', { attending: ['u-quiroga'], risks: ['Dislipemia'] }),
  ];
  const notes: Note[] = [
    { id: 'n-fe-1', patientId: 'p-ferreyra', authorId: 'u-sosa', date: d(-197), status: 'firmada', signedAt: d(-197), title: 'Primera consulta, derivada por clínica', brief: 'FA paroxística documentada en guardia. Inicia apixabán.', text: noteText({ 'FACTORES DE RIESGO': 'HTA. Dislipemia. Ex tabaquista. Sedentarismo.', 'ANTECEDENTES PATOLÓGICOS CARDIOVASCULARES': 'FA paroxística documentada en guardia.', 'OTRAS ENFERMEDADES': 'Hipotiroidismo. Colecistectomía (2010).', 'MEDICACIÓN HABITUAL': 'Losartán 50 mg/día. Atorvastatina 20 mg/día. Levotiroxina 50 mcg/día.', 'MOTIVO DE CONSULTA': 'Primera consulta, derivada por clínica.', 'SIGNOS VITALES': 'TA 142/86 mmHg · FC 80 lpm · SatO2 97 % · Peso 71 kg', 'EVOLUCIÓN': 'FA paroxística documentada en guardia. Inicia apixabán.', 'ESTUDIOS SOLICITADOS': 'Laboratorio con perfil lipídico.', 'CONCLUSIÓN': 'FA paroxística, CHA2DS2-VASc 4. Anticoagulación.' }) },
    { id: 'n-fe-2', patientId: 'p-ferreyra', authorId: 'u-quiroga', date: d(-15), status: 'firmada', signedAt: d(-15), title: 'Control HTA y palpitaciones', brief: 'TA 148/88, FC 72. Palpitaciones nocturnas. Se ajusta losartán y se pide Holter.', text: noteText({ 'FACTORES DE RIESGO': 'HTA. Dislipemia. Ex tabaquista. Sedentarismo.', 'ANTECEDENTES PATOLÓGICOS CARDIOVASCULARES': 'FA paroxística (2025), anticoagulada. HVI leve.', 'OTRAS ENFERMEDADES': 'Hipotiroidismo. Colecistectomía (2010).', 'MEDICACIÓN HABITUAL': 'Apixabán 5 mg c/12 h. Bisoprolol 5 mg/día. Losartán 50 mg c/12 h. Atorvastatina 20 mg/día. Levotiroxina 50 mcg/día.', 'MOTIVO DE CONSULTA': 'Control HTA y palpitaciones.', 'SÍNTOMAS CARDIOVASCULARES': 'Palpitaciones nocturnas.', 'SIGNOS VITALES': 'TA 148/88 mmHg · FC 72 lpm · SatO2 98 % · Peso 70 kg', 'EVOLUCIÓN': 'Se ajusta losartán a 50 mg c/12 h.', 'ESTUDIOS SOLICITADOS': 'Holter 24 h. Eco Doppler cardíaco.', 'CONCLUSIÓN': 'HTA no controlada. Palpitaciones a estudiar.' }) },
    { id: 'n-ib-1', patientId: 'p-ibanez', authorId: 'u-sosa', date: d(-90), status: 'firmada', signedAt: d(-90), title: 'Control anual', brief: 'TA 138/84. Asintomático. Pide eco Doppler cardíaco y vasos de cuello.', text: noteText({ 'MOTIVO DE CONSULTA': 'Control anual.', 'SIGNOS VITALES': 'TA 138/84 mmHg · FC 66 lpm · SatO2 97 % · Peso 83 kg', 'ESTUDIOS SOLICITADOS': 'Eco Doppler cardíaco y Doppler de vasos de cuello.', 'CONCLUSIÓN': 'Cardiopatía hipertensiva estable.' }) },
    { id: 'n-be-1', patientId: 'p-benitez', authorId: 'u-quiroga', date: d(-27), status: 'firmada', signedAt: d(-27), title: 'Control post angioplastia', brief: 'Asintomático. Pide ergometría.', text: noteText({ 'MOTIVO DE CONSULTA': 'Control post angioplastia.', 'SIGNOS VITALES': 'TA 130/80 mmHg · FC 64 lpm · SatO2 97 % · Peso 88 kg', 'ESTUDIOS SOLICITADOS': 'Ergometría.', 'CONCLUSIÓN': 'Evolución favorable.' }) },
  ];
  const fePrev = 'Ventrículo izquierdo de diámetros normales. Espesores parietales en el límite superior.\nFunción sistólica global conservada. Motilidad parietal: sin alteraciones.\nPatrón de llenado diastólico normal.\nAurícula izquierda de tamaño normal. Cavidades derechas normales.\nVálvulas: sin alteraciones.\nPericardio: sin derrame.\nConclusión: estudio dentro de límites normales.';
  const feEco = 'Ventrículo izquierdo de diámetros normales. Espesores parietales levemente aumentados.\nFunción sistólica global conservada. Motilidad parietal: sin alteraciones.\nPatrón de llenado diastólico con relajación prolongada.\nAurícula izquierda levemente dilatada. Cavidades derechas normales.\nVálvulas: insuficiencia mitral leve.\nPericardio: sin derrame.\nConclusión: función sistólica conservada. HVI leve. Disfunción diastólica grado I. Leve dilatación auricular izquierda respecto del estudio previo.';
  const feHolter = 'Ritmo de base: sinusal.\nFrecuencia cardíaca: media 68 lpm, mínima 48, máxima 122.\nExtrasistolia ventricular: aislada, 1,2 %. Extrasistolia supraventricular: aislada.\nPausas: no.\nCorrelación con síntomas del diario: palpitaciones a las 02:10 con extrasistolia aislada.\nConclusión: ritmo sinusal. Sin pausas ni FA.';
  const ibPrev = 'Ventrículo izquierdo de diámetros normales. Espesores parietales levemente aumentados.\nFunción sistólica global conservada. Motilidad parietal: sin alteraciones.\nPatrón de llenado diastólico con relajación prolongada.\nAurícula izquierda de tamaño normal. Cavidades derechas normales.\nVálvulas: esclerosis aórtica.\nPericardio: sin derrame.\nConclusión: cardiopatía hipertensiva con función sistólica conservada.';
  const molina = 'Ritmo de base: sinusal.\nFrecuencia cardíaca: media 58 lpm, mínima 34, máxima 104.\nExtrasistolia ventricular: aislada. Extrasistolia supraventricular: aislada.\nPausas: pausa sinusal máxima de 4,2 s a las 03:18.\nCorrelación con síntomas del diario: mareo anotado a las 03:20.\nConclusión: ritmo sinusal con pausa de 4,2 s sintomática.';
  const delivered = (id: string, date: string) => ({ signedBy: id, signedAt: date, status: 'entregado' as ReportStatus, deliveredAt: date, deliveredBy: 'u-acosta' });
  const reports: Report[] = [
    { id: 'r-fe-eco-prev', patientId: 'p-ferreyra', practice: 'eco_doppler', date: d(-640), templateVersion: 2, text: fePrev, frozenText: fePrev, measures: m('eco_doppler', { ddvi: '48', siv: '11', pp: '11', fevi: '60', ai: '39', ee: '8' }), preparedBy: 'u-sosa', ...delivered('u-sosa', d(-640)), headline: 'FEVI 60 %', brief: 'Estudio dentro de límites normales.' },
    { id: 'r-fe-holter', patientId: 'p-ferreyra', practice: 'holter', orderId: 'o-fe-holter', date: d(-7), templateVersion: 1, text: feHolter, frozenText: feHolter, measures: m('holter', { fc_media: '68', ev: '1.2' }), preparedBy: 'u-rios', ...delivered('u-sosa', d(-6)), headline: 'Ritmo sinusal', brief: 'EV aisladas 1,2 %. Sin pausas ni FA.' },
    { id: 'r-fe-eco', patientId: 'p-ferreyra', practice: 'eco_doppler', orderId: 'o-fe-eco', date: d(-7), templateVersion: 3, text: feEco, frozenText: feEco, measures: m('eco_doppler', { ddvi: '49', siv: '12', pp: '11', fevi: '58', ai: '42', ee: '9', psap: '28' }), preparedBy: 'u-quiroga', ...delivered('u-quiroga', d(-7)), headline: 'FEVI 58 %', brief: 'HVI leve, disfunción diastólica grado I. AI 42 mm (antes 39).' },
    { id: 'r-ib-eco-prev', patientId: 'p-ibanez', practice: 'eco_doppler', date: d(-640), templateVersion: 2, text: ibPrev, frozenText: ibPrev, measures: m('eco_doppler', { ddvi: '51', siv: '12', pp: '11', fevi: '60', ai: '40', ee: '10', psap: '30' }), preparedBy: 'u-sosa', ...delivered('u-sosa', d(-640)), headline: 'FEVI 60 %', brief: 'Cardiopatía hipertensiva con función sistólica conservada.' },
    { id: 'r-ib-eco-old', patientId: 'p-ibanez', practice: 'eco_doppler', date: d(-1100), templateVersion: 1, text: 'Conclusión: FEVI 55 % por Teichholz.', frozenText: 'Conclusión: FEVI 55 % por Teichholz.', measures: m('eco_doppler', { ddvi: '52', fevi: '55' }, { fevi: 'Teichholz' }), preparedBy: 'u-sosa', ...delivered('u-sosa', d(-1100)), headline: 'FEVI 55 % (Teichholz)', brief: 'Método distinto: no se compara con los nuevos.' },
    { id: 'r-molina-holter', patientId: 'p-molina', practice: 'holter', visitId: 'v-molina', date: day, status: 'pendiente_firma', templateVersion: 1, text: molina, measures: m('holter', { fc_media: '58', ev: '0.4', pausa: '4.2' }), preparedBy: 'u-rios', critical: 'Pausa de 4,2 s a las 03:18', criticalTo: 'u-quiroga', criticalAt: `${day}T09:12` },
    { id: 'r-castro-holter', patientId: 'p-castro', practice: 'holter', date: d(-1), status: 'pendiente_firma', templateVersion: 1, text: 'Ritmo de base: sinusal.\nFrecuencia cardíaca: media 74 lpm.\nExtrasistolia ventricular: aislada, 0,3 %. Extrasistolia supraventricular: rara.\nPausas: no.\nCorrelación con síntomas del diario: sin síntomas anotados.\nConclusión: Holter sin arritmias significativas.', measures: m('holter', { fc_media: '74', ev: '0.3' }), preparedBy: 'u-rios' },
    { id: 'r-rivas-mapa', patientId: 'p-rivas', practice: 'mapa', date: d(-1), status: 'pendiente_firma', templateVersion: 1, text: 'Registro válido con 62 lecturas.\nPromedio de 24 horas: 138/86 mmHg. Diurno: 142/89 mmHg. Nocturno: 129/80 mmHg.\nDescenso nocturno: 9 %, patrón no dipper.\nConclusión: HTA no controlada en 24 horas, patrón no dipper.', measures: m('mapa', { pa24: '138/86', pan: '129/80' }), preparedBy: 'u-rios' },
    { id: 'r-luna-eco', patientId: 'p-luna', practice: 'eco_doppler', date: d(-1), status: 'borrador', templateVersion: 3, text: TEMPLATE_TEXT.eco_doppler, measures: m('eco_doppler', { ddvi: '47', fevi: '64' }), preparedBy: 'u-quiroga' },
    { id: 'r-ortiz-vc', patientId: 'p-ortiz', practice: 'vasos_cuello', date: d(-1), status: 'vista_previa', previewed: true, templateVersion: 2, text: 'Arterias carótidas comunes: engrosamiento intimal difuso.\nBifurcaciones y carótidas internas: placa fibrolipídica en bulbo izquierdo.\nArterias vertebrales: flujo anterógrado bilateral.\nConclusión: ***', measures: m('vasos_cuello', { vps_aci_d: '74', vps_aci_i: '96', eim: '1.2' }), preparedBy: 'u-quiroga' },
    { id: 'r-paz-vc', patientId: 'p-paz', practice: 'vasos_cuello', visitId: 'v-paz', date: day, status: 'borrador', templateVersion: 2, text: TEMPLATE_TEXT.vasos_cuello, measures: m('vasos_cuello', { vps_aci_d: '118' }), preparedBy: 'u-sosa' },
  ];
  const ergoLines: PdfLine[] = [{ text: 'Centro Cardiológico Ejemplo (ficticio)', bold: true, size: 13 }, { text: 'Ergometría graduada', bold: true }, { text: `Paciente: Paz, Néstor · DNI 99.377.888 · ${fmtDate(d(-300))}` }, { text: '' }, ...wrapLines('Protocolo de Bruce. Alcanzó 10 METs, 90 % de la FC máxima teórica. Sin angor ni cambios del ST. Respuesta presora normal.\nConclusión: prueba suficiente, negativa para isquemia.').map(text => ({ text })), { text: '' }, { text: 'Dr. Ejemplo Externo · MN 00000 (ficticio)' }];
  reports.push({ id: 'r-paz-ergo-ext', patientId: 'p-paz', practice: 'ergometria', date: d(-300), status: 'entregado', templateVersion: 0, text: 'Ergometría externa: negativa para isquemia, 10 METs.', frozenText: 'Ergometría externa: negativa para isquemia, 10 METs.', measures: [], preparedBy: 'u-sosa', signedBy: 'u-sosa', signedAt: d(-300), headline: 'Negativa para isquemia', brief: 'Hecha en otro centro, PDF adjunto.', external: { place: 'Centro Cardiológico Ejemplo (ficticio)', pdf: pdfDataUrl(buildPdf(ergoLines)) } });
  const orders: Order[] = [
    { id: 'o-fe-lab', patientId: 'p-ferreyra', practice: 'laboratorio', requestedBy: 'u-sosa', date: d(-197), status: 'solicitado', note: 'Laboratorio con perfil lipídico' },
    { id: 'o-fe-holter', patientId: 'p-ferreyra', practice: 'holter', requestedBy: 'u-quiroga', date: d(-15), status: 'informado', scheduledFor: d(-8) },
    { id: 'o-fe-eco', patientId: 'p-ferreyra', practice: 'eco_doppler', requestedBy: 'u-quiroga', date: d(-15), status: 'informado', scheduledFor: d(-7) },
    { id: 'o-be-ergo', patientId: 'p-benitez', practice: 'ergometria', requestedBy: 'u-quiroga', date: d(-27), status: 'solicitado' },
    { id: 'o-ib-eco', patientId: 'p-ibanez', practice: 'eco_doppler', requestedBy: 'u-sosa', date: d(-90), status: 'turno', scheduledFor: day },
    { id: 'o-ib-vc', patientId: 'p-ibanez', practice: 'vasos_cuello', requestedBy: 'u-sosa', date: d(-90), status: 'turno', scheduledFor: day },
    { id: 'o-paz-eco', patientId: 'p-paz', practice: 'eco_doppler', requestedBy: 'u-sosa', date: d(-3), status: 'solicitado', note: 'Eco Doppler cardíaco antes del próximo control' },
  ];
  const V = (id: string, patientId: string, time: string, practices: Practice[], professionalId: string, reason: string, extra: Partial<Visit> = {}): Visit => ({ id, patientId, time, practices, professionalId, reason, status: 'turno', confirmed: true, ...extra });
  const visits: Visit[] = [
    V('v-molina', 'p-molina', '08:30', ['holter'], 'u-rios', 'Holter 24 h · retiro · informe preparado', { status: 'atendido', arrivedAt: '08:24', placement: { device: 'Holter N.º 2', at: `${d(-1)} 08:35`, removeAt: `${day} 08:30`, by: 'u-rios' } }),
    V('v-ibanez-eco', 'p-ibanez', '09:00', ['eco_doppler', 'vasos_cuello'], 'u-sosa', 'Una orden con dos prácticas'),
    V('v-vera', 'p-vera', '09:00', ['mapa'], 'u-rios', 'MAPA 24 h · colocación', { status: 'llego', arrivedAt: '08:52' }),
    V('v-paz', 'p-paz', '09:30', ['vasos_cuello'], 'u-sosa', 'Control de soplo carotídeo', { status: 'en_atencion', arrivedAt: '09:24' }),
    V('v-correa', 'p-correa', '10:00', ['venoso_mmii'], 'u-sosa', 'Edema de miembro inferior izquierdo', { status: 'llego', arrivedAt: '09:51' }),
    V('v-ibanez-ergo', 'p-ibanez', '10:00', ['ergometria'], 'u-rios', 'Ergometría · necesita médico presente'),
    V('v-suarez', 'p-suarez', '10:30', ['renal'], 'u-sosa', 'HTA de difícil control'),
    V('v-ferreyra', 'p-ferreyra', '10:40', ['consulta'], 'u-quiroga', 'Control', { status: 'en_atencion', arrivedAt: '10:31' }),
    V('v-gomez', 'p-gomez', '11:00', ['ete'], 'u-sosa', 'Control de FA', { adminNote: 'requiere ayuno' }),
    V('v-ferrari', 'p-ferrari', '11:20', ['consulta'], 'u-quiroga', 'Primera vez · derivado por clínica', { status: 'llego', arrivedAt: '11:08', adminNote: 'orden y credencial escaneadas' }),
    V('v-benitez', 'p-benitez', '11:40', ['consulta'], 'u-quiroga', 'Control post angioplastia', { adminNote: 'falta autorización' }),
    V('v-rossi', 'p-rossi', '12:00', ['consulta'], 'u-quiroga', 'Apto físico', { confirmed: false }),
  ];
  const templates: Template[] = ([...ECO_PRACTICES, ...TECH_PRACTICES] as Practice[]).map(p => ({ practice: p, version: p === 'eco_doppler' ? 3 : p === 'vasos_cuello' ? 2 : 1, text: TEMPLATE_TEXT[p], publishedAt: d(-30), publishedBy: 'u-sosa' }));
  return { schema: 2, day, patients, notes, reports, orders, visits, templates, audit: [] };
}
export function parseStore(raw: string | null): Store {
  if (!raw) return seed();
  const s = JSON.parse(raw) as Store;
  if (s.schema !== 2 || !Array.isArray(s.patients) || !Array.isArray(s.reports)) throw new Error('Formato desconocido');
  return s;
}

// ---------- Consultas ----------
export const patientOf = (s: Store, id: string) => s.patients.find(p => p.id === id)!;
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.\s,]/g, '').toLowerCase();
export function searchPatients(s: Store, q: string): Patient[] {
  const k = norm(q); if (k.length < 2) return [];
  return s.patients.filter(p => norm(p.name).includes(k) || norm(p.dni).includes(k) || norm(p.name.split(',').reverse().join('')).includes(k));
}
export function effectiveOrderStatus(o: Order, day: string): OrderStatus { return o.status === 'solicitado' && o.practice !== 'consulta' && daysBetween(o.date, day) > ORDER_EXPIRY_DAYS ? 'no_realizado' : o.status; }
export const orderLabel = (o: Order) => o.note ?? PRACTICE_LABEL[o.practice];
const conclusion = (t: string) => { const c = t.split('\n').find(l => l.startsWith('Conclusión:'))?.replace('Conclusión:', '').trim() || t.split('\n')[0]; return c.length > 160 ? c.slice(0, 157) + '…' : c; };
export function reportHeadline(r: Report) {
  if (!isSigned(r)) return REPORT_STATUS_LABEL[r.status];
  if (r.headline) return r.headline;
  const fevi = r.measures.find(x => x.key === 'fevi' && x.value); if (fevi) return `FEVI ${fevi.value} %`;
  return conclusion(r.frozenText ?? r.text).split('.')[0];
}
export function reportBrief(r: Report) { if (r.brief && isSigned(r)) return r.brief; return conclusion(r.frozenText ?? r.text).replace(/\*\*\*/g, '…'); }
export function noteTitle(n: Note) { return n.title ?? (sectionText(n.text, 'MOTIVO DE CONSULTA').replace(/\.$/, '') || 'Evolución'); }
export function noteBrief(n: Note) {
  if (n.brief) return n.brief;
  const ta = n.text.match(/TA (\d{2,3}\/\d{2,3})/), fc = n.text.match(/FC (\d{2,3})/);
  const parts = [ta ? `TA ${ta[1]}${fc ? `, FC ${fc[1]}` : ''}.` : '', ...['EVOLUCIÓN', 'CONCLUSIÓN'].map(h => sectionText(n.text, h)).filter(t => t && t !== '-')];
  return parts.filter(Boolean).join(' ').slice(0, 220);
}
export function reportAuthors(r: Report) { if (r.signedBy && r.signedBy !== r.preparedBy) return `prep. ${shortName(r.preparedBy)} · firmó ${shortName(r.signedBy)}`; return shortName(r.signedBy ?? r.preparedBy); }

export type TimelineItem = { id: string; kind: 'c' | 'e'; date: string; tag: string; title: string; who: string; brief: string; people: string[]; ref: Note | Report };
export function timeline(s: Store, user: Account, patientId: string): TimelineItem[] {
  const items: TimelineItem[] = [];
  if (can(user, 'readNotes')) for (const n of s.notes.filter(n => n.patientId === patientId && (n.status === 'firmada' || n.authorId === user.id))) items.push({ id: n.id, kind: 'c', date: n.date, tag: 'Consulta', title: n.status === 'borrador' ? 'Evolución en borrador' : noteTitle(n), who: shortName(n.authorId), brief: n.status === 'borrador' ? 'Solo la ves vos hasta que la firmes.' : noteBrief(n), people: [n.authorId], ref: n });
  for (const r of s.reports.filter(r => r.patientId === patientId && canSeeReport(user, r) && (isSigned(r) || r.status === 'pendiente_firma' || r.preparedBy === user.id)))
    items.push({ id: r.id, kind: 'e', date: r.date, tag: PRACTICE_LABEL[r.practice] + (r.external ? ' · externo' : ''), title: reportHeadline(r), who: reportAuthors(r), brief: reportBrief(r), people: [r.preparedBy, r.signedBy ?? ''].filter(Boolean), ref: r });
  return items.sort((a, b) => b.date.localeCompare(a.date) || a.kind.localeCompare(b.kind));
}
// Lo que ve la secretaría: informes firmados y, de lo que está en preparación, solo que existe.
export function adminStudies(s: Store, patientId: string) {
  return s.reports.filter(r => r.patientId === patientId && !r.external).sort((a, b) => b.date.localeCompare(a.date)).map(r => ({ report: r, label: PRACTICE_LABEL[r.practice], date: r.date, ready: isSigned(r) }));
}
export function previousMeasure(s: Store, rep: Report, key: string): { value: string; date: string } | undefined {
  const cur = rep.measures.find(x => x.key === key); if (!cur) return;
  const prev = s.reports.filter(r => r.id !== rep.id && r.patientId === rep.patientId && r.practice === rep.practice && isSigned(r) && r.date < rep.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(r => ({ r, x: r.measures.find(x => x.key === key && x.method === cur.method && x.value) }))
    .find(v => v.x);
  return prev ? { value: prev.x!.value, date: prev.r.date } : undefined;
}
export function previousReport(s: Store, rep: Report) { return s.reports.filter(r => r.id !== rep.id && r.patientId === rep.patientId && r.practice === rep.practice && isSigned(r) && r.date < rep.date).sort((a, b) => b.date.localeCompare(a.date))[0]; }
export const lastSignedNote = (s: Store, patientId: string) => s.notes.filter(n => n.patientId === patientId && n.status === 'firmada').sort((a, b) => b.date.localeCompare(a.date))[0];
// Preparado para hoy: reglas fijas sobre lo cargado, sin IA y sin conclusiones.
export function preparedToday(s: Store, patientId: string, user?: Account): string[] {
  const out: string[] = []; const p = patientOf(s, patientId); const last = lastSignedNote(s, patientId);
  const after = s.reports.filter(r => r.patientId === patientId && (!last || r.date > last.date) && r.date <= s.day);
  const arrived = after.filter(isSigned);
  if (arrived.length) {
    const names = arrived.map(r => r.external ? `${PRACTICE_SHORT[r.practice]} hecho afuera` : PRACTICE_SHORT[r.practice]);
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names.at(-1) : names[0];
    const who = last && user && last.authorId === user.id ? 'pediste' : 'se pidieron';
    out.push(`${names.length > 1 ? 'Llegaron' : 'Llegó'} ${list}${last ? ` que ${names.length > 1 ? who : who.replace('pidieron', 'pidió')} el ${fmtShort(last.date)}` : ''}.`);
  }
  for (const r of after.filter(r => !isSigned(r))) out.push(`${PRACTICE_LABEL[r.practice]} del ${fmtShort(r.date)}: ${REPORT_STATUS_LABEL[r.status].toLowerCase()}.`);
  if (last) {
    const ta = last.text.match(/TA (\d{2,3}\/\d{2,3})/); const med = p.meds.find(x => /(losart|valsart|telmisart|enalapr|ramipr|amlodip)/i.test(x));
    if (ta) out.push(`Última TA ${ta[1]}${med ? ` con ${lowerFirst(med)}` : ''}.`);
  }
  for (const o of s.orders.filter(o => o.patientId === patientId && o.practice !== 'consulta')) {
    const st = effectiveOrderStatus(o, s.day);
    if (st === 'no_realizado') out.push(`No realizado: ${lowerFirst(orderLabel(o))}, pedido el ${fmtShort(o.date)}, venció sin turno.`);
    else if (st === 'solicitado' && daysBetween(o.date, s.day) > 14) out.push(`Sin resultado: ${lowerFirst(orderLabel(o))} pedida el ${fmtShort(o.date)}, todavía sin turno.`);
  }
  return out;
}
export function reportInbox(s: Store, user: Account) {
  const own = s.reports.filter(r => !r.external);
  return {
    critico: own.filter(r => r.critical && !r.criticalAckAt && r.criticalTo === user.id),
    borrador: own.filter(r => r.preparedBy === user.id && (r.status === 'borrador' || r.status === 'vista_previa')),
    pendiente_firma: own.filter(r => r.status === 'pendiente_firma' && (user.role === 'medico' || r.preparedBy === user.id)),
    sin_resultado: s.orders.filter(o => o.requestedBy === user.id && o.practice !== 'consulta' && o.practice !== 'laboratorio' && effectiveOrderStatus(o, s.day) === 'solicitado' && daysBetween(o.date, s.day) > 14),
  };
}

// ---------- Acciones (todas pasan por permisos) ----------
type Mut<T extends unknown[]> = (s: Store, user: Account, ...args: T) => Store;
const log = (s: Store, user: Account, action: string, patientId?: string): Store => ({ ...s, audit: [...s.audit, { at: stamp(), userId: user.id, action, patientId }] });
const upd = <T extends { id: string }>(list: T[], id: string, patch: Partial<T>) => list.map(x => x.id === id ? { ...x, ...patch } : x);
const findReport = (s: Store, id: string) => { const r = s.reports.find(r => r.id === id); if (!r) throw new Error('Informe inexistente'); return r; };

export const openChart: Mut<[string]> = (s, user, patientId) => log(s, user, can(user, 'readClinical') ? 'Abrió la ficha' : 'Abrió datos del paciente', patientId);
export const markArrival: Mut<[string, 'llego' | 'ausente']> = (s, user, visitId, status) => { need(user, 'markArrival', 'marcar llegadas'); const v = s.visits.find(v => v.id === visitId)!; return log({ ...s, visits: upd(s.visits, visitId, { status, arrivedAt: status === 'llego' ? nowTime() : undefined }) }, user, status === 'llego' ? 'Marcó la llegada' : 'Marcó ausente', v.patientId); };
export const startVisit: Mut<[string]> = (s, user, visitId) => { if (!can(user, 'attendVisit') && user.role !== 'tecnica') throw new PermissionError('atender'); const v = s.visits.find(v => v.id === visitId)!; if (v.status === 'turno') throw new Error('Todavía no figura como llegado.'); if (v.status !== 'llego') return s; return log({ ...s, visits: upd(s.visits, visitId, { status: 'en_atencion' }) }, user, 'Empezó la atención', v.patientId); };
export function pendingForVisit(s: Store, visitId: string) { const v = s.visits.find(v => v.id === visitId)!; return s.reports.filter(r => r.patientId === v.patientId && r.date === s.day && v.practices.includes(r.practice) && !isSigned(r)); }
export const finishVisit: Mut<[string]> = (s, user, visitId) => { if (!can(user, 'attendVisit') && user.role !== 'tecnica') throw new PermissionError('cerrar la atención'); const v = s.visits.find(v => v.id === visitId)!; return log({ ...s, visits: upd(s.visits, visitId, { status: 'atendido' }) }, user, 'Terminó la atención', v.patientId); };
export const recordPlacement: Mut<[string, string]> = (s, user, visitId, device) => { need(user, 'placeDevice', 'registrar colocaciones'); const v = s.visits.find(v => v.id === visitId)!; if (v.status === 'turno') throw new Error('Todavía no figura como llegado.'); const at = `${s.day} ${nowTime()}`; return log({ ...s, visits: upd(s.visits, visitId, { placement: { device, at, removeAt: `${addDays(s.day, 1)} ${at.slice(11)}`, by: user.id }, status: 'atendido' }), orders: s.orders.map(o => o.patientId === v.patientId && v.practices.includes(o.practice) && o.status === 'turno' ? { ...o, status: 'realizado' } : o) }, user, `Colocó ${device}`, v.patientId); };
export const createReport: Mut<[string, Practice, string?]> = (s, user, patientId, practice, visitId) => {
  const t = activeTemplate(s, practice)!; const draft: Report = { id: uid('r'), patientId, practice, visitId, date: s.day, status: 'borrador', templateVersion: t.version, text: t.text, measures: emptyMeasures(practice), preparedBy: user.id, orderId: s.orders.find(o => o.patientId === patientId && o.practice === practice && (o.status === 'turno' || o.status === 'solicitado'))?.id };
  need(user, 'editReport', 'preparar este informe', draft);
  const visits = visitId ? s.visits.map(v => v.id === visitId && v.status === 'llego' ? { ...v, status: 'en_atencion' as VisitStatus } : v) : s.visits;
  return log({ ...s, visits, reports: [...s.reports, draft], orders: draft.orderId ? upd(s.orders, draft.orderId, { status: 'realizado' }) : s.orders }, user, `Empezó informe de ${PRACTICE_LABEL[practice]}`, patientId);
};
export const editReport: Mut<[string, Partial<Pick<Report, 'text' | 'measures' | 'critical'>>]> = (s, user, id, patch) => {
  const r = findReport(s, id); need(user, 'editReport', 'editar este informe', r);
  const extra: Partial<Report> = {};
  if ('critical' in patch && patch.critical && patch.critical !== r.critical) Object.assign(extra, { criticalTo: patientOf(s, r.patientId).attending[0], criticalAt: stamp(), criticalAckAt: undefined, criticalAckBy: undefined });
  return { ...s, reports: upd<Report>(s.reports, id, { ...(patch as Partial<Report>), ...extra }) };
};
export const previewReport: Mut<[string]> = (s, user, id) => { const r = findReport(s, id); need(user, 'editReport', 'editar este informe', r); return { ...s, reports: upd(s.reports, id, { previewed: true, status: r.status === 'borrador' ? 'vista_previa' : r.status }) }; };
export const sendToSign: Mut<[string]> = (s, user, id) => { const r = findReport(s, id); need(user, 'editReport', 'enviar a firma', r); if (r.text.includes('***')) throw new Error('Quedan huecos *** sin completar.'); return log({ ...s, reports: upd(s.reports, id, { status: 'pendiente_firma' }) }, user, `Envió a firma ${PRACTICE_LABEL[r.practice]}`, r.patientId); };
export const signReport: Mut<[string]> = (s, user, id) => {
  const r = findReport(s, id); need(user, 'signReport', 'firmar informes');
  if (isSigned(r)) throw new Error('Ya está firmado.');
  if (r.status === 'borrador') throw new Error('Mirá la vista previa antes de firmar.');
  if (r.text.includes('***')) throw new Error('Quedan huecos *** sin completar.');
  if (r.critical && !r.criticalAckAt) throw new Error('Primero confirmá la lectura del hallazgo crítico.');
  const next = { ...s, reports: upd(s.reports, id, { status: 'firmado' as ReportStatus, signedBy: user.id, signedAt: stamp(), frozenText: r.text }), orders: r.orderId ? upd(s.orders, r.orderId, { status: 'informado' as OrderStatus }) : s.orders };
  return log(next, user, `Firmó ${PRACTICE_LABEL[r.practice]} (plantilla v${r.templateVersion})`, r.patientId);
};
export const ackCritical: Mut<[string]> = (s, user, id) => { const r = findReport(s, id); need(user, 'signReport', 'confirmar hallazgos críticos'); return log({ ...s, reports: upd(s.reports, id, { criticalAckBy: user.id, criticalAckAt: stamp() }) }, user, 'Confirmó lectura de hallazgo crítico', r.patientId); };
export const deliver: Mut<[string]> = (s, user, id) => { const r = findReport(s, id); need(user, 'deliver', 'entregar informes'); if (r.status !== 'firmado') throw new Error('Solo se entrega un informe firmado.'); return log({ ...s, reports: upd(s.reports, id, { status: 'entregado', deliveredAt: stamp(), deliveredBy: user.id }) }, user, `Entregó ${PRACTICE_LABEL[r.practice]}`, r.patientId); };
export const saveNote: Mut<[string, string]> = (s, user, patientId, text) => {
  need(user, 'writeNotes', 'escribir evoluciones');
  const existing = s.notes.find(n => n.patientId === patientId && n.authorId === user.id && n.status === 'borrador');
  if (existing) return { ...s, notes: upd(s.notes, existing.id, { text, date: s.day }) };
  return { ...s, notes: [...s.notes, { id: uid('n'), patientId, authorId: user.id, date: s.day, text, status: 'borrador' }] };
};
const ORDER_WORDS: [RegExp, Practice][] = [[/holter/i, 'holter'], [/\bmapa\b/i, 'mapa'], [/ergometr/i, 'ergometria'], [/vasos de cuello|carot/i, 'vasos_cuello'], [/ecocardiograma|eco ?doppler card/i, 'eco_doppler'], [/venoso/i, 'venoso_mmii'], [/renal/i, 'renal'], [/transesof/i, 'ete'], [/laboratorio|perfil lip/i, 'laboratorio']];
export function controlIn(text: string) { const mt = text.match(/control en (\d+) mes(?:es)?([^.\n]*)/i); return mt ? { months: Number(mt[1]), note: `Control en ${mt[1]} meses${mt[2].trimEnd()}` } : undefined; }
export const signNote: Mut<[string]> = (s, user, patientId) => {
  need(user, 'writeNotes', 'firmar evoluciones');
  const n = s.notes.find(n => n.patientId === patientId && n.authorId === user.id && n.status === 'borrador');
  if (!n || !n.text.trim()) throw new Error('La evolución está vacía.');
  if (n.text.includes('[revisar]')) throw new Error('Antes de firmar, revisá lo traído de la evolución anterior.');
  const text = n.text.replace(/ ?\*\*\*/g, '').replace(/\n{3,}/g, '\n\n');
  let next: Store = { ...s, notes: upd(s.notes, n.id, { status: 'firmada', signedAt: stamp(), text }) };
  const asked = sectionText(text, 'ESTUDIOS SOLICITADOS'); const newOrders: Order[] = [];
  for (const [re, practice] of ORDER_WORDS) if (re.test(asked) && !next.orders.some(o => o.patientId === patientId && o.practice === practice && ['solicitado', 'turno'].includes(effectiveOrderStatus(o, s.day)))) newOrders.push({ id: uid('o'), patientId, practice, requestedBy: user.id, date: s.day, status: 'solicitado', fromNote: true });
  const ctl = controlIn(text);
  if (ctl) newOrders.push({ id: uid('o'), patientId, practice: 'consulta', requestedBy: user.id, date: s.day, status: 'solicitado', note: ctl.note, fromNote: true });
  next = { ...next, orders: [...next.orders, ...newOrders], visits: next.visits.map(v => v.patientId === patientId && v.practices.includes('consulta') && v.status === 'en_atencion' ? { ...v, status: 'atendido' } : v) };
  return log(next, user, `Firmó evolución${newOrders.length ? ` y dejó ${newOrders.length} pedido${newOrders.length > 1 ? 's' : ''} para secretaría` : ''}`, patientId);
};
export const createOrder: Mut<[string, Practice]> = (s, user, patientId, practice) => { need(user, 'createOrder', 'pedir estudios'); return log({ ...s, orders: [...s.orders, { id: uid('o'), patientId, practice, requestedBy: user.id, date: s.day, status: 'solicitado' }] }, user, `Pidió ${PRACTICE_LABEL[practice]}`, patientId); };
export const scheduleOrder: Mut<[string, string]> = (s, user, id, date) => { need(user, 'scheduleOrder', 'dar turnos'); const o = s.orders.find(o => o.id === id)!; return log({ ...s, orders: upd(s.orders, id, { status: 'turno', scheduledFor: date }) }, user, `Dio turno: ${orderLabel(o)}`, o.patientId); };
export const publishTemplate: Mut<[Practice, string]> = (s, user, practice, text) => { need(user, 'publishTemplate', 'publicar plantillas'); const cur = activeTemplate(s, practice)!; return log({ ...s, templates: [...s.templates, { practice, version: cur.version + 1, text, publishedAt: stamp(), publishedBy: user.id }] }, user, `Publicó plantilla ${PRACTICE_LABEL[practice]} v${cur.version + 1}`); };
export const addExternalStudy: Mut<[string, Practice, string, string]> = (s, user, patientId, practice, place, pdf) => {
  need(user, 'readClinical', 'agregar estudios'); const order = s.orders.find(o => o.patientId === patientId && o.practice === practice && ['solicitado', 'turno', 'no_realizado'].includes(o.status));
  const rep: Report = { id: uid('r'), patientId, practice, orderId: order?.id, date: s.day, status: 'entregado', templateVersion: 0, text: `Estudio realizado en ${place}. Ver PDF adjunto.`, frozenText: `Estudio realizado en ${place}. Ver PDF adjunto.`, measures: [], preparedBy: user.id, signedBy: user.id, signedAt: stamp(), headline: 'Estudio externo', brief: `Hecho en ${place}. PDF adjunto.`, external: { place, pdf } };
  return log({ ...s, reports: [...s.reports, rep], orders: order ? upd(s.orders, order.id, { status: 'informado' }) : s.orders }, user, `Agregó ${PRACTICE_LABEL[practice]} externo`, patientId);
};

// ---------- PDF del informe ----------
export function reportPdfLines(s: Store, r: Report): PdfLine[] {
  const p = patientOf(s, r.patientId), text = r.frozenText ?? r.text, signed = isSigned(r);
  const lines: PdfLine[] = [{ text: `${CENTER} (datos ficticios)`, bold: true, size: 13 }, { text: PRACTICE_LABEL[r.practice], bold: true, size: 12 }, { text: `Paciente: ${p.name} · DNI ${p.dni} · ${ageOf(p.birth, r.date)} años · ${p.insurance}` }, { text: `Fecha: ${fmtDate(r.date)}` }, { text: '' }];
  const ms = r.measures.filter(x => x.value);
  if (ms.length) { lines.push({ text: 'Mediciones', bold: true }); for (const x of ms) { const pv = previousMeasure(s, r, x.key); lines.push({ text: `${x.label}${x.method ? ` (${x.method})` : ''}: ${x.value} ${x.unit}${pv ? `   ·   previo ${fmtMonth(pv.date)}: ${pv.value} ${x.unit}` : ''}` }); } lines.push({ text: '' }); }
  for (const t of wrapLines(text)) lines.push({ text: t });
  lines.push({ text: '' });
  lines.push(signed ? { text: `Firmado por ${accountName(r.signedBy)} · ${fmtDate(r.signedAt!)} · plantilla ${PRACTICE_LABEL[r.practice]} v${r.templateVersion}`, bold: true } : { text: r.status === 'pendiente_firma' ? 'PENDIENTE DE FIRMA · falta la firma de un médico' : 'BORRADOR · sin firma · no entregar', bold: true });
  return lines;
}
export const reportPdf = (s: Store, r: Report) => buildPdf(reportPdfLines(s, r));

// ---------- Recorrido del día ----------
export type Check = { id: string; who: string; text: string; done: boolean };
export function dayChecks(s: Store): Check[] {
  const v = (id: string) => s.visits.find(x => x.id === id)!;
  const eco = s.reports.find(r => r.patientId === 'p-ibanez' && r.practice === 'eco_doppler' && r.date === s.day);
  const vc = s.reports.find(r => r.patientId === 'p-ibanez' && r.practice === 'vasos_cuello' && r.date === s.day);
  const tech = ['r-molina-holter', 'r-castro-holter', 'r-rivas-mapa'].map(id => s.reports.find(r => r.id === id)!);
  const feNote = s.notes.find(n => n.patientId === 'p-ferreyra' && n.date === s.day && n.status === 'firmada');
  const ctl = s.orders.find(o => o.patientId === 'p-ferreyra' && o.practice === 'consulta' && o.date === s.day);
  return [
    { id: 'c1', who: 'Secretaría', text: 'Marca la llegada de Ibáñez: una sola llegada para sus dos prácticas', done: v('v-ibanez-eco').status !== 'turno' },
    { id: 'c2', who: 'Técnica', text: 'Registra la colocación del MAPA de Vera', done: !!v('v-vera').placement },
    { id: 'c3', who: 'Ecografista', text: 'Informa el eco de Ibáñez sin volver a cargar al paciente, mira la vista previa y firma', done: !!eco && !!eco.visitId && !!eco.previewed && isSigned(eco) },
    { id: 'c4', who: 'Ecografista', text: 'Deja vasos de cuello en borrador y termina la atención: no se firma nada solo', done: v('v-ibanez-eco').status === 'atendido' && !!vc && !isSigned(vc) },
    { id: 'c5', who: 'Médica', text: 'Confirma el hallazgo crítico de Molina y firma los 3 informes de la técnica', done: !!tech[0].criticalAckAt && tech.every(isSigned) },
    { id: 'c6', who: 'Médica', text: 'Firma la evolución de Ferreyra con un control en 3 meses', done: !!feNote && !!ctl },
    { id: 'c7', who: 'Secretaría', text: 'Da turno al control de Ferreyra', done: !!ctl && ctl.status === 'turno' },
    { id: 'c8', who: 'Dirección', text: 'Publica la plantilla de eco v4 y el eco firmado no cambia', done: (activeTemplate(s, 'eco_doppler')?.version ?? 0) >= 4 && !!eco && isSigned(eco) && eco.templateVersion === 3 && eco.frozenText === eco.text },
    { id: 'c9', who: 'Secretaría', text: 'Entrega el eco de Ibáñez sin ver el borrador de vasos de cuello', done: !!eco && eco.status === 'entregado' },
  ];
}
