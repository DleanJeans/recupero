# Linear workflow (portable)

Project-independent. Copied from Lyricsionary with the placeholders filled in for Recupero:
`REC` (Linear team key) and `dleanjeans` (Linear workspace slug).
Project-specific values (CI jobs, timings, build flags, UI rules) belong in that repo's own docs.
Several people may work on a project. Times in Linear comments are GMT+7.

## Issues
- Issues live in Linear team `REC` (https://linear.app/dleanjeans/team/REC/all), not in GitHub issues.
- Every working thread owns its Linear issue. At the start, search Linear (`list_issues`, query by keywords) for an existing `REC` issue for the request. If none exists, create one yourself, then set it In Progress. Skip this for questions (read the code first; file an issue only if a change is needed) and for ops work such as docs or project setup.
- A new issue gets: a label (Bug, Feature or Improvement), a project where one fits (e.g. Web Port, Skill tree), links to related issues, and the requester's words as-is. Never write `#N` in descriptions (Linear and GitHub turn it into a wrong link).
- Once you have the REC number, rename your own thread to `REC-n: …` with `rename_thread` (if your tools lack it, tell the coordinator the number so it renames the thread). Use the key in every commit.
- Only touch your own issue. Other issues may only get a "related" link, never edits, comments or status changes. Exception: labels the requester asks for and AI reviews (see Status).
- Write issue keys as links: `[REC-n](https://linear.app/dleanjeans/issue/REC-n)`.
- Put screenshots and mockup images from the original prompt at the top of the issue description. For later prompts while the issue is In Review, post the requester's text (and images) as a comment. Post their words as-is (no explanation, no mention of what you did) in one comment, with their screenshots attached to it.
- Backlink the Claude thread on the issue, labeled with the requester's name (e.g. "<name>'s Claude thread"), so threads of different people can be told apart. Mention the requester as @name.
- If one thread takes on several issues, put every key in the thread title: "REC-28 REC-32: …".

## Screenshots and mockups
Tickets now live in Plane: attach screenshots as described in [plane-workflow.md](plane-workflow.md), not with `prepare_file_upload`.

- The requester's screenshots arrive in `/mnt/project-files/uploads/hearth/`, named by id with no extension. Copy each to `/tmp` with the right extension (e.g. `.png`), upload it with `prepare_file_upload`, and embed the returned markdown. Never upload straight from `/mnt/project-files`.
- Screenshots from the first prompt go at the top of the issue description. Screenshots from later prompts go in the comment that holds that prompt's text (see Issues).
- A mockup is a published HTML artifact (`publish_files`), never a PNG or a text description. Match the app's dark UI colours (src/utils/colors.ts; sunlight accent `#fbbf24`).
- Every time the mockup changes, republish the artifact. Upload it to the mockups repo only after the requester says "build it" or "go ahead", as described in [plane-workflow.md](plane-workflow.md#mockups). Don't upload the `.html` file to the ticket.
- Screenshots from your own testing go in a comment (see Push comment).

## Status
- In Progress when coding starts (the thread sets it). Keep it In Progress while the thread is working, has a push whose CI is not yet green, or needs the owner's input before it can finish (a question, a choice, a mockup approval), even after a push (owner, 30 Dec 2026). Set In Review only when the work is finished and only the owner's review is left (the thread sets it, together with the final push comment). Mark Done only when DJ resolves the thread (DJ, 2026-12-16); the coordinator sync does this for resolved threads.
- In Review means "fixed, ready for the requester to test". Threads and the sync must not fix, redo or reopen an In Review issue unless the requester comments otherwise; just verify if asked. Exception: an AI review that fails moves the issue to Todo (see below).
- In Review is the only review status. Two Plane labels say more about it, and an issue can carry both:
  - **Deep Review:** takes the requester more than 1-2 minutes to review. The requester says in the Claude app which issues get it, and Claude adds it in Plane.
  - **AI Reviewed:** Claude did a first review and it passed. The issue still waits on the requester's own review.
- AI review: only when the requester asks for one in the Claude app (when there is spare usage limit). Check the code, the tests and the web build.
  - Pass: add AI Reviewed, comment with what the requester should try on the phone, and leave the issue In Review.
  - Fail: move the issue to Todo, add the Not Fixed label and comment with what failed.
- Only the requester's own review leads to Done, never an AI review.

## Shipping
- New UI: show a mockup first (HTML artifact, see Screenshots and mockups) and wait for the requester's approval before coding.
- Once a change is built and tested, push it without waiting for an OK. Only the mockup approval for new UI is a gate.
- Run `git pull --rebase` before pushing (threads push in parallel).
- Commit message: `REC-n: Screen or UI element — description` (em dash, issue key first, no square brackets).
- Every fix or feature needs a test; run the test suite before pushing.
- After pushing, check CI until it finishes and fix failures until green. A run "cancelled" because a newer push superseded it is normal.

## Push comment
After each push, comment once on the Linear issue and edit that comment as runs finish. Use 12-hour time, no zone label, no issue title, and the commit message without the `REC-n: ` prefix, with the hash link after the message in parentheses:

```
message ([hash](commit url))
Pushed: 3:26 AM · [Claude thread](thread url)
- [Build name](run url) ⏳
```

- `thread url` is the link to the working Claude thread: `https://claude.ai/code/project/<project id>?thread=<thread id>` (the cmsg_… id of your own thread). Never link just the project, which does not open the thread. No separate session link: DJ found it opens the same thing as the thread link (DJ, 2026-12-16).
- The commit message in the comment has no square brackets, e.g. `Behavior form XP settings — decay by logged hours`.
- [REC-58](https://linear.app/dleanjeans/issue/REC-58) (DJ, 2026-12-16): next to the Claude thread link add `[Open in Claude Desktop](claude://claude.ai/code/project/<project id>?thread=<thread id>)`, i.e. the thread url with `https` replaced by `claude`, e.g. `Pushed: 3:26 AM · [Claude thread](thread url) · [Open in Claude Desktop](claude://claude.ai/code/project/chan_012NkY1RLtwCV1x2UmqHRuuX?thread=<thread id>)`.

- When a run ends, change its line to `- [Build name](run url) ✅ 3:29 AM`.
- Icons: ✅ passed, ❌ failed, ⏳ running, ⏭️ skipped. The icon is the only status; no separate "CI passed" comment.
- The run label is always a link (to the Workflows page if the run URL is unknown).
- No extra words or parentheses; only the lines above and the bullets above.
- When you report a result with screenshots from your own testing (e.g. Playwright shots of a web build), also post them as a comment on the issue. Upload with `prepare_file_upload`, copying the file off `/mnt/project-files` to `/tmp` first.

## Coordinator sync (DJ, 2026-12-14, updated 2026-12-15)
- Threads file and update their own issues (see above). The sync only keeps threads and issues in step; it never files issues.
- Whenever a new message from DJ arrives in the project and at least 5 minutes have passed since the last sync (not since DJ's previous message), the coordinator first runs the Linear sync for team REC via the thread "Run Linear sync for REC" (DJ, 2026-12-16).
- The sync thread only: starts a thread titled "REC-n: …" for each Todo issue that has none, reopens a resolved thread if its issue moved back to Todo, passes new comments not written by Claude on In Review issues, and the comment of a failed AI review, to the matching thread, and resolves open threads whose issue is Done.
- It never resolves a thread just because its work finished. Nothing runs while DJ is away.
- The sync also sets any In Review issue back to In Progress while its thread is still working (an AI review doesn't count as working) or is waiting on the owner's input (DJ, 2026-12-16).
- When DJ resolves a REC thread, the sync sets its Linear issue to Done (DJ, 2026-12-16). Check resolved "REC-n: …" threads whose issue is not Done, canceled or Backlog.
- Reports (DJ, 2026-12-16): concise, one bullet per issue, with this layout:
  - First line in bold: `**Linear sync, 16 Dec 12:06 PM**` (the requester's local time, 12-hour).
  - Then one bold line per group, in this order, skipping empty groups: `**Set to Done (thread resolved)**`, `**Thread resolved (issue Done)**` (or "asked coordinator to resolve" while it is still open), `**In Progress, thread working (correct)**`, `**In Review, thread finished (correct)**`, `**No thread**`, `**New**`.
  - Bullet: `- [REC-n](https://linear.app/dleanjeans/issue/REC-n): [Thread title without the "REC-n: " prefix](#cmsg_…) · [Open in Claude Desktop](claude://claude.ai/code/project/<project id>?thread=<cmsg id>)`.
  - The thread link text is the thread's name, never the word "thread", and it does not repeat the issue code (the issue key is already linked at the start of the bullet) (DJ, 2026-12-17).
  - "No thread" bullets link only the issue: `- [REC-n](https://linear.app/dleanjeans/issue/REC-n): short issue title`.
  - Close with one plain line: what the coordinator must start, reopen or resolve (or that nothing is needed), "No Todo issues" when true, and any request from the requester that has no issue yet.
