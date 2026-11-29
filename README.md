# system-tests

Part of a technology test project.

End-to-end (Playwright) and performance (k6) tests that run against either implementation.

See the [project overview](https://github.com/cnewbywa/.github) and the [plans](https://github.com/cnewbywa/platform-plans/blob/main/docs/plans/README.md).

## Run

Needs Docker and clones of [`.github`](https://github.com/cnewbywa/.github) and
[`deploy`](https://github.com/cnewbywa/deploy) next to this one.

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

On a fresh Ubuntu, the browsers also need system libraries: `sudo pnpm exec playwright install-deps`.

## Licence

[Apache License 2.0](LICENSE)
