from langgraph.graph import StateGraph, START, END
from .nodes import GraphState, chat_llm_node

def create_chat_graph():
    builder = StateGraph(GraphState)
    builder.add_node("chat_llm", chat_llm_node)
    builder.add_edge(START, "chat_llm")
    builder.add_edge("chat_llm", END)
    
    return builder.compile()

chat_graph = create_chat_graph()
