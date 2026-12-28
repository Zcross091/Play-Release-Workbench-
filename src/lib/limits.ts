/**
 * Single source of truth for Google Play Store metadata & asset constraints.
 *
 * NOTE: Initial values are drafted from standard Play Console conventions.
 * Verify every constant against Google's live Play Console Help pages and the
 * `androidpublisher` v3 API reference before shipping a public release.
 */

export const LIMITS_VERIFICATION = {
  verifiedAgainstLiveDocs: false,
  sources: {
    storeListing: 'https://support.google.com/googleplay/android-developer/answer/9859152',
    graphicAssets: 'https://support.google.com/googleplay/android-developer/answer/9866151',
    androidPublisherV3: 'https://developers.google.com/android-publisher/api-ref/rest/v3/edits',
  },
} as const;

export const TEXT_LIMITS = {
  title: 30,
  shortDescription: 80,
  fullDescription: 4000,
  releaseNotes: 500,
} as const;

export type ImageType =
  | 'phoneScreenshots'
  | 'sevenInchScreenshots'
  | 'tenInchScreenshots'
  | 'featureGraphic'
  | 'promoGraphic'
  | 'icon';

export interface ImageSpec {
  type: ImageType;
  label: string;
  exactWidth?: number;
  exactHeight?: number;
  minSide?: number;
  maxSide?: number;
  maxAspectRatio?: number;
  minCount: number;
  maxCount: number;
  maxBytes: number;
  note: string;
}

export const IMAGE_SPECS: Record<ImageType, ImageSpec> = {
  phoneScreenshots: {
    type: 'phoneScreenshots',
    label: 'Phone screenshots',
    minSide: 320,
    maxSide: 3840,
    maxAspectRatio: 2,
    minCount: 2,
    maxCount: 8,
    maxBytes: 8 * 1024 * 1024,
    note: 'Sides 320–3840 px; max side <= 2× min side (verify 16:9 / 9:16 limits).',
  },
  sevenInchScreenshots: {
    type: 'sevenInchScreenshots',
    label: '7-inch tablet screenshots',
    minSide: 320,
    maxSide: 3840,
    maxAspectRatio: 2,
    minCount: 0,
    maxCount: 8,
    maxBytes: 8 * 1024 * 1024,
    note: 'Sides 320–3840 px; max side <= 2× min side.',
  },
  tenInchScreenshots: {
    type: 'tenInchScreenshots',
    label: '10-inch tablet screenshots',
    minSide: 1080,
    maxSide: 7680,
    maxAspectRatio: 2,
    minCount: 0,
    maxCount: 8,
    maxBytes: 8 * 1024 * 1024,
    note: 'Sides 1080–7680 px; max side <= 2× min side.',
  },
  featureGraphic: {
    type: 'featureGraphic',
    label: 'Feature graphic',
    exactWidth: 1024,
    exactHeight: 500,
    minCount: 1,
    maxCount: 1,
    maxBytes: 15 * 1024 * 1024,
    note: 'Fixed 1024×500 px JPEG or 24-bit PNG (no alpha).',
  },
  promoGraphic: {
    type: 'promoGraphic',
    label: 'Promo graphic',
    exactWidth: 180,
    exactHeight: 120,
    minCount: 0,
    maxCount: 1,
    maxBytes: 15 * 1024 * 1024,
    note: 'Legacy optional asset: fixed 180×120 px.',
  },
  icon: {
    type: 'icon',
    label: 'App icon',
    exactWidth: 512,
    exactHeight: 512,
    minCount: 1,
    maxCount: 1,
    maxBytes: 1024 * 1024,
    note: 'Fixed 512×512 px 32-bit PNG (max 1 MB).',
  },
};

export const SUPPORTED_PLAY_LOCALES = [
  'ar',
  'bn-BD',
  'de-DE',
  'en-AU',
  'en-CA',
  'en-GB',
  'en-IN',
  'en-US',
  'es-419',
  'es-ES',
  'es-US',
  'fr-CA',
  'fr-FR',
  'hi-IN',
  'id',
  'it-IT',
  'ja-JP',
  'ko-KR',
  'nl-NL',
  'pl-PL',
  'pt-BR',
  'pt-PT',
  'ru-RU',
  'sv-SE',
  'th',
  'tr-TR',
  'uk',
  'vi',
  'zh-CN',
  'zh-TW',
] as const;

export const LOCALE_ALIAS_MAP: Record<string, string> = {
  en: 'en-US',
  en_us: 'en-US',
  en_gb: 'en-GB',
  en_au: 'en-AU',
  en_ca: 'en-CA',
  en_in: 'en-IN',
  pt: 'pt-BR',
  pt_br: 'pt-BR',
  pt_pt: 'pt-PT',
  es: 'es-ES',
  es_es: 'es-ES',
  es_419: 'es-419',
  es_us: 'es-US',
  fr: 'fr-FR',
  fr_fr: 'fr-FR',
  fr_ca: 'fr-CA',
  de: 'de-DE',
  de_de: 'de-DE',
  it: 'it-IT',
  it_it: 'it-IT',
  ja: 'ja-JP',
  jp: 'ja-JP',
  ja_jp: 'ja-JP',
  ko: 'ko-KR',
  kr: 'ko-KR',
  ko_kr: 'ko-KR',
  zh: 'zh-CN',
  zh_cn: 'zh-CN',
  'zh-hans': 'zh-CN',
  zh_tw: 'zh-TW',
  'zh-hant': 'zh-TW',
  nl: 'nl-NL',
  nl_nl: 'nl-NL',
  pl: 'pl-PL',
  pl_pl: 'pl-PL',
  ru: 'ru-RU',
  ru_ru: 'ru-RU',
  sv: 'sv-SE',
  tr: 'tr-TR',
  hi: 'hi-IN',
  bn: 'bn-BD',
};
