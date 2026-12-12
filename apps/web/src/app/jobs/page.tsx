"use client";

import { JobsPanel } from "../../components/JobsPanel";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { PageHeader } from "../../components/ui/PageHeader";

export default function JobsPage() {
  return (
    <WorkspaceShell section="Vacantes">
      <div className="space-y-6">
        <PageHeader titleKey="shell.jobs" descriptionKey="pages.jobs.description" />
        <JobsPanel />
      </div>
    </WorkspaceShell>
  );
}
