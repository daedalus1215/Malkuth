# Malkuth

An isometric world that shows the coding agents running on this machine (Claude Code, omp, pi, Hermes and opencode) and what each one is doing.

## Working in this repo

- **Tests**: Run `npm test` (`node --test`). For visual golden checks on City, Japan and Warcraft Town, run `npm run golden` (`node tools/golden/golden.mjs`).
- **Live server (`127.0.0.1:4747`)**: Never run browser tests or state-mutating checks against the live server on port `4747`; always spin up a scratch server on an ephemeral port with a temporary state directory. Note that if the live server runs with `--watch`, editing `lib/` restarts it.
- **Parallel agents in the same tree**: Check `git status` and `git diff` before staging or committing; other agents may have uncommitted edits in the working tree. Stage only your own files.
- **Design choices as options**: Where two reasonable visual or behavioural variants exist, prefer building them as switchable settings in the menu rather than hard-coding one.

## Agent skills

### Issue tracker

Issues and wayfinder maps live in GitHub Issues (`daedalus1215/Malkuth`). See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context (`GLOSSARY.md` at the repo root and ADRs in `docs/adr/`). See `docs/agents/domain.md`.
