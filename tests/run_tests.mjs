import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://127.0.0.1:5678/webhook/support-ticket';
const casesPath = path.join(__dirname, 'sample_tickets.json');
const testCases = JSON.parse(fs.readFileSync(casesPath, 'utf8'));

let passed = 0;
let failed = 0;

console.log(`Running ${testCases.length} test cases against ${WEBHOOK_URL}\n`);

for (const tc of testCases) {
  const start = Date.now();
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tc.payload)
    });

    const elapsedMs = Date.now() - start;
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Non-JSON response (HTTP ${res.status}): ${text.slice(0, 200)}`);
    }

    const statusOk = data.status === tc.expected_status;
    const reasonOk = !tc.expected_reason ||
      (Array.isArray(data.escalation_reasons) && data.escalation_reasons.includes(tc.expected_reason));
    const hasRequiredFields = Boolean(data.ticket_id && data.assigned_team && typeof data.confidence === 'number');

    if (res.ok && statusOk && reasonOk && hasRequiredFields) {
      passed++;
      console.log(`[PASS] ${tc.name} (${elapsedMs}ms)`);
      console.log(`       status=${data.status}, team=${data.assigned_team}, category=${data.category}, priority=${data.priority}, confidence=${data.confidence}`);
      if (data.escalation_reasons?.length) {
        console.log(`       reasons=${data.escalation_reasons.join(', ')}`);
      }
    } else {
      failed++;
      console.log(`[FAIL] ${tc.name} (${elapsedMs}ms)`);
      console.log(`       expected status=${tc.expected_status}${tc.expected_reason ? `, reason=${tc.expected_reason}` : ''}`);
      console.log(`       actual:`, JSON.stringify(data));
    }
  } catch (err) {
    failed++;
    console.log(`[ERROR] ${tc.name}: ${err.message}`);
  }
  console.log('');
}

console.log(`Summary: ${passed} passed, ${failed} failed out of ${testCases.length} total.`);
process.exit(failed > 0 ? 1 : 0);
