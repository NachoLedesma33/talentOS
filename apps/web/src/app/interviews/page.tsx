import { InterviewGuidePanel } from "../../components/InterviewGuidePanel";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { PageHeader } from "../../components/ui/PageHeader";

export default function InterviewsPage() {
  return (
    <WorkspaceShell section="Entrevistas">
      <div className="space-y-6">
        <PageHeader titleKey="shell.interviews" descriptionKey="pages.interviews.description" />

        <InterviewGuidePanel />
      </div>
    </WorkspaceShell>
  );
}
