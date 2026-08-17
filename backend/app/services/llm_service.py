import requests

from app.core.config import settings


class LLMService:
    def __init__(self):
        self.api_key = settings.openai_api_key
        self.model = settings.llm_model
        self.temperature = settings.llm_temperature

    def generate_world_content(self, context: str, user_prompt: str) -> str:
        if not self.api_key:
            return (
                "AI generation is not configured yet. Add OPENAI_API_KEY to .env, "
                "then retry this request.\n\n"
                f"Prompt received: {user_prompt}"
            )

        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You help game designers expand fictional worlds. "
                        "Use the provided world context, preserve consistency, "
                        "and return concise lore that can be reviewed before saving."
                    ),
                },
                {
                    "role": "user",
                    "content": f"World context:\n{context}\n\nRequest:\n{user_prompt}",
                },
            ],
            "temperature": self.temperature,
        }
        response = requests.post(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=60,
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]
