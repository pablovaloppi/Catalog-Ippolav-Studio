import { InstallmentPlan, SiteConfig, Product } from './types';
import { formatScale } from './scaleUtils';

/**
 * Utilidades para procesar plantillas de mensajes de WhatsApp y cotizaciones automáticas
 * basadas en reglas de cuotas, aumentos y costos de cobro configurables.
 */

export const DEFAULT_PAYMENT_FEE_RATE = 0.0926075; // 9.26075% de costo por cobro

export const DEFAULT_USER_INQUIRY_TEMPLATE = 
`Hola IPPOLAV STUDIO, me interesa encargar la figura {figura} ({codigo}). ¿Tienen disponibilidad?\n\nVer figura: {link}`;

export const DEFAULT_ADMIN_QUOTE_TEMPLATE = 
`Hola! Te paso el presupuesto para la figura {figura} ({codigo}) en {escala}:\n\n` +
`• Precio Final (Contado/Transferencia): {precio final}\n` +
`• En {cuotas} cuotas de {valorCuota} (Total financiado: {precio final en cuotas})\n\n` +
`{forma de pago default}\n{forma de pago en meses}\n{envioPago}\n{envioGratis}\n\n` +
`Ver figura: {link}`;

export const DEFAULT_PAYMENT_DEFAULT_MESSAGE =
`• Forma de pago: Seña del 50% ({seña}) para reservar y el restante ({restante}) antes del envío.`;

export const DEFAULT_PAYMENT_MONTHLY_MESSAGE =
`• Forma de pago en {meses de espera} meses: Seña del 50% ({seña}) para reservar y {cantidad pagos} pagos mensuales de {valor pago}.`;

export const DEFAULT_SHIPPING_PAID_MESSAGE =
`• Envío a cargo del comprador (a coordinar al despachar).`;

export const DEFAULT_SHIPPING_FREE_MESSAGE =
`• Envío GRATIS incluido a todo el país.`;

export const DEFAULT_GRATIS_MESSAGE =
`¡Envío GRATIS!`;

export const DEFAULT_EXTRA_IMAGE_MESSAGE =
`• Si querés ver fotos reales o más detalles de la figura, avisame y te las envío.`;

export type PaymentModeOption = 'default' | 'monthly';

export interface SelectedPaymentModes {
  default: boolean;
  monthly: boolean;
}

export const COMMON_SCALES = [
  '1/6',
  '1/4',
  '1/8',
  '1/10',
  '1/12',
  '1/2',
  '1/1',
];

export const DEFAULT_INSTALLMENT_PLANS: InstallmentPlan[] = [
  {
    id: 'plan-3',
    installments: 3,
    increaseRate: 0.1588457,
    paymentFeeRate: DEFAULT_PAYMENT_FEE_RATE,
    label: '3 Cuotas',
  },
  {
    id: 'plan-6',
    installments: 6,
    increaseRate: 0.285412,
    paymentFeeRate: DEFAULT_PAYMENT_FEE_RATE,
    label: '6 Cuotas',
  },
  {
    id: 'plan-12',
    installments: 12,
    increaseRate: 0.54218,
    paymentFeeRate: DEFAULT_PAYMENT_FEE_RATE,
    label: '12 Cuotas',
  },
];

export type WaitDaysOption = 30 | 45 | 60 | 90 | 120;

export interface WaitTimeOptionConfig {
  days: WaitDaysOption;
  monthsNumeric: number;
  monthsLabel: string;
  shortLabel: string;
}

export const WAIT_TIME_OPTIONS: WaitTimeOptionConfig[] = [
  { days: 30, monthsNumeric: 1, monthsLabel: '1', shortLabel: '30 días (1 mes)' },
  { days: 45, monthsNumeric: 1.5, monthsLabel: '1,5', shortLabel: '45 días (1,5 meses)' },
  { days: 60, monthsNumeric: 2, monthsLabel: '2', shortLabel: '60 días (2 meses)' },
  { days: 90, monthsNumeric: 3, monthsLabel: '3', shortLabel: '90 días (3 meses)' },
  { days: 120, monthsNumeric: 4, monthsLabel: '4', shortLabel: '120 días (4 meses)' },
];

export function normalizeWaitDays(raw?: number | string | null): WaitDaysOption {
  const num = Number(raw);
  const found = WAIT_TIME_OPTIONS.find((opt) => opt.days === num);
  return found ? found.days : 30;
}

export interface PricingQuoteValues {
  precioFinal?: string | number;
  precioFinalCuotas?: string | number;
  cuotas?: string | number;
  valorCuota?: string | number;
  waitDays?: WaitDaysOption | number;
  mesesEspera?: string | number;
  cantidadPagos?: string | number;
  diasEspera?: string | number;
  sena?: string | number;
  porcentajeSena?: string;
  restante?: string | number;
  valorPago?: string | number;
}

/**
 * Normaliza la clave de escala para búsquedas (ej: "1:6" -> "1/6", " 1/6 (30cm) " -> "1/6")
 */
export function normalizeScaleKey(scale: string): string {
  if (!scale) return '';
  const trimmed = scale.trim();
  const matched = trimmed.match(/1[/:]([0-9]+)/);
  if (matched) {
    return `1/${matched[1]}`;
  }
  return trimmed.replace(':', '/');
}

/**
 * Obtiene la plantilla de cotización correspondiente a una escala específica
 * o retorna la plantilla predeterminada general si no hay una personalizada para esa escala.
 */
export function getQuoteTemplateForScale(
  config?: SiteConfig | null,
  scale?: string
): string {
  if (scale && config?.scaleQuoteTemplates) {
    const rawKey = scale.trim();
    if (config.scaleQuoteTemplates[rawKey]?.trim()) {
      return config.scaleQuoteTemplates[rawKey].trim();
    }
    const normKey = normalizeScaleKey(scale);
    if (config.scaleQuoteTemplates[normKey]?.trim()) {
      return config.scaleQuoteTemplates[normKey].trim();
    }
  }

  return config?.adminQuoteMessageTemplate?.trim() || DEFAULT_ADMIN_QUOTE_TEMPLATE;
}

/**
 * Obtiene el precio guardado para una figura en una escala específica (ej: 230 para 1:8, 325 para 1:6).
 */
export function getFigureScalePrice(product?: Product | null, scale?: string): string {
  if (!product) return '';
  
  if (scale && product.scalePrices) {
    const rawKey = scale.trim();
    if (product.scalePrices[rawKey] !== undefined && product.scalePrices[rawKey] !== null && String(product.scalePrices[rawKey]).trim() !== '') {
      return String(product.scalePrices[rawKey]).trim();
    }
    const normKey = normalizeScaleKey(scale);
    if (product.scalePrices[normKey] !== undefined && product.scalePrices[normKey] !== null && String(product.scalePrices[normKey]).trim() !== '') {
      return String(product.scalePrices[normKey]).trim();
    }
    const colonKey = rawKey.replace('/', ':');
    if (product.scalePrices[colonKey] !== undefined && product.scalePrices[colonKey] !== null && String(product.scalePrices[colonKey]).trim() !== '') {
      return String(product.scalePrices[colonKey]).trim();
    }
    const slashKey = rawKey.replace(':', '/');
    if (product.scalePrices[slashKey] !== undefined && product.scalePrices[slashKey] !== null && String(product.scalePrices[slashKey]).trim() !== '') {
      return String(product.scalePrices[slashKey]).trim();
    }
  }

  if (product.price !== undefined && product.price !== null && String(product.price).trim() !== '') {
    return String(product.price).trim();
  }

  return '';
}

/**
 * Retorna ÚNICAMENTE las escalas establecidas en la figura.
 * Solo si la figura no tiene ninguna escala configurada, recurre a las escalas comunes como fallback.
 */
export function getAvailableScalesForProduct(productScales?: string[] | null): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  if (Array.isArray(productScales) && productScales.length > 0) {
    for (const sc of productScales) {
      if (sc && typeof sc === 'string' && sc.trim()) {
        const clean = sc.trim();
        const norm = normalizeScaleKey(clean);
        if (!seen.has(norm)) {
          seen.add(norm);
          result.push(clean);
        }
      }
    }
  }

  // Si la figura tiene escalas establecidas, retornar SOLAMENTE esas escalas
  if (result.length > 0) {
    return result;
  }

  // Fallback si la figura no tiene ninguna escala establecida
  for (const common of COMMON_SCALES) {
    const norm = normalizeScaleKey(common);
    if (!seen.has(norm)) {
      seen.add(norm);
      result.push(common);
    }
  }

  return result;
}

/**
 * Limpia y parsea un valor numérico a partir de cadenas con símbolos de moneda o separadores.
 * Ejemplo: "$60.000" -> 60000, "45.500,50" -> 45500.5, 3 -> 3
 */
export function parseNumericValue(val: string | number | undefined | null): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  
  const str = String(val).trim();
  if (!str) return 0;

  // Eliminar signos de moneda y espacios
  let clean = str.replace(/[$€ARS\s]/gi, '');

  // Detectar formato con punto como miles y coma como decimal (ej: 60.000,50)
  if (clean.includes('.') && clean.includes(',')) {
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (clean.includes('.') && !clean.includes(',')) {
    // Si tiene un punto y exactamente 3 dígitos al final (ej: 45.000 o 1.200.000), tratarlo como separador de miles
    const parts = clean.split('.');
    if (parts.length > 1 && parts.every((p, idx) => idx === 0 || p.length === 3)) {
      clean = clean.replace(/\./g, '');
    }
  } else if (clean.includes(',') && !clean.includes('.')) {
    // Si tiene coma y no punto, ej: 45,50 o 45,000
    const parts = clean.split(',');
    if (parts.length === 2 && parts[1].length === 3) {
      clean = clean.replace(/,/g, '');
    } else {
      clean = clean.replace(',', '.');
    }
  }

  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

/**
 * Formatea un número como moneda local (ej: $45.000 o $45.000,50).
 */
export function formatCurrencyValue(num: number): string {
  if (isNaN(num) || !isFinite(num)) return '$0';
  const isInteger = Math.abs(num - Math.round(num)) < 0.001;
  const formatted = num.toLocaleString('es-AR', {
    minimumFractionDigits: isInteger ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `$${formatted}`;
}

/**
 * Calcula la cotización completa de una figura en base a:
 * {precio final en cuotas} = {precio final} + ({precio final} * aumento) + ({precio final} * costoCobro)
 * {valorCuota} = {precio final en cuotas} / cuotas
 */
export function calculateInstallmentQuote({
  precioFinalRaw,
  installments,
  plans,
  defaultFeeRate = DEFAULT_PAYMENT_FEE_RATE,
}: {
  precioFinalRaw: string | number;
  installments: number;
  plans?: InstallmentPlan[];
  defaultFeeRate?: number;
}) {
  const precioFinalNum = parseNumericValue(precioFinalRaw);
  const activePlans = (plans && plans.length > 0) ? plans : DEFAULT_INSTALLMENT_PLANS;
  
  // Buscar el plan correspondiente a la cantidad de cuotas seleccionada
  const matchingPlan = activePlans.find((p) => Number(p.installments) === Number(installments)) || activePlans[0] || {
    id: 'default',
    installments: installments || 1,
    increaseRate: 0,
    paymentFeeRate: defaultFeeRate,
  };

  const actualInstallments = Number(matchingPlan.installments) || installments || 1;
  const increaseRate = typeof matchingPlan.increaseRate === 'number' ? matchingPlan.increaseRate : 0;
  const paymentFeeRate = typeof matchingPlan.paymentFeeRate === 'number' ? matchingPlan.paymentFeeRate : defaultFeeRate;

  if (precioFinalNum <= 0) {
    return {
      precioFinalNum: 0,
      precioFinalFormatted: '',
      precioFinalCuotasNum: 0,
      precioFinalCuotasFormatted: '',
      valorCuotaNum: 0,
      valorCuotaFormatted: '',
      aumentoMontoNum: 0,
      costoCobroMontoNum: 0,
      installments: actualInstallments,
      increaseRate,
      paymentFeeRate,
      plan: matchingPlan,
    };
  }

  // Fórmula solicitada:
  // aumento = {precio final} * increaseRate
  // costoCobro = {precio final} * paymentFeeRate
  // {precio final en cuotas} = {precio final} + aumento + costoCobro
  const aumentoMontoNum = precioFinalNum * increaseRate;
  const costoCobroMontoNum = precioFinalNum * paymentFeeRate;
  const precioFinalCuotasNum = precioFinalNum + aumentoMontoNum + costoCobroMontoNum;
  const valorCuotaNum = actualInstallments > 0 ? (precioFinalCuotasNum / actualInstallments) : precioFinalCuotasNum;

  return {
    precioFinalNum,
    precioFinalFormatted: formatCurrencyValue(precioFinalNum),
    precioFinalCuotasNum,
    precioFinalCuotasFormatted: formatCurrencyValue(precioFinalCuotasNum),
    valorCuotaNum,
    valorCuotaFormatted: formatCurrencyValue(valorCuotaNum),
    aumentoMontoNum,
    costoCobroMontoNum,
    installments: actualInstallments,
    increaseRate,
    paymentFeeRate,
    plan: matchingPlan,
  };
}

export interface WaitTimePaymentPlan {
  waitDays: WaitDaysOption;
  monthsNumeric: number;
  monthsLabel: string;
  paymentCount: number;
  depositPercent: number;
  depositAmountNum: number;
  depositAmountFormatted: string;
  remainingAmountNum: number;
  remainingAmountFormatted: string;
  monthlyPaymentNum: number;
  monthlyPaymentFormatted: string;
  isExtendedWait: boolean;
}

/**
 * Calcula la seña y el esquema de pagos según los días de espera:
 * - La seña siempre es del 50% del valor total.
 * - Menor a 60 días (30 días / 45 días): 50% de seña para reserva y 1 pago restante (50%) antes del envío.
 * - Desde 60 días o más (60 = 2 meses, 90 = 3 meses, 120 = 4 meses): 50% de seña y el restante (valor total - seña)
 *   se divide automáticamente por la cantidad de meses de espera.
 */
export function calculateWaitTimePaymentPlan(
  precioFinalRaw: string | number,
  waitDays: number = 30
): WaitTimePaymentPlan {
  const precioFinalNum = parseNumericValue(precioFinalRaw);
  const matchedOption =
    WAIT_TIME_OPTIONS.find((opt) => opt.days === Number(waitDays)) || WAIT_TIME_OPTIONS[0];

  const isExtendedWait = matchedOption.days >= 60;
  const depositPercent = 50;
  const paymentCount = isExtendedWait ? Math.max(1, Math.round(matchedOption.monthsNumeric)) : 1;

  if (precioFinalNum <= 0) {
    return {
      waitDays: matchedOption.days,
      monthsNumeric: matchedOption.monthsNumeric,
      monthsLabel: matchedOption.monthsLabel,
      paymentCount,
      depositPercent,
      depositAmountNum: 0,
      depositAmountFormatted: '',
      remainingAmountNum: 0,
      remainingAmountFormatted: '',
      monthlyPaymentNum: 0,
      monthlyPaymentFormatted: '',
      isExtendedWait,
    };
  }

  const depositAmountNum = precioFinalNum * (depositPercent / 100);
  const remainingAmountNum = precioFinalNum - depositAmountNum;
  const monthlyPaymentNum = paymentCount > 0 ? remainingAmountNum / paymentCount : remainingAmountNum;

  return {
    waitDays: matchedOption.days,
    monthsNumeric: matchedOption.monthsNumeric,
    monthsLabel: matchedOption.monthsLabel,
    paymentCount,
    depositPercent,
    depositAmountNum,
    depositAmountFormatted: formatCurrencyValue(depositAmountNum),
    remainingAmountNum,
    remainingAmountFormatted: formatCurrencyValue(remainingAmountNum),
    monthlyPaymentNum,
    monthlyPaymentFormatted: formatCurrencyValue(monthlyPaymentNum),
    isExtendedWait,
  };
}

/**
 * Evalúa expresiones aritméticas seguras con operadores (+, -, *, /) y paréntesis.
 * Retorna el resultado numérico o null si no es una expresión válida.
 */
export function evaluateSafeMath(expr: string): number | null {
  if (!expr || typeof expr !== 'string') return null;

  let clean = expr.trim();
  
  // Limpiar signos de pesos, ARS, etc. que hayan quedado
  clean = clean.replace(/[$€ARS]/gi, '').trim();

  // Solo permitir caracteres matemáticos seguros: números, puntos, comas, +, -, *, /, (, ), espacios
  if (!/^[0-9\.\,\s\+\-\*\/\(\)]+$/.test(clean)) {
    return null;
  }

  // Normalizar comas decimales seguidas de dígitos que no sean separadores de miles
  clean = clean.replace(/,([0-9]{1,2})(?![0-9])/g, '.$1');

  try {
    // Evaluación segura mediante Function pura en modo estricto
    const fn = new Function(`
      "use strict";
      const res = (${clean});
      return typeof res === 'number' && isFinite(res) ? res : null;
    `);
    const val = fn();
    return typeof val === 'number' && !isNaN(val) && isFinite(val) ? val : null;
  } catch (err) {
    return null;
  }
}

function substituteAndEvaluateMath(
  rawExpr: string,
  vars: {
    precioFinalNum: number;
    precioFinalCuotasNum: number;
    valorCuotaNum: number;
    cuotasNum: number;
    senaNum: number;
    restanteNum: number;
    valorPagoNum: number;
    mesesEsperaNum: number;
    cantidadPagosNum: number;
    diasEsperaNum: number;
  }
): string | null {
  // Reemplazar nombres de variables por sus números correspondientes
  let expr = rawExpr
    .replace(/\{?\s*(?:precio\s*final\s*en\s*cuotas|precio_final_en_cuotas)\s*\}?/gi, String(vars.precioFinalCuotasNum))
    .replace(/\{?\s*(?:precio\s*final|precio_final|precio)\s*\}?/gi, String(vars.precioFinalNum))
    .replace(/\{?\s*(?:valor\s*cuota|valorcuota|valor_cuota)\s*\}?/gi, String(vars.valorCuotaNum))
    .replace(/\{?\s*(?:cuotas)\s*\}?/gi, String(vars.cuotasNum))
    .replace(/\{?\s*(?:seña|sena)\s*\}?/gi, String(vars.senaNum))
    .replace(/\{?\s*(?:restante)\s*\}?/gi, String(vars.restanteNum))
    .replace(/\{?\s*(?:valor\s*pago|valor_pago|pago\s*mensual|pago_mensual)\s*\}?/gi, String(vars.valorPagoNum))
    .replace(/\{?\s*(?:meses\s*de\s*espera|meses_de_espera|meses\s*espera|meses)\s*\}?/gi, String(vars.mesesEsperaNum))
    .replace(/\{?\s*(?:cantidad\s*de\s*pagos|cantidad_de_pagos|cantidad\s*pagos|cantidad_pagos|pagos)\s*\}?/gi, String(vars.cantidadPagosNum))
    .replace(/\{?\s*(?:d[ií]as\s*de\s*espera|dias_de_espera|d[ií]as)\s*\}?/gi, String(vars.diasEsperaNum));

  // Evaluar matemáticamente
  const evaluated = evaluateSafeMath(expr);
  if (evaluated !== null && !isNaN(evaluated) && isFinite(evaluated)) {
    return formatCurrencyValue(evaluated);
  }
  return null;
}

/**
 * Procesa la plantilla de WhatsApp sustituyendo todas las etiquetas dinámicas,
 * de producto, escala, operaciones aritméticas (ej: ({precio final}/2)) y cotización automática.
 */
export function processWhatsAppTemplate({
  template,
  productTitle,
  productCode,
  figureLink,
  scale,
  pricing = {},
  isQuoting = false,
  paymentMode = 'default',
  paymentModes,
  paymentDefaultTemplate,
  paymentMonthlyTemplate,
  hasFreeShipping = false,
  shippingPaidTemplate,
  shippingFreeTemplate,
  gratisTemplate,
  extraImageTemplate,
  hasRealImages = false,
  appendLinkIfMissing = true,
  _depth = 0,
}: {
  template?: string;
  productTitle: string;
  productCode?: string;
  figureLink: string;
  scale?: string;
  pricing?: PricingQuoteValues;
  isQuoting?: boolean;
  paymentMode?: PaymentModeOption;
  paymentModes?: SelectedPaymentModes;
  paymentDefaultTemplate?: string;
  paymentMonthlyTemplate?: string;
  hasFreeShipping?: boolean;
  shippingPaidTemplate?: string;
  shippingFreeTemplate?: string;
  gratisTemplate?: string;
  extraImageTemplate?: string;
  hasRealImages?: boolean;
  appendLinkIfMissing?: boolean;
  _depth?: number;
}): string {
  const rawTemplate = template?.trim() || '';

  // Si no hay plantilla base, proveer una plantilla con cotizador cuando aplique
  let text = rawTemplate;
  if (!text) {
    text = isQuoting ? DEFAULT_ADMIN_QUOTE_TEMPLATE : DEFAULT_USER_INQUIRY_TEMPLATE;
  }

  // 0. Reemplazos de bloques configurables {forma de pago default}, {forma de pago en meses}, {envioPago}, {envioGratis}, {gratis} y {imagenextra}
  const hasConfigurableBlocks =
    /\{\s*(?:forma(?:\s+de)?\s+pago\s*(?:default|en\s+meses|meses)|forma_de_pago_(?:default|en_meses)|pago\s*(?:default|en\s+meses)|env[ií]o\s*(?:pago|gratis)|env[ií]o_(?:pago|gratis)|gratis|imagen\s*extra|imagen_extra)\s*\}/i.test(
      text
    );

  if (hasConfigurableBlocks && _depth < 2) {
    const resolvedWaitDays = Number(pricing.waitDays) || 30;
    const showDefaultPayment = paymentModes ? Boolean(paymentModes.default) : paymentMode === 'default';
    const showMonthlyPayment =
      resolvedWaitDays >= 60 &&
      (paymentModes ? Boolean(paymentModes.monthly) : paymentMode === 'monthly');

    const expandSnippet = (snippetRaw: string) =>
      processWhatsAppTemplate({
        template: snippetRaw,
        productTitle,
        productCode,
        figureLink,
        scale,
        pricing,
        isQuoting,
        paymentMode,
        paymentModes,
        hasFreeShipping,
        shippingPaidTemplate,
        shippingFreeTemplate,
        gratisTemplate,
        extraImageTemplate,
        hasRealImages,
        appendLinkIfMissing: false,
        _depth: _depth + 1,
      });

    const resolvedDefaultSnippet = showDefaultPayment
      ? expandSnippet(paymentDefaultTemplate?.trim() || DEFAULT_PAYMENT_DEFAULT_MESSAGE)
      : '';

    const resolvedMonthlySnippet = showMonthlyPayment
      ? expandSnippet(paymentMonthlyTemplate?.trim() || DEFAULT_PAYMENT_MONTHLY_MESSAGE)
      : '';

    const resolvedShippingPaidRaw =
      shippingPaidTemplate !== undefined ? shippingPaidTemplate.trim() : DEFAULT_SHIPPING_PAID_MESSAGE;
    const resolvedShippingFreeRaw =
      shippingFreeTemplate !== undefined ? shippingFreeTemplate.trim() : DEFAULT_SHIPPING_FREE_MESSAGE;
    const resolvedGratisRaw =
      gratisTemplate !== undefined ? gratisTemplate.trim() : DEFAULT_GRATIS_MESSAGE;
    const resolvedExtraImageRaw =
      extraImageTemplate !== undefined ? extraImageTemplate.trim() : DEFAULT_EXTRA_IMAGE_MESSAGE;

    // Si "envio gratis" está seleccionado: {envioPago} se oculta y {envioGratis} / {gratis} se ven; y viceversa.
    const resolvedShippingPaidSnippet =
      !hasFreeShipping && resolvedShippingPaidRaw ? expandSnippet(resolvedShippingPaidRaw) : '';
    const resolvedShippingFreeSnippet =
      hasFreeShipping && resolvedShippingFreeRaw ? expandSnippet(resolvedShippingFreeRaw) : '';
    const resolvedGratisSnippet =
      hasFreeShipping && resolvedGratisRaw ? expandSnippet(resolvedGratisRaw) : '';
    const resolvedExtraImageSnippet =
      !hasRealImages && resolvedExtraImageRaw ? expandSnippet(resolvedExtraImageRaw) : '';

    text = text
      .replace(
        /\{\s*(?:forma(?:\s+de)?\s+pago\s+default|forma_de_pago_default|pago\s+default)\s*\}/gi,
        () => resolvedDefaultSnippet
      )
      .replace(
        /\{\s*(?:forma(?:\s+de)?\s+pago\s+(?:en\s+)?meses|forma_de_pago_en_meses|pago\s+en\s+meses)\s*\}/gi,
        () => resolvedMonthlySnippet
      )
      .replace(/\{\s*(?:env[ií]o\s*pago|env[ií]o_pago)\s*\}/gi, () => resolvedShippingPaidSnippet)
      .replace(/\{\s*(?:env[ií]o\s*gratis|env[ií]o_gratis)\s*\}/gi, () => resolvedShippingFreeSnippet)
      .replace(/\{\s*gratis\s*\}/gi, () => resolvedGratisSnippet)
      .replace(/\{\s*(?:imagen\s*extra|imagen_extra)\s*\}/gi, () => resolvedExtraImageSnippet);

    // Limpiar espacios múltiples en línea y líneas vacías residuales generadas al ocultar etiquetas inactivas
    text = text
      .split('\n')
      .map((line) => line.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Formato de escala legible (ej: "Escala 1/6 (30cm)" o "1/6 (30cm)")
  const formattedScale = scale ? formatScale(scale) : '';
  const displayScale = formattedScale ? (formattedScale.toLowerCase().startsWith('escala') ? formattedScale : `Escala ${formattedScale}`) : '';

  // 1. Reemplazos de datos básicos de la figura
  text = text
    .replace(/\{figura\}/gi, productTitle || '')
    .replace(/\{titulo\}/gi, productTitle || '')
    .replace(/\{codigo\}/gi, productCode || '')
    .replace(/\{code\}/gi, productCode || '')
    .replace(/\{escala\}/gi, displayScale || formattedScale || scale || '')
    .replace(/\{scale\}/gi, displayScale || formattedScale || scale || '')
    .replace(/\{medida\}/gi, formattedScale || scale || '');

  // 2. Reemplazos de Enlace / Link
  if (/\{link\}|\{enlace\}|\{url\}/i.test(text)) {
    text = text
      .replace(/\{link\}/gi, figureLink)
      .replace(/\{enlace\}/gi, figureLink)
      .replace(/\{url\}/gi, figureLink);
  } else if (appendLinkIfMissing) {
    text = `${text}\n\nVer figura: ${figureLink}`;
  }

  // 3. Procesamiento de Cotización de Precios y Plan por Tiempo de Espera
  const precioFinalNum = parseNumericValue(pricing.precioFinal);
  const precioFinalCuotasNum = parseNumericValue(pricing.precioFinalCuotas);
  const valorCuotaNum = parseNumericValue(pricing.valorCuota);
  const cuotasVal = pricing.cuotas ? String(pricing.cuotas).trim() : '3';
  const cuotasNum = parseNumericValue(cuotasVal) || 1;

  const waitPlan = calculateWaitTimePaymentPlan(precioFinalNum, Number(pricing.waitDays) || 30);

  const mesesEsperaVal =
    pricing.mesesEspera !== undefined && String(pricing.mesesEspera).trim() !== ''
      ? String(pricing.mesesEspera).trim()
      : waitPlan.monthsLabel;
  const cantidadPagosVal =
    pricing.cantidadPagos !== undefined && String(pricing.cantidadPagos).trim() !== ''
      ? String(pricing.cantidadPagos).trim()
      : String(waitPlan.paymentCount);
  const diasEsperaVal =
    pricing.diasEspera !== undefined && String(pricing.diasEspera).trim() !== ''
      ? String(pricing.diasEspera).trim()
      : String(waitPlan.waitDays);

  const senaNum = pricing.sena !== undefined ? parseNumericValue(pricing.sena) : waitPlan.depositAmountNum;
  const restanteNum = pricing.restante !== undefined ? parseNumericValue(pricing.restante) : waitPlan.remainingAmountNum;
  const valorPagoNum = pricing.valorPago !== undefined ? parseNumericValue(pricing.valorPago) : waitPlan.monthlyPaymentNum;
  const porcentajeSenaVal = pricing.porcentajeSena || `${waitPlan.depositPercent}%`;

  const precioFinalFormatted = precioFinalNum > 0 ? formatCurrencyValue(precioFinalNum) : (pricing.precioFinal ? String(pricing.precioFinal).trim() : '');
  const precioFinalCuotasFormatted = precioFinalCuotasNum > 0 ? formatCurrencyValue(precioFinalCuotasNum) : (pricing.precioFinalCuotas ? String(pricing.precioFinalCuotas).trim() : '');
  const valorCuotaFormatted = valorCuotaNum > 0 ? formatCurrencyValue(valorCuotaNum) : (pricing.valorCuota ? String(pricing.valorCuota).trim() : '');
  const senaFormatted = senaNum > 0 ? formatCurrencyValue(senaNum) : (pricing.sena ? String(pricing.sena).trim() : '');
  const restanteFormatted = restanteNum > 0 ? formatCurrencyValue(restanteNum) : (pricing.restante ? String(pricing.restante).trim() : '');
  const valorPagoFormatted = valorPagoNum > 0 ? formatCurrencyValue(valorPagoNum) : (pricing.valorPago ? String(pricing.valorPago).trim() : '');

  const mathVars = {
    precioFinalNum,
    precioFinalCuotasNum,
    valorCuotaNum,
    cuotasNum,
    senaNum,
    restanteNum,
    valorPagoNum,
    mesesEsperaNum: waitPlan.monthsNumeric,
    cantidadPagosNum: waitPlan.paymentCount,
    diasEsperaNum: waitPlan.waitDays,
  };

  // 4. Procesamiento de Operaciones Aritméticas:
  // 4.1. Expresiones entre paréntesis con etiquetas adentro, ej: ({precio final}/2), $({precio final}/2), ({precio final} * 0.5)
  text = text.replace(/(?:\$\s*)?\(([^{}()]*\{[^{}()]*\}[^{}()]*)\)/g, (match, inner) => {
    if (/[\+\-\*\/]/.test(inner) && /precio|cuota|valor|seña|sena|restante|pago|meses|dias|días/i.test(inner)) {
      const evaluated = substituteAndEvaluateMath(inner, mathVars);
      if (evaluated !== null) return evaluated;
    }
    return match;
  });

  // 4.2. Operaciones directas adjuntas a etiquetas, ej: {precio final}/2, {precio final} * 0.5
  text = text.replace(/(\{[^{}]+\})\s*([\+\-\*\/])\s*([0-9\.\,]+)/gi, (match, tag, op, num) => {
    if (/precio|cuota|valor|seña|sena|restante|pago|meses|dias|días/i.test(tag)) {
      const expr = `${tag} ${op} ${num}`;
      const evaluated = substituteAndEvaluateMath(expr, mathVars);
      if (evaluated !== null) return evaluated;
    }
    return match;
  });

  // 5. Reemplazo de etiquetas dentro de llaves {}, soportando también expresiones como {precio final / 2}
  text = text.replace(/\{([^{}]+)\}/g, (match, expression: string) => {
    const exprLower = expression.trim().toLowerCase();

    // 5.1. Si contiene operadores matemáticos dentro de las llaves ej: {precio final / 2}
    if (/[\+\-\*\/]/.test(expression) && /precio|cuota|valor|seña|sena|restante|pago|meses|dias|días/i.test(expression)) {
      const evaluated = substituteAndEvaluateMath(expression, mathVars);
      if (evaluated !== null) return evaluated;
    }

    if (exprLower === 'precio final' || exprLower === 'precio_final' || exprLower === 'precio') {
      return precioFinalFormatted || (isQuoting ? '$0' : '{precio final}');
    }
    if (exprLower === 'precio final en cuotas' || exprLower === 'precio_final_en_cuotas') {
      return precioFinalCuotasFormatted || (isQuoting ? '$0' : '{precio final en cuotas}');
    }
    if (exprLower === 'cuotas') {
      return cuotasVal || (isQuoting ? '1' : '{cuotas}');
    }
    if (exprLower === 'valorcuota' || exprLower === 'valor cuota' || exprLower === 'valor_cuota' || exprLower === 'cuota') {
      return valorCuotaFormatted || (isQuoting ? '$0' : '{valorCuota}');
    }
    if (exprLower === 'meses de espera' || exprLower === 'meses_de_espera' || exprLower === 'meses espera' || exprLower === 'meses') {
      return mesesEsperaVal;
    }
    if (
      exprLower === 'cantidad pagos' ||
      exprLower === 'cantidad_pagos' ||
      exprLower === 'cantidad de pagos' ||
      exprLower === 'cantidad_de_pagos' ||
      exprLower === 'pagos'
    ) {
      return cantidadPagosVal;
    }
    if (exprLower === 'dias de espera' || exprLower === 'días de espera' || exprLower === 'dias_de_espera' || exprLower === 'dias' || exprLower === 'días') {
      return diasEsperaVal;
    }
    if (exprLower === 'seña' || exprLower === 'sena') {
      return senaFormatted || (isQuoting ? '$0' : '{seña}');
    }
    if (exprLower === 'porcentaje seña' || exprLower === 'porcentaje sena' || exprLower === 'porcentaje_sena') {
      return porcentajeSenaVal;
    }
    if (exprLower === 'restante') {
      return restanteFormatted || (isQuoting ? '$0' : '{restante}');
    }
    if (exprLower === 'valor pago' || exprLower === 'valor_pago' || exprLower === 'pago mensual' || exprLower === 'pago_mensual') {
      return valorPagoFormatted || (isQuoting ? '$0' : '{valor pago}');
    }
    if (exprLower === 'escala' || exprLower === 'scale') {
      return displayScale || formattedScale || scale || '';
    }

    // Compatibilidad hacia atrás si la plantilla aún contenía {precio final en cuotas}/{cuotas}
    if (exprLower === 'precio final en cuotas/cuotas' || exprLower === 'precio final en cuotas / cuotas' || exprLower === 'precio final en cuotas}/{cuotas') {
      return valorCuotaFormatted || (isQuoting ? '$0' : '{valorCuota}');
    }

    return match;
  });

  // Evitar duplicación accidental de signo $ (ej: $$115 -> $115)
  text = text.replace(/\${2,}/g, '$');

  return text;
}
