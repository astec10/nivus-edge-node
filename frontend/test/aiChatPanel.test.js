import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const panel = readFileSync(new URL('../src/components/AIChatPanel.jsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/components/AIChatPanel.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
const navigation = readFileSync(new URL('../src/components/DashboardNavigation.jsx', import.meta.url), 'utf8');

test('chat is exposed only to authenticated administrators in the dashboard navigation', () => {
  assert.match(navigation, /\{isAdmin && \([\s\S]*?activeTab === 'assistant'[\s\S]*?Assistente IA/);
  assert.match(app, /activeTab === 'assistant' && token && isAdmin/);
});

test('chat calls only the local assistant API and supports stopping a request', () => {
  assert.match(panel, /const CHAT_API = '\/api\/ai\/assistant\/chat'/);
  assert.match(panel, /\/api\/ai\/executor\/requests/);
  assert.match(panel, /cancelResponse/);
  assert.match(panel, /ianivus · \{item\.model\}/);
  assert.doesNotMatch(panel, /openai|gemini|openrouter|ollama|localStorage|sessionStorage|dangerouslySetInnerHTML/i);
});

test('chat keeps conversation state in memory and bounds attachments and recent history', () => {
  assert.match(panel, /MAX_FILE_BYTES = 128 \* 1024/);
  assert.match(panel, /MAX_FILES = 3/);
  assert.match(panel, /history: previous/);
  assert.match(panel, /messages\.slice\(-6\)/);
  assert.match(panel, /MAX_VISIBLE_MESSAGES = 60/);
  assert.match(panel, /Histórico e anexos ficam apenas na memória desta aba/);
});

test('chat presents accessible transcript feedback and mobile layout', () => {
  assert.match(panel, /role="log" aria-label="Mensagens da conversa com ianivus"/);
  assert.match(panel, /role="alert"/);
  assert.match(panel, /role="status" aria-live="polite"/);
  assert.match(styles, /@media \(max-width: 640px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});
