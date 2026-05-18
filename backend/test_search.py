import os
from dotenv import load_dotenv

load_dotenv()
from agent.nodes import should_use_web_search
from agent.tools import get_web_search_results

msg = "who won IPL 2025"
decision = should_use_web_search(msg)
print(f"Decision: {decision}")

if decision:
    results = get_web_search_results(msg)
    print(f"Results: {results}")
