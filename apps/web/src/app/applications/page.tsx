"use client";

import { PipelineBoard } from "../../components/PipelineBoard";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { PageHeader } from "../../components/ui/PageHeader";

export default function ApplicationsPage() {
  return (
    <WorkspaceShell section="Pipeline">
      <div className="space-y-6">
        <PageHeader titleKey="shell.pipeline" descriptionKey="pages.pipeline.description" />
        <PipelineBoard />
      </div>
    </WorkspaceShell>
  );
}
