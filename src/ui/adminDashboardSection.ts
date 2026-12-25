import {
  computeDashboardAnalytics,
  type DashboardBillingEntry,
  type DashboardChartPoint,
  type DashboardRange,
} from '../logic/adminDashboard.ts';
import { computePendingWaitInfo, type AdminAlertCandidate } from '../logic/adminAlerts.ts';
import { formatKwanza } from '../logic/floorplan.ts';
import { describeCapturedPaymentMethod } from '../logic/paymentIntent.ts';
import {
  PAYMENT_METHOD_SHORT_LABELS,
  isValidPaymentMethod,
  type PaymentMethod,
  type PaymentSettings,
} from '../logic/paymentSettings.ts';
import { getPlanPriceForTier, type PlanTier } from '../logic/plans.ts';

export interface DashboardPendingUser extends AdminAlertCandidate {
  id: number;
  email: string;
  displayName: string;
  phone: string;
  role: string;
  approvalStatus: 'pendente' | 'aprovado' | 'arquivado';
  selectedPaymentMethod?: string | null;
  paymentReference?: string | null;
  paymentConfirmedAt?: string | null;
  createdAt?: string | null;
  planTier?: string | null;
  requestedPlanTier?: string | null;
}

export interface RenderAdminDashboardParams {
  container: HTMLElement;
  entries: DashboardBillingEntry[];
  users: DashboardPendingUser[];
  freshPendingUsers: DashboardPendingUser[];
  expiredPendingUsers: DashboardPendingUser[];
  pendingPotentialKz: number;
  totalProjects: number;
  paymentSettings: PaymentSettings;
  range: DashboardRange;
  loadingBilling: boolean;
  loadedBilling: boolean;
  onChangeRange: (nextRange: DashboardRange) => void;
  onApprovePendingUser: (user: DashboardPendingUser) => void;
  onInspectPendingUser: (user: DashboardPendingUser) => void;
  onOpenTab: (tab: 'pending' | 'active' | 'billing') => void;
  formatTimestamp: (iso: string | null) => string;
}

const METHOD_COLORS: Record<PaymentMethod | 'outro', string> = {
  multicaixa_express: '#165B68',
  transferencia_iban: '#9A5A16',
  referencia: '#14533C',
  outro: '#64707C',
};

function formatCompactKz(value: number): string {
  const n = Math.round(Number(value) || 0);
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace('.', ',')}M`;
  }
  if (n >= 1_000) {
    const k = n / 1_000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace('.', ',')}k`;
  }
  return String(n);
}

function buildSmoothSvgPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    // Clamp control points vertically to avoid overshooting below baseline or above ceiling
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const clampedCp1y = Math.max(minY, Math.min(maxY, cp1y));
    const clampedCp2y = Math.max(minY, Math.min(maxY, cp2y));

    d += ` C ${cp1x.toFixed(1)} ${clampedCp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${clampedCp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function getNiceCeiling(maxVal: number): number {
  if (maxVal <= 0) return 4000;
  const raw = maxVal * 1.15;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step =
    norm <= 1.2
      ? 1.2
      : norm <= 1.6
        ? 1.6
        : norm <= 2
          ? 2
          : norm <= 2.4
            ? 2.4
            : norm <= 3.2
              ? 3.2
              : norm <= 4
                ? 4
                : norm <= 6
                  ? 6
                  : norm <= 8
                    ? 8
                    : 10;
  return Math.ceil(step * mag);
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function buildEvolutionChart(
  series: DashboardChartPoint[],
  range: DashboardRange,
  readoutEl: HTMLElement,
): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'w-full';

  const svgW = 720;
  const svgH = 248;
  const padL = 50;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const baseY = padT + plotH;

  const maxVal = series.reduce((m, p) => Math.max(m, p.amountKz), 0);
  const ceiling = getNiceCeiling(maxVal);

  const svg = createSvgElement('svg', {
    viewBox: `0 0 ${svgW} ${svgH}`,
    class: 'w-full h-[220px] sm:h-[248px] select-none overflow-visible',
    role: 'img',
    'aria-label': 'Gráfico de evolução do faturamento em Kwanzas',
  });

  // Gradient definition
  const defs = createSvgElement('defs', {});
  const gradId = `habita-rev-area-${range}`;
  const grad = createSvgElement('linearGradient', {
    id: gradId,
    x1: '0%',
    y1: '0%',
    x2: '0%',
    y2: '100%',
  });
  grad.append(
    createSvgElement('stop', { offset: '0%', 'stop-color': '#165B68', 'stop-opacity': '0.22' }),
    createSvgElement('stop', { offset: '85%', 'stop-color': '#165B68', 'stop-opacity': '0.03' }),
    createSvgElement('stop', { offset: '100%', 'stop-color': '#165B68', 'stop-opacity': '0' }),
  );
  defs.append(grad);
  svg.append(defs);

  // Horizontal grid lines (4 levels)
  const ticks = 4;
  for (let i = 0; i <= ticks; i += 1) {
    const ratio = i / ticks;
    const y = baseY - ratio * plotH;
    const val = Math.round(ceiling * ratio);

    svg.append(
      createSvgElement('line', {
        x1: padL,
        y1: y.toFixed(1),
        x2: svgW - padR,
        y2: y.toFixed(1),
        stroke: i === 0 ? '#D8D2C6' : '#ECE7DC',
        'stroke-width': 1,
        'stroke-dasharray': i === 0 ? 'none' : '3 4',
      }),
    );

    const lbl = createSvgElement('text', {
      x: padL - 10,
      y: (y + 3.5).toFixed(1),
      'text-anchor': 'end',
      fill: '#75808B',
      'font-size': 10.5,
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    });
    lbl.textContent = formatCompactKz(val);
    svg.append(lbl);
  }

  const count = series.length;
  const coords = series.map((pt, idx) => {
    const x =
      count <= 1
        ? padL + plotW / 2
        : padL + (idx / (count - 1)) * plotW;
    const y = baseY - (Math.max(0, pt.amountKz) / ceiling) * plotH;
    return { x, y, pt, idx };
  });

  // Subtle vertical bars for non-zero days (makes sparse data immediately scannable)
  const barWidth = Math.max(6, Math.min(26, (plotW / Math.max(count, 1)) * 0.42));
  for (const c of coords) {
    const h = baseY - c.y;
    if (h > 0.5) {
      svg.append(
        createSvgElement('rect', {
          x: (c.x - barWidth / 2).toFixed(1),
          y: c.y.toFixed(1),
          width: barWidth.toFixed(1),
          height: h.toFixed(1),
          rx: 4,
          fill: '#165B68',
          opacity: '0.11',
        }),
      );
    }
  }

  // Smooth area & stroke path
  const linePath = buildSmoothSvgPath(coords);
  if (coords.length >= 2) {
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;
    svg.append(
      createSvgElement('path', {
        d: areaPath,
        fill: `url(#${gradId})`,
      }),
    );
    svg.append(
      createSvgElement('path', {
        d: linePath,
        fill: 'none',
        stroke: '#165B68',
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }),
    );
  }

  // Active vertical guide line
  const guideLine = createSvgElement('line', {
    x1: coords[coords.length - 1]?.x ?? padL,
    y1: padT,
    x2: coords[coords.length - 1]?.x ?? padL,
    y2: baseY,
    stroke: '#165B68',
    'stroke-width': 1,
    'stroke-dasharray': '3 3',
    opacity: '0.45',
  });
  svg.append(guideLine);

  // Determine which X-axis labels to show without crowding
  const labelStride =
    count <= 7 ? 1 : count <= 14 ? 2 : 5;

  const dotEls: SVGCircleElement[] = [];
  const ringEls: SVGCircleElement[] = [];

  const updateActivePoint = (activeIdx: number) => {
    const active = coords[activeIdx];
    if (!active) return;
    guideLine.setAttribute('x1', active.x.toFixed(1));
    guideLine.setAttribute('x2', active.x.toFixed(1));

    for (let i = 0; i < dotEls.length; i += 1) {
      const isSelected = i === activeIdx;
      const hasValue = coords[i].pt.amountKz > 0;
      dotEls[i].setAttribute('r', isSelected ? '4.8' : hasValue ? '3.2' : '2');
      dotEls[i].setAttribute('fill', isSelected ? '#14533C' : hasValue ? '#165B68' : '#C8C1B4');
      ringEls[i].setAttribute('opacity', isSelected ? '1' : '0');
    }

    const payTxt =
      active.pt.count === 1
        ? '1 pagamento'
        : `${active.pt.count} pagamentos`;
    readoutEl.textContent = `${active.pt.fullLabel} · ${formatKwanza(active.pt.amountKz)} · ${payTxt}`;
  };

  // Pick default highlighted point: latest non-zero point, or last point (today)
  let defaultActiveIdx = Math.max(0, coords.length - 1);
  for (let i = coords.length - 1; i >= 0; i -= 1) {
    if (coords[i].pt.amountKz > 0) {
      defaultActiveIdx = i;
      break;
    }
  }

  for (const c of coords) {
    const distFromEnd = count - 1 - c.idx;
    const minEndGap = count > 14 ? 3 : count > 7 ? 2 : 1;
    const showXLabel =
      c.idx === 0 ||
      c.idx === count - 1 ||
      (c.idx % labelStride === 0 && distFromEnd >= minEndGap);
    if (showXLabel) {
      const xl = createSvgElement('text', {
        x: c.x.toFixed(1),
        y: (baseY + 20).toFixed(1),
        'text-anchor': c.idx === 0 ? 'start' : c.idx === count - 1 ? 'end' : 'middle',
        fill: c.idx === count - 1 ? '#1D232A' : '#75808B',
        'font-weight': c.idx === count - 1 ? '600' : '400',
        'font-size': 10.5,
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      xl.textContent = c.pt.label;
      svg.append(xl);
    }

    const ring = createSvgElement('circle', {
      cx: c.x.toFixed(1),
      cy: c.y.toFixed(1),
      r: 8.5,
      fill: '#14533C',
      'fill-opacity': '0.14',
      opacity: '0',
    });
    const dot = createSvgElement('circle', {
      cx: c.x.toFixed(1),
      cy: c.y.toFixed(1),
      r: c.pt.amountKz > 0 ? 3.2 : 2,
      fill: c.pt.amountKz > 0 ? '#165B68' : '#C8C1B4',
      stroke: '#FFFFFF',
      'stroke-width': 1.75,
    });
    ringEls.push(ring);
    dotEls.push(dot);
    svg.append(ring, dot);

    // Wide invisible hit target for effortless mouse/touch scrubbing
    const hitW = Math.max(18, plotW / Math.max(count, 1));
    const hit = createSvgElement('rect', {
      x: (c.x - hitW / 2).toFixed(1),
      y: padT,
      width: hitW.toFixed(1),
      height: plotH,
      fill: 'transparent',
      class: 'cursor-pointer',
      tabindex: '0',
      role: 'button',
      'aria-label': `${c.pt.fullLabel}: ${formatKwanza(c.pt.amountKz)} (${c.pt.count} pagamentos)`,
    });
    hit.addEventListener('mouseenter', () => updateActivePoint(c.idx));
    hit.addEventListener('focus', () => updateActivePoint(c.idx));
    hit.addEventListener('click', () => updateActivePoint(c.idx));
    svg.append(hit);
  }

  updateActivePoint(defaultActiveIdx);

  wrap.append(svg);
  return wrap;
}

function buildMethodsDonutSvg(
  ranking: Array<{ method: PaymentMethod | 'outro'; amountKz: number; sharePct: number }>,
  totalBilledKz: number,
  totalCount: number,
): SVGSVGElement {
  const size = 128;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 47;
  const strokeWidth = 13;
  const circumference = 2 * Math.PI * radius;

  const svg = createSvgElement('svg', {
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    class: 'shrink-0',
    role: 'img',
    'aria-label': `Distribuição de ${formatKwanza(totalBilledKz)} por método de pagamento`,
  });

  // Base neutral track
  svg.append(
    createSvgElement('circle', {
      cx,
      cy,
      r: radius,
      fill: 'none',
      stroke: '#ECE7DC',
      'stroke-width': strokeWidth,
    }),
  );

  if (totalBilledKz > 0) {
    let offset = 0;
    const activeSegs = ranking.filter((r) => r.amountKz > 0);
    for (const seg of activeSegs) {
      const frac = seg.amountKz / totalBilledKz;
      const segLen = Math.max(0, frac * circumference - (activeSegs.length > 1 ? 2.5 : 0));
      svg.append(
        createSvgElement('circle', {
          cx,
          cy,
          r: radius,
          fill: 'none',
          stroke: METHOD_COLORS[seg.method] ?? '#165B68',
          'stroke-width': strokeWidth,
          'stroke-dasharray': `${segLen.toFixed(2)} ${(circumference - segLen).toFixed(2)}`,
          'stroke-dashoffset': (-offset).toFixed(2),
          transform: `rotate(-90 ${cx} ${cy})`,
        }),
      );
      offset += frac * circumference;
    }
  }

  const centerVal = createSvgElement('text', {
    x: cx,
    y: cy - 2,
    'text-anchor': 'middle',
    fill: '#1D232A',
    'font-size': 15,
    'font-weight': '700',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });
  centerVal.textContent = formatCompactKz(totalBilledKz);

  const centerSub = createSvgElement('text', {
    x: cx,
    y: cy + 15,
    'text-anchor': 'middle',
    fill: '#606B76',
    'font-size': 10,
  });
  centerSub.textContent = totalCount === 1 ? '1 pago' : `${totalCount} pagos`;

  svg.append(centerVal, centerSub);
  return svg;
}

export function renderAdminDashboardSection(params: RenderAdminDashboardParams): void {
  const { container } = params;
  const analytics = computeDashboardAnalytics({
    entries: params.entries,
    users: params.users,
    range: params.range,
  });

  const isLoadingBilling = params.loadingBilling && !params.loadedBilling;
  const totalPendingAll = analytics.freshPendingCount + analytics.expiredPendingCount;

  // Row 1: 4 Executive KPI Cards
  const kpiGrid = document.createElement('div');
  kpiGrid.className = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';

  // KPI 1: Faturamento Hoje (focal anchor)
  const todayCard = document.createElement('div');
  todayCard.className =
    'rounded-2xl border border-[#165B68]/30 bg-[#165B68] p-5 text-white flex flex-col justify-between gap-3';
  const todayHead = document.createElement('div');
  todayHead.className = 'flex items-center justify-between gap-2 text-xs font-medium text-white/80';
  const todayLbl = document.createElement('span');
  todayLbl.textContent = 'Faturamento hoje';
  const todayCountTxt = document.createElement('span');
  todayCountTxt.className = 'font-mono-tech tabular-nums text-white/90';
  todayCountTxt.textContent = isLoadingBilling
    ? '…'
    : analytics.todayCount === 1
      ? '1 pagamento'
      : `${analytics.todayCount} pagamentos`;
  todayHead.append(todayLbl, todayCountTxt);

  const todayVal = document.createElement('div');
  todayVal.className = 'font-display text-3xl font-bold tracking-tight tabular-nums';
  todayVal.textContent = isLoadingBilling ? '—' : formatKwanza(analytics.todayBilledKz);

  const todayFoot = document.createElement('div');
  todayFoot.className = 'text-xs text-white/80 tabular-nums';
  if (isLoadingBilling) {
    todayFoot.textContent = 'A sincronizar lançamentos...';
  } else if (analytics.todayDeltaPct !== null) {
    const sign = analytics.todayDeltaPct >= 0 ? '+' : '';
    todayFoot.textContent = `${sign}${analytics.todayDeltaPct}% face a ontem · Ontem: ${formatKwanza(analytics.yesterdayBilledKz)}`;
  } else if (analytics.todayBilledKz > 0) {
    todayFoot.textContent = 'Primeiros lançamentos de hoje · Ontem: 0 Kz';
  } else {
    todayFoot.textContent = `Ontem: ${formatKwanza(analytics.yesterdayBilledKz)} · Mês: ${formatKwanza(analytics.currentMonthBilledKz)}`;
  }
  todayCard.append(todayHead, todayVal, todayFoot);

  // KPI 2: Faturamento do Mês
  const monthCard = document.createElement('div');
  monthCard.className =
    'rounded-2xl border border-[#DED9CF] bg-white p-5 flex flex-col justify-between gap-3';
  const monthHead = document.createElement('div');
  monthHead.className = 'flex items-center justify-between gap-2 text-xs font-medium text-[#606B76]';
  monthHead.innerHTML = `<span>Faturamento do mês</span><span class="font-mono-tech tabular-nums">${isLoadingBilling ? '…' : `${analytics.currentMonthCount} pago${analytics.currentMonthCount === 1 ? '' : 's'}`}</span>`;
  const monthVal = document.createElement('div');
  monthVal.className = 'font-display text-2xl font-bold text-[#14533C] tabular-nums';
  monthVal.textContent = isLoadingBilling ? '—' : formatKwanza(analytics.currentMonthBilledKz);
  const monthFoot = document.createElement('div');
  monthFoot.className = 'text-xs text-[#606B76] tabular-nums';
  monthFoot.textContent = isLoadingBilling
    ? 'A carregar resumo mensal...'
    : `Acumulado: ${formatKwanza(analytics.totalBilledKz)} · Ticket médio: ${formatKwanza(analytics.averageTicketKz)}`;
  monthCard.append(monthHead, monthVal, monthFoot);

  // KPI 3: Fila para Aprovar
  const pendingCard = document.createElement('div');
  pendingCard.className =
    'rounded-2xl border border-[#DED9CF] bg-white p-5 flex flex-col justify-between gap-3';
  const pendHead = document.createElement('div');
  pendHead.className = 'flex items-center justify-between gap-2 text-xs font-medium text-[#606B76]';
  const pendLbl = document.createElement('span');
  pendLbl.textContent = 'Pendentes para aprovar';
  const pendJump = document.createElement('button');
  pendJump.type = 'button';
  pendJump.className = 'font-semibold text-[#165B68] hover:underline normal-case whitespace-nowrap';
  pendJump.textContent = 'Abrir fila';
  pendJump.addEventListener('click', () => params.onOpenTab('pending'));
  pendHead.append(pendLbl, pendJump);

  const pendVal = document.createElement('div');
  pendVal.className = 'font-display text-2xl font-bold text-[#9A5A16] tabular-nums';
  pendVal.textContent = String(totalPendingAll);

  const pendFoot = document.createElement('div');
  pendFoot.className = 'text-xs text-[#606B76] tabular-nums';
  const freshTxt =
    analytics.freshPendingCount === 1
      ? '1 recente'
      : `${analytics.freshPendingCount} recentes`;
  const expTxt =
    analytics.expiredPendingCount === 1
      ? '1 expirado'
      : `${analytics.expiredPendingCount} expirados`;
  pendFoot.textContent = `${freshTxt} · ${expTxt} · ${formatKwanza(params.pendingPotentialKz)}`;
  pendingCard.append(pendHead, pendVal, pendFoot);

  // KPI 4: Clientes Ativos & Conversão
  const clientsCard = document.createElement('div');
  clientsCard.className =
    'rounded-2xl border border-[#DED9CF] bg-white p-5 flex flex-col justify-between gap-3';
  const cliHead = document.createElement('div');
  cliHead.className = 'flex items-center justify-between gap-2 text-xs font-medium text-[#606B76]';
  const cliLbl = document.createElement('span');
  cliLbl.textContent = 'Clientes ativos';
  const cliConv = document.createElement('span');
  cliConv.className = 'font-mono-tech font-semibold text-[#14533C] tabular-nums';
  cliConv.textContent = `${analytics.conversionRate}% conversão`;
  cliHead.append(cliLbl, cliConv);

  const cliVal = document.createElement('div');
  cliVal.className = 'font-display text-2xl font-bold text-[#1D232A] tabular-nums';
  cliVal.textContent = String(analytics.activeClientsCount);

  const cliFoot = document.createElement('div');
  cliFoot.className = 'text-xs text-[#606B76] tabular-nums';
  cliFoot.textContent = `${params.totalProjects} projetos criados na plataforma`;
  clientsCard.append(cliHead, cliVal, cliFoot);

  kpiGrid.append(todayCard, monthCard, pendingCard, clientsCard);
  container.append(kpiGrid);

  // Row 2: Revenue Evolution Chart (8 cols) + Quick Pending Approvals Window (4 cols)
  const mainGrid = document.createElement('div');
  mainGrid.className = 'grid gap-6 lg:grid-cols-12 items-stretch';

  // Left: Evolution Chart Card
  const chartCard = document.createElement('div');
  chartCard.className =
    'lg:col-span-8 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 flex flex-col justify-between gap-4 min-w-0';

  const chartTop = document.createElement('div');
  chartTop.className = 'flex flex-wrap items-start justify-between gap-3';

  const chartTitleWrap = document.createElement('div');
  chartTitleWrap.className = 'space-y-1 min-w-0';
  const chartH2 = document.createElement('h2');
  chartH2.className = 'font-display text-base font-bold text-[#1D232A]';
  chartH2.textContent = 'Evolução do faturamento';

  const rangeSubtitleMap: Record<DashboardRange, string> = {
    '7d': 'últimos 7 dias',
    '14d': 'últimos 14 dias',
    '30d': 'últimos 30 dias',
    '6m': 'últimos 6 meses',
  };
  const chartSub = document.createElement('p');
  chartSub.className = 'text-xs text-[#606B76] tabular-nums';
  chartSub.textContent = isLoadingBilling
    ? 'A carregar série histórica de pagamentos...'
    : `${formatKwanza(analytics.periodBilledKz)} · ${analytics.periodPaymentsCount} pagamento${analytics.periodPaymentsCount === 1 ? '' : 's'} nos ${rangeSubtitleMap[params.range]}`;
  chartTitleWrap.append(chartH2, chartSub);

  // Segmented range switcher
  const rangeBar = document.createElement('div');
  rangeBar.className = 'inline-flex items-center gap-1 rounded-lg bg-[#EFECE5] p-1 shrink-0';
  rangeBar.setAttribute('role', 'group');
  rangeBar.setAttribute('aria-label', 'Período do gráfico de faturamento');

  const ranges: Array<{ id: DashboardRange; label: string }> = [
    { id: '7d', label: '7D' },
    { id: '14d', label: '14D' },
    { id: '30d', label: '30D' },
    { id: '6m', label: '6M' },
  ];
  for (const r of ranges) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(params.range === r.id));
    btn.className =
      params.range === r.id
        ? 'min-h-[34px] rounded-md bg-white px-3 py-1 font-mono-tech text-xs font-semibold text-[#1D232A] normal-case whitespace-nowrap transition-colors'
        : 'min-h-[34px] rounded-md px-3 py-1 font-mono-tech text-xs font-medium text-[#55606B] hover:text-[#1D232A] normal-case whitespace-nowrap transition-colors';
    btn.textContent = r.label;
    btn.addEventListener('click', () => {
      if (params.range !== r.id) params.onChangeRange(r.id);
    });
    rangeBar.append(btn);
  }
  chartTop.append(chartTitleWrap, rangeBar);

  // Interactive active-point readout strip
  const readoutBar = document.createElement('div');
  readoutBar.className =
    'flex flex-wrap items-center justify-between gap-2 border-y border-[#F0ECE3] py-2 text-xs';
  const readoutText = document.createElement('span');
  readoutText.className = 'font-mono-tech font-semibold text-[#165B68] tabular-nums';
  readoutText.textContent = 'Passe o cursor no gráfico para ver cada período';
  const peakText = document.createElement('span');
  peakText.className = 'font-mono-tech text-[11px] text-[#606B76] tabular-nums';
  peakText.textContent = isLoadingBilling
    ? ''
    : `Pico no período: ${formatKwanza(analytics.maxPointKz)}`;
  readoutBar.append(readoutText, peakText);

  chartCard.append(chartTop, readoutBar);

  if (isLoadingBilling) {
    const skel = document.createElement('div');
    skel.className =
      'h-[220px] sm:h-[248px] flex items-center justify-center text-xs text-[#606B76]';
    skel.textContent = 'A carregar gráfico de faturamento...';
    chartCard.append(skel);
  } else {
    chartCard.append(buildEvolutionChart(analytics.series, params.range, readoutText));
  }

  // Right of Chart (Row 2, 4 cols): Most Paid Payment Methods comparison
  const methodsCard = document.createElement('aside');
  methodsCard.className =
    'lg:col-span-4 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 flex flex-col justify-between gap-4 min-w-0';

  const methodsHead = document.createElement('div');
  methodsHead.className = 'space-y-0.5';
  const mH2 = document.createElement('h2');
  mH2.className = 'font-display text-base font-bold text-[#1D232A]';
  mH2.textContent = 'Métodos mais pagos';
  const mSub = document.createElement('p');
  mSub.className = 'text-xs text-[#606B76]';
  const leader = analytics.paymentMethodsRanking.find((m) => m.isLeader);
  mSub.textContent = leader
    ? `${leader.shortLabel} lidera com ${leader.sharePct}% do faturado.`
    : 'Comparação por canal de pagamento.';
  methodsHead.append(mH2, mSub);

  const methodsBody = document.createElement('div');
  methodsBody.className = 'flex flex-col items-center gap-4 flex-1 justify-center';

  const donutSvg = buildMethodsDonutSvg(
    analytics.paymentMethodsRanking,
    analytics.totalBilledKz,
    analytics.totalPaymentsCount,
  );

  const rankList = document.createElement('div');
  rankList.className = 'w-full space-y-3 min-w-0';

  analytics.paymentMethodsRanking.forEach((m, index) => {
    const color = METHOD_COLORS[m.method] ?? '#165B68';
    const row = document.createElement('div');
    row.className = 'space-y-1';

    const top = document.createElement('div');
    top.className = 'flex items-baseline justify-between gap-2 text-xs';

    const leftMeta = document.createElement('div');
    leftMeta.className = 'flex items-center gap-1.5 min-w-0';
    const swatch = document.createElement('span');
    swatch.className = 'inline-block h-2.5 w-2.5 rounded-sm shrink-0';
    swatch.style.backgroundColor = color;
    swatch.setAttribute('aria-hidden', 'true');

    const nameSpan = document.createElement('span');
    nameSpan.className = 'font-semibold text-[#1D232A] truncate';
    nameSpan.textContent = `${index + 1}º ${m.shortLabel}`;

    leftMeta.append(swatch, nameSpan);

    const rightVal = document.createElement('div');
    rightVal.className = 'font-mono-tech font-bold text-[#1D232A] tabular-nums whitespace-nowrap shrink-0';
    rightVal.textContent = `${m.sharePct}% · ${formatKwanza(m.amountKz)}`;

    top.append(leftMeta, rightVal);

    const bar = document.createElement('div');
    bar.className = 'h-2 w-full rounded-full bg-[#EFECE5] overflow-hidden';
    const fill = document.createElement('div');
    fill.className = 'h-full rounded-full transition-all duration-300';
    fill.style.backgroundColor = color;
    fill.style.width = `${m.sharePct}%`;
    bar.append(fill);

    const subCount = document.createElement('div');
    subCount.className = 'flex items-center justify-between text-[11px] text-[#606B76] tabular-nums';
    const cntSpan = document.createElement('span');
    cntSpan.textContent = m.count === 1 ? '1 pagamento' : `${m.count} pagamentos`;
    subCount.append(cntSpan);
    if (m.isLeader) {
      const leaderTxt = document.createElement('span');
      leaderTxt.className = 'font-mono-tech text-[10px] font-semibold text-[#165B68]';
      leaderTxt.textContent = 'Mais usado';
      subCount.append(leaderTxt);
    }

    row.append(top, bar, subCount);
    rankList.append(row);
  });

  methodsBody.append(donutSvg, rankList);
  methodsCard.append(methodsHead, methodsBody);

  mainGrid.append(chartCard, methodsCard);
  container.append(mainGrid);

  // Row 3: Quick Pending Approvals (< 5h only, 7 cols) + Recent Confirmed Payments (5 cols)
  const bottomGrid = document.createElement('div');
  bottomGrid.className = 'grid gap-6 lg:grid-cols-12 items-stretch';

  // Left (7 cols): Quick Pending Approvals Window (< 5h only)
  const quickCard = document.createElement('div');
  quickCard.className =
    'lg:col-span-7 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 flex flex-col justify-between gap-4 min-w-0';

  const quickTop = document.createElement('div');
  quickTop.className = 'space-y-1';
  const quickTitleRow = document.createElement('div');
  quickTitleRow.className = 'flex items-center justify-between gap-2';
  const quickH2 = document.createElement('h2');
  quickH2.className = 'font-display text-base font-bold text-[#1D232A]';
  quickH2.textContent = 'Aprovar pendentes';
  const quickCount = document.createElement('span');
  quickCount.className = 'font-mono-tech text-xs font-semibold text-[#9A5A16] tabular-nums';
  quickCount.textContent = `${analytics.freshPendingCount} na fila`;
  quickTitleRow.append(quickH2, quickCount);

  const quickSub = document.createElement('p');
  quickSub.className = 'text-xs text-[#606B76]';
  quickSub.textContent = 'Apenas pedidos pendentes recentes (menos de 5h) prontos para aprovar.';
  quickTop.append(quickTitleRow, quickSub);

  // Strictly show ONLY non-expired (< 5h) pending orders — never expired ones
  const quickQueue = params.freshPendingUsers.slice(0, 5);

  const quickList = document.createElement('ul');
  quickList.className = 'divide-y divide-[#EAE5DA] border-t border-[#EAE5DA] flex-1';

  if (quickQueue.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'py-10 text-center space-y-1.5';
    const emptyTitle = document.createElement('div');
    emptyTitle.className = 'text-sm font-semibold text-[#14533C]';
    emptyTitle.textContent = 'Fila recente em dia';
    const emptyDesc = document.createElement('p');
    emptyDesc.className = 'text-xs text-[#606B76]';
    emptyDesc.textContent =
      analytics.expiredPendingCount > 0
        ? `Nenhum pendente com menos de 5h. Há ${expTxt} na aba Expirados.`
        : 'Nenhum cliente pendente com menos de 5h neste momento.';
    emptyLi.append(emptyTitle, emptyDesc);
    quickList.append(emptyLi);
  } else {
    for (const u of quickQueue) {
      const waitInfo = computePendingWaitInfo(u);
      const cap = describeCapturedPaymentMethod({
        selectedPaymentMethod: u.selectedPaymentMethod,
        paymentReference: u.paymentReference,
        paymentConfirmedAt: u.paymentConfirmedAt,
      });
      const reqTier: PlanTier =
        u.requestedPlanTier === 'mensal_1000' ? 'mensal_1000' : 'vitalicio_3500';
      const reqPrice = getPlanPriceForTier(reqTier, params.paymentSettings);
      const planShort = reqTier === 'mensal_1000' ? 'Mensal' : 'Vitalício';

      const li = document.createElement('li');
      li.className = 'py-3 flex items-center justify-between gap-3';

      const info = document.createElement('div');
      info.className = 'min-w-0 space-y-0.5';

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className =
        'block max-w-full truncate text-left text-xs font-bold text-[#1D232A] hover:text-[#165B68] hover:underline normal-case';
      nameBtn.textContent = u.displayName || u.email;
      nameBtn.title = `Abrir detalhes de ${u.displayName || u.email}`;
      nameBtn.addEventListener('click', () => params.onInspectPendingUser(u));

      const meta1 = document.createElement('div');
      meta1.className = 'truncate text-[11px] text-[#55606B] tabular-nums';
      const methodTxt = cap.hasMethod ? cap.shortSummary : 'Método não informado';
      meta1.textContent = `${planShort} (${formatKwanza(reqPrice)}) · ${methodTxt}`;
      meta1.title = cap.tooltip || meta1.textContent;

      const meta2 = document.createElement('div');
      meta2.className = waitInfo.isOverdue
        ? 'font-mono-tech text-[10px] font-semibold text-[#9A5A16]'
        : 'font-mono-tech text-[10px] text-[#606B76]';
      meta2.textContent = `Inscrito ${waitInfo.label}`;

      info.append(nameBtn, meta1, meta2);

      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className =
        'min-h-[36px] shrink-0 rounded-lg bg-[#14533C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0E3D2C] transition-colors normal-case whitespace-nowrap';
      approveBtn.textContent = 'Aprovar';
      approveBtn.setAttribute('aria-label', `Aprovar ${u.displayName || u.email}`);
      approveBtn.addEventListener('click', () => params.onApprovePendingUser(u));

      li.append(info, approveBtn);
      quickList.append(li);
    }
  }

  const quickFoot = document.createElement('div');
  quickFoot.className = 'border-t border-[#EAE5DA] pt-3 flex items-center justify-between gap-2';
  const openQueueBtn = document.createElement('button');
  openQueueBtn.type = 'button';
  openQueueBtn.className =
    'text-xs font-semibold text-[#165B68] hover:underline normal-case whitespace-nowrap';
  openQueueBtn.textContent =
    analytics.freshPendingCount > 5
      ? `Ver todos os ${analytics.freshPendingCount} pendentes →`
      : 'Abrir aprovações pendentes →';
  openQueueBtn.addEventListener('click', () => params.onOpenTab('pending'));
  quickFoot.append(openQueueBtn);

  quickCard.append(quickTop, quickList, quickFoot);

  // Right (5 cols): Recent Confirmed Payments Ledger
  const recentCard = document.createElement('div');
  recentCard.className =
    'lg:col-span-5 rounded-2xl border border-[#DED9CF] bg-white p-5 md:p-6 flex flex-col justify-between gap-4 min-w-0';

  const recHead = document.createElement('div');
  recHead.className = 'flex items-start justify-between gap-3';
  const recTitleBox = document.createElement('div');
  recTitleBox.className = 'space-y-0.5';
  const recH2 = document.createElement('h2');
  recH2.className = 'font-display text-base font-bold text-[#1D232A]';
  recH2.textContent = 'Últimos pagamentos recebidos';
  const recSub = document.createElement('p');
  recSub.className = 'text-xs text-[#606B76]';
  recSub.textContent = 'Entradas confirmadas mais recentes no faturamento.';
  recTitleBox.append(recH2, recSub);

  const openBillingBtn = document.createElement('button');
  openBillingBtn.type = 'button';
  openBillingBtn.className =
    'text-xs font-semibold text-[#165B68] hover:underline normal-case whitespace-nowrap shrink-0';
  openBillingBtn.textContent = 'Ver faturamento →';
  openBillingBtn.addEventListener('click', () => params.onOpenTab('billing'));
  recHead.append(recTitleBox, openBillingBtn);

  const recUl = document.createElement('ul');
  recUl.className = 'divide-y divide-[#EAE5DA] border-t border-[#EAE5DA] flex-1';

  if (isLoadingBilling) {
    const loadLi = document.createElement('li');
    loadLi.className = 'py-8 text-center text-xs text-[#606B76]';
    loadLi.textContent = 'A carregar últimos lançamentos...';
    recUl.append(loadLi);
  } else if (analytics.recentEntries.length === 0) {
    const emptyLi = document.createElement('li');
    emptyLi.className = 'py-8 text-center text-xs text-[#606B76]';
    emptyLi.textContent =
      'Ainda não existem pagamentos confirmados. Ao aprovar um cliente, o lançamento surge aqui.';
    recUl.append(emptyLi);
  } else {
    for (const e of analytics.recentEntries.slice(0, 5)) {
      const li = document.createElement('li');
      li.className = 'py-3 flex items-center justify-between gap-3';

      const left = document.createElement('div');
      left.className = 'min-w-0 space-y-0.5';
      const who = document.createElement('div');
      who.className = 'text-xs font-bold text-[#1D232A] truncate';
      who.textContent = e.userName || e.userEmail;

      const mLabel = isValidPaymentMethod(e.paymentMethod)
        ? PAYMENT_METHOD_SHORT_LABELS[e.paymentMethod]
        : e.paymentMethod;
      const meta = document.createElement('div');
      meta.className = 'text-[11px] text-[#606B76] truncate tabular-nums';
      meta.textContent = `${mLabel} · ${params.formatTimestamp(e.paidAt)}`;
      left.append(who, meta);

      const amt = document.createElement('div');
      amt.className = 'font-mono-tech text-xs font-bold text-[#14533C] tabular-nums shrink-0';
      amt.textContent = `+${formatKwanza(e.amountKz)}`;

      li.append(left, amt);
      recUl.append(li);
    }
  }

  recentCard.append(recHead, recUl);
  bottomGrid.append(quickCard, recentCard);
  container.append(bottomGrid);
}
