---
name: Cookie SameSite=None for Replit iframe
description: Auth cookies must use SameSite=None + Secure=true in Replit because the editor is cross-site from the app preview domain.
---

## Rule
Auth cookies must be set with `sameSite: "none"` and `secure: true` in all environments.

**Why:** Replit's editor (`replit.com`) and the app preview (e.g. `myapp.replit.app`) are cross-site origins. Chrome 80+ blocks `SameSite=Lax` cookies in cross-site iframe contexts. This causes ALL authenticated API calls to return 401 when the app is viewed in Replit's preview pane — even though the cookie appears to be set on login.

**How to apply:** Any time you set an auth cookie in Express for a Replit-hosted app, use:
```js
res.cookie("auth_token", token, {
  httpOnly: true,
  secure: true,        // always true — Replit proxy is always HTTPS
  sameSite: "none",    // required for cross-site iframe
  maxAge: 24 * 60 * 60 * 1000,
});
```
Also match the same options in `clearCookie(name, options)` on logout, or the clear won't work.
