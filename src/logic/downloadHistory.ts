export type DownloadFormat = 'pdf_a3' | 'png_3d' | 'svg_2d' | 'drive_pdf';

export const DOWNLOAD_FORMAT_LABELS: Record<DownloadFormat, string> = {
  pdf_a3: 'PDF A3',
  png_3d: 'Foto 3D',
  svg_2d: 'Planta 2D (SVG)',
  drive_pdf: 'Salvo no Drive',
};

export interface DownloadEventRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  projectTitle: string;
  projectType: string;
  format: DownloadFormat;
  plotSummary: string;
  createdAt: string;
}

export interface DownloadFormatBreakdown {
  pdf_a3: number;
  png_3d: number;
  svg_2d: number;
  drive_pdf: number;
}

export interface UserDownloadSummary {
  userKey: string;
  userId: string;
  userName: string;
  userEmail: string;
  totalCount: number;
  last30DaysCount: number;
  lastDownloadedAt: string;
  byFormat: DownloadFormatBreakdown;
}

export interface DownloadHistoryMetrics {
  totalDownloads: number;
  last30DaysDownloads: number;
  uniqueUsers: number;
  byFormat: DownloadFormatBreakdown;
  userSummaries: UserDownloadSummary[];
  topUser: UserDownloadSummary | null;
  events: DownloadEventRecord[];
}

export function isValidDownloadFormat(value: unknown): value is DownloadFormat {
  return (
    value === 'pdf_a3' ||
    value === 'png_3d' ||
    value === 'svg_2d' ||
    value === 'drive_pdf'
  );
}

function emptyBreakdown(): DownloadFormatBreakdown {
  return { pdf_a3: 0, png_3d: 0, svg_2d: 0, drive_pdf: 0 };
}

export function getDownloadUserKey(ev: Pick<DownloadEventRecord, 'userId' | 'userEmail'>): string {
  const uid = (ev.userId || '').trim();
  if (uid) return uid;
  return (ev.userEmail || 'desconhecido').trim().toLowerCase();
}

export function computeDownloadMetrics(
  events: DownloadEventRecord[],
  nowMs = Date.now(),
): DownloadHistoryMetrics {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const cutoffMs = nowMs - thirtyDaysMs;
  const byFormat = emptyBreakdown();
  const userMap = new Map<string, UserDownloadSummary>();

  let last30DaysDownloads = 0;

  const sorted = [...events].sort((a, b) => {
    const ta = new Date(a.createdAt).getTime();
    const tb = new Date(b.createdAt).getTime();
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });

  for (const ev of sorted) {
    const fmt: DownloadFormat = isValidDownloadFormat(ev.format) ? ev.format : 'pdf_a3';
    byFormat[fmt] += 1;

    const evMs = new Date(ev.createdAt).getTime();
    const isRecent = Number.isFinite(evMs) && evMs >= cutoffMs;
    if (isRecent) {
      last30DaysDownloads += 1;
    }

    const userKey = getDownloadUserKey(ev);
    const existing = userMap.get(userKey);
    if (existing) {
      existing.totalCount += 1;
      if (isRecent) existing.last30DaysCount += 1;
      existing.byFormat[fmt] += 1;
      if (!existing.userName && ev.userName) existing.userName = ev.userName;
      if (!existing.userEmail && ev.userEmail) existing.userEmail = ev.userEmail;
      if (
        Number.isFinite(evMs) &&
        evMs > new Date(existing.lastDownloadedAt).getTime()
      ) {
        existing.lastDownloadedAt = ev.createdAt;
      }
    } else {
      const breakdown = emptyBreakdown();
      breakdown[fmt] = 1;
      userMap.set(userKey, {
        userKey,
        userId: ev.userId,
        userName: ev.userName || ev.userEmail || 'Usuário',
        userEmail: ev.userEmail || '',
        totalCount: 1,
        last30DaysCount: isRecent ? 1 : 0,
        lastDownloadedAt: ev.createdAt,
        byFormat: breakdown,
      });
    }
  }

  const userSummaries = [...userMap.values()].sort((a, b) => {
    if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
    if (b.last30DaysCount !== a.last30DaysCount) return b.last30DaysCount - a.last30DaysCount;
    return (
      new Date(b.lastDownloadedAt).getTime() - new Date(a.lastDownloadedAt).getTime()
    );
  });

  return {
    totalDownloads: sorted.length,
    last30DaysDownloads,
    uniqueUsers: userSummaries.length,
    byFormat,
    userSummaries,
    topUser: userSummaries[0] ?? null,
    events: sorted,
  };
}

export interface DownloadFilterOptions {
  searchQuery?: string;
  selectedUserKey?: string;
  formatFilter?: 'all' | DownloadFormat;
}

export function filterDownloadEvents(
  events: DownloadEventRecord[],
  options: DownloadFilterOptions,
): DownloadEventRecord[] {
  const q = (options.searchQuery ?? '').trim().toLowerCase();
  const userKey = (options.selectedUserKey ?? '').trim();
  const fmt = options.formatFilter ?? 'all';

  return events.filter((ev) => {
    if (userKey && userKey !== 'all' && getDownloadUserKey(ev) !== userKey) {
      return false;
    }
    if (fmt !== 'all' && ev.format !== fmt) {
      return false;
    }
    if (q) {
      const hay = [
        ev.userName,
        ev.userEmail,
        ev.projectTitle,
        ev.projectType,
        ev.plotSummary,
        DOWNLOAD_FORMAT_LABELS[ev.format] ?? ev.format,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function escapeCsvCell(value: string): string {
  const s = value.replace(/\r?\n/g, ' ');
  if (s.includes(',') || s.includes('"') || s.includes(';')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function formatDownloadHistoryCsv(events: DownloadEventRecord[]): string {
  const header = ['Data/Hora', 'Usuário', 'E-mail', 'Projeto', 'Tipo', 'Terreno', 'Formato'];
  const rows = events.map((ev) => {
    const dt = new Date(ev.createdAt);
    const formattedDate = Number.isNaN(dt.getTime())
      ? ev.createdAt
      : dt.toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
    return [
      escapeCsvCell(formattedDate),
      escapeCsvCell(ev.userName || 'Usuário'),
      escapeCsvCell(ev.userEmail || ''),
      escapeCsvCell(ev.projectTitle || ''),
      escapeCsvCell(ev.projectType || ''),
      escapeCsvCell(ev.plotSummary || ''),
      escapeCsvCell(DOWNLOAD_FORMAT_LABELS[ev.format] ?? ev.format),
    ].join(';');
  });
  return [header.join(';'), ...rows].join('\n');
}
