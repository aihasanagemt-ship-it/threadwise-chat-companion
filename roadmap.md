# Roadmap

- [x] Chat screen, past conversations, email sign-in pages
- [x] Save every message and call the n8n webhook from the server
- [x] Supabase URL and publishable key saved
- [x] N8N_WEBHOOK_URL saved securely; app already sends directly to this webhook
- [x] Diagnose webhook HTTP 500: response says "No authentication data defined on node!"; show actionable app errors without exposing secrets
- [ ] Waiting on the user: configure the missing authentication credentials on the n8n workflow node, then retest for an AI reply
- [x] Match all chat reads and writes to ai_conversations and ai_messages; leave ai_memories untouched
- [ ] Waiting on the user: correct CHAT_SUPABASE_URL and matching publishable key for rekcuqqoiiplgiwldrxj
- [ ] Waiting on the user: run RLS diagnostic SQL, then policy-only repair if needed
- [ ] After both: sign up, send a message and confirm the reply and history end to end
