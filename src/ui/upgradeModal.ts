import { formatKwanza } from '../logic/floorplan.ts';
import type { PaymentSettings } from '../logic/paymentSettings.ts';

export function showLifetimeUpgradeModal(params: {
  monthlyPriceKz: number;
  vitalicioPriceKz: number;
  settings: PaymentSettings;
  reason?: 'checkout' | 'download_limit';
  downloadsUsed?: number;
  downloadLimit?: number;
  onConfirmUpgrade: () => void;
  onDismiss: () => void;
}): void {
  const diffKz = Math.max(0, params.vitalicioPriceKz - params.monthlyPriceKz);
  const monthlyLimit = params.settings.monthlyPlanLimit || 10;
  const downloadLimit = params.downloadLimit ?? 3;
  const downloadsUsed = params.downloadsUsed ?? downloadLimit;
  const isDownloadLimit = params.reason === 'download_limit';

  const backdrop = document.createElement('div');
  backdrop.className =
    'fixed inset-0 z-[2147483647] flex items-center justify-center bg-[#1D232A]/60 p-4 pointer-auto overflow-y-auto';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute(
    'aria-label',
    isDownloadLimit ? 'Limite de downloads atingido — Upgrade Vitalício' : 'Atualizar para o Plano Vitalício',
  );

  const card = document.createElement('div');
  card.className =
    'my-auto w-full max-w-lg rounded-2xl border border-[#DED9CF] bg-white p-6 md:p-8 shadow-2xl text-[#1D232A] space-y-4 animate-in fade-in zoom-in-95 duration-200';

  const header = document.createElement('div');
  header.className = 'space-y-1 text-center';

  const badge = document.createElement('span');
  badge.className = isDownloadLimit
    ? 'inline-block rounded-full bg-[#FFF5E8] border border-[#E7CFAF] px-3 py-1 font-mono-tech text-[11px] font-semibold text-[#9A5A16] uppercase tracking-wider'
    : 'inline-block rounded-full bg-[#EEF6F8] px-3 py-1 font-mono-tech text-[11px] font-semibold text-[#165B68] uppercase tracking-wider';
  badge.textContent = isDownloadLimit
    ? `Limite de Downloads (${downloadsUsed}/${downloadLimit} plantas)`
    : 'Diferença de Valor / Upgrade';

  const title = document.createElement('h2');
  title.className = 'font-display text-xl sm:text-2xl font-bold text-[#1D232A]';
  title.textContent = isDownloadLimit
    ? `Você já baixou as ${downloadLimit} plantas do Plano Mensal`
    : 'Atualize para o Plano Vitalício Ilimitado!';

  const subtitle = document.createElement('p');
  subtitle.className = 'text-xs sm:text-sm text-[#55606B]';
  subtitle.textContent = isDownloadLimit
    ? `O Plano Mensal permite baixar até ${downloadLimit} plantas diferentes. Para continuar baixando mais plantas sem limites, atualize para o Plano Vitalício pagando apenas a diferença.`
    : `Em vez de ficar limitado no plano mensal, pague apenas a diferença para liberar o acesso vitalício sem mensalidades.`;

  header.append(badge, title, subtitle);

  const priceCalcBox = document.createElement('div');
  priceCalcBox.className = 'rounded-xl border border-[#E6D5B8] bg-[#FBF6EC] p-4 space-y-2 text-xs text-[#2A323B]';
  priceCalcBox.innerHTML = `
    <div class="font-semibold text-sm text-[#9A5A16] mb-1">Cálculo da Diferença de Preço:</div>
    <div class="flex items-center justify-between">
      <span class="text-[#55606B]">Plano Vitalício Total:</span>
      <span class="font-mono-tech font-bold">${formatKwanza(params.vitalicioPriceKz)}</span>
    </div>
    <div class="flex items-center justify-between">
      <span class="text-[#55606B]">Menos o Plano Mensal (${formatKwanza(params.monthlyPriceKz)}):</span>
      <span class="font-mono-tech font-bold text-[#14533C]">- ${formatKwanza(params.monthlyPriceKz)}</span>
    </div>
    <div class="border-t border-[#E6D5B8] pt-2 flex items-center justify-between text-sm">
      <span class="font-bold text-[#1D232A]">Valor da Diferença a Transferir:</span>
      <span class="font-display text-lg font-bold text-[#165B68]">${formatKwanza(diffKz)}</span>
    </div>
    <p class="text-[11px] text-[#9A5A16] mt-1">Basta transferir a diferença de <strong>${formatKwanza(diffKz)}</strong> e enviar o comprovativo no WhatsApp. O acesso vitalício será liberado após a validação do administrador.</p>
  `;

  const perksBox = document.createElement('div');
  perksBox.className = 'rounded-xl border border-[#DED9CF] bg-[#FAF8F3] p-4 space-y-2 text-xs text-[#2A323B]';
  perksBox.innerHTML = `
    <div class="font-semibold text-xs text-[#165B68] mb-1">O que ganha com o Plano Vitalício:</div>
    <div class="flex items-start gap-2">
      <span class="text-[#165B68] font-bold">✓</span>
      <span><strong>Downloads e gerações 100% ilimitados</strong>${
        isDownloadLimit
          ? ` (sem limite de ${downloadLimit} downloads ou ${monthlyLimit} gerações)`
          : ` (sem limite mensal de ${monthlyLimit} gerações)`
      }</span>
    </div>
    <div class="flex items-start gap-2">
      <span class="text-[#165B68] font-bold">✓</span>
      <span><strong>Maquete 3D, Tour 360° e Editor 2D</strong> com pisos e mobiliário</span>
    </div>
    <div class="flex items-start gap-2">
      <span class="text-[#165B68] font-bold">✓</span>
      <span><strong>Exportação PDF A3</strong> e Google Drive sem restrições</span>
    </div>
  `;

  const actions = document.createElement('div');
  actions.className = 'flex flex-col gap-2 pt-1';

  const upgradeBtn = document.createElement('button');
  upgradeBtn.type = 'button';
  upgradeBtn.className =
    'min-h-[48px] rounded-xl bg-[#165B68] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0F434D] normal-case shadow-md';
  upgradeBtn.textContent = isDownloadLimit
    ? `Atualizar para o Vitalício por ${formatKwanza(diffKz)}`
    : `Quero o Upgrade por ${formatKwanza(diffKz)}`;
  upgradeBtn.addEventListener('click', () => {
    backdrop.remove();
    params.onConfirmUpgrade();
  });

  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className =
    'min-h-[42px] rounded-xl border border-[#D4CFC4] bg-white px-5 py-2 text-xs font-semibold text-[#55606B] hover:bg-[#F2EFE8] normal-case';
  dismissBtn.textContent = isDownloadLimit
    ? 'Agora não (voltar)'
    : 'Manter apenas no plano mensal';
  dismissBtn.addEventListener('click', () => {
    backdrop.remove();
    params.onDismiss();
  });

  actions.append(upgradeBtn, dismissBtn);
  card.append(header, priceCalcBox, perksBox, actions);
  backdrop.append(card);
  document.body.append(backdrop);
}
