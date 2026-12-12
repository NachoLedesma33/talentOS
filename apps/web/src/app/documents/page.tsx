"use client";

import { useEffect, useState } from "react";
import { DocumentReview } from "../../components/DocumentReview";
import { DocumentUpload } from "../../components/DocumentUpload";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { PageHeader } from "../../components/ui/PageHeader";
import { Button } from "../../components/ui/shadcn/button";
import { Card } from "../../components/ui/shadcn/card";
import { ApiError, apiFetch } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import type { CandidateList, Document as DocumentDto } from "../../lib/types";

export default function DocumentsPage() {
  const { t } = useI18n();
  const [candidates, setCandidates] = useState<CandidateList | null>(null);
  const [candidateError, setCandidateError] = useState<string | null>(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const hasCandidates = (candidates?.items.length ?? 0) > 0;

  useEffect(() => {
    apiFetch<CandidateList>("/api/v1/candidates?limit=100").then(
      setCandidates,
      (cause: unknown) => {
        setCandidateError(
          cause instanceof ApiError
            ? `${cause.status}: ${cause.message}`
            : t("documents.candidatesError"),
        );
      },
    );
  }, [t]);

  function handleUploaded(document: DocumentDto) {
    setSelectedDocumentId(document.id);
  }

  return (
    <WorkspaceShell section="Documentos">
      <div className="space-y-6">
        <PageHeader titleKey="shell.documents" descriptionKey="pages.documents.description" />

        {candidateError ? (
          <p role="alert" className="text-sm text-text">
            {candidateError}
          </p>
        ) : null}
        <DocumentUpload
          candidates={candidates?.items ?? []}
          onUploaded={handleUploaded}
        />

        {selectedDocumentId ? (
          <DocumentReview
            key={selectedDocumentId}
            documentId={selectedDocumentId}
            onDeleted={() => setSelectedDocumentId(null)}
          />
        ) : (
          <Card className="space-y-3 border-dashed border-border-strong bg-surface-muted p-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold tracking-tight">{t("documents.emptyTitle")}</h2>
              <p className="text-sm text-text-muted">
                {hasCandidates ? t("documents.emptyBody") : t("documents.emptyNoCandidates")}
              </p>
            </div>
            {!hasCandidates && !candidateError ? (
              <Button asChild variant="outline" size="sm">
                <a href="/candidates#candidate-form-heading">{t("documents.emptyCta")}</a>
              </Button>
            ) : null}
          </Card>
        )}
      </div>
    </WorkspaceShell>
  );
}
