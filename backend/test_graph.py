import os
os.environ["GROQ_API_KEY"] = "dummy"

from agent.graph import chat_graph

initial_state = {
    "thread_id": "thread_test",
    "user_message": "hello",
    "web_search_enabled": False,
    "history": []
}

try:
    result = chat_graph.invoke(initial_state)
    print(result)
except Exception as e:
    import traceback
    traceback.print_exc()
