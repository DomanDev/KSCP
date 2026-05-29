# AGENTS.md

## Required Reading

Before doing any work in this repository, read the following documents:

1. `PROJECT_OVERVIEW.md`
2. `AI_CONTEXT.md`
3. `BACKEND_PLAN.md`

These documents define the project goal, MVP scope, security principles, backend architecture, and implementation order.

## Project Summary

This project is a healthcare survey-based AI report platform MVP.

Core workflow:

User registration → Survey submission → AI report generation → Admin review/revision/approval → User final result access.

## Working Rules

- Do not modify code before understanding the three required documents.
- Prefer small, focused changes.
- Do not rewrite the whole project unless explicitly requested.
- Security and privacy are higher priority than speed.
- Treat healthcare-related survey data as sensitive data.
- Do not log sensitive user data, survey answers, tokens, passwords, API keys, or full AI prompts.
- Do not expose unapproved AI-generated reports to normal users.
- Normal users can access only their own data.
- Admin APIs must enforce server-side admin authorization.
- Preserve original AI output separately from admin-revised output.
- Keep GPT API integration isolated in a service layer so it can be replaced later.

## First Step for Any New Task

For analysis tasks:

1. Read the required documents.
2. Summarize the relevant project rules.
3. Inspect the repository structure.
4. Report findings before proposing changes.

For implementation tasks:

1. State the intended change.
2. List files to be modified.
3. Keep the change small.
4. Explain security impact.
5. Run or suggest relevant tests.

## Out of Scope Unless Explicitly Requested

- Full Snowflake integration
- Real-time AI model retraining
- Multiple social login providers
- SMS/KakaoTalk notification
- Payment system
- Full dynamic survey builder
- Large architecture rewrite