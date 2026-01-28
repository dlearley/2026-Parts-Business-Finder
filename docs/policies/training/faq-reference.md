# FAQ & Quick Reference Cards

## Frequently Asked Questions (FAQ)

**Q: I suspect I clicked a phishing link. What should I do?**
A: Immediately report it to `incident-response@partsbusinessfinder.com` and change your SSO password. Do not try to investigate it yourself.

**Q: Can I use my personal laptop for work?**
A: Only if it meets the requirements in the [Information Security Policy](../core/01-information-security.md) (disk encryption, antivirus) and has been approved by IT.

**Q: How do I share a sensitive file with a vendor?**
A: Use an approved secure file sharing tool (e.g., encrypted Box/Google Drive link) and ensure the vendor has a signed DPA. Never send sensitive data via unencrypted email.

**Q: I found a bug that might be a security vulnerability. Where do I report it?**
A: Post in `#security-bugs` or email the Security Team. If you're an engineer, follow the [Secure Development Policy].

---

## Quick Reference: Data Classification

| Level | Name | Examples | Handling |
| :--- | :--- | :--- | :--- |
| **1** | **Public** | Marketing blogs, Help docs | Publicly shareable. |
| **2** | **Internal** | Slack chats, Team notes | Internal only. No PII. |
| **3** | **Confidential** | Business strategy, Roadmap | Restricted to "Need to Know". |
| **4** | **Restricted** | Customer emails, Addresses | **ENCRYPT**. MFA required. |
| **5** | **Highly Restricted** | Passwords, API Keys | **ENCRYPT**. Audit logging. |

---

## Quick Reference: Incident Reporting

1.  **Identify**: Suspicious activity detected.
2.  **Report**: Email `incident-response@partsbusinessfinder.com`.
3.  **Cooperate**: Provide all requested information to the IR Team.
4.  **Remediate**: Follow instructions to change passwords or isolate devices.
