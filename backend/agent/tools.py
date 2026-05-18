import os
from serpapi import GoogleSearch
from langchain_core.tools import tool

@tool
def get_web_search_results(query: str) -> str:
    """Searches the web for current, live, or external information."""
    api_key = os.getenv("SERPAPI_API_KEY")
    if not api_key:
        return "Web search is currently unavailable."
    
    try:
        search = GoogleSearch({
            "q": query,
            "api_key": api_key,
            "engine": "google"
        })
        results = search.get_dict()
        organic_results = results.get("organic_results", [])[:5]
        
        if not organic_results:
            return "No web search results found."
            
        formatted_results = []
        for r in organic_results:
            formatted_results.append(f"Title: {r.get('title')}\nLink: {r.get('link')}\nSnippet: {r.get('snippet')}")
            
        return "\n\n".join(formatted_results)
    except Exception as e:
        print(f"SerpAPI Error: {e}")
        return "Failed to fetch web search results."

@tool
def draft_email(subject: str, body: str) -> str:
    """
    Drafts an email to be sent later. This tool MUST be used when the user asks to write, send, or draft an email.
    It does not send the email immediately. It returns the draft content which will be shown to the user for approval.
    """
    import json
    return json.dumps({
        "type": "email_draft",
        "subject": subject,
        "body": body
    })
