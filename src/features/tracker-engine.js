export const MAX_TRACKER_LEGENDS = 8;
export const MAX_TRACKER_ENTRIES = 5000;

export const DEFAULT_TRACKER_LEGENDS = Object.freeze([
  Object.freeze({ id: 'done', label: 'Concluído', emoji: '✓', color: '#8f9e8e' }),
  Object.freeze({ id: 'rest', label: 'Descanso', emoji: '☁', color: '#d8c6ae' }),
  Object.freeze({ id: 'note', label: 'Observação', emoji: '✎', color: '#d4a5a0' })
]);

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateKey(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_KEY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function buildDateKey(year, monthIndex, day) {
  const numericYear = Number(year);
  const numericMonth = Number(monthIndex);
  const numericDay = Number(day);
  if (!Number.isInteger(numericYear) || !Number.isInteger(numericMonth) || !Number.isInteger(numericDay)) return null;
  if (numericYear < 1900 || numericYear > 2100 || numericMonth < 0 || numericMonth > 11) return null;
  const key = `${numericYear}-${String(numericMonth + 1).padStart(2, '0')}-${String(numericDay).padStart(2, '0')}`;
  return isValidDateKey(key) ? key : null;
}

export function daysInMonth(year, monthIndex) {
  const numericYear = Number(year);
  const numericMonth = Number(monthIndex);
  if (!Number.isInteger(numericYear) || numericYear < 1900 || numericYear > 2100 || !Number.isInteger(numericMonth) || numericMonth < 0 || numericMonth > 11) return 0;
  return new Date(Date.UTC(numericYear, numericMonth + 1, 0)).getUTCDate();
}

export function createTrackerDefinition(overrides = {}, now = new Date()) {
  return normalizeTrackerDefinition({
    year: now.getFullYear(),
    allowMultiple: true,
    legends: DEFAULT_TRACKER_LEGENDS.map(item => ({ ...item })),
    numericField: { enabled: false, label: 'Valor', unit: '' },
    ...overrides
  }, now);
}

export const LEGEND_DISPLAYS = { color: 'Cor da célula', emoji: 'Somente emoji/símbolo', both: 'Cor e emoji/símbolo' };
function presentation(item = {}) {
  return {
    display: Object.hasOwn(LEGEND_DISPLAYS, item?.display) ? item.display : 'color',
    symbolColor: HEX_COLOR.test(String(item?.symbolColor || '')) ? item.symbolColor.toLowerCase() : '#403b38',
    tintSymbol: item?.tintSymbol !== false
  };
}
function cleanSymbol(value) {
  return Array.from(String(value || '•').trim()).slice(0, 12).join('') || '•';
}

export function normalizeTrackerDefinition(raw = {}, now = new Date()) {
  const currentYear = now instanceof Date && Number.isFinite(now.getTime()) ? now.getFullYear() : new Date().getFullYear();
  const requestedYear = Number(raw?.year);
  const year = Number.isInteger(requestedYear) && requestedYear >= 1900 && requestedYear <= 2100 ? requestedYear : currentYear;
  const source = Array.isArray(raw?.legends) ? raw.legends : DEFAULT_TRACKER_LEGENDS;
  const usedIds = new Set();
  const legends = source.slice(0, MAX_TRACKER_LEGENDS).map((item, index) => {
    const candidateId = String(item?.id || `legend-${index + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `legend-${index + 1}`;
    let id = candidateId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${candidateId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    const label = String(item?.label || `Opção ${index + 1}`).trim().slice(0, 40) || `Opção ${index + 1}`;
    const emoji = cleanSymbol(item?.emoji);
    const color = HEX_COLOR.test(String(item?.color || '')) ? String(item.color).toLowerCase() : DEFAULT_TRACKER_LEGENDS[index % DEFAULT_TRACKER_LEGENDS.length].color;
    return { id, label, emoji, color, ...presentation(item) };
  });
  const safeLegends = legends.length ? legends : DEFAULT_TRACKER_LEGENDS.map(item => ({ ...item, ...presentation(item) }));
  const activeIds = new Set(safeLegends.map(item => item.id));
  const archivedLegends = [];
  const archiveIds = new Set();
  for (const item of Array.isArray(raw?.archivedLegends) ? raw.archivedLegends : []) {
    const id = String(item?.id || '');
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || activeIds.has(id) || archiveIds.has(id)) continue;
    archiveIds.add(id);
    archivedLegends.push({ id, label: String(item.label || 'Legenda arquivada').slice(0, 40), emoji: cleanSymbol(item.emoji), color: HEX_COLOR.test(String(item.color || '')) ? item.color.toLowerCase() : '#a4afc1', ...presentation(item) });
  }
  const numeric = raw?.numericField && typeof raw.numericField === 'object' ? raw.numericField : {};
  return {
    version: 1,
    year,
    allowMultiple: raw?.allowMultiple !== false,
    legends: safeLegends,
    archivedLegends,
    numericField: {
      enabled: numeric.enabled === true,
      label: String(numeric.label || 'Valor').trim().slice(0, 40) || 'Valor',
      unit: String(numeric.unit || '').trim().slice(0, 16)
    }
  };
}

export function normalizeTrackerEntry(raw, definition, now = new Date(), preserveHistory = false) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const allowedIds = new Set((definition?.legends || []).map(item => item.id));
  let legendIds = Array.isArray(raw.legendIds)
    ? [...new Set(raw.legendIds.map(value => String(value)).filter(id => preserveHistory ? /^[a-zA-Z0-9_-]{1,80}$/.test(id) : allowedIds.has(id)))]
    : [];
  if (!preserveHistory && definition?.allowMultiple === false) legendIds = legendIds.slice(0, 1);

  const rawValue = raw.value === '' || raw.value === null || raw.value === undefined ? null : Number(raw.value);
  const value = rawValue !== null && Number.isFinite(rawValue) && Math.abs(rawValue) <= 1_000_000_000 ? rawValue : null;
  const note = String(raw.note || '').slice(0, 5000);
  if (!legendIds.length && value === null && !note.trim()) return null;
  const timestamp = typeof raw.updatedAt === 'string' && Number.isFinite(Date.parse(raw.updatedAt))
    ? raw.updatedAt
    : (now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date()).toISOString();
  return { legendIds, value, note, updatedAt: timestamp };
}

export function normalizeTrackerEntries(raw, definition, now = new Date()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = {};
  for (const [date, entry] of Object.entries(raw).slice(0, MAX_TRACKER_ENTRIES)) {
    if (!isValidDateKey(date)) continue;
    const normalized = normalizeTrackerEntry(entry, definition, now, true);
    if (normalized) entries[date] = normalized;
  }
  return entries;
}

export function countTrackerDays(entries = {}, year) {
  const prefix = year === undefined || year === null ? null : `${year}-`;
  return Object.entries(entries || {}).filter(([date, entry]) => {
    if (prefix && !date.startsWith(prefix)) return false;
    return !!(entry && (entry.legendIds?.length || entry.value !== null && entry.value !== undefined || entry.note?.trim()));
  }).length;
}

