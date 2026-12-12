"use client";

import { useI18n, type MessageKey } from "../../lib/i18n";

export function PageHeader({
  titleKey,
  descriptionKey,
}: {
  titleKey: MessageKey;
  descriptionKey: MessageKey;
}) {
  const { t } = useI18n();
  return (
    <section className="space-y-1">
      <h1 className="text-2xl font-semibold tracking-tight">{t(titleKey)}</h1>
      <p className="text-sm text-text-muted">{t(descriptionKey)}</p>
    </section>
  );
}
