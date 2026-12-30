# Soxa UI skill 0.1.0

Verify the SHA-256 from the distributor and inspect the archive. Extract into a fresh directory. Copy just the inner `soxa-ui` folder to `.agents/skills/soxa-ui` at the root of your application. Ensure `.agents/skills/soxa-ui/SKILL.md` exists directly at that path. Start a fresh Codex session in the app. No global installation, subscription or MCP setup is required.

Try “Use $soxa-ui to add a period Select with Week and Month. Preserve my theme, check keyboard selection and cite the installed version and sources.”

For local documentation, optionally install `@soxa-ui/mcp@0.0.5` separately and configure your client to run its installed `soxa-mcp` executable over stdio. This release covers selected exact versions up to UI 1.4.3. Check `list_versions` first.

To update, move the current skill outside all discovery directories, then copy in a verified replacement. Restore the saved directory for rollback. To uninstall, remove only that skill directory. Restart discovery after any change. Keep the application packages and optional documentation server independent.
