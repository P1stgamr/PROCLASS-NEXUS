---
name: Exam authority and website compatibility
description: What may and may not be tightened in the shared Firebase rules for exams
---

Exam management authority belongs to one Super Admin account (by UID, not role) plus people that account allows; role names like admin give no exam authority. The user chose this on 2026-12-24, accepting that other website admins lose exam/question writes.

Keep students' own exam-result writes allowed, except for one-sitting (premium) results the server graded.

**Why:** the website is off-limits to changes and still scores exams in the browser, then writes results directly.

**How to apply:** tighten rules only in ways the unchanged website student flows survive. Correct answers in the shared question data stay readable for the same reason.
