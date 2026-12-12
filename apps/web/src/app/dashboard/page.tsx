"use client";

import Link from "next/link";
import { useCallback, useEffect, useSyncExternalStore, useState, type FormEvent } from "react";
import { MembersPanel } from "../../components/MembersPanel";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { OrganizationSelector } from "../../components/OrganizationSelector";
import { ApiError, apiFetch } from "../../lib/api";
import { useI18n, type MessageKey } from "../../lib/i18n";
import type { MeResponse, Organization } from "../../lib/types";
import { Button } from "../../components/ui/shadcn/button";
import { Card } from "../../components/ui/shadcn/card";
import { Input } from "../../components/ui/shadcn/input";
import { Label } from "../../components/ui/shadcn/label";

type SessionStatus =
  | "loading"
  | "ready"
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "serverError"
  | "error";

type SubmitStatus = "idle" | "loading" | "error";
type OrganizationPayload = Pick<Organization, "name" | "slug">;

const moduleLinks = [
  { href: "/jobs", labelKey: "shell.jobs", detailKey: "dash.module.jobs" },
  { href: "/candidates", labelKey: "shell.candidates", detailKey: "dash.module.candidates" },
  { href: "/applications", labelKey: "shell.pipeline", detailKey: "dash.module.pipeline" },
  { href: "/documents", labelKey: "shell.documents", detailKey: "dash.module.documents" },
  { href: "/assessment", labelKey: "shell.assessment", detailKey: "dash.module.assessment" },
  { href: "/agents", labelKey: "shell.agents", detailKey: "dash.module.agents" },
  { href: "/automations", labelKey: "shell.automations", detailKey: "dash.module.automations" },
  { href: "/integrations", labelKey: "shell.integrations", detailKey: "dash.module.integrations" },
  { href: "/interviews", labelKey: "shell.interviews", detailKey: "dash.module.interviews" },
  { href: "/analytics", labelKey: "shell.analytics", detailKey: "dash.module.analytics" },
] as const satisfies ReadonlyArray<{ href: string; labelKey: MessageKey; detailKey: MessageKey }>;

const quickStartSteps = [
  { href: "#organization-selector-heading", labelKey: "dash.step.org", detailKey: "dash.step.orgDetail" },
  { href: "/jobs#job-form-heading", labelKey: "dash.step.job", detailKey: "dash.step.jobDetail" },
  { href: "/candidates#candidate-form-heading", labelKey: "dash.step.candidates", detailKey: "dash.step.candidatesDetail" },
  { href: "/documents", labelKey: "dash.step.documents", detailKey: "dash.step.documentsDetail" },
  { href: "/applications", labelKey: "dash.step.pipeline", detailKey: "dash.step.pipelineDetail" },
  { href: "/interviews", labelKey: "dash.step.interviews", detailKey: "dash.step.interviewsDetail" },
  { href: "/analytics", labelKey: "dash.step.analytics", detailKey: "dash.step.analyticsDetail" },
] as const satisfies ReadonlyArray<{ href: string; labelKey: MessageKey; detailKey: MessageKey }>;

const FIRST_RUN_BANNER_KEY = "talentos.dashboard.firstRunBanner";

const firstRunListeners = new Set<() => void>();

function subscribeFirstRun(listener: () => void): () => void {
  firstRunListeners.add(listener);
  return () => {
    firstRunListeners.delete(listener);
  };
}

function readFirstRunDismissed(): boolean {
  try {
    return window.localStorage.getItem(FIRST_RUN_BANNER_KEY) === "1";
  } catch {
    return false;
  }
}

function requestSession(): Promise<MeResponse> {
  return apiFetch<MeResponse>("/api/v1/auth/me");
}

export default function DashboardPage() {
  const { t } = useI18n();
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [user, setUser] = useState<MeResponse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(null);
  const [orgStatus, setOrgStatus] = useState<SubmitStatus>("idle");
  const [orgMessage, setOrgMessage] = useState<string | null>(null);
  const firstRunDismissed = useSyncExternalStore(
    subscribeFirstRun,
    readFirstRunDismissed,
    () => false,
  );
  const [quickStartOpen, setQuickStartOpen] = useState(false);

  const applySessionSuccess = useCallback((currentUser: MeResponse) => {
    setUser(currentUser);
    setStatus("ready");
  }, []);

  const applySessionError = useCallback((error: unknown) => {
    setUser(null);
    setActiveOrganizationId(null);
    if (error instanceof ApiError && error.status === 401) {
      setStatus("unauthorized");
      setMessage(error.message);
    } else if (error instanceof ApiError && error.status === 403) {
      setStatus("forbidden");
      setMessage(error.message);
    } else if (error instanceof ApiError && error.status === 404) {
      setStatus("notFound");
      setMessage(error.message);
    } else if (error instanceof ApiError && error.status === 500) {
      setStatus("serverError");
      setMessage(error.message);
    } else {
      setStatus("error");
      setMessage(error instanceof ApiError ? error.message : t("dash.sessionLoadError"));
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    requestSession().then(
      (currentUser) => {
        if (active) {
          applySessionSuccess(currentUser);
        }
      },
      (error: unknown) => {
        if (active) {
          applySessionError(error);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [applySessionSuccess, applySessionError]);

  const reloadSession = useCallback(() => {
    setStatus("loading");
    setMessage(null);
    requestSession().then(applySessionSuccess, applySessionError);
  }, [applySessionSuccess, applySessionError]);

  const dismissFirstRunBanner = useCallback(() => {
    try {
      window.localStorage.setItem(FIRST_RUN_BANNER_KEY, "1");
    } catch {
      /* localStorage no disponible: la guía no se oculta de forma persistente */
    }
    firstRunListeners.forEach((listener) => listener());
  }, []);

  async function handleCreateOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload: OrganizationPayload = {
      name: String(data.get("name") ?? "").trim(),
      slug: String(data.get("slug") ?? "").trim(),
    };
    setOrgStatus("loading");
    setOrgMessage(null);
    try {
      await apiFetch<Organization>("/api/v1/organizations", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      reloadSession();
    } catch (error) {
      setOrgStatus("error");
      setOrgMessage(
        error instanceof ApiError ? error.message : t("dash.createOrgError"),
      );
    }
  }

  if (status === "loading") {
    return (
      <section role="status" aria-live="polite" className="mx-auto max-w-3xl py-16">
        <p className="text-sm text-text-muted">{t("dash.loading")}</p>
      </section>
    );
  }

  if (status === "unauthorized") {
    return (
      <section role="alert" className="mx-auto max-w-xl space-y-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t("dash.sessionRequiredTitle")}</h1>
        <p className="text-sm leading-relaxed text-text-muted">
          {message ?? t("dash.sessionRequiredBody")}
        </p>
        <Button asChild>
          <Link href="/login">{t("dash.goLogin")}</Link>
        </Button>
      </section>
    );
  }

  if (status === "forbidden") {
    return (
      <section role="alert" className="mx-auto max-w-xl space-y-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t("dash.forbiddenTitle")}</h1>
        <p className="text-sm leading-relaxed text-text-muted">
          {message ?? t("dash.forbiddenBody")}
        </p>
      </section>
    );
  }

  if (status === "notFound") {
    return (
      <section role="alert" className="mx-auto max-w-xl space-y-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t("dash.notFoundTitle")}</h1>
        <p className="text-sm leading-relaxed text-text-muted">{message}</p>
      </section>
    );
  }

  if (status === "serverError") {
    return (
      <section role="alert" className="mx-auto max-w-xl space-y-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t("dash.serverErrorTitle")}</h1>
        <p className="text-sm leading-relaxed text-text-muted">{message}</p>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section role="alert" className="mx-auto max-w-xl space-y-4 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">{t("dash.loadErrorTitle")}</h1>
        <p className="text-sm leading-relaxed text-text-muted">{message}</p>
        <Button type="button" variant="outline" onClick={reloadSession}>
          {t("dash.retry")}
        </Button>
      </section>
    );
  }

  const onboardingStep = status === "ready" ? user?.onboarding?.step ?? "complete" : "complete";
  const hasOrganization = (user?.organizations?.length ?? 0) > 0;

  if (onboardingStep === "create_organization") {
    return (
      <section className="flex min-h-[70vh] items-center justify-center px-4 py-10">
        <Card className="w-full max-w-lg space-y-5 p-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              {t("dash.firstStep")}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{t("dash.createOrgTitle")}</h1>
            <p className="text-sm leading-relaxed text-text-muted">
              {t("dash.createOrgBody")}
            </p>
          </div>
          <form
            onSubmit={handleCreateOrganization}
            aria-busy={orgStatus === "loading"}
            className="space-y-4"
          >
            <div className="space-y-1">
              <Label htmlFor="org-name" className="block">
                {t("dash.orgName")}
              </Label>
              <Input id="org-name" name="name" type="text" required maxLength={200} />
              <p className="text-sm text-text-muted">
                {t("dash.orgNameHelp")}
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="org-slug" className="block">
                {t("dash.orgSlug")}
              </Label>
              <Input
                id="org-slug"
                name="slug"
                type="text"
                required
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              />
              <p className="text-sm text-text-muted">
                {t("dash.orgSlugHelp")}
              </p>
            </div>
            <Button type="submit" disabled={orgStatus === "loading"}>
              {orgStatus === "loading" ? t("dash.creating") : t("dash.createOrg")}
            </Button>
            <p
              aria-live="assertive"
              role={orgStatus === "error" ? "alert" : undefined}
              className="min-h-5 text-sm text-text-muted"
            >
              {orgStatus === "error" ? `${t("shell.errorPrefix")}${orgMessage}` : null}
            </p>
          </form>
        </Card>
      </section>
    );
  }

  if (onboardingStep === "accept_invitation") {
    return (
      <section className="flex min-h-[70vh] items-center justify-center px-4 py-10">
        <Card className="w-full max-w-lg space-y-5 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            {t("dash.invitation")}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">{t("dash.invitationPending")}</h1>
          <p className="text-sm leading-relaxed text-text-muted">
            {t("dash.invitationBody")}
          </p>
          <Button type="button" variant="outline" onClick={reloadSession}>
            {t("dash.invitationRecheck")}
          </Button>
        </Card>
      </section>
    );
  }

  return (
    <WorkspaceShell>
      <div className="space-y-8">
        {!firstRunDismissed ? (
          <Card
            role="region"
            aria-label={t("dash.firstRunAria")}
            className="space-y-4 border-accent bg-accent-soft p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold tracking-tight text-text">
                  {t("dash.firstRunTitle")}
                </h2>
                <p className="text-sm text-text-muted">
                  {t("dash.firstRunBody")}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={dismissFirstRunBanner}>
                {t("dash.hide")}
              </Button>
            </div>
            <ol className="grid gap-2 sm:grid-cols-3">
              <li className="flex items-start gap-2 rounded-lg bg-surface px-3 py-2 text-sm">
                <span aria-hidden="true" className="mt-0.5 font-semibold text-accent">
                  {hasOrganization ? "✓" : "1"}
                </span>
                <span className="space-y-0.5">
                  <a href="#organization-selector-heading" className="block font-medium text-accent hover:underline">
                    {t("dash.createOrg")}
                  </a>
                  <span className="block text-text-muted">
                    {hasOrganization ? t("dash.orgReady") : t("dash.orgDefine")}
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-surface px-3 py-2 text-sm">
                <span aria-hidden="true" className="mt-0.5 font-semibold text-accent">2</span>
                <span className="space-y-0.5">
                  <Link href="/jobs#job-form-heading" className="block font-medium text-accent hover:underline">
                    {t("dash.publishJob")}
                  </Link>
                  <span className="block text-text-muted">{t("dash.publishJobDetail")}</span>
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-lg bg-surface px-3 py-2 text-sm">
                <span aria-hidden="true" className="mt-0.5 font-semibold text-accent">3</span>
                <span className="space-y-0.5">
                  <Link href="/candidates#candidate-form-heading" className="block font-medium text-accent hover:underline">
                    {t("dash.addCandidates")}
                  </Link>
                  <span className="block text-text-muted">{t("dash.addCandidatesDetail")}</span>
                </span>
              </li>
            </ol>
          </Card>
        ) : null}

        <section className="rounded-2xl bg-surface-muted p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                {t("dash.summary")}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-text sm:text-4xl">{t("shell.panel")}</h1>
              <p className="text-sm text-text-muted">
                {t("dash.activeSession")} {user?.name} ({user?.email})
              </p>
              <p className="text-base leading-relaxed text-text-muted">
                {t("dash.heroBody")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="lg">
                <Link href="/jobs#job-form-heading">{t("dash.newJob")}</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/candidates">{t("dash.viewCandidates")}</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                aria-haspopup="dialog"
                aria-expanded={quickStartOpen}
                onClick={() => setQuickStartOpen(true)}
              >
                {t("dash.quickGuide")}
              </Button>
            </div>
          </div>
        </section>

        {quickStartOpen ? (
          <dialog
            open
            aria-label={t("dash.quickGuide")}
            className="fixed inset-0 m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-md border border-border bg-surface p-5 text-text shadow-lg"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold tracking-tight">{t("dash.quickGuide")}</h2>
                  <p className="text-sm text-text-muted">
                    {t("dash.quickGuideBody")}
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setQuickStartOpen(false)}>
                  {t("dash.close")}
                </Button>
              </div>
              <ol className="space-y-2 text-sm">
                {quickStartSteps.map((step, index) => (
                  <li
                    key={step.href}
                    className="flex items-start gap-3 rounded-lg bg-surface-muted px-3 py-2"
                  >
                    <span aria-hidden="true" className="mt-0.5 font-semibold text-accent">
                      {index + 1}
                    </span>
                    <span className="space-y-0.5">
                      <Link
                        href={step.href}
                        onClick={() => setQuickStartOpen(false)}
                        className="block font-medium text-accent hover:underline"
                      >
                        {t(step.labelKey)}
                      </Link>
                      <span className="block text-text-muted">{t(step.detailKey)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </dialog>
        ) : null}

        <section aria-label={t("dash.indicatorsAria")} className="grid gap-4 sm:grid-cols-3">
          <Card className="space-y-2 p-5">
            <p className="text-xs uppercase tracking-wider text-text-muted">{t("dash.organizations")}</p>
            <p className="text-3xl font-semibold tracking-tight text-text">
              {user?.organizations?.length ?? 0}
            </p>
            <p className="text-xs text-text-muted">{t("dash.organizationsDetail")}</p>
          </Card>
          <Card className="space-y-2 p-5">
            <p className="text-xs uppercase tracking-wider text-text-muted">{t("dash.currentStep")}</p>
            <p className="truncate text-lg font-semibold text-text">{onboardingStep}</p>
            <p className="text-xs text-text-muted">{t("dash.currentStepDetail")}</p>
          </Card>
          <Card className="space-y-2 p-5">
            <p className="text-xs uppercase tracking-wider text-text-muted">
              {t("dash.externalActions")}
            </p>
            <p className="text-3xl font-semibold tracking-tight text-text">0</p>
            <p className="text-xs text-text-muted">{t("dash.externalActionsDetail")}</p>
          </Card>
        </section>

        <Card className="space-y-4 p-5">
          <div className="space-y-1">
            <h2 id="recruitment-heading" className="text-xl font-semibold tracking-tight text-text">
              {t("shell.recruitment")}
            </h2>
            <p className="text-sm text-text-muted">
              {t("dash.modulesBody")}
            </p>
          </div>
          <nav aria-labelledby="recruitment-heading">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {moduleLinks.map((module) => (
                <li key={module.href}>
                  <Button
                    asChild
                    variant="outline"
                    className="h-full w-full justify-start rounded-xl p-4 hover:border-accent hover:bg-accent-soft hover:text-text"
                  >
                    <Link
                      href={module.href}
                      aria-label={t(module.labelKey)}
                      className="group flex flex-col items-start gap-1 py-1"
                    >
                      <span className="text-sm font-semibold">{t(module.labelKey)}</span>
                      <span className="text-sm font-normal text-text-muted group-hover:text-text">{t(module.detailKey)}</span>
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>
        </Card>

        <Card className="space-y-4 p-5">
          <div className="space-y-1">
            <h2 id="first-steps-heading" className="text-lg font-semibold tracking-tight text-text">
              {t("dash.firstSteps")}
            </h2>
            <p className="text-sm text-text-muted">
              {t("dash.firstStepsBody")}
            </p>
          </div>
          <ol aria-labelledby="first-steps-heading" className="grid gap-3 sm:grid-cols-2">
            <li className="flex items-start gap-3 rounded-xl bg-surface-muted px-4 py-3 text-sm">
              <span aria-hidden="true" className="mt-0.5 font-semibold">
                {hasOrganization ? "✓" : "○"}
              </span>
              <span className="space-y-0.5">
                <span className="block font-medium">
                  {t("dash.createYourOrg")}
                  {hasOrganization ? (
                    <span className="ml-2 font-normal text-success">{t("dash.completed")}</span>
                  ) : null}
                </span>
                <span className="block text-text-muted">
                  {t("dash.createYourOrgDetail")}
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-surface-muted px-4 py-3 text-sm">
              <span aria-hidden="true" className="mt-0.5 text-accent">→</span>
              <span className="space-y-0.5">
                <Link href="#members-heading" className="block font-medium text-accent hover:underline">
                  {t("dash.inviteTeam")}
                </Link>
                <span className="block text-text-muted">
                  {t("dash.inviteTeamDetail")}
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-surface-muted px-4 py-3 text-sm">
              <span aria-hidden="true" className="mt-0.5 text-accent">→</span>
              <span className="space-y-0.5">
                <Link href="/jobs#job-form-heading" className="block font-medium text-accent hover:underline">
                  {t("dash.publishJobTitle")}
                </Link>
                <span className="block text-text-muted">
                  {t("dash.publishJobLong")}
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-surface-muted px-4 py-3 text-sm">
              <span aria-hidden="true" className="mt-0.5 text-accent">→</span>
              <span className="space-y-0.5">
                <Link href="/candidates#candidate-form-heading" className="block font-medium text-accent hover:underline">
                  {t("dash.addCandidatesTitle")}
                </Link>
                <span className="block text-text-muted">
                  {t("dash.addCandidatesLong")}
                </span>
              </span>
            </li>
          </ol>
        </Card>

        <Card className="p-5">
          <OrganizationSelector onActiveOrganizationChange={setActiveOrganizationId} />
        </Card>
        <Card className="p-5">
          <MembersPanel organizationId={activeOrganizationId} />
        </Card>
      </div>
    </WorkspaceShell>
  );
}
