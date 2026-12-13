# Support Ticket Routing — n8n Intelligent Workflow Automation

## Overview
This project implements an **n8n workflow automation** for **Support Ticket Routing** in an educational/administrative helpdesk setting. It accepts support tickets via a Webhook, classifies and summarizes them using a **local Ollama LLM**, validates and applies **deterministic routing and escalation rules** in a Code node, routes via an **IF node**, and returns a structured JSON response via **Respond to Webhook**.

## Workflow Architecture

```text
[Webhook: POST /webhook/support-ticket]
        │
        ▼
[Code: Validate Input & Build Prompt]
        │
        ▼
[HTTP Request: POST http://localhost:11434/api/chat (Ollama)]
        │
        ▼
[Code: Parse, Validate & Apply Deterministic Rules]
        │
        ▼
[IF: should_escalate === true ?]
   ├── true  ──► [Code: Build Human Escalation Response] ──► [Respond to Webhook]
   └── false ──► [Code: Build Auto-Response]             ──► [Respond to Webhook]
```

## Input Schema (`POST /webhook/support-ticket`)
```json
{
  "ticket_id": "TKT-1001",
  "requester_name": "Aarav Sharma",
  "requester_role": "student",
  "channel": "portal",
  "subject": "Cannot access LMS course page",
  "message": "When I open CS301 on the LMS portal, it shows a 403 Forbidden error."
}
```

## Ollama Structured Output Schema
The local Ollama model is prompted to return strict JSON with:
- `category`: `"it_support" | "academic_admin" | "hostel_facilities" | "fees_finance" | "harassment_safety" | "account_security" | "other"`
- `priority`: `"low" | "medium" | "high" | "critical"`
- `confidence`: number in `[0.0, 1.0]`
- `summary`: 1–2 sentence summary of the request
- `suggested_reply`: concise, helpful response when safe to auto-reply
- `sensitive`: boolean
- `requests_human`: boolean

## Deterministic Escalation Rules
A ticket is **escalated to a human** (`should_escalate = true`) if **any** of the following hold:
1. `malformed_input`: Required fields (`subject` or `message`) are missing, empty, or non-string.
2. `invalid_model_output`: Ollama response is unreachable, not valid JSON, or fails schema validation.
3. `low_confidence`: `confidence < 0.75`.
4. `sensitive_topic`: `sensitive === true`, `category` is `harassment_safety` or `account_security`, or deterministic safety keywords match (e.g., harassment, self-harm, fraud, legal, breach).
5. `human_requested`: `requests_human === true` or user explicitly asks for a human/supervisor/counselor.
6. `critical_priority`: `priority === "critical"`.
