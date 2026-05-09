/**
 * @reward/tiktok i18n — import UI copy only from this module (`../i18n` or `@/i18n`).
 */
import type { AppLocale } from "../app-types";

export type { AppLocale };
export type { MessageKey } from "./catalog";
export {
  createTranslator,
  formatBadgeRarity,
  formatBlackjackRoundResultDisplay,
  interpolate,
  languageToggleAria,
  parseStoredLocale,
  tr,
  trBlackjackTableHeadline,
  trBlackjackTableTagline,
  trContinueLine,
  trGatchaAuthStatus,
  trProfileAuthStatus,
    trRexSpeech,
    trScratchHistKind,
    trScratchOutcomeLabel,
    trSpinMainLabel,
    trStageHint,
    trStoredLastEnding,
    trStoredLastEndingShort,
    trTier,
  } from "./catalog";

export const SUPPORTED_LOCALES: readonly AppLocale[] = ["en", "zh"];
