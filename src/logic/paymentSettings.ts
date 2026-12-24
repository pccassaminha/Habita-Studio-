import type { PlanTier } from './plans.ts';

export type PaymentMethod = 'multicaixa_express' | 'transferencia_iban' | 'referencia';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  multicaixa_express: 'Multicaixa Express',
  transferencia_iban: 'Transferência Bancária (IBAN)',
  referencia: 'Pagamento por Referência',
};

export interface PaymentSettings {
  planPriceKz: number;
  monthlyPlanPriceKz: number;
  monthlyPlanLimit: number;
  iban: string;
  ibanHolder: string;
  bankName: string;
  multicaixaExpressNumber: string;
  referenceEntityCode: string;
  referenceEntityName: string;
  referenceNumber: string;
  whatsappSupportNumber: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  planPriceKz: 3500,
  monthlyPlanPriceKz: 1000,
  monthlyPlanLimit: 10,
  iban: 'AO06 0040 0000 4829 1034 1015 8',
  ibanHolder: 'Habita Studio Angola, Lda',
  bankName: 'Banco BAI',
  multicaixaExpressNumber: '923 000 410',
  referenceEntityCode: '00348',
  referenceEntityName: 'HABITA STUDIO TECNOLOGIA LDA',
  referenceNumber: '840 192 305',
  whatsappSupportNumber: '+244 923 000 410',
};

function sanitizeLine(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  // If user saved a 9-digit Angolan mobile number (e.g. 923000410), prefix country code 244
  if (digits.length === 9 && digits.startsWith('9')) {
    return `244${digits}`;
  }
  return digits;
}

export function buildWhatsAppPaymentMessage(params: {
  displayName: string;
  phone: string;
  email: string;
  method: PaymentMethod;
  planPriceKz: number;
  planTier?: PlanTier;
  isUpgrade?: boolean;
  monthlyPlanLimit?: number;
  referenceEntityName?: string;
}): string {
  const formattedPrice = `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(
    Math.round(params.planPriceKz),
  )} Kz`;
  const methodLabel = PAYMENT_METHOD_LABELS[params.method];
  const tier: PlanTier = params.planTier === 'mensal_1000' ? 'mensal_1000' : 'vitalicio_3500';
  const limit = Math.max(1, Math.round(Number(params.monthlyPlanLimit) || 10));
  const planLine =
    params.isUpgrade
      ? 'Plano: Atualização para Plano Vitalício (Diferença do Plano Mensal Ativo)'
      : tier === 'mensal_1000'
        ? `Plano: Plano Mensal (1 mês · até ${limit} plantas)`
        : `Plano: Plano Vitalício (plantas ilimitadas · sem validade)`;
  const valueLine =
    params.isUpgrade
      ? `Valor: ${formattedPrice} (diferença após abatimento do plano mensal)`
      : tier === 'mensal_1000'
        ? `Valor: ${formattedPrice} (assinatura mensal)`
        : `Valor: ${formattedPrice} (pagamento único · acesso vitalício)`;

  const lines = [
    'Olá, suporte Habita Studio!',
    params.isUpgrade
      ? 'Acabei de efetuar o pagamento da diferença para atualizar para o Plano Vitalício e envio abaixo o comprovativo:'
      : 'Acabei de efetuar o pagamento do meu acesso e envio abaixo o meu comprovativo/talão:',
    '',
    `Nome: ${sanitizeLine(params.displayName, 120)}`,
    `Telefone: ${sanitizeLine(params.phone, 40)}`,
    `E-mail: ${sanitizeLine(params.email, 160)}`,
    planLine,
    `Método escolhido: ${methodLabel}`,
    valueLine,
  ];
  if (params.method === 'referencia' && params.referenceEntityName) {
    lines.push(`Entidade confirmada: ${sanitizeLine(params.referenceEntityName, 120)}`);
  }
  lines.push(
    '',
    params.isUpgrade
      ? 'Por favor, confirme a diferença e ative o meu Plano Vitalício definitivo.'
      : 'Por favor, confirme e ative a minha conta.',
  );
  return lines.join('\n');
}

export function buildWhatsAppPaymentUrl(
  supportPhone: string,
  message: string,
): string {
  const digits = normalizeWhatsAppDigits(supportPhone);
  const safeDigits = digits.length >= 9 ? digits : '244923000410';
  return `https://wa.me/${safeDigits}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppDirectChatUrl(phone: string, prefill?: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  if (digits.length < 9) return '';
  if (!prefill) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(prefill)}`;
}

export function isValidPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === 'multicaixa_express' ||
    value === 'transferencia_iban' ||
    value === 'referencia'
  );
}

export function sanitizePaymentSettingsInput(
  raw: Partial<Record<keyof PaymentSettings, unknown>>,
): {
  valid: boolean;
  data: PaymentSettings;
  errors: Partial<Record<keyof PaymentSettings, string>>;
} {
  const errors: Partial<Record<keyof PaymentSettings, string>> = {};

  const parsedPrice = Number(raw.planPriceKz);
  const planPriceKz =
    Number.isFinite(parsedPrice) && parsedPrice >= 500 && parsedPrice <= 10_000_000
      ? Math.round(parsedPrice)
      : DEFAULT_PAYMENT_SETTINGS.planPriceKz;

  if (!Number.isFinite(parsedPrice) || parsedPrice < 500 || parsedPrice > 10_000_000) {
    errors.planPriceKz = 'Informe um valor entre 500 Kz e 10.000.000 Kz para o Plano Vitalício.';
  }

  const hasMonthlyPrice = raw.monthlyPlanPriceKz !== undefined;
  const parsedMonthlyPrice = hasMonthlyPrice
    ? Number(raw.monthlyPlanPriceKz)
    : DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz;
  const monthlyPlanPriceKz =
    Number.isFinite(parsedMonthlyPrice) &&
    parsedMonthlyPrice >= 200 &&
    parsedMonthlyPrice <= 10_000_000
      ? Math.round(parsedMonthlyPrice)
      : DEFAULT_PAYMENT_SETTINGS.monthlyPlanPriceKz;

  if (
    hasMonthlyPrice &&
    (!Number.isFinite(parsedMonthlyPrice) ||
      parsedMonthlyPrice < 200 ||
      parsedMonthlyPrice > 10_000_000)
  ) {
    errors.monthlyPlanPriceKz = 'Informe um valor entre 200 Kz e 10.000.000 Kz para o Plano Mensal.';
  }

  const hasMonthlyLimit = raw.monthlyPlanLimit !== undefined;
  const parsedMonthlyLimit = hasMonthlyLimit
    ? Number(raw.monthlyPlanLimit)
    : DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit;
  const monthlyPlanLimit =
    Number.isFinite(parsedMonthlyLimit) &&
    parsedMonthlyLimit >= 1 &&
    parsedMonthlyLimit <= 1000
      ? Math.round(parsedMonthlyLimit)
      : DEFAULT_PAYMENT_SETTINGS.monthlyPlanLimit;

  if (
    hasMonthlyLimit &&
    (!Number.isFinite(parsedMonthlyLimit) || parsedMonthlyLimit < 1 || parsedMonthlyLimit > 1000)
  ) {
    errors.monthlyPlanLimit = 'O limite mensal de plantas deve estar entre 1 e 1000.';
  }

  const iban = sanitizeLine(raw.iban, 64);
  const ibanHolder = sanitizeLine(raw.ibanHolder, 120);
  const bankName = sanitizeLine(raw.bankName, 80);
  const multicaixaExpressNumber = sanitizeLine(raw.multicaixaExpressNumber, 40).replace(
    /[^\d+\s()-]/g,
    '',
  );
  const referenceEntityCode = sanitizeLine(raw.referenceEntityCode, 24).replace(/[^\d\s-]/g, '');
  const referenceEntityName = sanitizeLine(raw.referenceEntityName, 120);
  const referenceNumber = sanitizeLine(raw.referenceNumber, 40).replace(/[^\d\s-]/g, '');
  const whatsappSupportNumber = sanitizeLine(raw.whatsappSupportNumber, 40).replace(
    /[^\d+\s()-]/g,
    '',
  );

  if (iban.length < 10) {
    errors.iban = 'Informe um IBAN válido (mínimo 10 caracteres).';
  }
  if (ibanHolder.length < 3) {
    errors.ibanHolder = 'Informe o nome do titular da conta.';
  }
  if (bankName.length < 2) {
    errors.bankName = 'Informe o nome do banco.';
  }
  if (multicaixaExpressNumber.replace(/\D/g, '').length < 6) {
    errors.multicaixaExpressNumber = 'Informe o número Multicaixa Express (apenas dígitos).';
  }
  if (referenceEntityCode.replace(/\D/g, '').length < 3) {
    errors.referenceEntityCode = 'Informe o código da Entidade (ex.: 00348).';
  }
  if (referenceEntityName.length < 3) {
    errors.referenceEntityName = 'Informe o Nome da Entidade para confirmação do usuário.';
  }
  if (referenceNumber.replace(/\D/g, '').length < 4) {
    errors.referenceNumber = 'Informe o número da Referência de pagamento.';
  }
  if (whatsappSupportNumber.replace(/\D/g, '').length < 9) {
    errors.whatsappSupportNumber =
      'Informe o número de WhatsApp/Suporte com indicativo (ex.: +244 923 000 410).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    data: {
      planPriceKz,
      monthlyPlanPriceKz,
      monthlyPlanLimit,
      iban,
      ibanHolder,
      bankName,
      multicaixaExpressNumber,
      referenceEntityCode,
      referenceEntityName,
      referenceNumber,
      whatsappSupportNumber,
    },
    errors,
  };
}
