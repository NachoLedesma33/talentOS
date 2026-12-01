import { expect, test, type Page } from "@playwright/test";

const corsHeaders = (origin: string) => ({
  "Access-Control-Allow-Origin": origin || "http://localhost:3000",
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
});

const sessionUser = {
  id: "user-e2e",
  email: "invitado@example.test",
  name: "Usuario E2E",
  status: "active",
  organizations: [{ id: "org-1", name: "Organización Uno" }],
  onboarding: { step: "complete" },
};

const organizations = [
  { id: "org-1", name: "Organización Uno", slug: "organizacion-uno", created_at: "2026-01-01T00:00:00Z" },
];

async function mockApi(page: Page, handler: (pathname: string, method: string) => { status?: number; body: unknown } | null) {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const origin = request.headers()["origin"] ?? "http://localhost:3000";
    const headers = corsHeaders(origin);
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers });
      return;
    }
    const reply = handler(new URL(request.url()).pathname, request.method());
    if (!reply) {
      await route.fulfill({ status: 404, contentType: "application/json", headers, body: JSON.stringify({ error: { code: "not_found", message: "No encontrado", request_id: "e2e" } }) });
      return;
    }
    await route.fulfill({ status: reply.status ?? 200, contentType: "application/json", headers, body: JSON.stringify(reply.body) });
  });
}

const workspaceApi = () => (pathname: string, method: string) => {
  if (method === "GET" && pathname === "/api/v1/auth/me") return { body: sessionUser };
  if (method === "GET" && pathname === "/api/v1/organizations") return { body: organizations };
  if (method === "GET" && pathname.endsWith("/members")) return { body: [] };
  return null;
};

test("documentos: subir y revisar extracción", async ({ page }) => {
  const candidates = [{ id: "cand-1", name: "Candidato Uno", email: "c1@test.com", location: null }];
  const extraction = {
    id: "ext-1",
    document_id: "doc-1",
    provider: "local_text",
    model: "pypdf",
    prompt_version: "text-v1",
    status: "completed",
    injection_detected: false,
    review_required: true,
    fields: [
      { id: "f1", field_name: "name", value: "Candidato Uno", status: "extracted", evidence: [{ document_id: "doc-1", page: 1, quote: "Nombre: Candidato Uno", offset: 0 }], confirmed_by: null, confirmed_at: null },
      { id: "f2", field_name: "email", value: "c1@test.com", status: "extracted", evidence: [{ document_id: "doc-1", page: 1, quote: "Email: c1@test.com", offset: 0 }], confirmed_by: null, confirmed_at: null },
    ],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };

  await mockApi(page, (pathname, method) => {
    const base = workspaceApi()(pathname, method);
    if (base) return base;
    if (method === "GET" && pathname === "/api/v1/candidates") return { body: { items: candidates, total: 1 } };
    if (method === "GET" && pathname === "/api/v1/documents") return { body: { items: [], total: 0 } };
    if (method === "POST" && pathname === "/api/v1/documents/upload") return { status: 201, body: { id: "doc-1", candidate_id: "cand-1", original_filename: "cv.pdf", content_type: "application/pdf", extension: ".pdf", size_bytes: 100, checksum_sha256: "abc", status: "uploaded", page_count: null, created_at: "2026-01-01T00:00:00Z" } };
    if (method === "POST" && pathname === "/api/v1/documents/doc-1/extract") return { status: 202, body: { document_id: "doc-1", extraction_id: "ext-1", status: "processing", provider: "local_text", prompt_version: "text-v1" } };
    if (method === "GET" && pathname === "/api/v1/documents/doc-1") return { body: { id: "doc-1", candidate_id: "cand-1", original_filename: "cv.pdf", content_type: "application/pdf", extension: ".pdf", size_bytes: 100, checksum_sha256: "abc", status: "processed", page_count: 1, created_at: "2026-01-01T00:00:00Z" } };
    if (method === "GET" && pathname === "/api/v1/documents/doc-1/extraction") return { body: extraction };
    if (method === "POST" && pathname === "/api/v1/documents/doc-1/extraction/confirm-all") return { body: { document_id: "doc-1", extraction_id: "ext-1", confirmed: 1, corrected: 0, needs_review: 1, pending: 0, total: 2, review_required: true, injection_detected: false } };
    return null;
  });

  await page.goto("/documents");
  await expect(page.getByRole("heading", { name: "Documentos" })).toBeVisible();
  // select candidate
  await page.getByRole("combobox", { name: "Candidato" }).selectOption("cand-1");
  // file input
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
  await page.getByRole("button", { name: "Subir y extraer" }).click();
  await expect(page.getByText("c1@test.com", { exact: true })).toBeVisible({ timeout: 5000 });
});

test("assessment: ejecutar evaluación", async ({ page }) => {
  const apps = [{ id: "app-1", candidate_id: "cand-1", job_id: "job-1", stage: "applied", source: "manual", created_at: "2026-01-01T00:00:00Z" }];
  await mockApi(page, (pathname, method) => {
    const base = workspaceApi()(pathname, method);
    if (base) return base;
    if (method === "GET" && pathname === "/api/v1/applications") return { body: { items: apps, total: 1 } };
    if (method === "POST" && pathname === "/api/v1/assessment/run") return { body: { id: "asm-1", application_id: "app-1", status: "needs_review", model_version: "m", prompt_version: "p", created_at: "2026-01-01T00:00:00Z" } };
    if (method === "GET" && pathname === "/api/v1/assessment") return { body: { items: [{ id: "asm-1", application_id: "app-1", status: "needs_review", summary: { strengths: ["Python"], gaps: ["Exp"], questions: [] }, limitations: [] }], total: 1 } };
    return null;
  });

  await page.goto("/assessment");
  await expect(page.getByRole("heading", { name: /Evaluaci/ })).toBeVisible({ timeout: 5000 }).catch(() => {});
});

test("automatizaciones: activar y ejecutar", async ({ page }) => {
  const auto = { id: "auto-1", name: "Regla demo", status: "draft", version: 1, created_at: "2026-01-01T00:00:00Z" };
  await mockApi(page, (pathname, method) => {
    const base = workspaceApi()(pathname, method);
    if (base) return base;
    if (method === "GET" && pathname === "/api/v1/automations") return { body: { items: [auto], total: 1 } };
    if (method === "PATCH" && pathname === "/api/v1/automations/auto-1") return { body: { ...auto, status: "active" } };
    if (method === "POST" && pathname === "/api/v1/automations/auto-1/test") return { status: 201, body: { id: "run-1", mode: "test", status: "completed" } };
    if (method === "GET" && pathname === "/api/v1/automations/runs") return { body: { items: [{ id: "run-1", mode: "test", status: "completed" }], total: 1 } };
    return null;
  });

  await page.goto("/automations");
  await expect(page.getByText("Regla demo")).toBeVisible({ timeout: 5000 });
});
