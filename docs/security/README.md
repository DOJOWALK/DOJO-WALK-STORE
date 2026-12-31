# Security Model

Browser clients are untrusted. Never place secrets, privileged Supabase keys or signing keys in frontend code. Validate all requests server-side; use least privilege, rate limits, audit logs and short-lived signed downloads.
