#!/usr/bin/env bash
# Commits whatever translate-book.ts changed under training/drafts/books.
set -euo pipefail
git config user.name "dhamma-pipeline-bot"
git config user.email "dhamma-pipeline-bot@users.noreply.github.com"
git add training/drafts/books
git diff --cached --quiet && exit 0
git commit -m "chore(book): update Vietnamese translation drafts"
# npm install may rewrite package-lock.json; set that aside.
git pull --rebase --autostash
git push
