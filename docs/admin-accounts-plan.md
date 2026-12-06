# Plan: admin accounts, temporary passwords and support access

Status: **plan for review, nothing built yet.** Written 6 December 2026.

## The problem

- **Forgot password only works by email.** The email needs SMTP settings on Vercel. Without them, the live admin answers "Resetting a password by email isn't set up for this shop yet. Ask your developer to reset it."
- **Adding an admin needs a script** (`server/src/scripts/create-admin.ts`), run from a developer's computer against the store's database. Nothing in the admin can add, reset or turn off an admin.
- **We (the developers) have no account of our own** for support. To help a store owner, we'd need their password.

Each store is its own copy with its own database, so whatever we choose is set up once per store.

## Options for a forgotten password

| Option | How it works | Good | Not so good |
| --- | --- | --- | --- |
| **A. Super admin gives temporary passwords** (your idea) | We have a super admin account in each store. It adds admins and resets passwords. Each gets a temporary password, and has to choose their own at first sign-in. | Needs no email. Works for owners who aren't technical. We stay in control of who has access. | The owner depends on us for a reset. One more kind of account, and a new admin page. |
| **B. Email reset through Gmail** | Already built. Put a Gmail address and a Gmail *app password* in the store's Vercel settings, and "Forgot password" emails a link. Gmail needs no domain of your own. | No code. The owner resets alone, at any hour. | Needs a Gmail account with 2-Step Verification. Emails can land in spam. The owner must be able to open that inbox. |
| **C. Admins reset each other** | Any admin can give another admin a temporary password. | No new kind of account. | If the only admin forgets, nobody can help without a script. |
| **D. Script only** (today) | We run a script against the store's database. | Nothing to build. | Needs a developer's computer and database access every time. Slow for the owner. |

**Suggestion: A, with B as an optional extra.** A covers every store from day one with no email. If a store owner wants to reset alone, we add a Gmail to that store's settings later, and the email link works alongside A.

## Options for "ghost login" (our support access)

| Option | How it works | Good | Not so good |
| --- | --- | --- | --- |
| **1. Hidden support account** | The super admin signs in with its own email and password. The store owner doesn't see it on the Team page and can't change or turn it off. | Simple. We never need the owner's password. The owner can't lock us out by mistake. | Our changes need a clear label, or it looks as if the owner made them. |
| **2. "Sign in as" a store admin** | The super admin opens the admin *as* one particular admin, without their password. | Shows exactly what that admin sees. | Every admin sees the same screens, so this adds almost nothing. Changes are recorded under the owner's name, which hides who really made them. More code, and more to get wrong. |
| **3. Emergency login from Vercel settings** | A login whose email and password are in the store's Vercel settings, not in its database. | Works even if every admin account in the database is deleted or broken. | It's a master key. If one leaks, and it's the same for every store, every store is open. Changing it needs a redeploy. The script (option D) already covers the emergency. |

**Suggestion: 1.** Anything the super admin changes is recorded as **"Store support"** (for example in an order's history), so records stay honest. Tell each store owner in the handover or agreement that support has access to their admin. It's their shop, and finding a hidden account later would hurt trust.

## What would be built (A + 1)

### Accounts

- Two kinds: **Super admin** (us) and **Admin** (the store's people). Admins keep everything they have today; nothing in their screens changes, apart from the first sign-in below.
- The super admin can do everything an admin can, plus the **Team** page.
- Admins can't see, change or turn off the super admin. The API checks this, not only the screens.
- The first super admin of a store is made with the create-admin script, as the first admin is today. Use a different password for each store and keep them in a password manager.

### Team page (super admin only)

- A list of the store's admins: name, email, on or off, last sign-in, and "hasn't set a password yet".
- **Add admin:** name and email. The system makes a temporary password and shows it **once**, with a Copy button, for you to send by WhatsApp or phone.
- **Reset password:** a new temporary password, shown once. Their old password stops working, and so does every place they're signed in.
- **Turn off / on:** a turned-off admin can't sign in, and their open sign-ins end.

### Temporary passwords

- 12 letters and digits, without look-alikes such as 0/O and 1/l, in groups: `K7mq-x4Rt-p9wz`. Stored only as a hash, like every password.
- Stops working after **3 days** if unused. Then the super admin gives another.
- **First sign-in:** the admin signs in with the temporary password and lands on **Choose your password**: new password, typed twice. Nothing else in the admin opens until that's done. The API refuses every other admin request with `403 PASSWORD_CHANGE_REQUIRED`, so it can't be skipped. The new password can't be the temporary one.

### Forgot password page

- Without email set up: "Ask your store's support for a temporary password", with a support WhatsApp number if one is set (a new `SUPPORT_CONTACT` setting on Vercel).
- With email set up (option B): the email link works as it does now.

### If the super admin forgets its own password

- A new script, `reset-admin-password`, run by us. It gives a temporary password, the same way the Team page does.

### What stays the same

- Sign-in limits (10 wrong passwords per 15 minutes per IP) also cover temporary passwords.
- Changing a password in Settings still ends every other sign-in.
- Customers still don't have accounts.

## Steps

1. **Server:** the two kinds of account, temporary passwords, the forced password change, the Team API, "Store support" in order history, the reset script, and tests for each (including an admin trying to reach the super admin or the Team API).
2. **Admin screens:** Choose your password, the Team page, and the Forgot password wording.
3. **Docs:** `api.md`, the Swagger page and the progress log.

Each step is checked and shown to you before the next.

## For you to decide

1. **Options:** A + 1 as suggested, or another mix?
2. **Who gives temporary passwords:** the super admin only (your idea), or store admins too (option C)?
3. **How long a temporary password lasts:** 3 days?
4. **Support contact on the Forgot password page:** whose WhatsApp number, if any?
5. **This replaces the 2 December decision** to have one admin role only. OK?
