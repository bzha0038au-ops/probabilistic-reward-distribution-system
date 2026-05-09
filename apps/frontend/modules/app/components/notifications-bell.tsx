"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useTranslations } from "@/components/i18n-provider";
import { buttonVariants } from "@/components/ui/button";
import { browserUserApiClient } from "@/lib/api/user-client";
import { cn } from "@/lib/utils";

export function NotificationsBell({
  className,
  badgeClassName,
}: {
  className?: string;
  badgeClassName?: string;
}) {
  const t = useTranslations();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      const response = await browserUserApiClient.getNotificationSummary();
      if (!response.ok || cancelled) {
        return;
      }

      setUnreadCount(response.data.unreadCount);
    };

    void refresh();
    const intervalId = window.setInterval(() => {
      void refresh();
    }, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <Link
      href="/app/notifications"
      aria-label={t("app.notificationBellLabel")}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "user-shell-control relative rounded-full border px-4",
        className,
      )}
    >
      <span className="text-base leading-none">🔔</span>
      {unreadCount > 0 ? (
        <span
          className={cn(
            "user-shell-control-badge ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            badgeClassName,
          )}
        >
          {unreadCount}
        </span>
      ) : null}
    </Link>
  );
}
