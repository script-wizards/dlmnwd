# Contributing

dlmnwd is a small tool for running Dolmenwood at the table. It's kept small on purpose. The help it needs most is bug reports and bug fixes.

## Before you open a pull request

- **Bug fixes:** go ahead. If your Player's Book, Monster Book or Campaign Book doesn't parse, open an issue first. Say which build you have (the date in the file name or on the credits page). Don't attach the PDF.
- **New features:** open an issue and wait for a yes before you write code. A feature pull request without an agreed issue gets closed without review. There's one maintainer, and this keeps the queue manageable.
- **Bigger ideas:** fork it. The code is MIT, and a fork that goes its own way is fine.

## Keep pull requests small

Aim for under 400 changed lines. Split bigger work into pull requests that each make sense alone. One commit per logical change, in [Conventional Commits](https://www.conventionalcommits.org/) form (`fix(spell): ...`).

## No book content, ever

This is the one hard rule. The tool reads the user's own PDFs; the repo ships none of the books. That means no names, tables, stat blocks, spell text or other book text anywhere: code, comments, tests or docs. A reworded or relabeled copy counts too. Test fixtures must be invented. `AGENTS.md` explains how the parsers are tested without real content.

A pull request with book content in it gets closed.

## AI-written code

You can use AI tools. Say so in the pull request, and make sure you've read every line you're submitting and run it against your own PDF. If you can't explain a change, don't send it.

## Checks

Run `bun run check` before you push. It formats, lints, runs the tests and builds the web app. CI runs the same thing, and a first-time contributor's run waits for approval.
