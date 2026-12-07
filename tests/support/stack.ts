// Where the running stack is, and what the tests may do to it. The same for both implementations.
import { readFileSync } from "node:fs";
import { type APIRequestContext, expect } from "@playwright/test";

const implementation = process.env.IMPL ?? "micronaut";
export const appUrl = process.env.BASE_URL ?? "https://app.localtest.me";
const keycloakUrl = process.env.KEYCLOAK_URL ?? "https://auth.localtest.me";
const mailpitUrl = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";

/** The local stack generates its secrets into the deploy clone next to this repository. */
function adminPassword(): string {
  const file = new URL(`../../../deploy/${implementation}/.env`, import.meta.url);
  const password =
    process.env.KEYCLOAK_ADMIN_PASSWORD ??
    /^KEYCLOAK_ADMIN_PASSWORD=(.*)$/m.exec(readFileSync(file, "utf8"))?.[1];
  if (!password) {
    throw new Error("KEYCLOAK_ADMIN_PASSWORD is not set and not in the stack's .env");
  }
  return password;
}

/** Removes the Keycloak user a test registered. There is no way to remove the profile yet. */
export async function deleteUser(request: APIRequestContext, username: string): Promise<void> {
  const grant = await request.post(`${keycloakUrl}/realms/master/protocol/openid-connect/token`, {
    form: { client_id: "admin-cli", grant_type: "password", username: "admin", password: adminPassword() },
  });
  await expect(grant).toBeOK();
  const headers = { Authorization: `Bearer ${(await grant.json()).access_token}` };
  const users = `${keycloakUrl}/admin/realms/platform/users`;
  const found = await request.get(users, { headers, params: { username, exact: true } });
  await expect(found).toBeOK();
  for (const user of (await found.json()) as { id: string }[]) {
    await expect(await request.delete(`${users}/${user.id}`, { headers })).toBeOK();
  }
}

/** The link in the newest mail to this address, read from Mailpit as the person would. */
export async function emailedLink(request: APIRequestContext, address: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const search = await request.get(`${mailpitUrl}/api/v1/search`, {
          params: { query: `to:"${address}"` },
        });
        const id = ((await search.json()) as { messages: { ID: string }[] }).messages[0]?.ID;
        if (id) {
          const mail = await request.get(`${mailpitUrl}/api/v1/message/${id}`);
          const text = ((await mail.json()) as { Text: string }).Text;
          link = text.split(/\s+/).find((word) => word.startsWith(`${keycloakUrl}/`));
        }
        return link;
      },
      { message: `a link mailed to ${address}`, timeout: 30_000 },
    )
    .toBeDefined();
  return link as string;
}
