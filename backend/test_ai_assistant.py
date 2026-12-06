import json
import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi import FastAPI

from api.routers.ai_assistant import router
from api.schemas import AIChatAttachment, AIChatMessage, AIChatRequest
from services import ai_assistant, ai_executor


def qwen_provider(**changes):
    provider = {
        "id": "a" * 32,
        "name": "llama.cpp local",
        "provider_type": "llama_cpp",
        "protocol": "openai-compatible",
        "endpoint_scope": "local",
        "base_url": ai_assistant.IANIVUS_ENDPOINT,
        "model_name": ai_assistant.IANIVUS_MODEL,
        "auth_method": "none",
        "enabled": True,
        "last_test_status": "success",
        "credential_ciphertext": None,
        "allowed_data_classes": ["personal", "public", "synthetic"],
        "allowed_data_classes_json": '["personal","public","synthetic"]',
    }
    provider.update(changes)
    return provider


class AIAssistantTests(unittest.TestCase):
    def request(self, **changes):
        values = {
            "request_id": uuid4(),
            "provider_id": "a" * 32,
            "message": "Como funciona o chat local do Qwen?",
            "data_class": "personal",
        }
        values.update(changes)
        return AIChatRequest(**values)

    def test_provider_list_only_exposes_enabled_tested_local_qwen_profile(self):
        profiles = [
            qwen_provider(),
            qwen_provider(id="b" * 32, enabled=False),
            qwen_provider(id="c" * 32, last_test_status="failed"),
            qwen_provider(id="d" * 32, provider_type="ollama"),
            qwen_provider(id="e" * 32, endpoint_scope="cloud"),
            qwen_provider(id="f" * 32, credential_configured=True),
            qwen_provider(id="0" * 32, input_cost_per_million_usd=1),
            qwen_provider(id="1" * 32, allowed_data_classes=[]),
        ]
        with patch.object(ai_assistant.ai_providers, "list_connections", return_value=profiles):
            result = ai_assistant.list_ready_providers("admin")
        self.assertEqual([item["id"] for item in result], ["a" * 32])
        self.assertEqual(result[0]["name"], "ianivus")
        self.assertEqual(result[0]["model"], ai_assistant.IANIVUS_MODEL)

    def test_unready_profile_fails_without_calling_executor(self):
        with patch.object(ai_assistant.ai_providers, "list_connections", return_value=[]), patch.object(
            ai_assistant.ai_executor, "execute"
        ) as execute:
            with self.assertRaises(ai_assistant.AssistantError) as caught:
                ai_assistant.chat(self.request(), "admin")
        self.assertEqual(caught.exception.code, "local_provider_unavailable")
        execute.assert_not_called()

    def test_local_qwen_request_uses_bounded_context_and_existing_executor(self):
        provider = qwen_provider()
        completion = {
            "request_id": "request-id",
            "model": ai_assistant.IANIVUS_MODEL,
            "output": "O Qwen atende pelo perfil local ianivus.",
            "duration_ms": 1200,
        }
        payload = self.request(
            history=[AIChatMessage(role="user", content="O que é ianivus?")],
            attachments=[AIChatAttachment(filename="nota.txt", content="O perfil ianivus usa Qwen local.")],
        )

        def fake_execute(*_args, prepare_prompt, **_kwargs):
            prompt = prepare_prompt()
            self.assertLessEqual(len(prompt.encode("utf-8")), ai_assistant.MAX_CHAT_PROMPT_BYTES)
            self.assertIn("nota.txt", prompt)
            self.assertIn("docs/AI_CHAT.md#L1-L2", prompt)
            return completion

        with patch.object(ai_assistant.ai_providers, "list_connections", return_value=[{
            **provider,
            "credential_configured": False,
        }]), patch.object(
            ai_assistant.ai_knowledge,
            "search_local_sources",
            return_value=[{"path": "docs/AI_CHAT.md", "start_line": 1, "end_line": 2, "excerpt": "Qwen local.", "score": 2}],
        ), patch.object(
            ai_assistant.ai_executor, "execute", side_effect=fake_execute,
        ) as execute:
            result = ai_assistant.chat(payload, "admin")
        request = execute.call_args.args[0]
        guard = execute.call_args.kwargs["provider_guard"]
        self.assertTrue(guard(provider))
        self.assertFalse(guard(qwen_provider(model_name="another-model")))
        self.assertEqual(request.provider_id, "a" * 32)
        self.assertEqual(request.data_class, "personal")
        self.assertEqual(request.max_output_tokens, ai_assistant.CHAT_OUTPUT_TOKENS)
        self.assertEqual(request.prompt, payload.message)
        self.assertEqual(result["assistant"], "ianivus")
        self.assertNotIn("prompt", result)
        self.assertEqual(result["attachments_used"], ["nota.txt"])

    def test_nonlocal_or_different_model_is_never_routed(self):
        invalid = qwen_provider(model_name="another-model")
        with patch.object(ai_assistant.ai_providers, "list_connections", return_value=[invalid]), patch.object(
            ai_assistant.ai_executor, "execute"
        ) as execute:
            with self.assertRaises(ai_assistant.AssistantError):
                ai_assistant.chat(self.request(), "admin")
        execute.assert_not_called()

    def test_schema_rejects_unsupported_attachment_and_oversized_utf8(self):
        with self.assertRaises(ValueError):
            AIChatAttachment(filename="secrets.json", content="no")
        with self.assertRaises(ValueError):
            AIChatAttachment(filename="large.txt", content="á" * 70000)


class AIAssistantRouteTests(unittest.IsolatedAsyncioTestCase):
    async def post(self, body, *, authenticated_role=None, password_change_required=False):
        app = FastAPI()
        app.include_router(router)
        headers = [(b"content-type", b"application/json")]
        if authenticated_role:
            headers.append((b"authorization", b"Bearer test-token"))
        path = "/api/ai/assistant/chat"
        scope = {
            "type": "http", "asgi": {"version": "3.0", "spec_version": "2.4"},
            "http_version": "1.1", "method": "POST", "scheme": "https",
            "path": path, "raw_path": path.encode(), "root_path": "",
            "query_string": b"", "headers": headers,
            "client": ("127.0.0.1", 1234), "server": ("localhost", 443),
        }
        events = []

        async def receive():
            return {"type": "http.request", "body": json.dumps(body).encode(), "more_body": False}

        async def send(event):
            events.append(event)

        with patch("api.dependencies._load_authenticated_user", return_value={
            "sub": "tester", "role": authenticated_role, "password_change_required": password_change_required,
        }):
            await app(scope, receive, send)
        response_body = b"".join(event["body"] for event in events if event["type"] == "http.response.body")
        return events[0]["status"], dict(events[0]["headers"]), response_body

    async def test_chat_rejects_missing_session_and_viewers(self):
        for role, expected in [(None, 401), ("viewer", 403)]:
            with self.subTest(role=role):
                status, _, _ = await self.post({}, authenticated_role=role)
                self.assertEqual(status, expected)

    async def test_chat_rejects_an_admin_with_temporary_password(self):
        status, _, _ = await self.post({}, authenticated_role="admin", password_change_required=True)
        self.assertEqual(status, 403)

    async def test_validation_error_does_not_repeat_private_input(self):
        body = {
            "request_id": str(uuid4()),
            "provider_id": "a" * 32,
            "message": "Pergunta",
            "data_class": "personal",
            "attachments": [{"filename": "example.txt", "content": "private-text" * 12000}],
        }
        status, headers, response_body = await self.post(body, authenticated_role="admin")
        self.assertEqual(status, 422)
        self.assertEqual(headers[b"cache-control"], b"no-store")
        self.assertNotIn(b"private-text", response_body)

    async def test_chat_returns_an_answer_without_allowing_caching(self):
        request_id = str(uuid4())
        body = {
            "request_id": request_id, "provider_id": "a" * 32,
            "message": "Mensagem de teste", "data_class": "synthetic",
        }
        with patch.object(ai_assistant.ai_providers, "list_connections", return_value=[qwen_provider()]), patch.object(
            ai_executor, "execute", return_value={
                "request_id": request_id, "output": "Resposta sintética do Qwen", "duration_ms": 50,
            },
        ):
            status, headers, response_body = await self.post(body, authenticated_role="admin")
        self.assertEqual(status, 200)
        self.assertEqual(headers[b"cache-control"], b"no-store")
        answer = json.loads(response_body)
        self.assertEqual(answer["model"], ai_assistant.IANIVUS_MODEL)
        self.assertEqual(answer["output"], "Resposta sintética do Qwen")
        self.assertNotIn("Mensagem de teste", response_body.decode())


if __name__ == "__main__":
    unittest.main()
