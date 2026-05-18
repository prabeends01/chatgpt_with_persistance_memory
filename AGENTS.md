# Cursor Enhancement Spec: Add Automatic Web Search Decision to Existing Chat App

Enhance the existing application instead of rebuilding or restructuring it from scratch.

## Objective
Update the current codebase so that web search is decided automatically inside the `chat_llm` node, rather than being triggered only by a manual web-search button. This enhancement must preserve the current project structure, existing UI, current thread handling, current SQLite persistence, current Groq LLM integration, and existing LangGraph workflow. Only extend the implementation where necessary.

Do not rewrite the project architecture unless a small targeted refactor is required to support this enhancement cleanly.

***

## Enhancement Scope
Apply this as an incremental enhancement to the existing app.

Keep the following existing behavior intact:
- Next.js frontend
- Existing chat layout and sidebar
- Existing thread creation and thread switching flow
- Existing SQLite persistence model
- Existing Groq-based LangChain LLM setup
- Existing LangGraph flow `start -> chat_llm -> end`

Change only the web-search decision behavior.

***

## Required Change
Current behavior likely works like this:
- User manually enables web search from the UI.
- Request includes a search flag such as `webSearchEnabled`.
- `chat_llm` checks the flag and decides whether to call SerpAPI.

New behavior must work like this:
- User sends a normal message without needing to enable search manually.
- `chat_llm` automatically decides whether the query needs web search.
- If fresh or external information is needed, `chat_llm` invokes SerpAPI.
- If not needed, `chat_llm` answers using thread memory and the LLM only.

This should be implemented as an enhancement over the existing code, not a full rewrite.

***

## Enhancement Rules
- Do not replace the whole project structure.
- Do not regenerate the full app from scratch.
- Do not remove working thread-memory behavior.
- Do not break existing APIs unless a small backward-compatible adjustment is needed.
- Prefer additive changes over destructive changes.
- Keep current naming conventions where possible.
- If a manual web-search toggle already exists, it may remain in the UI temporarily, but it should no longer be the only way search happens.
- Preferred behavior: remove the dependency on the manual flag in backend decision-making.

***

## Implementation Strategy
Make targeted updates in the existing codebase.

### 1. Update `chat_llm` Node Logic
Enhance the existing `chat_llm` node so it performs an internal decision step before tool usage.

New internal flow inside `chat_llm`:
1. Load thread memory from SQLite using current `threadId`.
2. Read current user message.
3. Decide whether the message needs live/fresh/external information.
4. If yes, call SerpAPI tool.
5. Merge web results into prompt context.
6. Invoke Groq LLM.
7. Return assistant response.

Important:
- Keep all main chat logic inside `chat_llm`.
- Keep using the existing Groq model helper.
- Keep existing thread isolation behavior exactly as is.

***

## Search Decision Layer
Add an automatic search-decision step inside `chat_llm`.

### Preferred approach
Use one of these approaches:

#### Option A: Deterministic heuristic layer
Create a lightweight helper function such as:
- `shouldUseWebSearch(userMessage: string, history?: Message[]) => boolean`

Use rules like:
- Search if query asks for latest, current, today, recent, news, pricing, release, update, weather, stock, live, score, trend.
- Search if the question requires fresh external facts.
- Do not search for coding help, explanations of stable concepts, rewriting, summarization, or thread-local follow-ups.

#### Option B: Small classifier prompt inside `chat_llm`
Before main answer generation, use a short prompt that classifies whether search is needed.

Example classifier intent:
- Return `true` if the query requires fresh/current/external information.
- Return `false` otherwise.

Best implementation choice:
- Start with deterministic rules.
- Optionally combine with a small classifier prompt for edge cases.

***

## Suggested Minimal Code Changes
Update only the parts below if they already exist.

### Backend
Enhance these existing areas:
- existing `chat_llm` node file
- existing SerpAPI tool wrapper
- existing chat service if one exists
- existing `/api/chat` route only if needed

### Frontend
Make minimal UI adjustments only if useful:
- If manual web-search toggle exists, keep it optional or de-emphasized.
- Add a small status hint such as:
  - `Searches web automatically when needed`
  - `Auto search enabled`
- Do not redesign the UI.

***

## Backward Compatibility
The enhancement should preserve compatibility with the current implementation.

If the request payload still contains a field like:
```json
{
  "threadId": "thread_xxx",
  "message": "latest LangChain updates",
  "webSearchEnabled": true
}
```
then backend behavior should be:
- continue accepting the field if it already exists,
- but do not depend on it as the sole condition for search,
- allow `chat_llm` to override and decide automatically.

If practical, support this transition logic:
- `manual true` can force search,
- `manual false` does not block auto-search if query clearly needs it,
- long-term behavior should rely on automatic decision.

***

## Data Model Guidance
Do not force a DB migration unless truly needed.

If messages currently store `webSearchEnabled`, you may:
- keep the column as-is for backward compatibility,
- stop depending on it for decision-making,
- optionally add a new metadata field later such as `searchUsed` or `searchDecisionReason` only if the project already supports metadata cleanly.

Preferred for now:
- no destructive schema changes,
- no mandatory migration just for this enhancement.

***

## LangGraph Requirement
Do not change the graph shape.

Keep:
```text
start -> chat_llm -> end
```

Only enhance the behavior inside `chat_llm`.

Do not split the graph into many new nodes unless absolutely necessary.

***

## Groq Requirement
Keep current Groq integration unchanged.

Use the existing Groq LLM helper, equivalent to:

```python
def get_groq_llm():
    return ChatOpenAI(
        model="openai/gpt-oss-20b",
        base_url="https://api.groq.com/openai/v1",
        api_key=os.getenv("GROQ_API_KEY"),
        temperature=0.3,
        max_tokens=2000,
    )
```

In the existing Node.js codebase, continue using the current Groq-compatible LangChain `ChatOpenAI` wrapper and do not switch providers.

***

## SerpAPI Requirement
Reuse the current SerpAPI integration if it already exists.

If it does not exist yet, add it in the smallest clean way possible.

Tool behavior:
- Input: raw user query
- Output: concise normalized text summary of top relevant search results
- Include title, snippet, and link where useful
- Handle timeout gracefully
- If search fails, continue with non-search answer when possible

***

## Recommended Decision Heuristics
Use web search when the user asks about:
- latest news
- current events
- recent updates
- live or changing prices
- stock or crypto prices
- weather
- sports scores
- recent API changes
- release notes
- recently changed product details
- location-based current information

Do not use web search when the user asks about:
- code generation
- bug fixing from provided code
- summarization of pasted content
- rewriting
- grammar correction
- stable concept explanations like RAG, ANN, embeddings, SQL joins
- prior-thread follow-up questions answerable from memory

***

## Example Enhancement Pseudocode
Use this pattern inside the existing `chat_llm` logic:

```ts
const history = await loadThreadMessages(threadId);
const searchDecision = shouldUseWebSearch(userMessage, history);

let webContext = "";
if (searchDecision) {
  webContext = await runSerpSearch(userMessage);
}

const finalPrompt = buildPrompt({
  history,
  userMessage,
  webContext,
});

const llm = getGroqLlm();
const response = await llm.invoke(finalPrompt);
return {
  assistantResponse: response.content,
  searchUsed: searchDecision,
};
```

This is an enhancement pattern only. Adapt it to the existing code style and file names.

***

## UI Enhancement Guidance
Keep UI changes minimal.

### If the current UI has a web search button
Do one of the following:
- keep it visible but make it optional,
- repurpose it as a visual hint only,
- or remove its functional dependency while keeping layout stable.

### Better UX direction
Show a subtle non-intrusive label near the input such as:
- `Web search runs automatically when needed`
- `Searches current info automatically`

Optional runtime indicators:
- `Searching web...`
- `Used web results`
- `Answered from chat context`

Do not redesign the full frontend.

***

## API Adjustment Guidance
Keep the existing `/api/chat` contract as stable as possible.

Preferred request shape moving forward:
```json
{
  "threadId": "thread_xxx",
  "message": "What are the latest Groq model updates?"
}
```

But if current frontend already sends additional fields, keep the endpoint backward compatible.

Preferred response enhancement:
```json
{
  "assistantMessage": {
    "role": "assistant",
    "content": "..."
  },
  "searchUsed": true
}
```

This helps the frontend show small status hints if desired.

***

## Testing Requirements
Enhance the existing code and verify these cases:

### Case 1: Stable concept question
Input:
- `What is RAG?`

Expected:
- no web search
- answer from model/thread context

### Case 2: Fresh information question
Input:
- `What are the latest updates in LangChain?`

Expected:
- web search is automatically used
- answer includes fresh context from search results

### Case 3: Thread follow-up
Input sequence:
1. `Explain ANN in RAG`
2. `Can you simplify that?`

Expected:
- second turn should rely on thread memory
- no unnecessary web search

### Case 4: Backward compatibility
Input payload still contains `webSearchEnabled: false`

Expected:
- backend still works
- auto-decision can still trigger search if query clearly needs it

***

## Acceptance Criteria
This enhancement is complete only if:
- existing project structure remains largely intact,
- existing app continues to work,
- `chat_llm` automatically decides whether to use web search,
- SerpAPI is invoked only when needed,
- thread-based memory isolation still works,
- Groq integration remains unchanged,
- current UI does not require major redesign,
- existing code is enhanced rather than rewritten.

***

## Final Instruction for Cursor
Modify the existing codebase in-place.

Do not generate a brand-new project.
Do not replace working modules unnecessarily.
Do a targeted enhancement that upgrades web-search triggering from manual control to automatic decision-making inside the existing `chat_llm` node.

# Cursor Enhancement Spec: Add Email Drafting, Approval, Regenerate, and Gmail SMTP Sending to Existing Chat App

Enhance the existing application in-place. Do not rebuild the project from scratch.

## Objective
Add a new tool-assisted workflow to the existing chat application so that when the user asks to send an email, the `chat_llm` node should:
1. detect that the user wants to send an email,
2. generate a draft email content,
3. show that drafted content in the chat UI,
4. display action buttons:
   - `Approve`
   - `Reject`
   - `Reject & Regenerate`
5. if the user clicks `Approve`, prompt for the recipient email ID,
6. once the user enters the email ID and clicks `Send`, invoke an email-sending tool,
7. send the email using Gmail SMTP with credentials from `.env`.

This must be implemented as an enhancement over the current app, preserving:
- existing Next.js frontend,
- existing thread-based chat behavior,
- existing SQLite persistence,
- existing Groq LLM integration,
- existing LangGraph workflow,
- existing automatic web-search behavior.

Do not redesign the app architecture unless a very small targeted refactor is necessary.

---

## Enhancement Scope
Extend the current app with email drafting and approval workflow.

Keep all existing behavior intact:
- chat threads,
- sidebar/history,
- SQLite memory per thread,
- Groq LLM usage,
- SerpAPI web-search behavior,
- LangGraph structure.

Add only the new email drafting and sending capability.

---

## High-Level Behavior

### Desired user flow
When the user types something like:
- `I want to send an email to a client`
- `Write an email to my manager about leave`
- `Draft an email for project update`
- `Send an email saying we need to reschedule the meeting`

the system should:

1. detect that this is an email-intent request,
2. generate a polished email draft inside the `chat_llm` node,
3. return the email draft in a structured assistant response,
4. show action buttons below that draft:
   - `Approve`
   - `Reject`
   - `Reject & Regenerate`

### Button behavior
#### Approve
- When user clicks `Approve`, open a small email input UI.
- Ask for recipient email ID.
- When the user enters the email address and clicks `Send`, call the email tool.
- Send the approved draft to that email address through Gmail SMTP.

#### Reject
- Mark the draft as rejected.
- Do not send the email.
- Let the user continue the conversation or request a new draft.

#### Reject & Regenerate
- Ask the `chat_llm` node to generate a fresh version of the draft.
- Regeneration should consider the previous draft and the user's latest request if available.
- Show the new draft and the same action buttons again.

---

## Important Constraint
Do not send any email immediately after drafting.

Human approval is mandatory before sending. Human approval gates for tool actions are a standard safety pattern in agent workflows, especially for external side effects like sending messages. [web:55][web:60]

---

## Existing Architecture Preservation
This is an enhancement to the current codebase.

Do not replace:
- current folder structure,
- current `chat_llm` node,
- current thread/message persistence logic,
- current API routes unless small additive updates are needed,
- current chat UI layout.

Only extend what is necessary.

---

## Functional Requirements

### 1. Email Intent Detection
Enhance the `chat_llm` node so it can detect when a user wants to draft/send an email.

Typical email-intent phrases:
- send an email
- write an email
- draft an email
- compose an email
- mail this person
- send a mail
- create a response email

When email intent is detected:
- do not send immediately,
- generate a draft first,
- return structured response metadata indicating that the message is an email draft requiring approval.

### 2. Email Draft Generation
Inside `chat_llm`, generate:
- optional subject,
- email body,
- tone appropriate to the request,
- concise but polished structure.

The assistant should be able to generate:
- professional emails,
- follow-up emails,
- apology emails,
- meeting emails,
- leave request emails,
- project update emails,
- custom content based on user request.

### 3. Approval Workflow
Each generated email draft must have a status.

Recommended statuses:
- `draft_pending_approval`
- `approved`
- `rejected`
- `sent`
- `regenerated`

The UI should render draft actions only for messages that are pending approval.

### 4. Recipient Email Collection
Do not ask for recipient email in the same first step unless already clearly provided by the user.

Preferred flow:
- first draft the email,
- then on approve, ask for recipient email ID,
- then send.

If the user already includes the email address, still require approval before sending.

### 5. Email Sending Tool
Add a new tool that sends email using Gmail SMTP.

Use environment variables:
```env
SMTP_USER=your_gmail_address@gmail.com
SMTP_PASSWORD=your_gmail_app_password
```

Use Gmail SMTP through Nodemailer in the server-side backend.

Gmail SMTP setups for Next.js/Node projects commonly use Nodemailer with `smtp.gmail.com` or Gmail service configuration and an app password instead of the primary account password. [web:46][web:48][web:50]

### 6. Reject and Regenerate
When the user clicks `Reject & Regenerate`:
- do not send the current draft,
- create a new draft,
- preserve the original user intent,
- optionally incorporate user feedback if they added comments,
- replace or append the new draft in the thread,
- keep clear status tracking.

---

## Data Model Enhancement
Make minimal DB changes only if needed.

### Existing messages table
If possible, keep the current messages table unchanged and store metadata in a backward-compatible way.

Preferred options:
- add nullable metadata columns, or
- add a JSON metadata field if the project already supports it, or
- create a separate `email_drafts` table if cleaner.

### Recommended new table: `email_drafts`
If a dedicated table is cleaner, add:

```text
email_drafts
- id
- threadId
- sourceUserMessageId
- assistantMessageId
- subject
- body
- status
- recipientEmail
- rejectionReason (nullable)
- createdAt
- updatedAt
- sentAt (nullable)
```

### Status values
Use:
- `draft_pending_approval`
- `approved`
- `rejected`
- `sent`

Do not perform destructive migration if a minimal additive schema change is enough.

---

## Backend Workflow Enhancement

### Keep existing LangGraph shape
Do not change the graph shape unless absolutely necessary.

Keep:
```text
start -> chat_llm -> end
```

All main logic should still remain inside `chat_llm`.

### `chat_llm` new responsibilities
Enhance `chat_llm` so it can:
- detect email intent,
- generate email drafts,
- return structured draft payload,
- regenerate draft on request,
- continue normal answering for non-email queries,
- preserve existing web-search decision logic.

### Decision order inside `chat_llm`
Recommended logic order:
1. Load current thread history.
2. Read current user message.
3. Check whether the user intent is:
   - normal chat question,
   - email draft request,
   - regeneration request,
   - email send confirmation flow.
4. If email draft request:
   - generate draft,
   - return structured draft result,
   - mark as pending approval.
5. If normal question:
   - continue existing answer flow.
6. If query needs web search:
   - use existing auto-search logic.
7. If regenerate requested:
   - generate another draft version.

---

## New Tool Requirement: Email Sending Tool

### Tool name
Recommended tool name:
- `send_email`

### Tool purpose
This tool sends an email through Gmail SMTP.

### Tool input
```ts
{
  to: string;
  subject: string;
  body: string;
}
```

### Tool implementation
Use Nodemailer on the server side.

Recommended transport pattern:
```ts
import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});
```

Nodemailer is the common Node.js library for SMTP-based email sending, and Gmail SMTP typically requires secure credential handling through environment variables and app-password-based auth. [web:49][web:50]

### Tool behavior
- Validate email format before send.
- Fail gracefully.
- Return structured success/failure response.
- Never expose SMTP credentials to client code.
- Run only on server side.

---

## API Enhancements
Keep current API contract stable where possible.

### Existing `/api/chat`
Enhance response payload so it can return email-draft metadata when the assistant generates a draft.

Example response:
```json
{
  "assistantMessage": {
    "id": "msg_123",
    "role": "assistant",
    "content": "Here is your drafted email...",
    "messageType": "email_draft"
  },
  "emailDraft": {
    "id": "draft_123",
    "subject": "Project Update",
    "body": "Dear Team, ...",
    "status": "draft_pending_approval"
  }
}
```

### New endpoint: `POST /api/email/approve`
Purpose:
- mark draft approved,
- accept recipient email,
- call send_email tool,
- update draft status to `sent`.

Request example:
```json
{
  "draftId": "draft_123",
  "recipientEmail": "someone@example.com"
}
```

### New endpoint: `POST /api/email/reject`
Purpose:
- mark draft rejected.

Request example:
```json
{
  "draftId": "draft_123"
}
```

### New endpoint: `POST /api/email/regenerate`
Purpose:
- regenerate an existing draft.

Request example:
```json
{
  "draftId": "draft_123",
  "feedback": "Make it shorter and more professional"
}
```

If existing architecture prefers one unified `/api/chat/action` route, that is also acceptable. Keep changes minimal and consistent with current style.

---

## Frontend Enhancement Requirements

### Keep current chat UI
Do not redesign the whole app.

Enhance the existing chat window so assistant messages of type `email_draft` render a special draft card.

### Email Draft Card UI
When assistant returns an email draft, show:
- Subject
- Body
- Status badge: `Pending Approval`
- Action buttons:
  - `Approve`
  - `Reject`
  - `Reject & Regenerate`

### Approve Flow UI
When user clicks `Approve`:
- show an inline form or modal,
- include recipient email field,
- include `Send Email` button.

Recommended fields:
- `Recipient Email`
- optional read-only `Subject`
- optional preview of body

### Reject Flow UI
When user clicks `Reject`:
- disable send action for that draft,
- update status visually to `Rejected`.

### Reject & Regenerate Flow UI
When user clicks `Reject & Regenerate`:
- optionally allow user feedback text,
- call regeneration endpoint,
- render new draft,
- keep previous draft visible or collapsed for traceability.

### Optional Status UI
Use badges such as:
- `Pending Approval`
- `Rejected`
- `Sending...`
- `Sent`

---

## System Prompt Enhancement for `chat_llm`
Add instructions so the node knows when to draft emails and when to use the email tool.

Suggested behavior:
- If the user asks to write or send an email, generate the email draft first.
- Do not send the email immediately.
- Wait for explicit human approval from the UI workflow.
- After approval and recipient collection, the backend can call the email sending tool.
- For non-email requests, continue normal assistant behavior.
- For questions needing current information, preserve the existing auto web-search logic.

### Suggested system prompt snippet
```text
If the user asks to write, draft, compose, or send an email, first generate a polished email draft with a subject and body. Do not send the email immediately. Mark it as requiring human approval. Only after explicit approval and recipient email collection should the email sending tool be invoked. For all other questions, answer normally. If a question requires fresh or external information, use the web search tool when needed.
```

---

## Suggested Minimal File Changes
Only update the necessary existing files.

### Backend
Enhance existing:
- `chat_llm` node
- chat service
- chat route

Add if needed:
- email tool file, for example `src/core/tools/send-email.ts`
- email draft service
- optional draft repository
- optional API routes for approve/reject/regenerate

### Frontend
Enhance existing:
- message rendering component
- chat window
- message input action area if needed

Add if needed:
- `email-draft-card.tsx`
- `email-approval-form.tsx`
- `draft-status-badge.tsx`

Keep current UI structure intact.

---

## Suggested Folder Additions
Use the existing structure and only add small new files.

Example additions:
```text
src/
├─ core/
│  └─ tools/
│     └─ send-email.ts
├─ services/
│  └─ email-draft-service.ts
├─ db/
│  └─ repositories/
│     └─ email-draft-repository.ts
├─ components/
│  └─ chat/
│     ├─ email-draft-card.tsx
│     ├─ email-approval-form.tsx
│     └─ draft-status-badge.tsx
└─ app/
   └─ api/
      └─ email/
         ├─ approve/route.ts
         ├─ reject/route.ts
         └─ regenerate/route.ts
```

---

## Validation Rules

### Email validation
Before sending:
- validate recipient email format,
- reject invalid email addresses with friendly error.

### Security rules
- SMTP credentials must remain server-side only.
- Never expose SMTP user or password to the frontend.
- Do not send email without approval.
- Do not trust client-provided subject/body blindly if a stored approved draft exists; prefer loading the approved draft from DB.

### Gmail notes
Use `.env.local` or equivalent server-side env file:
```env
SMTP_USER=your_gmail@gmail.com
SMTP_PASSWORD=your_gmail_app_password
```

Use Gmail app password rather than your normal Gmail password if required by account security configuration. Gmail SMTP guides commonly recommend app passwords with 2-Step Verification for safer SMTP access. [web:48][web:49]

---

## Regeneration Logic
If user clicks `Reject & Regenerate`, the system should:
- keep the original user intent,
- optionally use the user's feedback,
- create a new draft version,
- not overwrite sent drafts,
- allow multiple regeneration rounds if needed.

Optional enhancement:
- maintain `versionNumber` in email drafts.

---

## Example User Flows

### Flow 1: Draft then approve then send
1. User: `Write an email to inform client that delivery will be delayed by 2 days`
2. Assistant drafts email
3. UI shows `Approve`, `Reject`, `Reject & Regenerate`
4. User clicks `Approve`
5. UI asks for recipient email
6. User enters email and clicks `Send Email`
7. Backend sends via Gmail SMTP
8. UI shows `Sent`

### Flow 2: Reject and regenerate
1. User asks for email draft
2. Assistant drafts
3. User clicks `Reject & Regenerate`
4. User adds feedback: `Make it shorter and more apologetic`
5. Assistant generates a new draft
6. UI shows updated draft and action buttons again

### Flow 3: Reject only
1. Assistant drafts
2. User clicks `Reject`
3. Draft marked rejected
4. No email is sent

---

## Acceptance Criteria
This enhancement is complete only if:
- user can ask the assistant to draft an email,
- `chat_llm` detects email intent,
- draft content is generated in chat,
- UI shows `Approve`, `Reject`, and `Reject & Regenerate`,
- approving asks for recipient email,
- clicking send sends the approved draft through Gmail SMTP,
- SMTP credentials come from `.env`,
- no email is sent without approval,
- reject works,
- regenerate works,
- existing chat, threads, Groq, SQLite, and web-search features continue working,
- enhancement is added in-place rather than rewriting the project.

---

## Final Instruction for Cursor
Modify the existing codebase in-place.

Do not generate a brand-new application.
Do not replace working chat/thread logic unnecessarily.
Implement this as a targeted enhancement to add:
- email draft generation,
- human approval,
- reject,
- reject & regenerate,
- recipient collection,
- Gmail SMTP email sending.

Preserve the current architecture as much as possible.