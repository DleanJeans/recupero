@AGENTS.md
@docs/linear-workflow.md
@docs/plane-workflow.md

## Model choice
Pick the model per thread by complexity. The coordinator must explain in its reply why it chose Sonnet or Opus for every thread it starts (one short sentence). Use the most capable model for a new design or redesign (big overhaul) and for complex bugs or features (hard-to-diagnose bugs, cross-cutting changes); use a faster, cheaper model for contained bugs and features. With Claude models: Opus for the first, Sonnet for the second. Opus also for research and planning of big features (e.g. an XP multiplier). Do not use Opus for small things like colour palettes, curves or minor tweaks. Don't name any person in repo docs; write "the requester" or "the owner".

## Git
The project is in its prototype phase, so pushing straight to main is the default. Use a branch or PR only when the requester asks for one.

## Design mockups
Publish HTML designs and mockups as an artifact (a published page the requester can open and annotate), not as a bare HTML file or attachment.

Mockup rounds and UI checks (build only after "go ahead", phone size, icons, label wrapping): see [docs/mockup-and-ui-rules.md](docs/mockup-and-ui-rules.md).
