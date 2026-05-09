"use client";

import type { DealerEvent } from "@reward/shared-types/dealer";

import { cn } from "@/lib/utils";

const formatDealerTimestamp = (value: string | Date) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const fallbackDealerText = (event: DealerEvent) => {
  if (event.text) {
    return event.text;
  }

  if (event.actionCode) {
    return event.actionCode
      .split("_")
      .filter((part) => part.length > 0)
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join(" ");
  }

  if (event.pace) {
    return event.pace[0]!.toUpperCase() + event.pace.slice(1);
  }

  return "Dealer update";
};

const dealerBubbleTone = (event: DealerEvent) => {
  if (event.kind === "message") {
    return "retro-feedback-info";
  }

  if (event.kind === "pace_hint") {
    return "retro-feedback-warning";
  }

  return "retro-feedback-neutral";
};

export function DealerFeed(props: {
  aiLabel?: string;
  className?: string;
  dealerLabel: string;
  emptyLabel: string;
  title: string;
  events: DealerEvent[];
  ruleLabel?: string;
}) {
  const latestEvent = props.events[props.events.length - 1] ?? null;
  const historyEvents =
    latestEvent === null ? [] : props.events.slice(0, props.events.length - 1);

  return (
    <div
      className={cn(
        "retro-panel-dark-soft rounded-3xl p-5",
        props.className,
      )}
    >
      <div className="flex items-start gap-4">
        <div className="retro-feedback-info flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.4rem] text-sm font-semibold uppercase tracking-[0.28em] shadow-[0_16px_32px_var(--retro-soft-shadow-color)]">
          AI
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--user-shell-main-muted)]">
                {props.title}
              </p>
              <p className="text-sm font-semibold text-[var(--retro-panel-dark-soft-text)]">
                {props.dealerLabel}
              </p>
            </div>
            {props.events.length > 0 ? (
              <span className="retro-feedback-neutral rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.24em]">
                {props.events.length}
              </span>
            ) : null}
          </div>

          <div className="retro-feedback-info relative rounded-[1.6rem] px-4 py-4 shadow-[0_18px_40px_var(--retro-soft-shadow-color)] before:absolute before:-left-2 before:top-5 before:h-4 before:w-4 before:rotate-45 before:border-b-2 before:border-l-2 before:border-[var(--retro-feedback-info-border)] before:bg-[var(--retro-feedback-info-bg)] before:content-['']">
            {latestEvent ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-inherit">
                    {props.dealerLabel}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] opacity-70">
                    <span>
                      {latestEvent.source === "llm"
                        ? (props.aiLabel ?? "AI")
                        : (props.ruleLabel ?? "Rule")}
                    </span>
                    {formatDealerTimestamp(latestEvent.createdAt) ? (
                      <span>{formatDealerTimestamp(latestEvent.createdAt)}</span>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2 text-sm leading-6 text-inherit">
                  {fallbackDealerText(latestEvent)}
                </p>
              </>
            ) : (
              <p className="text-sm leading-6 opacity-80">{props.emptyLabel}</p>
            )}
          </div>
        </div>
      </div>

      {historyEvents.length > 0 ? (
        <div className="mt-4 space-y-3">
          {historyEvents.map((event) => (
            <div
              key={event.id}
              className={cn(
                "rounded-2xl border px-4 py-3 shadow-[0_12px_32px_rgba(2,6,23,0.22)]",
                dealerBubbleTone(event),
              )}
            >
              {(() => {
                const timestamp = formatDealerTimestamp(event.createdAt);
                return (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-inherit">
                        {props.dealerLabel}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] opacity-70">
                        <span>
                          {event.source === "llm"
                            ? (props.aiLabel ?? "AI")
                            : (props.ruleLabel ?? "Rule")}
                        </span>
                        {timestamp ? <span>{timestamp}</span> : null}
                      </div>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-inherit">
                      {fallbackDealerText(event)}
                    </p>
                  </>
                );
              })()}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
