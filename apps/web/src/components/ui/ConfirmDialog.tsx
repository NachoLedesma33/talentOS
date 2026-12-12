"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "../../lib/i18n";
import { Button } from "./shadcn/button";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const context = useContext(ConfirmContext);
  if (!context) {
    return async (options) => window.confirm(options.title);
  }
  return context;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [request, setRequest] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const confirm = useCallback<ConfirmFn>(
    (options) => new Promise((resolve) => setRequest({ options, resolve })),
    [],
  );

  const settle = useCallback((value: boolean) => {
    setRequest((current) => {
      current?.resolve(value);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!request) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        settle(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    dialogRef.current?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [request, settle]);

  const options = request?.options;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onClick={() => settle(false)}
        >
          <div
            ref={dialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby={options.description ? "confirm-dialog-desc" : undefined}
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface p-5 text-text shadow-lg focus-visible:outline-none"
          >
            <h2 id="confirm-dialog-title" className="text-lg font-semibold tracking-tight">
              {options.title}
            </h2>
            {options.description ? (
              <p id="confirm-dialog-desc" className="text-sm text-text-muted">
                {options.description}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => settle(false)}>
                {options.cancelLabel ?? t("common.cancel")}
              </Button>
              <Button
                type="button"
                variant={options.destructive ? "destructive" : "default"}
                onClick={() => settle(true)}
                autoFocus
              >
                {options.confirmLabel ?? t("common.confirm")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}
