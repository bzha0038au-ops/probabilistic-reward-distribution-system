import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type GameSurfaceCardProps = {
  children: ReactNode;
  className?: string;
  tone?: "dark" | "light";
};

export function GameSurfaceCard({
  children,
  className,
  tone = "dark",
}: GameSurfaceCardProps) {
  return (
    <Card
      className={cn(
        tone === "light"
          ? "retro-panel-featured rounded-[1.8rem] border-none text-[var(--retro-ink)]"
          : "retro-panel-dark rounded-[1.9rem] border-none text-[var(--retro-panel-dark-text)]",
        className,
      )}
    >
      {children}
    </Card>
  );
}

type GameSectionBlockProps = {
  children: ReactNode;
  className?: string;
  tone?: "dark" | "light";
};

export function GameSectionBlock({
  children,
  className,
  tone = "dark",
}: GameSectionBlockProps) {
  return (
    <div
      className={cn(
        tone === "light"
          ? "rounded-[1.45rem] border border-[var(--retro-feedback-neutral-border)] bg-[var(--retro-feedback-neutral-bg)] p-4 text-[var(--user-shell-main-text)]"
          : "retro-panel-dark-soft rounded-[1.5rem] border-none p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

type GameMetricTileProps = {
  label: string;
  value: ReactNode;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
  tone?: "dark" | "light";
};

export function GameMetricTile({
  label,
  value,
  className,
  labelClassName,
  valueClassName,
  tone = "dark",
}: GameMetricTileProps) {
  return (
    <div
      className={cn(
        tone === "light"
          ? "rounded-[1.15rem] border border-[var(--retro-feedback-neutral-border)] bg-[var(--retro-feedback-neutral-bg)] p-3 text-[var(--user-shell-main-text)]"
          : "retro-panel-dark-soft rounded-[1.15rem] border-none p-3",
        className,
      )}
    >
      <p
        className={cn(
          tone === "light"
            ? "user-shell-muted-text text-xs uppercase tracking-[0.18em]"
            : "text-xs uppercase tracking-[0.18em] text-[var(--retro-gold)]",
          labelClassName,
        )}
      >
        {label}
      </p>
      <div
        className={cn(
          tone === "light"
            ? "mt-2 text-lg font-semibold text-[var(--retro-ink)]"
            : "mt-2 text-lg font-semibold text-[var(--retro-panel-dark-soft-text)]",
          valueClassName,
        )}
      >
        {value}
      </div>
    </div>
  );
}

type GameStatusNoticeProps = {
  tone: "info" | "warning" | "danger" | "success" | "neutral";
  children: ReactNode;
  className?: string;
  surface?: "dark" | "light";
};

export function GameStatusNotice({
  tone,
  children,
  className,
  surface = "dark",
}: GameStatusNoticeProps) {
  return (
    <div
      className={cn(
        "rounded-[1.2rem] border-2 px-4 py-3 text-sm",
        surface === "light"
          ? tone === "warning"
            ? "retro-feedback-warning"
            : tone === "danger"
              ? "retro-feedback-danger"
              : tone === "success"
                ? "retro-feedback-success"
                : tone === "info"
                  ? "retro-feedback-info"
                  : "retro-feedback-neutral"
          : tone === "warning"
            ? "retro-feedback-warning"
            : tone === "danger"
              ? "retro-feedback-danger"
              : tone === "success"
                ? "retro-feedback-success"
                : tone === "info"
                  ? "retro-feedback-info"
                  : "retro-feedback-neutral",
        className,
      )}
    >
      {children}
    </div>
  );
}

type GamePillProps = {
  children: ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "info" | "accent";
  className?: string;
  surface?: "dark" | "light";
};

export function GamePill({
  children,
  tone = "neutral",
  className,
  surface = "dark",
}: GamePillProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full border-2 px-3 py-1 text-sm font-medium",
        surface === "light"
          ? tone === "success"
            ? "retro-feedback-success"
            : tone === "warning"
              ? "retro-feedback-warning"
              : tone === "danger"
                ? "retro-feedback-danger"
                : tone === "info"
                  ? "retro-feedback-info"
                  : tone === "accent"
                    ? "border-[var(--retro-ink)] bg-[var(--retro-gold)] text-[var(--retro-ink)]"
                    : "retro-feedback-neutral"
          : tone === "success"
            ? "retro-feedback-success"
          : tone === "warning"
            ? "retro-feedback-warning"
          : tone === "danger"
            ? "retro-feedback-danger"
          : tone === "info"
            ? "retro-feedback-info"
          : tone === "accent"
            ? "border-[var(--landing-nav-control-border)] bg-[var(--landing-nav-control-bg)] text-[var(--landing-nav-control-text)]"
            : "retro-feedback-neutral",
        className,
      )}
    >
      {children}
    </span>
  );
}

type GameNumberChipProps = {
  children: ReactNode;
  tone?: "neutral" | "selected" | "success" | "warning";
  className?: string;
  surface?: "dark" | "light";
};

export function GameNumberChip({
  children,
  tone = "neutral",
  className,
  surface = "dark",
}: GameNumberChipProps) {
  return (
    <span
      className={cn(
        "inline-flex min-w-10 items-center justify-center rounded-full border-2 px-3 py-1 text-sm font-medium",
        surface === "light"
          ? tone === "selected"
            ? "retro-feedback-warning"
            : tone === "success"
              ? "retro-feedback-success"
              : tone === "warning"
                ? "border-[var(--retro-orange)] bg-[var(--retro-orange)] text-[var(--retro-ivory)]"
                : "retro-feedback-neutral"
          : tone === "selected"
            ? "retro-feedback-warning"
            : tone === "success"
              ? "retro-feedback-success"
              : tone === "warning"
                ? "retro-feedback-warning"
                : "retro-feedback-neutral",
        className,
      )}
    >
      {children}
    </span>
  );
}
