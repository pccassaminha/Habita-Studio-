import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDownloadMetrics,
  filterDownloadEvents,
  formatDownloadHistoryCsv,
  type DownloadEventRecord,
} from './downloadHistory.ts';

const NOW = Date.parse('2026-12-23T12:00:00.000Z');

const SAMPLE: DownloadEventRecord[] = [
  {
    id: '1',
    userId: 'u-ana',
    userName: 'Ana Costa',
    userEmail: 'ana@exemplo.com',
    projectTitle: 'Vivenda T3 África do Sul',
    projectType: 'casa',
    format: 'pdf_a3',
    plotSummary: '20×20m · 1 piso',
    createdAt: '2026-12-20T10:15:00.000Z',
  },
  {
    id: '2',
    userId: 'u-ana',
    userName: 'Ana Costa',
    userEmail: 'ana@exemplo.com',
    projectTitle: 'Vivenda T3 África do Sul',
    projectType: 'casa',
    format: 'png_3d',
    plotSummary: '20×20m · 1 piso',
    createdAt: '2026-12-22T14:30:00.000Z',
  },
  {
    id: '3',
    userId: 'u-joao',
    userName: 'João Silva',
    userEmail: 'joao@exemplo.com',
    projectTitle: 'Loja Comercial 12×20m',
    projectType: 'loja',
    format: 'pdf_a3',
    plotSummary: '12×20m · 2 pisos',
    createdAt: '2026-10-01T09:00:00.000Z',
  },
  {
    id: '4',
    userId: 'u-ana',
    userName: 'Ana Costa',
    userEmail: 'ana@exemplo.com',
    projectTitle: 'Sobrado Moderno T4',
    projectType: 'sobrado',
    format: 'svg_2d',
    plotSummary: '15×18m · 2 pisos',
    createdAt: '2026-11-10T08:00:00.000Z',
  },
];

test('computeDownloadMetrics aggregates totals, 30-day recurrence, and ranking', () => {
  const m = computeDownloadMetrics(SAMPLE, NOW);
  assert.equal(m.totalDownloads, 4);
  assert.equal(m.last30DaysDownloads, 2);
  assert.equal(m.uniqueUsers, 2);
  assert.equal(m.byFormat.pdf_a3, 2);
  assert.equal(m.byFormat.png_3d, 1);
  assert.equal(m.byFormat.svg_2d, 1);
  assert.equal(m.topUser?.userName, 'Ana Costa');
  assert.equal(m.topUser?.totalCount, 3);
  assert.equal(m.topUser?.last30DaysCount, 2);
  assert.equal(m.events[0]?.id, '2');
});

test('filterDownloadEvents narrows by user, search query, and format', () => {
  const byUser = filterDownloadEvents(SAMPLE, { selectedUserKey: 'u-ana' });
  assert.equal(byUser.length, 3);

  const byProject = filterDownloadEvents(SAMPLE, { searchQuery: 'comercial' });
  assert.equal(byProject.length, 1);
  assert.equal(byProject[0]?.userId, 'u-joao');

  const byFormat = filterDownloadEvents(SAMPLE, { selectedUserKey: 'u-ana', formatFilter: 'pdf_a3' });
  assert.equal(byFormat.length, 1);
  assert.equal(byFormat[0]?.id, '1');
});

test('formatDownloadHistoryCsv produces semicolon-delimited rows with escaped quotes', () => {
  const csv = formatDownloadHistoryCsv([
    {
      ...SAMPLE[0]!,
      projectTitle: 'Casa "Alpha"; Beta',
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0]!.startsWith('Data/Hora;Usuário;E-mail;Projeto'));
  assert.ok(lines[1]!.includes('"Casa ""Alpha""; Beta"'));
});
