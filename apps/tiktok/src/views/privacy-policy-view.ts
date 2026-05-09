import type { AppLocale, LegalDocumentTab } from "../app-types";
import { escapeHtml } from "../game-utils";
import { tr, type MessageKey } from "../i18n";

import policyBadge from "../assets/polocy.png";
import policyIcon1 from "../assets/polocy-icon1.png";
import policyIcon2 from "../assets/polocy-icon2.png";
import policyIcon3 from "../assets/polocy-icon3.png";
import policyIcon4 from "../assets/polocy-icon4.png";
import policyIcon5 from "../assets/polocy-icon5.png";
import policyIcon6 from "../assets/polocy-icon6.png";
import policyIcon7 from "../assets/polocy-icon7.png";
import policyIcon8 from "../assets/polocy-icon8.png";
import policyIcon9 from "../assets/polocy-icon9.png";
import policyIcon10 from "../assets/polocy-icon10.png";
import policyIcon11 from "../assets/polocy-icon11.png";
import policyIcon12 from "../assets/polocy-icon12.png";
import policyIcon13 from "../assets/polocy-icon13.png";
import policyIcon14 from "../assets/polocy-icon14.png";
import policyIcon15 from "../assets/polocy-icon15.png";

interface PrivacyPolicyViewOptions {
  locale: AppLocale;
  activeDocument: LegalDocumentTab;
}

interface LegalItem {
  iconSrc: string;
  titleKey: MessageKey;
  bodyKey: MessageKey;
}

interface LegalSupport {
  ariaKey: MessageKey;
  bodyKey: MessageKey;
  iconSrc: string;
  email?: string;
}

interface LegalDocumentDefinition {
  titleKey: MessageKey;
  introBodyKey: MessageKey;
  sectionsAriaKey: MessageKey;
  items: readonly LegalItem[];
  support: LegalSupport;
  effectiveDateLabelKey?: MessageKey;
  effectiveDateValueKey?: MessageKey;
}

const PRIVACY_POLICY_ITEMS: readonly LegalItem[] = [
  { iconSrc: policyIcon1, titleKey: "privacyPolicyItem1Title", bodyKey: "privacyPolicyItem1Body" },
  { iconSrc: policyIcon2, titleKey: "privacyPolicyItem2Title", bodyKey: "privacyPolicyItem2Body" },
  { iconSrc: policyIcon3, titleKey: "privacyPolicyItem3Title", bodyKey: "privacyPolicyItem3Body" },
  { iconSrc: policyIcon4, titleKey: "privacyPolicyItem4Title", bodyKey: "privacyPolicyItem4Body" },
  { iconSrc: policyIcon5, titleKey: "privacyPolicyItem5Title", bodyKey: "privacyPolicyItem5Body" },
  { iconSrc: policyIcon6, titleKey: "privacyPolicyItem6Title", bodyKey: "privacyPolicyItem6Body" },
] as const;

const TERMS_OF_SERVICE_ITEMS: readonly LegalItem[] = [
  { iconSrc: policyIcon8, titleKey: "termsOfServiceItem1Title", bodyKey: "termsOfServiceItem1Body" },
  { iconSrc: policyIcon9, titleKey: "termsOfServiceItem2Title", bodyKey: "termsOfServiceItem2Body" },
  { iconSrc: policyIcon10, titleKey: "termsOfServiceItem3Title", bodyKey: "termsOfServiceItem3Body" },
  { iconSrc: policyIcon11, titleKey: "termsOfServiceItem4Title", bodyKey: "termsOfServiceItem4Body" },
  { iconSrc: policyIcon12, titleKey: "termsOfServiceItem5Title", bodyKey: "termsOfServiceItem5Body" },
  { iconSrc: policyIcon13, titleKey: "termsOfServiceItem6Title", bodyKey: "termsOfServiceItem6Body" },
  { iconSrc: policyIcon14, titleKey: "termsOfServiceItem7Title", bodyKey: "termsOfServiceItem7Body" },
  { iconSrc: policyIcon15, titleKey: "termsOfServiceItem8Title", bodyKey: "termsOfServiceItem8Body" },
] as const;

const LEGAL_DOCUMENTS: Readonly<Record<LegalDocumentTab, LegalDocumentDefinition>> = {
  "privacy-policy": {
    titleKey: "privacyPolicyTitle",
    introBodyKey: "privacyPolicyIntroBody",
    sectionsAriaKey: "privacyPolicySectionsAria",
    items: PRIVACY_POLICY_ITEMS,
    support: {
      ariaKey: "privacyPolicySupportAria",
      bodyKey: "privacyPolicySupportLead",
      iconSrc: policyIcon7,
      email: "support@shellcity.game",
    },
  },
  "terms-of-service": {
    titleKey: "termsOfServiceTitle",
    introBodyKey: "termsOfServiceIntroBody",
    sectionsAriaKey: "termsOfServiceSectionsAria",
    items: TERMS_OF_SERVICE_ITEMS,
    support: {
      ariaKey: "termsOfServiceSupportAria",
      bodyKey: "termsOfServiceSupportBody",
      iconSrc: policyIcon7,
    },
    effectiveDateLabelKey: "termsOfServiceEffectiveDateLabel",
    effectiveDateValueKey: "termsOfServiceEffectiveDateValue",
  },
};

export function renderPrivacyPolicyView(options: PrivacyPolicyViewOptions): string {
  const { locale, activeDocument } = options;
  const doc = LEGAL_DOCUMENTS[activeDocument];

  return `
    <div class="view privacy-policy-page">
      <header class="privacy-policy-page__header" aria-label="${escapeHtml(tr(locale, doc.titleKey))}">
        <span class="privacy-policy-page__line" aria-hidden="true"></span>
        <span class="privacy-policy-page__star" aria-hidden="true">✦</span>
        <h1>${escapeHtml(tr(locale, doc.titleKey))}</h1>
        <span class="privacy-policy-page__star" aria-hidden="true">✦</span>
        <span class="privacy-policy-page__line" aria-hidden="true"></span>
      </header>

      <div class="legal-document-tabs" role="tablist" aria-label="${escapeHtml(tr(locale, "legalDocumentTabsAria"))}">
        ${renderLegalTab(locale, activeDocument, "privacy-policy", "legalDocumentTabPrivacy")}
        ${renderLegalTab(locale, activeDocument, "terms-of-service", "legalDocumentTabTerms")}
      </div>

      <section class="privacy-policy-card privacy-policy-card--intro">
        <img class="privacy-policy-card__crest" src="${policyBadge}" alt="" decoding="async" />
        <div class="privacy-policy-card__copy">
          <p>${escapeHtml(tr(locale, doc.introBodyKey))}</p>
          ${renderLegalIntroMeta(locale, doc)}
        </div>
      </section>

      <section class="privacy-policy-list" aria-label="${escapeHtml(tr(locale, doc.sectionsAriaKey))}">
        ${doc.items.map((item, index) => renderLegalItem(locale, item, index + 1)).join("")}
      </section>

      ${renderLegalSupport(locale, doc.support)}
    </div>
  `;
}

function renderLegalTab(
  locale: AppLocale,
  activeDocument: LegalDocumentTab,
  documentTab: LegalDocumentTab,
  labelKey: MessageKey,
): string {
  const active = activeDocument === documentTab;
  return `
    <button
      type="button"
      class="legal-document-tabs__tab${active ? " legal-document-tabs__tab--active" : ""}"
      role="tab"
      data-action="set-legal-document-tab"
      data-legal-document-tab="${documentTab}"
      aria-selected="${active ? "true" : "false"}"
    >
      ${escapeHtml(tr(locale, labelKey))}
    </button>
  `;
}

function renderLegalIntroMeta(locale: AppLocale, doc: LegalDocumentDefinition): string {
  if (!doc.effectiveDateLabelKey || !doc.effectiveDateValueKey) {
    return "";
  }

  return `
    <div class="privacy-policy-card__meta">
      <span class="privacy-policy-card__metaLabel">${escapeHtml(tr(locale, doc.effectiveDateLabelKey))}</span>
      <span class="privacy-policy-card__metaValue">${escapeHtml(tr(locale, doc.effectiveDateValueKey))}</span>
    </div>
  `;
}

function renderLegalItem(locale: AppLocale, item: LegalItem, index: number): string {
  return `
    <article class="privacy-policy-item">
      <img class="privacy-policy-item__icon" src="${item.iconSrc}" alt="" decoding="async" />
      <div class="privacy-policy-item__copy">
        <h2>${escapeHtml(`${index}. ${tr(locale, item.titleKey)}`)}</h2>
        <p>${escapeHtml(tr(locale, item.bodyKey))}</p>
      </div>
      <span class="privacy-policy-item__chevron" aria-hidden="true">›</span>
    </article>
  `;
}

function renderLegalSupport(locale: AppLocale, support: LegalSupport): string {
  return `
    <section class="privacy-policy-support${support.email ? "" : " privacy-policy-support--copy-only"}" aria-label="${escapeHtml(tr(locale, support.ariaKey))}">
      <img class="privacy-policy-support__icon" src="${support.iconSrc}" alt="" decoding="async" />
      <div class="privacy-policy-support__copy">
        <p>${escapeHtml(tr(locale, support.bodyKey))}</p>
        ${support.email ? `<a href="mailto:${escapeHtml(support.email)}">${escapeHtml(support.email)}</a>` : ""}
      </div>
    </section>
  `;
}
