import { ArgonWatchEvent, WatchEventCategory } from '../types/market';

export type CalendarJurisdiction =
  | 'us'
  | 'indonesia'
  | 'china'
  | 'korea'
  | 'india'
  | 'thailand';

export interface OfficialCalendarEntry {
  id: string;
  jurisdiction: CalendarJurisdiction;
  category: WatchEventCategory;
  event: string;
  isoDate: string; // YYYY-MM-DD (decision / release date)
  timing: string;  // Official date + local release time & SGT equivalent
  impact: 'Critical' | 'High' | 'Medium';
  source: string;
  sourceAsOf: string;
  notes?: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Format YYYY-MM-DD in SGT-safe UTC calendar arithmetic */
export function formatIsoDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return `${DAYS[dt.getUTCDay()]}, ${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
}

/** Determine whether US Eastern Time is in EDT (UTC-4, 2nd Sun Mar -> 1st Sun Nov) vs EST (UTC-5) */
function isUsDst(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  if (m < 3 || m > 11) return false;
  if (m > 3 && m < 11) return true;
  if (m === 3) {
    const mar1Dow = new Date(Date.UTC(y, 2, 1)).getUTCDay();
    const secondSun = 1 + ((7 - mar1Dow) % 7) + 7;
    return d >= secondSun;
  }
  const nov1Dow = new Date(Date.UTC(y, 10, 1)).getUTCDay();
  const firstSun = 1 + ((7 - nov1Dow) % 7);
  return d < firstSun;
}

function formatUsMorningRelease(isoDate: string): string {
  const edt = isUsDst(isoDate);
  return `${formatIsoDateShort(isoDate)} · 08:30 ${edt ? 'EDT' : 'EST'} (${edt ? '20:30' : '21:30'} SGT)`;
}

function formatUsFomcRelease(isoDate: string): string {
  const edt = isUsDst(isoDate);
  const [y, m, d] = isoDate.split('-').map(Number);
  const nextDay = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0));
  const nextDayName = DAYS[nextDay.getUTCDay()];
  const sgtTime = edt ? '02:00' : '03:00';
  return `${formatIsoDateShort(isoDate)} · 14:00 ${edt ? 'EDT' : 'EST'} (${nextDayName} ${sgtTime} SGT)`;
}

function toIsoDateSgt(refDate: Date): string {
  const sgtMs = refDate.getTime() + 8 * 3600 * 1000;
  const d = new Date(sgtMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function daysUntilIsoDate(isoDate: string, refDate: Date): number | null {
  const refIso = toIsoDateSgt(refDate);
  const [ry, rm, rd] = refIso.split('-').map(Number);
  const [ty, tm, td] = isoDate.split('-').map(Number);
  if (!ry || !ty) return null;
  const refUtc = Date.UTC(ry, rm - 1, rd);
  const tgtUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((tgtUtc - refUtc) / 86400000);
}

// ============================================================================
// VERIFIED OFFICIAL 2026–2027 CENTRAL BANK & INFLATION RELEASE SCHEDULES
// Sources: federalreserve.gov, bls.gov, bea.gov, bi.go.id, bps.go.id,
//          chinamoney.com.cn, stats.gov.cn, bok.or.kr, kostat.go.kr,
//          rbi.org.in, mospi.gov.in, bot.or.th, tpso.moc.go.th
// ============================================================================

const FOMC_DATES: Array<{ iso: string; sep?: boolean; strategyOnly?: boolean }> = [
  { iso: '2026-01-28' },
  { iso: '2026-03-18', sep: true },
  { iso: '2026-04-29' },
  { iso: '2026-06-17', sep: true },
  { iso: '2026-07-29' },
  { iso: '2026-09-16', sep: true },
  { iso: '2026-10-28' },
  { iso: '2026-12-09', sep: true },
  { iso: '2027-01-27' },
  { iso: '2027-03-17', sep: true },
  { iso: '2027-04-28' },
  { iso: '2027-06-09', sep: true },
  { iso: '2027-07-28' },
  { iso: '2027-09-15', sep: true },
  { iso: '2027-11-17', sep: true },
  { iso: '2028-01-26' },
];

const US_BLS_CPI_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-11-10', dataMonth: 'Oct 2026' },
  { iso: '2026-12-10', dataMonth: 'Nov 2026' },
  { iso: '2027-01-13', dataMonth: 'Dec 2026' },
  { iso: '2027-02-11', dataMonth: 'Jan 2027' },
  { iso: '2027-03-10', dataMonth: 'Feb 2027' },
  { iso: '2027-04-13', dataMonth: 'Mar 2027' },
  { iso: '2027-05-12', dataMonth: 'Apr 2027' },
  { iso: '2027-06-10', dataMonth: 'May 2027' },
  { iso: '2027-07-14', dataMonth: 'Jun 2027' },
  { iso: '2027-08-11', dataMonth: 'Jul 2027' },
  { iso: '2027-09-14', dataMonth: 'Aug 2027' },
  { iso: '2027-10-14', dataMonth: 'Sep 2027' },
  { iso: '2027-11-10', dataMonth: 'Oct 2027' },
  { iso: '2027-12-10', dataMonth: 'Nov 2027' },
];

const US_BEA_PCE_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-12-23', dataMonth: 'Nov 2026' },
  { iso: '2027-01-28', dataMonth: 'Dec 2026' },
  { iso: '2027-02-26', dataMonth: 'Jan 2027' },
  { iso: '2027-03-31', dataMonth: 'Feb 2027' },
  { iso: '2027-04-30', dataMonth: 'Mar 2027' },
  { iso: '2027-05-27', dataMonth: 'Apr 2027' },
  { iso: '2027-06-30', dataMonth: 'May 2027' },
  { iso: '2027-07-30', dataMonth: 'Jun 2027' },
  { iso: '2027-08-31', dataMonth: 'Jul 2027' },
  { iso: '2027-09-30', dataMonth: 'Aug 2027' },
  { iso: '2027-10-29', dataMonth: 'Sep 2027' },
  { iso: '2027-11-23', dataMonth: 'Oct 2027' },
  { iso: '2027-12-23', dataMonth: 'Nov 2027' },
];

const BI_RDG_DATES: Array<{ iso: string; note?: string }> = [
  { iso: '2026-11-18' },
  { iso: '2026-12-16', note: 'Dec 2026 Monthly RDG (15–16 Dec)' },
  { iso: '2027-01-20', note: 'Jan 2027 Quarterly RDG' },
  { iso: '2027-02-17' },
  { iso: '2027-03-17' },
  { iso: '2027-04-21', note: 'Apr 2027 Quarterly RDG' },
  { iso: '2027-05-19' },
  { iso: '2027-06-16' },
  { iso: '2027-07-21', note: 'Jul 2027 Quarterly RDG' },
  { iso: '2027-08-18' },
  { iso: '2027-09-22' },
  { iso: '2027-10-20', note: 'Oct 2027 Quarterly RDG' },
  { iso: '2027-11-17' },
  { iso: '2027-12-15' },
];

const BPS_CPI_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-12-01', dataMonth: 'Nov 2026' },
  { iso: '2027-01-04', dataMonth: 'Dec 2026' },
  { iso: '2027-02-01', dataMonth: 'Jan 2027' },
  { iso: '2027-03-01', dataMonth: 'Feb 2027' },
  { iso: '2027-04-01', dataMonth: 'Mar 2027' },
  { iso: '2027-05-03', dataMonth: 'Apr 2027' },
  { iso: '2027-06-01', dataMonth: 'May 2027' },
  { iso: '2027-07-01', dataMonth: 'Jun 2027' },
  { iso: '2027-08-02', dataMonth: 'Jul 2027' },
  { iso: '2027-09-01', dataMonth: 'Aug 2027' },
  { iso: '2027-10-01', dataMonth: 'Sep 2027' },
  { iso: '2027-11-01', dataMonth: 'Oct 2027' },
  { iso: '2027-12-01', dataMonth: 'Nov 2027' },
];

const PBOC_LPR_DATES: string[] = [
  '2026-11-20',
  '2026-12-21',
  '2027-01-20',
  '2027-02-22',
  '2027-03-22',
  '2027-04-20',
  '2027-05-20',
  '2027-06-21',
  '2027-07-20',
  '2027-08-20',
  '2027-09-20',
  '2027-10-20',
  '2027-11-22',
  '2027-12-20',
];

const CHINA_NBS_CPI_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-12-09', dataMonth: 'Nov 2026' },
  { iso: '2027-01-09', dataMonth: 'Dec 2026' },
  { iso: '2027-02-10', dataMonth: 'Jan 2027' },
  { iso: '2027-03-09', dataMonth: 'Feb 2027' },
  { iso: '2027-04-10', dataMonth: 'Mar 2027' },
  { iso: '2027-05-10', dataMonth: 'Apr 2027' },
  { iso: '2027-06-10', dataMonth: 'May 2027' },
  { iso: '2027-07-09', dataMonth: 'Jun 2027' },
  { iso: '2027-08-09', dataMonth: 'Jul 2027' },
  { iso: '2027-09-09', dataMonth: 'Aug 2027' },
  { iso: '2027-10-09', dataMonth: 'Sep 2027' },
  { iso: '2027-11-09', dataMonth: 'Oct 2027' },
  { iso: '2027-12-09', dataMonth: 'Nov 2027' },
];

const BOK_MPB_DATES: string[] = [
  '2026-11-25',
  '2027-01-14',
  '2027-02-25',
  '2027-04-09',
  '2027-05-27',
  '2027-07-15',
  '2027-08-26',
  '2027-10-15',
  '2027-11-25',
];

const KOSTAT_CPI_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-12-02', dataMonth: 'Nov 2026' },
  { iso: '2026-12-31', dataMonth: 'Dec 2026' },
  { iso: '2027-02-02', dataMonth: 'Jan 2027' },
  { iso: '2027-03-04', dataMonth: 'Feb 2027' },
  { iso: '2027-04-02', dataMonth: 'Mar 2027' },
  { iso: '2027-05-04', dataMonth: 'Apr 2027' },
  { iso: '2027-06-02', dataMonth: 'May 2027' },
  { iso: '2027-07-02', dataMonth: 'Jun 2027' },
  { iso: '2027-08-03', dataMonth: 'Jul 2027' },
  { iso: '2027-09-02', dataMonth: 'Aug 2027' },
  { iso: '2027-10-05', dataMonth: 'Sep 2027' },
  { iso: '2027-11-02', dataMonth: 'Oct 2027' },
  { iso: '2027-12-02', dataMonth: 'Nov 2027' },
  { iso: '2027-12-31', dataMonth: 'Dec 2027' },
];

const RBI_MPC_DATES: Array<{ iso: string; window: string }> = [
  { iso: '2026-12-04', window: '2–4 Dec 2026' },
  { iso: '2027-02-05', window: '3–5 Feb 2027' },
  { iso: '2027-04-07', window: '5–7 Apr 2027' },
  { iso: '2027-06-04', window: '2–4 Jun 2027' },
  { iso: '2027-08-06', window: '4–6 Aug 2027' },
  { iso: '2027-10-06', window: '4–6 Oct 2027' },
  { iso: '2027-12-03', window: '1–3 Dec 2027' },
];

const MOSPI_CPI_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-12-14', dataMonth: 'Nov 2026' },
  { iso: '2027-01-12', dataMonth: 'Dec 2026' },
  { iso: '2027-02-12', dataMonth: 'Jan 2027' },
  { iso: '2027-03-12', dataMonth: 'Feb 2027' },
  { iso: '2027-04-12', dataMonth: 'Mar 2027' },
  { iso: '2027-05-12', dataMonth: 'Apr 2027' },
  { iso: '2027-06-14', dataMonth: 'May 2027' },
  { iso: '2027-07-12', dataMonth: 'Jun 2027' },
  { iso: '2027-08-12', dataMonth: 'Jul 2027' },
  { iso: '2027-09-13', dataMonth: 'Aug 2027' },
  { iso: '2027-10-12', dataMonth: 'Sep 2027' },
  { iso: '2027-11-12', dataMonth: 'Oct 2027' },
  { iso: '2027-12-13', dataMonth: 'Nov 2027' },
];

const BOT_MPC_DATES: string[] = [
  '2026-12-23',
  '2027-03-03',
  '2027-04-28',
  '2027-06-23',
  '2027-08-25',
  '2027-10-27',
  '2027-12-22',
];

const THAI_MOC_CPI_DATES: Array<{ iso: string; dataMonth: string }> = [
  { iso: '2026-12-04', dataMonth: 'Nov 2026' },
  { iso: '2027-01-07', dataMonth: 'Dec 2026' },
  { iso: '2027-02-05', dataMonth: 'Jan 2027' },
  { iso: '2027-03-05', dataMonth: 'Feb 2027' },
  { iso: '2027-04-05', dataMonth: 'Mar 2027' },
  { iso: '2027-05-05', dataMonth: 'Apr 2027' },
  { iso: '2027-06-07', dataMonth: 'May 2027' },
  { iso: '2027-07-05', dataMonth: 'Jun 2027' },
  { iso: '2027-08-05', dataMonth: 'Jul 2027' },
  { iso: '2027-09-06', dataMonth: 'Aug 2027' },
  { iso: '2027-10-05', dataMonth: 'Sep 2027' },
  { iso: '2027-11-05', dataMonth: 'Oct 2027' },
  { iso: '2027-12-07', dataMonth: 'Nov 2027' },
];

function findNext<T extends { iso: string }>(arr: T[], todayIso: string): T {
  return arr.find((x) => x.iso >= todayIso) ?? arr[arr.length - 1];
}

function findNextIso(arr: string[], todayIso: string): string {
  return arr.find((x) => x >= todayIso) ?? arr[arr.length - 1];
}

export function getNextOfficialPolicyEvent(
  jurisdiction: CalendarJurisdiction,
  refDate: Date,
  verifiedAsOf: string
): OfficialCalendarEntry {
  const todayIso = toIsoDateSgt(refDate);

  switch (jurisdiction) {
    case 'us': {
      const next = findNext(FOMC_DATES, todayIso);
      return {
        id: 'us_fomc',
        jurisdiction: 'us',
        category: 'Monetary Policy',
        event: next.sep
          ? 'FOMC Policy Rate Decision, Dot Plot (SEP) & Chair Press Conference'
          : 'FOMC Monetary Policy Rate Decision & Chair Press Conference',
        isoDate: next.iso,
        timing: formatUsFomcRelease(next.iso),
        impact: 'Critical',
        source: 'Federal Reserve Board Official Calendar (federalreserve.gov)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'indonesia': {
      const next = findNext(BI_RDG_DATES, todayIso);
      return {
        id: 'id_bi_rdg',
        jurisdiction: 'indonesia',
        category: 'Monetary Policy',
        event: 'Bank Indonesia Board of Governors (RDG) BI-Rate Decision',
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 14:20 WIB (15:20 SGT)`,
        impact: 'Critical',
        source: 'Bank Indonesia Official RDG Calendar (bi.go.id)',
        sourceAsOf: verifiedAsOf,
        notes: next.note,
      };
    }
    case 'china': {
      const iso = findNextIso(PBOC_LPR_DATES, todayIso);
      return {
        id: 'cn_pboc_lpr',
        jurisdiction: 'china',
        category: 'Monetary Policy',
        event: 'PBoC Monthly 1-Year & 5-Year Loan Prime Rate (LPR) Policy Fixing',
        isoDate: iso,
        timing: `${formatIsoDateShort(iso)} · 09:15 CST (09:15 SGT)`,
        impact: 'Critical',
        source: 'PBoC / CFETS Official LPR Calendar (chinamoney.com.cn)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'korea': {
      const iso = findNextIso(BOK_MPB_DATES, todayIso);
      return {
        id: 'kr_bok_mpb',
        jurisdiction: 'korea',
        category: 'Monetary Policy',
        event: 'Bank of Korea (BOK) Monetary Policy Board Base Rate Decision',
        isoDate: iso,
        timing: `${formatIsoDateShort(iso)} · 09:00 KST (08:00 SGT)`,
        impact: 'Critical',
        source: 'Bank of Korea Official MPB Schedule (bok.or.kr)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'india': {
      const next = findNext(RBI_MPC_DATES, todayIso);
      return {
        id: 'in_rbi_mpc',
        jurisdiction: 'india',
        category: 'Monetary Policy',
        event: `RBI Monetary Policy Committee (MPC) Repo Rate Decision (${next.window})`,
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 10:00 IST (12:30 SGT)`,
        impact: 'Critical',
        source: 'Reserve Bank of India Official MPC Schedule (rbi.org.in)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'thailand': {
      const iso = findNextIso(BOT_MPC_DATES, todayIso);
      return {
        id: 'th_bot_mpc',
        jurisdiction: 'thailand',
        category: 'Monetary Policy',
        event: 'Bank of Thailand (BOT) Monetary Policy Committee (MPC) Rate Decision',
        isoDate: iso,
        timing: `${formatIsoDateShort(iso)} · 14:00 ICT (15:00 SGT)`,
        impact: 'Critical',
        source: 'Bank of Thailand Official MPC Schedule (bot.or.th)',
        sourceAsOf: verifiedAsOf,
      };
    }
  }
}

export function getNextOfficialInflationEvent(
  jurisdiction: CalendarJurisdiction,
  refDate: Date,
  verifiedAsOf: string
): OfficialCalendarEntry {
  const todayIso = toIsoDateSgt(refDate);

  switch (jurisdiction) {
    case 'us': {
      const nextCpi = findNext(US_BLS_CPI_DATES, todayIso);
      const nextPce = findNext(US_BEA_PCE_DATES, todayIso);
      // If PCE is sooner than CPI (e.g., Dec 23 vs Jan 13), show US BLS CPI as primary CPI and expose PCE via secondary helper
      return {
        id: 'us_bls_cpi',
        jurisdiction: 'us',
        category: 'Inflation',
        event: `US BLS Consumer Price Index (CPI · ${nextCpi.dataMonth} Data)`,
        isoDate: nextCpi.iso,
        timing: formatUsMorningRelease(nextCpi.iso),
        impact: 'Critical',
        source: 'US Bureau of Labor Statistics Official Schedule (bls.gov)',
        sourceAsOf: verifiedAsOf,
        notes: `Next BEA PCE (${nextPce.dataMonth}): ${formatIsoDateShort(nextPce.iso)}`,
      };
    }
    case 'indonesia': {
      const next = findNext(BPS_CPI_DATES, todayIso);
      return {
        id: 'id_bps_cpi',
        jurisdiction: 'indonesia',
        category: 'Inflation',
        event: `Indonesia BPS Consumer Price Index (CPI · ${next.dataMonth} Data)`,
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 11:00 WIB (12:00 SGT)`,
        impact: 'Critical',
        source: 'BPS-Statistics Indonesia Release Calendar (bps.go.id)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'china': {
      const next = findNext(CHINA_NBS_CPI_DATES, todayIso);
      return {
        id: 'cn_nbs_cpi',
        jurisdiction: 'china',
        category: 'Inflation',
        event: `China NBS Consumer & Producer Price Index (CPI / PPI · ${next.dataMonth})`,
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 09:30 CST (09:30 SGT)`,
        impact: 'Critical',
        source: 'National Bureau of Statistics of China (stats.gov.cn)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'korea': {
      const next = findNext(KOSTAT_CPI_DATES, todayIso);
      return {
        id: 'kr_kostat_cpi',
        jurisdiction: 'korea',
        category: 'Inflation',
        event: `South Korea KOSTAT Consumer Price Index (CPI · ${next.dataMonth} Data)`,
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 08:00 KST (07:00 SGT)`,
        impact: 'Critical',
        source: 'Statistics Korea / KOSTAT Official Calendar (kostat.go.kr)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'india': {
      const next = findNext(MOSPI_CPI_DATES, todayIso);
      return {
        id: 'in_mospi_cpi',
        jurisdiction: 'india',
        category: 'Inflation',
        event: `India MoSPI Consumer Price Index (CPI · ${next.dataMonth} Data)`,
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 16:00 IST (18:30 SGT)`,
        impact: 'Critical',
        source: 'India MoSPI Official Advance Release Calendar (mospi.gov.in)',
        sourceAsOf: verifiedAsOf,
      };
    }
    case 'thailand': {
      const next = findNext(THAI_MOC_CPI_DATES, todayIso);
      return {
        id: 'th_moc_cpi',
        jurisdiction: 'thailand',
        category: 'Inflation',
        event: `Thailand MOC Headline & Core CPI Release (${next.dataMonth} Data)`,
        isoDate: next.iso,
        timing: `${formatIsoDateShort(next.iso)} · 10:30 ICT (11:30 SGT)`,
        impact: 'Critical',
        source: 'Thailand Ministry of Commerce / TPSO (tpso.moc.go.th)',
        sourceAsOf: verifiedAsOf,
      };
    }
  }
}

export function getNextUsPceEvent(refDate: Date, verifiedAsOf: string): OfficialCalendarEntry {
  const todayIso = toIsoDateSgt(refDate);
  const next = findNext(US_BEA_PCE_DATES, todayIso);
  return {
    id: 'us_bea_pce',
    jurisdiction: 'us',
    category: 'Inflation',
    event: `US BEA Personal Consumption Expenditures (Core PCE · ${next.dataMonth})`,
    isoDate: next.iso,
    timing: formatUsMorningRelease(next.iso),
    impact: 'Critical',
    source: 'US Bureau of Economic Analysis Official Schedule (bea.gov)',
    sourceAsOf: verifiedAsOf,
  };
}

/**
 * Scan live headlines for breaking event-driven risk catalysts (tariffs, fiscal votes,
 * central bank operations, index rebalances, energy/geopolitics) so tabs reflect what
 * is actually moving markets today rather than static boilerplate.
 */
export function scanBreakingHeadlineCatalyst(params: {
  headlines: Array<{ title: string; source?: string; timeAgo?: string }>;
  fallbackEvent: string;
  fallbackTiming: string;
  fallbackIsoDate?: string;
  fallbackCategory: WatchEventCategory;
  fallbackSource: string;
  fallbackWatchFor: string;
  verifiedAsOf: string;
}): ArgonWatchEvent {
  const {
    headlines,
    fallbackEvent,
    fallbackTiming,
    fallbackIsoDate,
    fallbackCategory,
    fallbackSource,
    fallbackWatchFor,
    verifiedAsOf,
  } = params;

  const priorityPatterns: Array<{
    regex: RegExp;
    label: string;
    category: WatchEventCategory;
    impact: 'Critical' | 'High';
  }> = [
    {
      regex: /\b(tariff|sanction|trade war|export control|g20|summit|geopolitic|oil|opec|strait|conflict|war)\b/i,
      label: 'Trade, Tariff & Geopolitical Risk Catalyst',
      category: 'Market Catalyst',
      impact: 'High',
    },
    {
      regex: /\b(budget|parliament|cabinet|fiscal|stimulus|debt ceiling|treasury auction|bond auction|issuance|mof|djppr|pdmo|moef)\b/i,
      label: 'Fiscal Policy & Sovereign Supply Catalyst',
      category: 'Sovereign Supply',
      impact: 'High',
    },
    {
      regex: /\b(msci|wgbi|ftse|idx|ojk|free-float|rebalanc|buyback|value-up|earnings|guidance|dividend)\b/i,
      label: 'Equity Index Flow & Regulatory Catalyst',
      category: 'Market Catalyst',
      impact: 'High',
    },
    {
      regex: /\b(intervention|fx reserve|currency|srbi|vrr|omo|mlf|liquidity|repo|ndf|baht|rupiah|won|rupee|yuan|yen)\b/i,
      label: 'Central Bank Liquidity & FX Intervention Watch',
      category: 'Monetary Policy',
      impact: 'High',
    },
  ];

  for (const h of headlines.slice(0, 6)) {
    const title = (h?.title || '').trim();
    if (!title) continue;
    for (const pat of priorityPatterns) {
      if (pat.regex.test(title)) {
        const shortTitle = title.length > 74 ? `${title.slice(0, 73).trimEnd()}…` : title;
        return {
          event: `${pat.label}: ${shortTitle}`,
          timing: `Active Watch (${h.timeAgo || 'Live Session'}) · ${fallbackTiming}`,
          isoDate: fallbackIsoDate,
          category: pat.category,
          impact: pat.impact,
          watchFor: fallbackWatchFor,
          source: `Live News Scan (${h.source || fallbackSource})`,
          sourceAsOf: verifiedAsOf,
        };
      }
    }
  }

  return {
    event: fallbackEvent,
    timing: fallbackTiming,
    isoDate: fallbackIsoDate,
    category: fallbackCategory,
    impact: 'High',
    watchFor: fallbackWatchFor,
    source: fallbackSource,
    sourceAsOf: verifiedAsOf,
  };
}

/**
 * Sort events chronologically by isoDate (putting imminent official dates first) while
 * ensuring at most 4 crisp, high-signal events per tab.
 */
export function sortAndDedupeWatchEvents(events: ArgonWatchEvent[], maxCount = 4): ArgonWatchEvent[] {
  const seen = new Set<string>();
  const unique: ArgonWatchEvent[] = [];
  for (const ev of events) {
    const key = ev.event.toLowerCase().slice(0, 38);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(ev);
    }
  }
  return unique
    .sort((a, b) => {
      const da = a.isoDate || '9999-12-31';
      const db = b.isoDate || '9999-12-31';
      if (da !== db) return da.localeCompare(db);
      const rank = { Critical: 0, High: 1, Medium: 2 };
      return rank[a.impact] - rank[b.impact];
    })
    .slice(0, maxCount);
}

/**
 * Build the official calendar candidate pool passed to Gemini 4 Hydrogen for each tab
 * so Gemini scans BOTH verified official meetings/releases AND breaking headlines.
 */
export function buildOfficialCalendarCandidatesForTab(
  tab: string,
  refDate: Date,
  verifiedAsOf: string
): OfficialCalendarEntry[] {
  const usFomc = getNextOfficialPolicyEvent('us', refDate, verifiedAsOf);
  const usCpi = getNextOfficialInflationEvent('us', refDate, verifiedAsOf);
  const usPce = getNextUsPceEvent(refDate, verifiedAsOf);

  switch (tab) {
    case 'global':
    case 'equities':
      return [usFomc, usCpi, usPce];
    case 'indonesia':
    case 'indonesiaLocalNews':
      return [
        getNextOfficialPolicyEvent('indonesia', refDate, verifiedAsOf),
        getNextOfficialInflationEvent('indonesia', refDate, verifiedAsOf),
        usFomc,
      ];
    case 'china':
      return [
        getNextOfficialPolicyEvent('china', refDate, verifiedAsOf),
        getNextOfficialInflationEvent('china', refDate, verifiedAsOf),
        usFomc,
      ];
    case 'korea':
      return [
        getNextOfficialPolicyEvent('korea', refDate, verifiedAsOf),
        getNextOfficialInflationEvent('korea', refDate, verifiedAsOf),
        usFomc,
      ];
    case 'india':
      return [
        getNextOfficialPolicyEvent('india', refDate, verifiedAsOf),
        getNextOfficialInflationEvent('india', refDate, verifiedAsOf),
        usFomc,
      ];
    case 'thailand':
    case 'thailandLocalNews':
      return [
        getNextOfficialPolicyEvent('thailand', refDate, verifiedAsOf),
        getNextOfficialInflationEvent('thailand', refDate, verifiedAsOf),
        usFomc,
      ];
    default:
      return [usFomc, usCpi, usPce];
  }
}
