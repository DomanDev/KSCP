# PROJECT_OVERVIEW.md

## 1. Project Summary

This project is a healthcare survey-based AI report platform MVP for localizing a U.S.-based healthcare service model into the Korean market.

The project is requested by SIERRA HOME HEALTH CARE SERVICES, a healthcare company based in Los Angeles, California. The goal is to build an MVP that allows users to sign up, complete healthcare-related surveys, receive AI-generated analysis reports, and access finalized results after administrator review.

The system is intended to validate how far the student team can develop a practical healthcare service platform within the project period.

---

## 2. Core Goal

The main goal of this project is to build a secure MVP platform that supports the following flow:

```text
User Registration
→ Survey Completion
→ Survey Data Storage
→ AI Report Generation
→ Administrator Review / QA
→ Administrator Revision and Approval
→ Result Notification
→ User Login and Result Access
```

The MVP should focus on implementing the core service workflow rather than building a fully commercial production system.

---

## 3. Business Context

The company plans to start a care-related platform business in Korea.

The long-term direction may include healthcare service localization, care-related data collection, AI-assisted analysis, customer report generation, and future expansion into more advanced healthcare or care management services.

The current project should be treated as a separated MVP built from scratch, not as a direct modification of an existing production system.

---

## 4. Target Users

The MVP assumes the following user groups.

### 4.1 General User

A general user is a customer who signs up, completes a healthcare-related survey, and views the final AI-generated report after administrator approval.

Main actions:

* Sign up
* Log in
* Complete a survey
* Submit survey responses
* View approved result
* Download or access the final report

### 4.2 Administrator

An administrator reviews submitted survey responses and AI-generated results.

Main actions:

* View submitted survey data
* View AI-generated reports
* Review and modify AI results
* Add QA notes if needed
* Approve the final report
* Trigger result delivery or notification

### 4.3 System / AI Process

The system processes submitted survey data and generates an initial AI report using an external AI API during the MVP stage.

Main actions:

* Receive submitted survey data
* Generate AI-based report
* Store AI-generated result
* Preserve original AI result and revised result separately
* Support future use of revised data for learning or improvement

---

## 5. MVP Scope

The first MVP should prioritize the following features.

### 5.1 User Authentication

* Email-based user registration
* Email/password login
* Password hashing
* Basic user session or token-based authentication
* Role separation between normal users and administrators

Social login such as Google, Naver, or Apple may be considered later, but it is not the first priority for the MVP.

---

### 5.2 Survey System

* Display a fixed healthcare-related survey
* Allow users to submit survey answers
* Store survey responses in the database
* Associate each survey response with a specific user
* Allow users to view their own submitted survey history if needed

For the MVP, the survey can be implemented as a fixed survey rather than a full dynamic survey builder.

---

### 5.3 AI Report Generation

* Use GPT API during the MVP stage
* Generate a structured report based on submitted survey data
* Store the original AI-generated result
* Store prompt input, generation status, and result metadata where appropriate

The system should be designed so that the AI generation logic can be replaced later with another provider or Snowflake-based process.

---

### 5.4 Administrator Review and QA

* Administrators can view submitted survey responses
* Administrators can view the AI-generated report
* Administrators can revise incorrect or inappropriate AI-generated content
* Administrators can save the revised version
* Administrators can approve the final version

The original AI result and the administrator-revised result should be stored separately to preserve traceability.

---

### 5.5 Final Result Access

* Users can view only the administrator-approved final result
* Users should not see unreviewed AI-generated results
* Users may download or access the final result after approval

PDF download can be considered a secondary feature if time allows.

---

### 5.6 Notification

* After administrator approval, the system may notify the user that the result is ready
* Email notification is the recommended MVP option
* SMS or KakaoTalk notification should be treated as optional or future work

---

### 5.7 Audit Log

The system should record important actions for security and traceability.

Examples:

* User submits survey
* AI report is generated
* Administrator views survey response
* Administrator modifies AI report
* Administrator approves final result
* User views final result

Audit logging is important because this project may handle sensitive healthcare-related data.

---

## 6. Out of Scope for Initial MVP

The following items should not be prioritized in the first MVP unless the core workflow is completed early.

* Full social login support for multiple providers
* SMS and KakaoTalk notification
* Real-time AI model retraining
* Full Snowflake integration
* Complex dynamic survey builder
* Advanced admin permission hierarchy
* Payment system
* Mobile app
* Full production-grade healthcare compliance certification
* Large-scale deployment automation

---

## 7. AI Learning Scope

The company mentioned that revised data may be used for learning.

For the MVP, this should be interpreted as:

```text
Store administrator-revised results as future training or improvement data.
```

The MVP should not attempt to implement full automatic model retraining.

The system should store:

* Original survey response
* AI-generated report
* Administrator-revised report
* Revision history
* Approval status
* Reviewer information
* Timestamps

This data can later be used for Snowflake-based training, prompt improvement, or external AI pipeline integration.

---

## 8. Recommended Technical Stack

### Frontend

* Next.js
* TypeScript

### Backend

* Python
* FastAPI

### Database

* PostgreSQL

### Cache / Optional Queue

* Redis

### AI

* GPT API for MVP
* Future possibility of Snowflake-based process

---

## 9. Security Priorities

Because the project handles healthcare-related survey data, security must be considered from the beginning.

Primary security priorities:

* Minimize collection of personal information
* Do not expose sensitive data in logs
* Users can access only their own data
* Administrators can access user data only through authenticated admin APIs
* All administrator access to survey and report data should be traceable
* AI-generated results must not be shown to users before admin approval
* Passwords must be securely hashed
* Secrets and API keys must be stored in environment variables
* Input validation must be enforced
* Database queries must be protected against SQL injection
* Error responses must not expose internal server details

---

## 10. Core Workflow

### 10.1 User Flow

```text
1. User signs up
2. User logs in
3. User opens survey page
4. User completes survey
5. User submits survey
6. System stores response
7. System generates AI report
8. User waits for administrator-approved result
9. User receives notification when result is ready
10. User logs in and views final result
```

### 10.2 Admin Flow

```text
1. Admin logs in
2. Admin views submitted survey list
3. Admin selects a submitted survey
4. Admin checks user response
5. Admin reviews AI-generated report
6. Admin edits report if needed
7. Admin approves final report
8. System marks report as approved
9. System notifies user
```

### 10.3 AI Flow

```text
1. Survey response is submitted
2. Backend prepares AI prompt
3. Backend calls GPT API
4. AI-generated report is stored
5. Report status changes to AI_GENERATED
6. Administrator reviews and revises result
7. Final approved result is stored
```

---

## 11. Suggested Report Status Flow

The report or survey submission should have a clear status.

Recommended statuses:

```text
SUBMITTED
AI_GENERATING
AI_GENERATED
UNDER_REVIEW
REVISED
APPROVED
DELIVERED
```

Meaning:

* `SUBMITTED`: User submitted survey
* `AI_GENERATING`: AI report generation is in progress
* `AI_GENERATED`: AI report has been generated
* `UNDER_REVIEW`: Administrator is reviewing the result
* `REVISED`: Administrator modified the AI result
* `APPROVED`: Administrator approved the final result
* `DELIVERED`: User has been notified or the result has been delivered

---

## 12. Project Priority

The project should prioritize implementation in this order:

1. User registration and login
2. Survey submission and storage
3. GPT API report generation
4. Admin review page and report revision
5. Final approval flow
6. User result access
7. Audit logging
8. Email notification
9. PDF download or other optional features

---

## 13. Development Principle

The MVP should be built with the following principles:

* Build the core workflow first
* Avoid over-engineering
* Keep AI provider logic replaceable
* Separate user and admin permissions clearly
* Store original AI result and revised result separately
* Treat healthcare-related survey data as sensitive data
* Prefer simple and maintainable implementation over complex architecture
* Implement security-critical logic early
* Make future Snowflake integration possible, but do not implement it in the first MVP
