export interface Product {
  id: string;
  numericId?: string;
  title: string;
  franchiseId: string;
  designerId?: string;
  status: 'disponible' | 'consultar' | 'proximamente';
  imageUrls?: string[];
  realImagesInstagramUrl?: string;
  finish: string;
  scale: string[];
  material: string;
  price?: number; // Precio base general
  scalePrices?: Record<string, number | string>; // Precios guardados por escala (ej: { "1:8": 230, "1:6": 325 })
  description?: string;
  badge?: string;
  whatsappMessage?: string;
  searchKeywords?: string[];
  keywords?: string[];
  order?: number;
  likesCount?: number;
  viewsCount?: number;
  selectedInRandomDraw?: boolean;
  selectedInRandomDrawAt?: any;
  createdAt?: any;
  updatedAt?: any;
}

export type SortOption = 'default' | 'views-desc' | 'likes-desc' | 'recent' | 'oldest' | 'name-asc' | 'name-desc' | 'finish';

export interface Category {
  id: string;
  name: string;
  icon: string;
  parentId?: string;
  order?: number;
}

export interface Designer {
  id: string;
  name: string;
  order?: number;
}

export interface InstallmentPlan {
  id: string;
  installments: number; // Cantidad de cuotas (ej: 3, 6, 12)
  increaseRate: number; // Tasa / Coeficiente de aumento (ej: 0.1588457 para 3 cuotas)
  paymentFeeRate?: number; // Costo por cobro (ej: 0.0926075)
  label?: string; // Nombre visible opcional (ej: "3 Cuotas")
}

export interface SiteConfig {
  whatsapp: string;
  instagram: string;
  facebook: string;
  youtube: string;
  whatsappMessageTemplate: string;
  adminQuoteMessageTemplate?: string; // Plantilla general de cotizador que copia el administrador
  scaleQuoteTemplates?: Record<string, string>; // Plantillas de cotizador personalizadas por escala (ej: '1/6', '1/4', '1/8', '1/10')
  paymentDefaultMessage?: string; // Mensaje configurable para {forma de pago default}
  paymentMonthlyMessage?: string; // Mensaje configurable para {forma de pago en meses}
  shippingPaidMessage?: string; // Mensaje configurable para {envioPago} (cuando NO tiene envío gratis)
  shippingFreeMessage?: string; // Mensaje configurable para {envioGratis} (cuando SÍ tiene envío gratis)
  gratisMessage?: string; // Mensaje configurable para {gratis} (solo visible cuando Envío gratis está activado)
  extraImageMessage?: string; // Mensaje configurable para {imagenextra}
  searchWhatsAppMessageTemplate?: string;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  metaPixelId?: string;
  googleAnalyticsId?: string;
  installmentPlans?: InstallmentPlan[];
  defaultPaymentFeeRate?: number; // Costo por cobro general por defecto (ej: 0.0926075)
  defaultWaitDays?: number; // Último tiempo de espera elegido por el admin (30, 45, 60, 90, 120)
}

export interface TelegramGroup {
  id: string;
  name: string;
  lastUpdatedAt?: any;
  createdAt?: any;
  order?: number;
}

