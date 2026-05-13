import os
from typing import TypedDict, List, Dict, Any, Optional
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, AnyMessage
from langchain_groq import ChatGroq
from .tools import get_web_search_results

SYSTEM_PROMPT = """You are a helpful and concise AI assistant.
Use the prior thread conversation for continuity.
If web search results are provided in the context, use them to answer the user's question and mention uncertainty if the results are limited or if you are unsure.
Do not invent citations.

Context (Web Search Results):
{web_results}"""

class GraphState(TypedDict):
    thread_id: str
    user_message: str
    web_search_enabled: bool
    history: List[Dict[str, Any]]
    web_results: Optional[str]
    assistant_response: Optional[str]

def chat_llm_node(state: GraphState) -> GraphState:
    user_message = state["user_message"]
    web_search_enabled = state["web_search_enabled"]
    history = state["history"]
    
    web_results_text = ""
    if web_search_enabled:
        web_results_text = get_web_search_results(user_message)
        
    system_message = SystemMessage(
        content=SYSTEM_PROMPT.replace("{web_results}", web_results_text or "No web search results used.")
    )
    
    lc_history: List[AnyMessage] = []
    for msg in history:
        if msg["role"] == "assistant":
            lc_history.append(AIMessage(content=msg["content"]))
        elif msg["role"] == "system":
            lc_history.append(SystemMessage(content=msg["content"]))
        else:
            lc_history.append(HumanMessage(content=msg["content"]))
            
    current_user_message = HumanMessage(content=user_message)
    
    messages = [system_message] + lc_history + [current_user_message]
    
    llm = ChatGroq(
        model="openai/gpt-oss-120b",
        temperature=0.3,
        max_tokens=2000,
        api_key=os.getenv("GROQ_API_KEY")
    )
    
    response = llm.invoke(messages)
    
    return {
        **state,
        "assistant_response": response.content,
        "web_results": web_results_text
    }
