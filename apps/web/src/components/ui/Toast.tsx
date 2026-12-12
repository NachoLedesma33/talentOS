"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "../../lib/i18n";

export type ToastTone = "success" | "error" | "info";

export type ToastOptions = {
  message: string;
  tone?: ToastTone;
  /** Milliseconds before auto-dismiss. 0 keeps the toast until dismissed. */
  durationMs?: number;
};

type ToastEntry = { id: number; message: string; tone: ToastTone };

type ToastFn = (options: ToastOptions) => void;

const ToastContext = createContext<ToastFn | null>(null);

export function useToast(): ToastFn {
  const context = useContext(ToastContext);
  return context ?? (() => {});
}

const TONE_CLASSES: Record<ToastTone, string> = {
  success: "border-success",
  error: "border-warning",
  info: "border-border",
};

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback<ToastFn>(
    ({ message, tone = "info", durationMs }) => {
      const id = nextToastId++;
      setToasts((current) => [...current, { id, message, tone }]);
      const timeout = durationMs ?? (tone === "error" ? 0 : 6000);
      if (timeout > 0) {
        setTimeout(() => dismiss(id), timeout);
      }
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        role="region"
        aria-label={t("common.notifications")}
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border bg-surface px-4 py-3 text-sm text-text shadow-lg ${TONE_CLASSES[toast.tone]}`}
          >
            <p className="flex-1 leading-relaxed">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label={t("common.close")}
              className="rounded-sm px-1 text-base leading-none text-text-muted hover:text-text"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
