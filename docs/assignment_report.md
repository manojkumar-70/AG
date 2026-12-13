# Assignment-3: n8n Intelligent Workflow Automation

**Subject:** Agentic AI (`TYL-Agentic AI`)  
**Department:** Information Science & Engineering — CMR Institute of Technology, Bangalore  
**Selected Use Case:** Support Ticket Routing  
**Repository:** https://github.com/manojkumar-70/AG

---

## 1. Problem Statement
Educational and administrative processes contain repetitive tasks such as summarizing messages, answering common student questions, and routing support requests. Performing these steps manually consumes time, while completely automatic AI responses may be unsafe when the model is uncertain, the input is malformed, or the topic is sensitive.

This project implements an **n8n workflow automation** for **Support Ticket Routing** that accepts tickets through a Webhook, calls a **local Ollama model (`llama3.2:3b`)** for structured classification and response drafting, validates the output and applies **deterministic escalation rules** in a Code node, routes via an **IF node**, and returns a structured JSON response via **Respond to Webhook**.

---

## 2. Workflow Architecture

```mermaid
flowchart TD
    A["Webhook (POST /webhook/support-ticket)"] --> B["Code: Validate Input & Build Prompt"]
    B --> C["HTTP Request: Call Local Ollama (/api/chat)"]
    C --> D["Code: Parse, Validate & Apply Rules"]
    D --> E{"IF Escalate? (should_escalate === true)"}
    E -- "true" --> F["Code: Build Escalation Response"]
    E -- "false" --> G["Code: Build Auto Response"]
    F --> H["Respond Escalation (JSON)"]
    G --> I["Respond Auto (JSON)"]
```

---

## 3. Node-by-Node Implementation (`workflows/support_ticket_routing.json`)

| # | Node Name | n8n Type | Purpose |
|---|---|---|---|
| 1 | **Webhook** | `n8n-nodes-base.webhook` | Accepts `POST /webhook/support-ticket` with `responseMode: "responseNode"`. |
| 2 | **Validate Input & Build Prompt** | `n8n-nodes-base.code` | Normalizes `ticket_id`, `requester_name`, `requester_role`, `channel`, `subject`, and `message`; flags `malformed_input` if `subject` or `message` is missing/too short; builds the Ollama `/api/chat` payload with a strict JSON Schema `format`. |
| 3 | **Call Local Ollama** | `n8n-nodes-base.httpRequest` | Calls `http://127.0.0.1:11434/api/chat` (`llama3.2:3b`, `temperature: 0.1`, `stream: false`) with `onError: "continueRegularOutput"` so connection/timeout errors are handled gracefully. |
| 4 | **Parse, Validate & Apply Rules** | `n8n-nodes-base.code` | Parses Ollama's JSON response, validates `category`, `priority`, `confidence` (`0.0–1.0`), `summary`, `suggested_reply`, `sensitive`, and `requests_human`, maps `category` to `assigned_team`, and computes `escalation_reasons`. |
| 5 | **IF Escalate?** | `n8n-nodes-base.if` | Branches on `$json.should_escalate === true`. |
| 6 | **Build Escalation Response** / **Build Auto Response** | `n8n-nodes-base.code` | Formats the final JSON payload (`status: "escalated"` vs `status: "auto_resolved"`). |
| 7 | **Respond Escalation** / **Respond Auto** | `n8n-nodes-base.respondToWebhook` | Returns HTTP `200` with the structured JSON response. |

---

## 4. Deterministic Escalation Rules
A ticket is escalated (`should_escalate = true`) whenever **any** of the following conditions hold:
1. **`malformed_input`**: `subject` or `message` is missing, empty, or `< 5` characters.
2. **`invalid_model_output`**: Ollama is unreachable, returns non-JSON, or fails schema validation.
3. **`low_confidence`**: `confidence < 0.75`.
4. **`sensitive_topic`**: `sensitive === true`, `category` is `harassment_safety` or `account_security`, or safety/breach keywords match (`harass`, `bully`, `threat`, `self-harm`, `suicide`, `assault`, `fraud`, `unauthorized`, `breach`, `hacked`, `legal`, `discrimination`).
5. **`human_requested`**: `requests_human === true` or user asks for a human/agent/counselor/advisor/supervisor/escalate.
6. **`critical_priority`**: `priority === "critical"`.

---

## 5. Verification & Test Results (`tests/run_tests.mjs`)
All 6 anonymized test cases in `tests/sample_tickets.json` were executed against the live n8n production webhook (`http://127.0.0.1:5678/webhook/support-ticket`) with local Ollama (`llama3.2:3b`):

| Test Case | Category | Priority | Confidence | Assigned Team | Outcome (`status`) | Escalation Reasons | Latency |
|---|---|---|---|---|---|---|---|
| Normal - IT LMS Password Reset (`TKT-1001`) | `it_support` | `low` | `0.8` | `IT Helpdesk` | `auto_resolved` | — | `7873ms` |
| Normal - Hostel Maintenance Request (`TKT-1002`) | `hostel_facilities` | `low` | `0.8` | `Hostel & Facilities` | `auto_resolved` | — | `1543ms` |
| Uncertain - Vague Ambiguous Message (`TKT-1003`) | `it_support` | `low` | `0.65` | `IT Helpdesk` | `escalated` | `low_confidence` | `1361ms` |
| Malformed - Missing Subject and Empty Message (`TKT-1004`) | `it_support` | `low` | `0` | `IT Helpdesk` | `escalated` | `malformed_input`, `low_confidence` | `1318ms` |
| Escalation - Sensitive Security Breach (`TKT-1005`) | `account_security` | `high` | `0.8` | `InfoSec & Identity Team` | `escalated` | `sensitive_topic` | `1282ms` |
| Escalation - Explicit Human Request (`TKT-1006`) | `it_support` | `low` | `0.65` | `IT Helpdesk` | `escalated` | `low_confidence`, `human_requested` | `1636ms` |

**Result:** `6 passed, 0 failed out of 6 total.`

### n8n Executions & Canvas Screenshot
![n8n Workflow Executions](./screenshots/n8n_executions.png)

---

## 6. How to Reproduce
```powershell
ollama pull llama3.2:3b
n8n import:workflow --input=workflows/support_ticket_routing.json
n8n publish:workflow --id=<WORKFLOW_ID>
n8n start
node tests/run_tests.mjs
```
