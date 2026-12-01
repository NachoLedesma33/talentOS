import { expect, test, type Page } from "@playwright/test";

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

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin || "http://localhost:3000",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
}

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

test("crear vacante auto-rellena el responsable", async ({ page }) => {
  let capturedOwnerId: string | null = null;
  await mockApi(page, (pathname, method) => {
    if (method === "GET" && pathname === "/api/v1/auth/me") return { body: sessionUser };
    if (method === "GET" && pathname === "/api/v1/organizations") return { body: organizations };
    if (method === "GET" && pathname.endsWith("/members")) return { body: [] };
    if (method === "GET" && pathname === "/api/v1/jobs") return { body: { items: [], total: 0 } };
    if (method === "POST" && pathname === "/api/v1/jobs") {
      return { status: 201, body: { id: "job-1", title: "Vacante E2E", status: "draft", owner_id: "user-e2e" } };
    }
    return null;
  });

  page.on("request", (req) => {
    if (req.method() === "POST" && req.url().includes("/api/v1/jobs")) {
      try { capturedOwnerId = JSON.parse(req.postData() ?? "{}").owner_id ?? null; } catch {}
    }
  });

  await page.goto("/jobs");
  await expect(page.locator('input[name="owner_id"]')).toHaveValue("user-e2e", { timeout: 5000 });
  await page.locator('input[name="title"]').fill("Vacante E2E");
  await page.getByRole("button", { name: "Crear vacante" }).click();

  expect(capturedOwnerId).toBe("user-e2e");
});
