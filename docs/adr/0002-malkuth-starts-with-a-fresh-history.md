# Malkuth starts with a fresh history

This repository's history starts on the day it was cut. Every file came in as one commit holding its final state, named `cut <path>`: `LICENSE` first, then `README.md`, then the rest in path order. The last of them is tagged `cut`, and the tests pass from there on. The work before the cut is kept frozen in a private archive, because its history holds third-party game assets that can't be published. A filtered mirror of that history was turned down: rewriting the old history could miss something, and published history can't be taken back.

## Consequences

- `git log` and `git blame` go back only as far as the cut. The specs in `docs/specs/` still name the ticket behind each decision, and those tickets are kept in the archive, outside this repository.
