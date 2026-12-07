import type { HistoricalEvent } from '../types/timeline';
import {
  extractEventUnit,
  parseHistoricalDate,
} from '../utils/timelineParser';

export interface PrintRelationPreset {
  id: string;
  label: string;
  shortLabel: string;
  unitNumbers: string[];
  summary: string;
}

/**
 * Curated sets of 3 prints designed to sit side by side on a PC screen
 * so students can see causal chains and simultaneous events across prints.
 */
export const PRINT_RELATION_PRESETS: PrintRelationPreset[] = [
  {
    id: 'meiji-imperialism',
    label: '明治国家と帝国主義',
    shortLabel: '20・21・22',
    unitNumbers: ['20', '21', '22'],
    summary:
      '日本の国境画定（20）と立憲国家づくり（21）は、欧米列強の帝国主義・世界分割（22）の圧力と同時進行で進んだ。',
  },
  {
    id: 'wars-asian-awakening',
    label: '日清・日露とアジア',
    shortLabel: '23・24・25',
    unitNumbers: ['23', '24', '25'],
    summary:
      '日清戦争（23）と日露戦争・韓国併合（24）の衝撃が、中国・インド・イラン・オスマン帝国の立憲革命と独立運動（25）を加速させた。',
  },
  {
    id: 'ww1-russia',
    label: '大戦とロシア革命',
    shortLabel: '26・27・28',
    unitNumbers: ['26', '27', '28'],
    summary:
      '三国同盟・三国協商とバルカンの緊迫（26）が第一次世界大戦（27）を引き起こし、総力戦の疲弊がロシア革命とソ連誕生（28）へ直結した。',
  },
  {
    id: 'postwar-asia',
    label: '戦後体制とアジア独立',
    shortLabel: '29・30・31',
    unitNumbers: ['29', '30', '31'],
    summary:
      'ヴェルサイユ・ワシントン体制（29）の民族自決は欧米中心にとどまり、西・南アジア（30）や東・東南アジア（31）で反植民地運動が高揚した。',
  },
  {
    id: 'coordination-depression',
    label: '協調体制から世界恐慌',
    shortLabel: '28・29・34',
    unitNumbers: ['28', '29', '34'],
    summary:
      'アメリカ資金に支えられた1920年代の国際協調（29）は世界恐慌（34）で崩れ、資本主義圏と対照的にソ連（28→34）は五か年計画で工業化を進めた。',
  },
  {
    id: 'mass-society-democracy',
    label: '大衆社会・デモクラシーと恐慌',
    shortLabel: '32・33・34',
    unitNumbers: ['32', '33', '34'],
    summary:
      '1920年代にアメリカと日本で大衆社会（32）と大正デモクラシー・政党内閣（33）が開花したが、1929年の世界恐慌（34）がその前提を一変させた。',
  },
];

export interface CrossPrintLinkSummary {
  targetUnit: string;
  count: number;
}

/**
 * Computes which other prints share explicit `related_events` links with a given print.
 */
export function computeRelatedPrintsForUnit(
  unitLabel: string,
  allEvents: HistoricalEvent[]
): CrossPrintLinkSummary[] {
  const byId = new Map(allEvents.map((e) => [e.id, e]));
  const counts = new Map<string, number>();

  for (const ev of allEvents) {
    const evUnit = extractEventUnit(ev);
    if (!evUnit) continue;

    for (const relId of ev.related_events) {
      const rel = byId.get(relId);
      if (!rel) continue;
      const relUnit = extractEventUnit(rel);
      if (!relUnit || relUnit === evUnit) continue;

      if (evUnit === unitLabel) {
        counts.set(relUnit, (counts.get(relUnit) ?? 0) + 1);
      } else if (relUnit === unitLabel) {
        counts.set(evUnit, (counts.get(evUnit) ?? 0) + 1);
      }
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([targetUnit, count]) => ({ targetUnit, count }));
}

export function resolvePresetUnits(
  preset: PrintRelationPreset,
  availableUnits: string[]
): string[] {
  const matched: string[] = [];
  for (const num of preset.unitNumbers) {
    const found = availableUnits.find((u) => u.startsWith(`${num}.`));
    if (found && !matched.includes(found)) {
      matched.push(found);
    }
  }
  return matched;
}

export interface ChronoBandMeta {
  id: string;
  label: string;
  sublabel: string;
  sortOrder: number;
}

const MODERN_HISTORY_BANDS: Array<{
  minYear: number;
  maxYear: number;
  meta: ChronoBandMeta;
}> = [
  {
    minYear: 1870,
    maxYear: 1874,
    meta: {
      id: '1870-1874',
      label: '1870〜74',
      sublabel: '明治初年・独仏後',
      sortOrder: 1870,
    },
  },
  {
    minYear: 1875,
    maxYear: 1879,
    meta: {
      id: '1875-1879',
      label: '1875〜79',
      sublabel: '1870年代後半',
      sortOrder: 1875,
    },
  },
  {
    minYear: 1880,
    maxYear: 1884,
    meta: {
      id: '1880-1884',
      label: '1880〜84',
      sublabel: '立憲準備・分割開始',
      sortOrder: 1880,
    },
  },
  {
    minYear: 1885,
    maxYear: 1893,
    meta: {
      id: '1885-1893',
      label: '1885〜93',
      sublabel: '帝国主義の拡大',
      sortOrder: 1885,
    },
  },
  {
    minYear: 1894,
    maxYear: 1899,
    meta: {
      id: '1894-1899',
      label: '1894〜99',
      sublabel: '日清戦争・中国分割',
      sortOrder: 1894,
    },
  },
  {
    minYear: 1900,
    maxYear: 1904,
    meta: {
      id: '1900-1904',
      label: '1900〜04',
      sublabel: '日英同盟・日露開戦',
      sortOrder: 1900,
    },
  },
  {
    minYear: 1905,
    maxYear: 1909,
    meta: {
      id: '1905-1909',
      label: '1905〜09',
      sublabel: '日露戦後・アジア高揚',
      sortOrder: 1905,
    },
  },
  {
    minYear: 1910,
    maxYear: 1913,
    meta: {
      id: '1910-1913',
      label: '1910〜13',
      sublabel: '大戦前夜',
      sortOrder: 1910,
    },
  },
  {
    minYear: 1914,
    maxYear: 1916,
    meta: {
      id: '1914-1916',
      label: '1914〜16',
      sublabel: '第一次世界大戦前半',
      sortOrder: 1914,
    },
  },
  {
    minYear: 1917,
    maxYear: 1918,
    meta: {
      id: '1917-1918',
      label: '1917〜18',
      sublabel: 'ロシア革命・大戦終結',
      sortOrder: 1917,
    },
  },
  {
    minYear: 1919,
    maxYear: 1922,
    meta: {
      id: '1919-1922',
      label: '1919〜22',
      sublabel: '戦後体制・独立運動',
      sortOrder: 1919,
    },
  },
  {
    minYear: 1923,
    maxYear: 1928,
    meta: {
      id: '1923-1928',
      label: '1923〜28',
      sublabel: '国際協調・北伐',
      sortOrder: 1923,
    },
  },
  {
    minYear: 1929,
    maxYear: 1935,
    meta: {
      id: '1929-1935',
      label: '1929〜35',
      sublabel: '世界恐慌と各国対応',
      sortOrder: 1929,
    },
  },
  {
    minYear: 1936,
    maxYear: 1939,
    meta: {
      id: '1936-1939',
      label: '1936〜39',
      sublabel: '第二次大戦前夜',
      sortOrder: 1936,
    },
  },
];

/**
 * Resolves a historical event to its synchronized chronological time band
 * so events from the same period align on the same horizontal row across print columns.
 */
export function resolveChronoBand(event: HistoricalEvent): ChronoBandMeta {
  const parsed = parseHistoricalDate(event.date, event.date_precision);
  if (parsed.isUnknown || parsed.yearApprox === null) {
    return {
      id: 'unknown',
      label: '年号不明',
      sublabel: '',
      sortOrder: Number.MAX_SAFE_INTEGER,
    };
  }

  const year = parsed.yearApprox;

  // Pre-1870 events (e.g. 17世紀, 1855幕末) in the modern curriculum share the opening background band
  if (year >= 1600 && year < 1870) {
    return {
      id: 'pre-1870',
      label: '〜1869',
      sublabel: '17世紀〜幕末',
      sortOrder: 1600,
    };
  }

  for (const band of MODERN_HISTORY_BANDS) {
    if (year >= band.minYear && year <= band.maxYear) {
      return band.meta;
    }
  }

  // Fallback for custom imported datasets outside 1600–1939
  if (year >= 1940) {
    const decadeStart = Math.floor(year / 10) * 10;
    return {
      id: `decade-${decadeStart}`,
      label: `${decadeStart}年代`,
      sublabel: '',
      sortOrder: decadeStart,
    };
  }

  if (year < 0) {
    return {
      id: 'bce',
      label: '紀元前',
      sublabel: '',
      sortOrder: -10000,
    };
  }

  const century = Math.floor(year / 100) + 1;
  return {
    id: `century-${century}`,
    label: `${century}世紀`,
    sublabel: '',
    sortOrder: (century - 1) * 100,
  };
}

export interface SynchronizedChronoRow {
  band: ChronoBandMeta;
  cells: HistoricalEvent[][];
}

/**
 * Aligns multiple print columns onto shared horizontal chronological rows.
 * Only bands containing at least one event in the visible columns are included.
 */
export function buildSynchronizedChronoRows(
  columnEventLists: HistoricalEvent[][]
): {
  rows: SynchronizedChronoRow[];
  columnBounds: Array<{ firstRow: number; lastRow: number }>;
} {
  const bandMap = new Map<
    string,
    { band: ChronoBandMeta; cells: HistoricalEvent[][] }
  >();

  columnEventLists.forEach((events, colIdx) => {
    for (const ev of events) {
      const band = resolveChronoBand(ev);
      let entry = bandMap.get(band.id);
      if (!entry) {
        entry = {
          band,
          cells: columnEventLists.map(() => []),
        };
        bandMap.set(band.id, entry);
      }
      entry.cells[colIdx].push(ev);
    }
  });

  const rows = Array.from(bandMap.values()).sort(
    (a, b) => a.band.sortOrder - b.band.sortOrder
  );

  const columnBounds = columnEventLists.map((_, colIdx) => {
    let firstRow = -1;
    let lastRow = -1;
    rows.forEach((row, rIdx) => {
      if (row.cells[colIdx].length > 0) {
        if (firstRow === -1) firstRow = rIdx;
        lastRow = rIdx;
      }
    });
    return { firstRow, lastRow };
  });

  return { rows, columnBounds };
}
