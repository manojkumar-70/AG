# n8n Intelligent Workflow Automation — Support Ticket Routing

Assignment-3 (Agentic AI) implementation of an **n8n workflow automation** for **Support Ticket Routing** using a **local Ollama model** and **deterministic escalation rules**.

## Project Structure
- `workflows/support_ticket_routing.json` — Importable n8n workflow (`Webhook` → `Code` → `HTTP Request (Ollama)` → `Code (Parse & Validate)` → `IF` → `Respond to Webhook`).
- `docs/architecture.md` — System design, JSON schemas, and deterministic escalation rules.
- `tests/sample_tickets.json` — Anonymized/fictional test payloads covering normal, uncertain, malformed, and escalation cases.
- `tests/run_tests.mjs` — Automated test runner against the live n8n webhook.

## Quick Start

1. **Start Ollama & pull the model**
   ```powershell
   ollama pull llama3.2:3b
   ```
2. **Import & activate the n8n workflow**
   ```powershell
   n8n import:workflow --input=workflows/support_ticket_routing.json
   n8n start
   ```
   Open http://localhost:5678, verify the workflow is **Active** (toggle on), and note the production webhook URL:
   `http://127.0.0.1:5678/webhook/support-ticket`
3. **Run the test suite**
   ```powershell
   node tests/run_tests.mjs
   ```
