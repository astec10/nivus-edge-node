import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from api.schemas import AIChatAttachment
from services import ai_knowledge


class AIKnowledgeTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        (self.root / "docs").mkdir()
        (self.root / "knowledge").mkdir()

    def tearDown(self):
        ai_knowledge._load_documents.cache_clear()
        self.temporary.cleanup()

    def test_local_retrieval_returns_bounded_repository_relative_citation(self):
        (self.root / "docs" / "AI_CHAT.md").write_text(
            "Intro\n\nO Qwen local usa llama.cpp e o endpoint privado do Compose.\n",
            encoding="utf-8",
        )
        with patch.object(ai_knowledge, "REPO_ROOT", self.root):
            ai_knowledge._load_documents.cache_clear()
            matches = ai_knowledge.search_local_sources("Qwen llama.cpp endpoint")
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["path"], "docs/AI_CHAT.md")
        hit = matches[0]
        lines = (self.root / hit["path"]).read_text(encoding="utf-8").splitlines()
        self.assertEqual(hit["excerpt"], "\n".join(lines[hit["start_line"] - 1:hit["end_line"]]).strip())
        self.assertIn("endpoint privado", hit["excerpt"])
        self.assertLessEqual(len(matches), ai_knowledge.MAX_SOURCE_COUNT)

    def test_attachment_is_retrieved_only_as_a_short_ephemeral_excerpt(self):
        text = "linha sem correspondência\n" * 40 + "A bateria interna do nó está em 72 por cento.\n" + "outra linha\n" * 40
        attachment = AIChatAttachment(filename="estado.txt", content=text)
        excerpt = ai_knowledge.search_attachment(attachment, "bateria interna nó")
        self.assertIsNotNone(excerpt)
        self.assertEqual(excerpt["filename"], "estado.txt")
        self.assertIn("72 por cento", excerpt["excerpt"])
        self.assertLessEqual(len(excerpt["excerpt"]), 1000)

    def test_retrieval_does_not_scan_arbitrary_paths(self):
        (self.root / "private.txt").write_text("secret sensor data", encoding="utf-8")
        with patch.object(ai_knowledge, "REPO_ROOT", self.root):
            ai_knowledge._load_documents.cache_clear()
            self.assertEqual(ai_knowledge.search_local_sources("secret sensor data"), [])


if __name__ == "__main__":
    unittest.main()
