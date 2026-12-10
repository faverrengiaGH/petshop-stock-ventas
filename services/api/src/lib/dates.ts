// Argentina utiliza UTC-3 fijo todo el año (sin horario de verano).
const AR_OFFSET_MS = -3 * 60 * 60 * 1000;

export function getArgentinaDateIso(date = new Date()): string {
  return new Date(date.getTime() + AR_OFFSET_MS).toISOString().slice(0, 10);
}

export function getArgentinaPeriodo(date = new Date()): string {
  return getArgentinaDateIso(date).slice(0, 7);
}

export function getArgentinaDayStartUtc(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000-03:00`);
}

export function getArgentinaDayEndUtc(ymd: string): Date {
  return new Date(`${ymd}T23:59:59.999-03:00`);
}

export function getArgentinaMonthRangeUtc(periodo: string): { start: Date; endExclusive: Date } {
  const [yearStr, monthStr] = periodo.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  return {
    start: new Date(Date.UTC(year, month - 1, 1, 3, 0, 0, 0)),
    endExclusive: new Date(Date.UTC(year, month, 1, 3, 0, 0, 0)),
  };
}

export function getPreviousPeriodo(periodo: string): string {
  const [yearStr, monthStr] = periodo.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (month === 1) return `${year - 1}-12`;
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function getPeriodosInRange(desdeYmd: string, hastaYmd: string): string[] {
  const [y1, m1] = desdeYmd.slice(0, 7).split('-').map(Number);
  const [y2, m2] = hastaYmd.slice(0, 7).split('-').map(Number);
  const out: string[] = [];
  let y = y1!;
  let m = m1!;
  while (y < y2! || (y === y2! && m <= m2!)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}
