# AI Workflow Comparison Report

## 1. Correctness & Edge Cases
In Round One (vague prompt), Claude generated a basic Express settings form. While it functional, it had severe limitations. The email validation used a very loose layout, display name length was allowed up to 50 characters, and it lacked critical security considerations. Crucially, it did not include any password-change fields or strength verification, which is an essential edge case for any production-ready settings module.

In Round Two (precise prompt), providing strict constraints completely changed the output. The code successfully implemented explicit alphanumeric checks for the username, restricted lengths tightly (3-15 chars), and integrated a secure password update engine requiring uppercase letters and numbers. It properly handled missing payloads and returned structured error states instead of generic fallback behaviors.

## 2. Accessibility, Security, and Review Effort
The security posture of the second branch is infinitely superior. The strict input sanitization shields the backend against simple injection attempts. Reviewing the first version required significant manual oversight because so many production safeguards were missing. The second version aligned directly with best practices right out of the box, drastically reducing human review effort.

## 3. AI Mistake Caught
During testing, the AI used a standard regex for email verification which could theoretically be vulnerable to catastrophic backtracking (ReDoS) under extreme payloads. I noticed it did not sanitize leading/trailing whitespaces before running certain matching clauses in the advanced script, which could lead to false validation failures on perfectly valid inputs.