"use client";

import { useEffect, useState } from "react";
import { DocumentReview } from "../../components/DocumentReview";
import { DocumentUpload } from "../../components/DocumentUpload";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { PageHeader } from "../../components/ui/PageHeader";
import { ApiError, apiFetch } from "../../lib/api";
import type { CandidateList, Document as DocumentDto } from "../../lib/types";

export default function DocumentsPage() {
  const [candidates, setCandidates] = useState<CandidateList | null>(null);
  const [candidateError, setCandidateError] = useState<string | null>(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<CandidateList>("/api/v1/candidates?limit=100").then(
      setCandidates,
      (cause: unknown) => {
        setCandidateError(
          cause instanceof ApiError
            ? `${cause.status}: ${cause.message}`
            : "No se pudo cargar la lista de candidatos.",
        );
      },
    );
  }, []);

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
        ) : null}
      </div>
    </WorkspaceShell>
  );
}
