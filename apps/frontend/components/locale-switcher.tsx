'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { TbChevronDown, TbWorld } from 'react-icons/tb';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLocale } from '@/components/i18n-provider';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/i18n/messages';

const LABELS: Record<Locale, string> = {
  en: 'EN',
  'zh-CN': '中文',
};

export function LocaleSwitcher({
  variant = 'segmented',
  size = 'sm',
  containerClassName,
  buttonClassName,
  activeButtonClassName,
  inactiveButtonClassName,
  triggerClassName,
  menuClassName,
  optionClassName,
}: {
  variant?: 'segmented' | 'compact';
  size?: 'sm' | 'default';
  containerClassName?: string;
  buttonClassName?: string;
  activeButtonClassName?: string;
  inactiveButtonClassName?: string;
  triggerClassName?: string;
  menuClassName?: string;
  optionClassName?: string;
}) {
  const router = useRouter();
  const locale = useLocale();
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const updateLocale = async (nextLocale: Locale) => {
    await fetch('/api/locale', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: nextLocale }),
    });
    startTransition(() => router.refresh());
  };

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (wrapperRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  if (variant === 'compact') {
    return (
      <div ref={wrapperRef} className={cn('relative', containerClassName)}>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-black uppercase tracking-[0.12em] transition',
            triggerClassName,
          )}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <TbWorld aria-hidden="true" className="h-[1.1rem] w-[1.1rem]" />
          <span>{LABELS[locale]}</span>
          <TbChevronDown
            aria-hidden="true"
            className={cn('h-[1rem] w-[1rem] transition-transform', open && 'rotate-180')}
          />
        </button>

        {open ? (
          <div
            role="menu"
            className={cn(
              'absolute right-0 top-[calc(100%+0.65rem)] min-w-[9.5rem] overflow-hidden rounded-[1rem] border p-1 shadow-[0_14px_36px_rgba(3,5,14,0.32)] backdrop-blur-xl',
              menuClassName,
            )}
          >
            {SUPPORTED_LOCALES.map((option) => (
              <button
                key={option}
                type="button"
                role="menuitemradio"
                aria-checked={option === locale}
                disabled={option === locale}
                onClick={() => {
                  if (option === locale) {
                    setOpen(false);
                    return;
                  }

                  setOpen(false);
                  void updateLocale(option);
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-[0.8rem] px-3 py-2.5 text-left text-sm font-bold transition disabled:cursor-default',
                  optionClassName,
                  option === locale && 'opacity-100',
                )}
              >
                <span>{LABELS[option]}</span>
                {option === locale ? (
                  <span className="text-[0.68rem] font-black uppercase tracking-[0.14em]">On</span>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', containerClassName)}>
      {SUPPORTED_LOCALES.map((option) => (
        <Button
          key={option}
          variant={option === locale ? 'default' : 'outline'}
          size={size}
          onClick={() => updateLocale(option)}
          className={cn(
            buttonClassName,
            option === locale ? activeButtonClassName : inactiveButtonClassName,
          )}
        >
          {LABELS[option]}
        </Button>
      ))}
    </div>
  );
}
