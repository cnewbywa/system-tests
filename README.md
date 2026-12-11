# system-tests

Part of a technology test project.

End-to-end (Playwright) and performance (k6) tests that run against either implementation.

See the [project overview](https://github.com/cnewbywa/.github) and the [plans](https://github.com/cnewbywa/platform-plans/blob/main/docs/plans/README.md).

## Run

Needs Docker and clones of [`.github`](https://github.com/cnewbywa/.github),
[`deploy`](https://github.com/cnewbywa/deploy) and [`identity`](https://github.com/cnewbywa/identity) next to this one.

```bash
task up
```

```bash
task install
```

```bash
task test
```

```bash
task perf
```

The stack takes a minute to become healthy after `task up`.
On a fresh Ubuntu, the browsers also need system libraries (`sudo pnpm exec playwright install-deps`),
or run them in Playwright's own image instead, which needs no browsers on your machine:

```bash
task test:container
```

It takes Playwright's arguments after `--`, and joins the running stack's Docker networks
(`pnpm install` still has to have run). CI runs the tests directly on its runner.

The tests use `https://app.localtest.me`, `https://auth.localtest.me:8443` and Mailpit at `http://127.0.0.1:8025`
(`BASE_URL`, `KEYCLOAK_URL`, `MAILPIT_URL`). To clean up they read the Keycloak admin password from
`../identity/.env`, or from `KEYCLOAK_ADMIN_PASSWORD`.

## What is covered

| Journey | File |
| --- | --- |
| Sign up, confirm the email address, turn on MFA, sign in with it, see the own profile | `tests/accounts.spec.ts` |

A run leaves the test account's profile in the stack's database: the application cannot delete accounts yet.

## Licence

[Apache License 2.0](LICENSE)
