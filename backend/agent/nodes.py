import os
import json
from typing import TypedDict, List, Dict, Any, Optional
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, AnyMessage, ToolMessage
from langchain_groq import ChatGroq
from .tools import get_web_search_results, draft_email

class GraphState(TypedDict):
    thread_id: str
    user_message: str
    web_search_enabled: bool
    history: List[Dict[str, Any]]
    web_results: Optional[str]
    assistant_response: Optional[str]
    email_draft: Optional[Dict[str, Any]]

def chat_llm_node(state: GraphState) -> GraphState:
    user_message = state["user_message"]
    history = state["history"]
    
    # Load system prompt from file
    prompt_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "prompts", "prompt.txt")
    with open(prompt_path, "r", encoding="utf-8") as f:
        system_prompt_text = f.read()
        
    system_message = SystemMessage(content=system_prompt_text)
    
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
    
    # Bind the tools to the LLM so it can natively decide when to search or draft email
    llm_with_tools = llm.bind_tools([get_web_search_results, draft_email])
    
    response = llm_with_tools.invoke(messages)
    
    search_used = False
    web_results_text = ""
    email_draft = None
    
    # If the LLM decided to call the tool
    if response.tool_calls:
        messages.append(response) # Append the AIMessage with tool calls
        
        for tool_call in response.tool_calls:
            if tool_call["name"] == "get_web_search_results":
                search_used = True
                tool_output = get_web_search_results.invoke(tool_call)
                content_str = tool_output.content if hasattr(tool_output, 'content') else str(tool_output)
                web_results_text += content_str + "\n"
                messages.append(ToolMessage(
                    content=content_str,
                    tool_call_id=tool_call["id"],
                    name=tool_call["name"]
                ))
            elif tool_call["name"] == "draft_email":
                tool_output = draft_email.invoke(tool_call)
                content_str = tool_output.content if hasattr(tool_output, 'content') else str(tool_output)
                draft_data = json.loads(content_str)
                email_draft = {
                    "subject": draft_data["subject"],
                    "body": draft_data["body"]
                }
                messages.append(ToolMessage(
                    content="Draft created successfully. Inform the user that the draft is ready for their approval.",
                    tool_call_id=tool_call["id"],
                    name=tool_call["name"]
                ))
                
        # Invoke again with the tool results so it can synthesize the final answer
        response = llm_with_tools.invoke(messages)
        
        if not response.content or response.content.strip() == "":
            response.content = "I searched the web but had trouble synthesizing the answer. Here is the raw information I found:\n\n" + web_results_text
    
    return {
        **state,
        "web_search_enabled": search_used,
        "assistant_response": response.content,
        "web_results": web_results_text,
        "email_draft": email_draft
    }
