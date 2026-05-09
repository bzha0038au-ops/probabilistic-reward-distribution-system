import type {
  PredictionMarketPortfolioFilter,
  PredictionMarketPortfolioStatus,
  PredictionMarketStatus,
  PredictionPositionStatus,
} from "@reward/shared-types/prediction-market";
import type { Locale } from "@/lib/i18n/messages";

export function formatMarketAmount(
  locale: Locale,
  value: string | number | null | undefined,
) {
  if (value === null || value === undefined || value === "") {
    return "0.00";
  }

  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return String(value);
  }

  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}

export function formatMarketDateTime(
  locale: Locale,
  value: string | Date | null | undefined,
  fallback: string,
) {
  if (!value) {
    return fallback;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

export function formatMarketStatus(
  status: PredictionMarketStatus,
  t: (key: string) => string,
) {
  return t(`markets.status.${status}`);
}

export function formatPortfolioFilter(
  status: PredictionMarketPortfolioFilter,
  t: (key: string) => string,
) {
  return t(`markets.portfolioFilter.${status}`);
}

export function formatPortfolioStatus(
  status: PredictionMarketPortfolioStatus,
  t: (key: string) => string,
) {
  return t(`markets.portfolioStatus.${status}`);
}

export function formatPositionStatus(
  status: PredictionPositionStatus,
  t: (key: string) => string,
) {
  return t(`markets.positionStatus.${status}`);
}

export function resolveMarketStatusClasses(status: PredictionMarketStatus) {
  switch (status) {
    case "open":
      return "border-[var(--retro-feedback-success-border)] bg-[var(--retro-feedback-success-bg)] text-[var(--retro-feedback-success-text)]";
    case "locked":
      return "border-[var(--retro-feedback-warning-border)] bg-[var(--retro-feedback-warning-bg)] text-[var(--retro-feedback-warning-text)]";
    case "resolved":
      return "border-[var(--retro-feedback-info-border)] bg-[var(--retro-feedback-info-bg)] text-[var(--retro-feedback-info-text)]";
    case "cancelled":
      return "border-[var(--retro-feedback-danger-border)] bg-[var(--retro-feedback-danger-bg)] text-[var(--retro-feedback-danger-text)]";
    default:
      return "border-[var(--retro-feedback-neutral-border)] bg-[var(--retro-feedback-neutral-bg)] text-[var(--retro-feedback-neutral-text)]";
  }
}

export function resolvePositionStatusClasses(status: PredictionPositionStatus) {
  switch (status) {
    case "sold":
      return "border-[var(--retro-feedback-warning-border)] bg-[var(--retro-feedback-warning-bg)] text-[var(--retro-feedback-warning-text)]";
    case "won":
      return "border-[var(--retro-feedback-success-border)] bg-[var(--retro-feedback-success-bg)] text-[var(--retro-feedback-success-text)]";
    case "lost":
      return "border-[var(--retro-feedback-danger-border)] bg-[var(--retro-feedback-danger-bg)] text-[var(--retro-feedback-danger-text)]";
    case "refunded":
      return "border-[var(--retro-feedback-neutral-border)] bg-[var(--retro-feedback-neutral-bg)] text-[var(--retro-feedback-neutral-text)]";
    default:
      return "border-[var(--retro-feedback-info-border)] bg-[var(--retro-feedback-info-bg)] text-[var(--retro-feedback-info-text)]";
  }
}

export function resolvePortfolioStatusClasses(
  status: PredictionMarketPortfolioStatus,
) {
  switch (status) {
    case "open":
      return "border-[var(--retro-feedback-success-border)] bg-[var(--retro-feedback-success-bg)] text-[var(--retro-feedback-success-text)]";
    case "resolved":
      return "border-[var(--retro-feedback-info-border)] bg-[var(--retro-feedback-info-bg)] text-[var(--retro-feedback-info-text)]";
    case "refunded":
      return "border-[var(--retro-feedback-neutral-border)] bg-[var(--retro-feedback-neutral-bg)] text-[var(--retro-feedback-neutral-text)]";
    default:
      return "border-[var(--retro-feedback-neutral-border)] bg-[var(--retro-feedback-neutral-bg)] text-[var(--retro-feedback-neutral-text)]";
  }
}
