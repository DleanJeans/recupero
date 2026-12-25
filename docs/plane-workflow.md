# Plane workflow

Tickets are filed in Plane (project `REC`), not Linear. The rest of [linear-workflow.md](linear-workflow.md) (ownership, statuses, push comments, commit format) applies to Plane tickets. This page replaces its screenshot upload and mockup upload steps.

## Screenshots on tickets
Cloud threads can't upload files to Plane, so images are hosted on the `ticket-screenshots` branch of this repo and embedded by link. Do this for the screenshots in every prompt: the first prompt's go at the top of the description, a later prompt's in the comment that holds its text.

1. Look at each image first. This repo is public and the images stay public for good. If one shows anything personal (health or sleep data, places, maps, names, messages, accounts, notifications), ask the requester before uploading it.
2. Add the files to the branch in a folder named after the ticket (`rec-n/`), from a separate worktree. Files from `/mnt/project-files/uploads/hearth/` have no extension, so add the right one.

   ```sh
   git fetch origin ticket-screenshots
   git worktree add /tmp/shots origin/ticket-screenshots --detach
   mkdir -p /tmp/shots/rec-n && cp <image> /tmp/shots/rec-n/request.png
   git -C /tmp/shots add rec-n && git -C /tmp/shots commit -m "REC-n: Ticket screenshots"
   git -C /tmp/shots push origin HEAD:ticket-screenshots   # rejected? pull --rebase and push again
   git -C /tmp/shots rev-parse HEAD                        # <commit>
   git worktree remove /tmp/shots
   ```

3. Embed each image in the ticket's `description_html` (or the comment holding that prompt's text), pinned to the commit:

   ```html
   <img src="https://raw.githubusercontent.com/DleanJeans/recupero/<commit>/rec-n/request.png">
   ```

Never delete, rebase or force-push `ticket-screenshots`: tickets link to its commits. Never merge it into main. It has no workflow files, so pushing it runs no CI.

## Mockups
HTML mockups live in the shared [mockups](https://github.com/DleanJeans/mockups) repo; its README has the page rules.

1. Save the mockup as `recupero/REC-n/index.html` (extra screens in the same folder).
2. The repo and its site are public: use made-up sample data only.
3. `git pull --rebase`, then commit and push straight to its `main`. Push again every time the mockup changes.
4. Put the page link, `https://dleanjeans.github.io/mockups/recupero/REC-n/`, and a screenshot of the mockup on the ticket.
