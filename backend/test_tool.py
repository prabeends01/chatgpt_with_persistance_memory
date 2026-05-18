import os
from dotenv import load_dotenv

load_dotenv()
from agent.nodes import chat_llm_node

state = {
    "thread_id": "test",
    "user_message": "who won IPL 2025",
    "web_search_enabled": False,
    "history": []
}

res = chat_llm_node(state)
print("Assistant Response:", repr(res.get("assistant_response")))
print("Search Used:", res.get("web_search_enabled"))
