"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "../lib/api";
import { useI18n } from "../lib/i18n";
import type {
  ActivityList,
  Candidate,
  CandidateList,
  NoteList,
} from "../lib/types";
import { CandidateForm } from "./CandidateForm";
import { Button } from "./ui/shadcn/button";
import { Card } from "./ui/shadcn/card";
import { Input } from "./ui/shadcn/input";
import { Label } from "./ui/shadcn/label";

const PAGE_SIZE = 20;

type LoadStatus = "loading" | "ready" | "error";

function describeError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return `${error.status}: ${error.message}`;
  }
  return fallback;
}

export function CandidatesPanel() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [refreshToken, setRefreshToken] = useState(0);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const urlInitializedRef = useRef(false);
  const firstSyncRef = useRef(true);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [notes, setNotes] = useState<NoteList>([]);
  const [notesStatus, setNotesStatus] = useState<LoadStatus>("loading");
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notesLoadedId, setNotesLoadedId] = useState<string | null>(null);

  const [activity, setActivity] = useState<ActivityList>([]);
  const [activityStatus, setActivityStatus] = useState<LoadStatus>("loading");
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activityLoadedId, setActivityLoadedId] = useState<string | null>(null);

  const requestKey = `${appliedQuery}|${offset}|${refreshToken}`;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(offset),
    });
    if (appliedQuery) {
      params.set("q", appliedQuery);
    }

    apiFetch<CandidateList>(`/api/v1/candidates?${params.toString()}`).then(
      (result) => {
        if (!active) {
          return;
        }
        setCandidates(result.items);
        setTotal(result.total);
        setLoadStatus("ready");
        setLoadedRequestKey(requestKey);
        setSelectedId((current) =>
          current && result.items.some((candidate) => candidate.id === current)
            ? current
            : (result.items[0]?.id ?? null),
        );
      },
      (error: unknown) => {
        if (!active) {
          return;
        }
        setCandidates([]);
        setTotal(0);
        setSelectedId(null);
        setLoadStatus("error");
        setLoadError(describeError(error, t("candidates.loadError")));
        setLoadedRequestKey(requestKey);
      },
    );

    return () => {
      active = false;
    };
  }, [appliedQuery, offset, refreshToken, requestKey, t]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const query = params.get("q");
    const rawOffset = Number(params.get("offset"));
    queueMicrotask(() => {
      if (query) {
        setQuery(query);
        setAppliedQuery(query);
      }
      if (Number.isFinite(rawOffset) && rawOffset > 0) {
        setOffset(Math.floor(rawOffset / PAGE_SIZE) * PAGE_SIZE);
      }
    });
    urlInitializedRef.current = true;
  }, []);

  useEffect(() => {
    if (!urlInitializedRef.current) {
      return;
    }
    if (firstSyncRef.current) {
      firstSyncRef.current = false;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (appliedQuery) {
      params.set("q", appliedQuery);
    } else {
      params.delete("q");
    }
    if (offset > 0) {
      params.set("offset", String(offset));
    } else {
      params.delete("offset");
    }
    const queryString = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${queryString ? `?${queryString}` : ""}`,
    );
  }, [appliedQuery, offset]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    let active = true;
    apiFetch<NoteList>(`/api/v1/candidates/${selectedId}/notes`).then(
      (items) => {
        if (active) {
          setNotes(items);
          setNotesStatus("ready");
          setNotesLoadedId(selectedId);
        }
      },
      (error: unknown) => {
        if (active) {
          setNotesStatus("error");
          setNotesError(describeError(error, t("candidates.notesError")));
          setNotesLoadedId(selectedId);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [selectedId, t]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    let active = true;
    apiFetch<ActivityList>(`/api/v1/candidates/${selectedId}/activity`).then(
      (items) => {
        if (active) {
          setActivity(items);
          setActivityStatus("ready");
          setActivityLoadedId(selectedId);
        }
      },
      (error: unknown) => {
        if (active) {
          setActivityStatus("error");
          setActivityError(describeError(error, t("candidates.activityError")));
          setActivityLoadedId(selectedId);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [selectedId, t]);

  const isCurrentRequest = loadedRequestKey === requestKey;
  const visibleLoadStatus: LoadStatus = isCurrentRequest ? loadStatus : "loading";
  const visibleLoadError = isCurrentRequest ? loadError : null;
  const visibleCandidates = isCurrentRequest ? candidates : [];
  const visibleTotal = isCurrentRequest ? total : 0;
  const selectedCandidate =
    visibleCandidates.find((candidate) => candidate.id === selectedId) ?? null;

  const visibleNotesStatus: LoadStatus =
    notesLoadedId === selectedId ? notesStatus : "loading";
  const visibleNotesError = notesLoadedId === selectedId ? notesError : null;
  const visibleNotes = notesLoadedId === selectedId ? notes : [];

  const visibleActivityStatus: LoadStatus =
    activityLoadedId === selectedId ? activityStatus : "loading";
  const visibleActivityError = activityLoadedId === selectedId ? activityError : null;
  const visibleActivity = activityLoadedId === selectedId ? activity : [];

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedQuery(query.trim());
    setOffset(0);
  }

  function handleCreated(candidate: Candidate) {
    setQuery("");
    setAppliedQuery("");
    setOffset(0);
    setSelectedId(candidate.id);
    setRefreshToken((current) => current + 1);
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCandidate) {
      return;
    }
    const data = new FormData(event.currentTarget);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      location: String(data.get("location") ?? "").trim() || null,
    };
    setSaving(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await apiFetch<Candidate>(`/api/v1/candidates/${selectedCandidate.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEditing(false);
      setActionMessage(t("candidates.editSaved"));
      setRefreshToken((current) => current + 1);
    } catch (cause) {
      setActionError(describeError(cause, t("candidates.editError")));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(candidateId: string | null = selectedCandidate?.id ?? null) {
    if (!candidateId) {
      return;
    }
    setShowDeleteModal(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await apiFetch<void>(`/api/v1/candidates/${candidateId}`, {
        method: "DELETE",
      });
      setEditing(false);
      setSelectedId(null);
      setActionMessage(null);
      setRefreshToken((current) => current + 1);
    } catch (cause) {
      setActionError(describeError(cause, t("candidates.deleteError")));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="candidates-list-heading" className="space-y-3">
        <h2 id="candidates-list-heading" className="text-lg font-semibold">
          {t("candidates.title")}
        </h2>
        <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="candidate-search" className="block">
              {t("candidates.search")}
            </Label>
            <Input
              id="candidate-search"
              type="search"
              value={query}
              maxLength={200}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </div>
          <Button type="submit">{t("candidates.searchAction")}</Button>
          <p className="text-sm text-text-muted">
            {t("candidates.total")} {visibleTotal}
          </p>
        </form>

        <div aria-live="polite">
          {visibleLoadStatus === "loading" ? (
            <p role="status" className="text-sm text-text-muted">
              {t("candidates.loading")}
            </p>
          ) : null}
          {visibleLoadStatus === "error" ? (
            <p role="alert" className="text-sm text-text">
              {visibleLoadError}
            </p>
          ) : null}
          {visibleLoadStatus === "ready" && visibleCandidates.length === 0 ? (
            <div className="space-y-3 rounded-xl border border-dashed border-border-strong bg-surface-muted p-5">
              <p className="text-sm text-text-muted">{t("candidates.empty")}</p>
              <Button asChild variant="outline" size="sm">
                <a href="#candidate-form-heading">{t("candidates.form.create")}</a>
              </Button>
            </div>
          ) : null}
        </div>

        {visibleLoadStatus === "ready" && visibleCandidates.length > 0 ? (
          <ul className="space-y-2">
            {visibleCandidates.map((candidate) => (
              <li key={candidate.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="space-y-0">
                    <p className="text-sm font-semibold">{candidate.name}</p>
                    <p className="text-xs text-text-muted">
                      {candidate.email}
                      {candidate.location ? ` · ${candidate.location}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant={candidate.id === selectedId ? "secondary" : "outline"}
                    size="sm"
                    aria-label={`${t("candidates.detailAria")} ${candidate.name}`}
                    aria-pressed={candidate.id === selectedId}
                    onClick={() => {
                      setSelectedId(candidate.id);
                      setEditing(false);
                      setActionError(null);
                      setActionMessage(null);
                    }}
                  >
                    {t("candidates.detailAction")}
                  </Button>
                  <div className="flex items-center gap-2 w-full">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={deleting}
                      onClick={() => void handleDelete(candidate.id)}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6z" />
                        <path d="M10 11l5 5" />
                        <path d="Path 2" />
                      </svg>
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ) : null}

        {showDeleteModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-80 max-w-full shadow-xl">
              <h3 className="text-lg font-medium mb-4">Eliminar candidato</h3>
              <p className="text-text-muted mb-6">¿Estás seguro de que quieres eliminar este candidato? Esta acción no se puede deshacer.</p>
              <div className="flex gap-3 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowDeleteModal(false)}
                >
                  {t("candidates.cancel")}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    setShowDeleteModal(false);
                    handleDelete(selectedCandidate?.id ?? null);
                  }}
                >
                  {t("candidates.delete")}
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setOffset((current) => Math.max(0, current - PAGE_SIZE));
            }}
            disabled={offset === 0}
          >
            {t("candidates.previous")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setOffset((current) => current + PAGE_SIZE);
            }}
            disabled={visibleLoadStatus !== "ready" || offset + PAGE_SIZE >= visibleTotal}
          >
            {t("candidates.next")}
          </Button>
          <span className="text-sm text-text-muted">
            {visibleLoadStatus === "ready"
              ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, visibleTotal)} / ${visibleTotal}`
              : "—"}
          </span>
        </div>
      </section>

      <section aria-labelledby="candidate-detail-heading" className="space-y-3">
        <h2 id="candidate-detail-heading" className="text-lg font-semibold">
          {t("candidates.detailTitle")}
        </h2>
        {selectedCandidate ? (
          <Card className="space-y-3 p-3">
            {editing ? (
              <form
                key={selectedCandidate.id}
                onSubmit={handleUpdate}
                aria-busy={saving}
                className="space-y-2"
              >
                <div className="space-y-1">
                  <Label htmlFor="candidate-edit-name" className="block">
                    {t("candidates.form.name")}
                  </Label>
                  <Input
                    id="candidate-edit-name"
                    name="name"
                    defaultValue={selectedCandidate.name}
                    required
                    maxLength={200}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="candidate-edit-email" className="block">
                    {t("candidates.form.email")}
                  </Label>
                  <Input
                    id="candidate-edit-email"
                    name="email"
                    type="email"
                    defaultValue={selectedCandidate.email}
                    required
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="candidate-edit-location" className="block">
                    {t("candidates.form.location")}
                  </Label>
                  <Input
                    id="candidate-edit-location"
                    name="location"
                    defaultValue={selectedCandidate.location ?? ""}
                    disabled={saving}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? t("candidates.editSaving") : t("candidates.editSave")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => {
                      setEditing(false);
                      setActionError(null);
                    }}
                  >
                    {t("candidates.editCancel")}
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-sm font-semibold">{selectedCandidate.name}</p>
                  <p className="text-sm text-text-muted">{selectedCandidate.email}</p>
                  <p className="text-sm text-text-muted">
                    {selectedCandidate.location ?? t("candidates.noLocation")} ·{" "}
                    {selectedCandidate.profile_status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActionError(null);
                      setActionMessage(null);
                      setEditing(true);
                    }}
                  >
                    {t("candidates.editAction")}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                  >
                    {deleting ? t("candidates.deleting") : t("candidates.deleteAction")}
                  </Button>
                </div>
              </>
            )}
            <p aria-live="polite" className="min-h-5 text-sm text-text-muted">
              {actionError ? (
                <span role="alert" className="text-text">
                  {actionError}
                </span>
              ) : (
                actionMessage
              )}
            </p>
          </Card>
        ) : (
          <Card className="p-3 text-sm text-text-muted">
            {t("candidates.selectDetail")}
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div aria-labelledby="candidate-notes-heading" className="space-y-2">
            <h3 id="candidate-notes-heading" className="text-sm font-semibold">
              {t("candidates.notesTitle")}
            </h3>
            <div aria-live="polite">
              {!selectedCandidate ? (
                <p className="text-sm text-text-muted">{t("candidates.noCandidate")}</p>
              ) : visibleNotesStatus === "loading" ? (
                <p role="status" className="text-sm text-text-muted">
                  {t("candidates.notesLoading")}
                </p>
              ) : visibleNotesStatus === "error" ? (
                <p role="alert" className="text-sm text-text">
                  {visibleNotesError}
                </p>
              ) : visibleNotes.length === 0 ? (
                <p className="text-sm text-text">{t("candidates.notesEmpty")}</p>
              ) : (
                <ul className="space-y-1">
                  {visibleNotes.map((note) => (
                    <li key={note.id}>
                      <Card className="p-3 text-sm">
                        {note.body}
                        <span className="block text-xs text-text-muted">
                          {t("candidates.author")} {note.author_id}
                        </span>
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div aria-labelledby="candidate-activity-heading" className="space-y-2">
            <h3 id="candidate-activity-heading" className="text-sm font-semibold">
              {t("candidates.activityTitle")}
            </h3>
            <div aria-live="polite">
              {!selectedCandidate ? (
                <p className="text-sm text-text-muted">{t("candidates.noCandidate")}</p>
              ) : visibleActivityStatus === "loading" ? (
                <p role="status" className="text-sm text-text-muted">
                  {t("candidates.activityLoading")}
                </p>
              ) : visibleActivityStatus === "error" ? (
                <p role="alert" className="text-sm text-text">
                  {visibleActivityError}
                </p>
              ) : visibleActivity.length === 0 ? (
                <p className="text-sm text-text-muted">{t("candidates.activityEmpty")}</p>
              ) : (
                <ul className="space-y-1">
                  {visibleActivity.map((entry) => (
                    <li key={entry.id}>
                      <Card className="p-3 text-sm">
                        {entry.action} · {entry.resource_type}
                        <span className="block text-xs text-text-muted">{entry.timestamp}</span>
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="candidate-form-heading" className="space-y-3">
        <h2 id="candidate-form-heading" className="text-lg font-semibold">
          {t("candidates.form.title")}
        </h2>
        <CandidateForm onCreated={handleCreated} />
      </section>
    </div>
  );
}
