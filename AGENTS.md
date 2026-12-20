<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Backend is the user's own Supabase project, not Lovable Cloud: never call supabase--enable or import `@/integrations/supabase/*`. Why: the user chose to bring their own project.
- Supabase connection details live in the CHAT_SUPABASE_URL and CHAT_SUPABASE_PUBLISHABLE_KEY secrets (the SUPABASE_ prefix is reserved); the browser gets them from `getPublicConfig` via the root loader and `useAuth()`. Why: no values are committed and one place owns the client.
- The app reads and writes the user's existing Supabase tables; table and column names are mapped in the app, and no schema script is shipped. Why: the user owns the schema and does not want new tables.
- Sending a chat message goes through the `sendChatMessage` server function, which verifies the user's token, saves both messages under row-level security and calls N8N_WEBHOOK_URL. Why: the webhook URL stays server-side and every message is saved even if the tab closes.
