"use client";

import { CandidatesPanel } from "../../components/CandidatesPanel";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { PageHeader } from "../../components/ui/PageHeader";

export default function CandidatesPage() {
  return (
    <WorkspaceShell section="Candidatos">
      <div className="space-y-6">
        <PageHeader titleKey="shell.candidates" descriptionKey="pages.candidates.description" />
        <CandidatesPanel />
      </div>
    </WorkspaceShell>
  );
}
