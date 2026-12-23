export type PaymentMethod = 'multicaixa_express' | 'transferencia_iban' | 'referencia';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  multicaixa_express: 'Multicaixa Express',
  transferencia_iban: 'Transferência Bancária (IBAN)',
  referencia: 'Pagamento por Referência',
};

export interface PaymentSettings {
  planPriceKz: number;
  interiorPriceKz: number;
  interiorMaxUploadKb: number;
  interiorStorageQuotaMb: number;
  interiorRetentionDays: number;
  interiorMonthlyGenLimit: number;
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
  planPriceKz: 4900,
  interiorPriceKz: 1600,
  interiorMaxUploadKb: 1024,
  interiorStorageQuotaMb: 3,
  interiorRetentionDays: 30,
  interiorMonthlyGenLimit: 20,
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
  referenceEntityName?: string;
}): string {
  const formattedPrice = `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(
    Math.round(params.planPriceKz),
  )} Kz`;
  const methodLabel = PAYMENT_METHOD_LABELS[params.method];
  const lines = [
    'Olá, suporte Habita Studio!',
    'Acabei de efetuar o pagamento do meu acesso e envio abaixo o meu comprovativo/talão:',
    '',
    `Nome: ${sanitizeLine(params.displayName, 120)}`,
    `Telefone: ${sanitizeLine(params.phone, 40)}`,
    `E-mail: ${sanitizeLine(params.email, 160)}`,
    `Método escolhido: ${methodLabel}`,
    `Valor: ${formattedPrice} (pagamento único · acesso vitalício)`,
  ];
  if (params.method === 'referencia' && params.referenceEntityName) {
    lines.push(`Entidade confirmada: ${sanitizeLine(params.referenceEntityName, 120)}`);
  }
  lines.push('', 'Por favor, confirme e ative a minha conta.');
  return lines.join('\n');
}

export function buildWhatsAppInteriorPaymentMessage(params: {
  displayName: string;
  phone: string;
  email: string;
  method: PaymentMethod;
  interiorPriceKz: number;
  referenceEntityName?: string;
}): string {
  const formattedPrice = `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(
    Math.round(params.interiorPriceKz),
  )} Kz`;
  const methodLabel = PAYMENT_METHOD_LABELS[params.method];
  const lines = [
    'Olá, suporte Habita Studio!',
    'Acabei de efetuar o pagamento para desbloquear o módulo *Design de Interiores (IA)* e envio abaixo o meu comprovativo/talão:',
    '',
    `Nome: ${sanitizeLine(params.displayName, 120)}`,
    `Telefone: ${sanitizeLine(params.phone, 40)}`,
    `E-mail: ${sanitizeLine(params.email, 160)}`,
    `Módulo: Design de Interiores com IA`,
    `Método escolhido: ${methodLabel}`,
    `Valor: ${formattedPrice} (desbloqueio do módulo)`,
  ];
  if (params.method === 'referencia' && params.referenceEntityName) {
    lines.push(`Entidade confirmada: ${sanitizeLine(params.referenceEntityName, 120)}`);
  }
  lines.push('', 'Por favor, confirme e libere o meu acesso à área de Design de Interiores.');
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
    errors.planPriceKz = 'Informe um valor entre 500 Kz e 10.000.000 Kz.';
  }

  const rawInterior = raw.interiorPriceKz;
  const parsedInterior =
    rawInterior === undefined || rawInterior === null || rawInterior === ''
      ? DEFAULT_PAYMENT_SETTINGS.interiorPriceKz
      : Number(rawInterior);
  const interiorPriceKz =
    Number.isFinite(parsedInterior) && parsedInterior >= 100 && parsedInterior <= 10_000_000
      ? Math.round(parsedInterior)
      : DEFAULT_PAYMENT_SETTINGS.interiorPriceKz;

  if (!Number.isFinite(parsedInterior) || parsedInterior < 100 || parsedInterior > 10_000_000) {
    errors.interiorPriceKz =
      'Informe um valor entre 100 Kz e 10.000.000 Kz para o módulo de Interiores.';
  }

  const parseBoundedInt = (
    rawVal: unknown,
    fallback: number,
    min: number,
    max: number,
    key: keyof PaymentSettings,
    errMsg: string,
  ): number => {
    const parsed =
      rawVal === undefined || rawVal === null || rawVal === '' ? fallback : Number(rawVal);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      errors[key] = errMsg;
      return fallback;
    }
    return Math.round(parsed);
  };

  const interiorMaxUploadKb = parseBoundedInt(
    raw.interiorMaxUploadKb,
    DEFAULT_PAYMENT_SETTINGS.interiorMaxUploadKb,
    100,
    2048,
    'interiorMaxUploadKb',
    'Informe um limite de upload entre 100 KB e 2048 KB (2 MB).',
  );
  const interiorStorageQuotaMb = parseBoundedInt(
    raw.interiorStorageQuotaMb,
    DEFAULT_PAYMENT_SETTINGS.interiorStorageQuotaMb,
    1,
    20,
    'interiorStorageQuotaMb',
    'Informe uma cota por utilizador entre 1 MB e 20 MB.',
  );
  const interiorRetentionDays = parseBoundedInt(
    raw.interiorRetentionDays,
    DEFAULT_PAYMENT_SETTINGS.interiorRetentionDays,
    1,
    90,
    'interiorRetentionDays',
    'Informe a validade automática das imagens entre 1 e 90 dias.',
  );
  const interiorMonthlyGenLimit = parseBoundedInt(
    raw.interiorMonthlyGenLimit,
    DEFAULT_PAYMENT_SETTINGS.interiorMonthlyGenLimit,
    1,
    200,
    'interiorMonthlyGenLimit',
    'Informe um limite de gerações mensais entre 1 e 200.',
  );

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
      interiorPriceKz,
      interiorMaxUploadKb,
      interiorStorageQuotaMb,
      interiorRetentionDays,
      interiorMonthlyGenLimit,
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
