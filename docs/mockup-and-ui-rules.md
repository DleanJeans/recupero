# Mockup and UI working rules

Standing rules from the owner for every thread. Linked from CLAUDE.md.

## Mockup rounds
- During a mockup or redesign round, feedback means update the mockup. Build only after the requester says "go ahead" or "let's go".
- Native changes (e.g. the floating overlay) need a mockup and approval before coding, because they need an APK build.
- Draw phones at Galaxy S20 FE proportions (412x915 dp).
- Put each Play/Replay button right next to its live preview, not elsewhere.

## UI checks
- Labels and values must never wrap a character or unit onto a second line. Check at 412 dp with the longest label; prefer short labels.
- Behavior and group icons can be image URLs. Never render an icon in a `<Text>`; use the shared icon component. Check this in any new pill, chip or badge.
- Dialogs with keyboard input dock to the top only while the keyboard shows (AGENTS.md rule 9).
- In-app patch notes are 1-2 short lines (AGENTS.md rule 10).
- Use icons, not emojis, for controls, buttons, tabs and headings (Ionicons or MaterialCommunityIcons). An emoji the user picked for their own item is fine.
