import type { ReactNode } from 'react';
import { redirect } from "next/navigation";

import { getServerTranslations } from '@/lib/i18n/server';
import { AppShellFrame } from '@/modules/app/components/app-shell-frame';
import { CurrentSessionProvider } from '@/modules/app/components/current-session-provider';
import { buildAppShellProps } from '@/modules/app/server/app-shell-props';
import { requireCurrentUserSession } from '@/modules/app/server/current-session';

export default async function ProtectedAppLayout({
  children,
}: LayoutProps<'/app'>) {
  const t = await getServerTranslations();
  const currentSession = await requireCurrentUserSession();
  if (currentSession.legal.requiresAcceptance) {
    redirect("/legal");
  }
  const shellProps = buildAppShellProps(t, currentSession, '/');

  return (
    <CurrentSessionProvider value={currentSession}>
      <AppShellFrame
        currentSession={currentSession}
        {...shellProps}
      >
        {children as ReactNode}
      </AppShellFrame>
    </CurrentSessionProvider>
  );
}
