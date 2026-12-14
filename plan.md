Mymensingh Student Association – Web App Plan
Dec 1, 2026 ·
Overview
A small web app that gives the Mymensingh Student Association a public home, member accounts, events, a directory and committee history, and nothing more. Every module below exists because members or moderators will use it weekly.
Decisions that are final for v1:
• Open registration with no approval step. Members log in with username or email plus password; rate limits block spam.
• No email or OTP system yet. Forgot-password requests go to a moderator, and OTP can be added later.
• The directory is public. Members set email, address and social links to Public, Members or Hidden; the default is Members.
• Moderators create events and committees; an admin approves them, including later edits.
• Events can have an optional fee, paid by mobile financial service (MFS) and verified by hand by a moderator.
• English only, with light and dark themes.
• Notifications are in-app only.
• Mobile first, installable to the home screen (PWA).
Roles and permissions
Four roles. Moderators run day-to-day content, and their events and committees need admin approval. Admins approve, assign advisors, manage accounts and monitor demographics; they do not create events.
Capability
Visitor
Member
Moderator
Admin
View public pages and public directory fields
Yes
Yes
Yes
Yes
See Members-visible profile fields
No
Yes
Yes
Yes
Register for events
No
Yes
Yes
Yes
Create events and committees; edit them (edits need approval)
No
No
Yes
No
Post event update notes
No
No
Yes
No
Verify event payments
No
No
Yes
No
Approve or reject events and committees
No
No
No
Yes
Edit history and home content
No
No
Yes
Yes
Send announcements
No
No
Yes
Yes
Reset member passwords
No
No
Yes
Yes
Suspend or soft delete users, restore them
No
No
No
Yes
Assign Advisor tag, create advisor entries
No
No
No
Yes
Change user roles
No
No
No
Yes
Manage department and upazila lists
No
No
No
Yes
View user demographics
No
No
No
Yes
View audit log (read-only)
No
No
Yes
Yes
Submit achievements and blogs
No
Yes
Yes (auto-approved)
Yes (auto-approved)
See Members-audience posts
No
Yes
Yes
Yes
Approve, reject or remove posts
No
No
Yes
No
Module 1: Accounts and auth
Sign-up is one short form with no approval. Spam is blocked by rate limits (no captcha in v1).
Register: name, username (unique), email (unique), session, department, upazila, a Graduated checkbox, password (6+ characters) and confirm password. Department and upazila come from admin-managed dropdowns.
Login: username or email, plus password. A secure httpOnly cookie keeps the session. Suspended and deleted accounts cannot log in. Email is not verified in v1; OTP can be added later.
Complete your profile: after sign-up the member is invited to add:
• A profile photo, uploaded from the browser straight to Cloudinary with a signed key from the backend. Photos are always public.
• Bio, profession and current address.
• Facebook and LinkedIn links (optional).
The profile icon on the home page shows an incomplete ring until photo, bio, profession and address are filled in. Then the ring disappears.
Privacy: email, address, Facebook and LinkedIn each have a setting: Public, Members or Hidden. The default is Members. The profile form shows a notice asking the member to review these settings before saving.
Alumni: members who tick Graduated get an Alumni tag in the directory and on their profile. The tag is self-declared, and admins can change it.
Passwords: members change their password in profile settings by entering the current one. Forgot password points to a moderator, who creates a temporary password. The member must replace it at next login, and the reset is written to the audit log.
Removing accounts: a member can soft delete their own account. An admin can suspend or soft delete any account and restore it later. Soft-deleted accounts disappear from the directory and cannot log in, but their records stay.
Module 2: Public pages
Seven pages. Visitors see everything marked Public; Members-audience posts need a login.
Page
Content
Home
Short intro, live numbers (members, events held, current committee session), next 3 upcoming events, Join button
About and history
Timeline of milestones (year, title, short text), edited by moderators
Events
Upcoming and Past tabs; each event has its own detail page
Committee
Current committee on top, session dropdown for past ones (Module 5)
Directory
Public member listing (Module 4)
Achievements
Approved achievements shared by members (Module 6)
Blogs
Approved blog posts written by members (Module 7)
The home numbers are counted from the database, so nobody has to update them by hand. A footer links to the association's Facebook page and a moderator contact.
Module 3: Events
Moderators create events; an admin approves them before they go public. Members register in one tap, or pay a fee by MFS and wait for a moderator to confirm.
Event fields: title and description, start and end time, venue, cover image, optional capacity, optional registration deadline, optional registration fee.
• No capacity means unlimited registration.
• No fee means free registration with no payment check.
• With a fee, the moderator adds one or more MFS accounts (provider such as bKash or Nagad, plus account number). Each account is optional, but at least one is required.
Status: Pending approval, Published, Rejected (with a reason) and Cancelled. An event counts as completed once its end time has passed.
Approval:
• A new event goes to the admin's approval queue. The admin approves or rejects it, and the moderator is notified.
• Editing a published event saves a pending revision. The live version stays as it is until the admin approves the revision; then registrants are notified.
• An update note (a short message on the event page) needs no approval and notifies registrants.
• Cancelling takes effect at once, notifies registrants and is audit-logged.
Member flow, free event: tap Register and you are confirmed immediately. Tap again to cancel.
Member flow, paid event: pick an MFS account from the list and send the fee. Then enter the transaction ID or the sender account number (at least one) and submit. The registration stays Pending until a moderator confirms or rejects it with a reason. A rejected member can correct the details and resubmit. Refunds are handled outside the app.
Capacity: Pending and Confirmed registrations count toward capacity. Rejected and cancelled ones free the seat. Registration closes when the event is full or the deadline passes.
Moderator flow:
• A payment queue showing transaction ID, sender account and fee, with Confirm and Reject.
• The registrant list with search, attendance ticks and CSV export.
Sharing: each event page has a Share button and a link preview (image, title, date), so organizers can post it in the Facebook or WhatsApp group.
Module 4: Directory
A public, paginated list of all members, where each person controls what their profile shows.
Cards: same-size rectangular boxes with the profile photo (or a default image), then name, session and department. Tapping a card opens that person's profile. 20 cards per page.
Tags: every person has one of three tags, shown as a small label on the card and profile:
• Advisor: teachers, assigned only by an admin. An advisor card shows name, department and post (Lecturer, Professor and so on). Someone who is both student and teacher is shown as Advisor.
• Alumni: members who ticked Graduated.
• No tag: everyone else.
Search and filters: search by name or department only. Filter by session, department and upazila.
Field
Visibility
Name, photo, session, department, upazila, bio, profession, tag
Always public
Email, address, Facebook, LinkedIn
Member chooses Public, Members or Hidden; default Members
Whole profile
Member can opt out of the directory
The server removes any field the viewer may not see before the response is sent; the interface never decides this alone. There is no bulk export, and directory requests are rate limited to slow scraping.
Known risk: registration is open and unverified, so anyone can create an account and read Members-visible fields. The profile form warns members to review their settings. If this becomes a problem, add a moderator-set Verified badge and require it for Members-visible fields.
Module 5: Committee
Each committee belongs to a committee session such as 2025–26, so past committees stay on record. Moderators create committees and an admin approves them.
• Committee session: name, start year, end year and a Current flag. Only one is current at a time.
• Entry: post, display order, name, academic session, department, phone and optional email.
• Autofill: the moderator searches existing members by name. Picking one fills name, academic session, department and email from the account; the moderator types the phone. Entries can also be typed by hand for people without accounts, which matters because many past committee members never registered.
• Visibility: phone and email are shown to logged-in members only.
• Public page: the current committee is shown first as cards in post order. A dropdown switches to earlier committee sessions.
• Approval: a new committee goes to the admin. Any later edit is saved as a pending revision, and the live committee stays unchanged until the admin approves it. Approval of a new current committee notifies all members.
• Every change is written to the audit log.
Module 6: Achievements
Members share achievements such as results, awards or selections. A moderator reviews each one before anyone else sees it.
• Fields: headline, details and an optional image (one). The author chooses the audience: Public or Members.
• Audience: Public achievements are visible to everyone. Members achievements are visible only to logged-in members and are not listed for visitors.
• Status: Pending, Approved, or Rejected. The moderator can add optional feedback when approving or rejecting.
• Review: a new achievement is Pending and visible only to its author and moderators. Moderators work from a review queue. The author is notified of the decision, with the feedback if there is any.
• After rejection: the author edits and resubmits, which makes it Pending again.
• Editing an approved achievement: the change goes back to review. The approved version stays live until the new one is approved.
• Removal: authors can delete their own achievements. Moderators can remove any achievement, and the action is audit-logged.
• Moderators and admins: their own achievements are approved automatically and still audit-logged.
• Page: an Achievements page with cards (image, headline, author, date), newest first, paginated. A My posts screen shows each author their own items with status and feedback.
Module 7: Blogs
Longer posts written by members, with exactly the same review flow as Achievements.
• Fields: title, description and an optional image (one, uploaded to Cloudinary the same way as profile photos). The author chooses the audience: Public or Members.
• Text: plain text with paragraph breaks. There is no rich-text editor in v1.
• Review: Pending, Approved, or Rejected with optional feedback. Rejected blogs can be edited and resubmitted, and edits to an approved blog go back to review while the approved version stays live.
• Audience: Public blogs are visible to everyone; Members blogs only to logged-in members.
• Page: a Blogs list showing the image, title, author and date, newest first and paginated, plus a detail page with the full image. The author's name links to their directory profile.
• My posts: the same screen as for Achievements, showing status and feedback.
Module 8: Notifications
In-app only: a bell icon with an unread count, a short dropdown of the latest 10, and a full notifications page with Mark all read.
Trigger
Who receives it
Can be turned off
Event or committee submitted, or revision submitted
Admins
No
Event or committee approved or rejected
The moderator who submitted it
No
New event published
All members
Yes
Published event changed (revision approved)
Registrants
No
Event update note posted
Registrants
No
Event cancelled
Registrants
No
Paid registration submitted
Moderators
No
Registration confirmed or rejected
The member
No
Reminder 24 hours before
Confirmed registrants
Yes
New committee approved
All members
Yes
Announcement from a moderator
All members
Yes
Achievement or blog submitted
Moderators
No
Achievement or blog approved or rejected
The author, with any feedback
No
How it works: when an action happens, the backend writes one Notification row per recipient. The bell checks for new ones every 60 seconds and on each page load. A scheduled job runs hourly, finds events starting in about 24 hours and creates reminders once each. Notifications older than 90 days are deleted.
Limit to accept: members only see notifications when they open the site. The PWA install and the event Share button reduce this. Email or web push can be added later because each notification carries a channel field.
Module 9: Admin and moderation
One panel for moderators and admins. Admins approve and monitor; moderators run content and payments.
• Approval queue (admin): pending events, event revisions, committees and committee revisions, each with Approve or Reject. A reason is required when rejecting.
• Payments (moderator): pending paid registrations, grouped by event.
• Users: search members. Moderators can reset passwords. Admins can also suspend, restore, soft delete, change roles, assign the Advisor tag with a post, or create an advisor entry with no login.
• Content (moderator): history entries, contact link, and announcements (title, text, optional link) delivered as notifications.
• Lists (admin): manage the department and upazila dropdowns.
• Demographics (admin): counts of active members by department, by session and by upazila, shown as simple bar charts. Suspended and deleted accounts are excluded.
• Audit log: a read-only table of who did what and when, for moderators and admins.
• Posts (moderator): review queue for achievements and blogs, with Approve or Reject and optional feedback.
Audit log details:
• Each row stores time, actor, action, target type and ID, a one-line summary, and before and after values.
• It records event create, edit, approve, reject and cancel; payment confirm and reject; committee changes and approvals; user suspend, restore, soft delete, password reset and role change; advisor assignment; announcements; post approvals, rejections and removals; and history edits.
• Filter by user, action and date. Rows expand to show the before and after values.
• It is append-only: no edit or delete in the interface, and each entry is written in the same database transaction as the action it records.
Theme and UI rules
The interface is English only in v1. Set up theme and layout from the first page.
• Theme: Light, Dark or System, via Tailwind color variables. A toggle sits in the header.
• Layout: designed for phones first. One main action per page, tap targets of at least 44 px, short forms, and clear empty and error messages.
• Look: one accent color, plenty of white space, cards for events and people.
• PWA: web manifest and icons so members can add it to the home screen.
Data model
Fifteen tables in PostgreSQL. Approvals use a status column plus a pendingRevision JSON snapshot, so the live version stays untouched until an admin approves.
Table
Key fields
User
username (unique), email (unique), passwordHash, fullName, role, status (active, suspended, deleted), mustChangePassword, session, departmentId, upazilaId, isGraduated, photoUrl, bio, profession, address, facebookUrl, linkedinUrl, visibility for email, address, Facebook and LinkedIn, listedInDirectory, theme
Department, Upazila
name, active (admin managed)
Advisor
name, departmentId, post, photoUrl, userId (optional, for advisors who have accounts)
Event
title, description, startsAt, endsAt, venue, coverUrl, capacity (optional), fee (optional), registrationDeadline (optional), status, rejectionReason, pendingRevision, createdBy, approvedBy
EventPaymentAccount
eventId, provider, accountNumber
EventRegistration
eventId, userId, status (pending, confirmed, rejected, cancelled), paymentAccountId, transactionId, senderAccount, rejectionReason, attended; unique on event and user
EventUpdate
eventId, text, createdBy, createdAt
CommitteeSession
name, startYear, endYear, isCurrent, status, pendingRevision
CommitteeMember
committeeSessionId, userId (optional), displayName, post, rank, academicSession, departmentId, phone, email (optional), photoUrl
HistoryEntry
year, title, text
Notification
userId, type, title, body, link, channel, readAt, createdAt
NotificationPreference
userId, type, enabled
AuditLog
actorId, action, targetType, targetId, summary, before, after, createdAt
Post
type (achievement or blog), title, body, imageUrl (optional Cloudinary URL, one per post), audience (public or members), status (pending, approved, rejected, removed), feedback (optional), pendingRevision, authorId, reviewedBy, createdAt
Tech stack, security and hosting
All choices have free tiers; confirm current limits before launch.
Layer
Choice
Frontend
Vite + React + TanStack Router (existing frontend), TypeScript, Tailwind CSS, shadcn/ui
Backend
NestJS with Drizzle, role guards on every route
Database
PostgreSQL local, later on Neon or Supabase (Render's free database expires)
Images
Cloudinary; the browser uploads directly with a signed key from the backend, with size and type limits

Security basics:
• Hash passwords with scrypt (@nestjs/authentication PasswordHasher); never store them in plain text.
• Rate limit login, register and directory requests.
• Validate all input on the server.
• Check the role on the server for every protected action.
• Filter directory fields on the server by viewer.
• Keep secrets in environment variables.
• Back up the database regularly.
Build phases and scope
Build in four phases, each ending with something usable.
1.  Foundation: project setup, database, theme, register and login by username or email, roles, profile completion with Cloudinary upload, public Home and History pages.
2.  Events: event create and edit with admin approval and revisions, fees and MFS accounts, registration and payment verification, registrant list, CSV export, update notes, share previews.
3.  People and posts: directory with tags, search and filters; committee with approval and autofill; advisors; privacy settings; achievements and blogs with moderator review.
4.  Operations notifications and reminders, announcements, audit log, moderator password reset, admin demographics, PWA, testing and launch.
Not in v1: email or OTP, online payments (payments are checked by hand) and refund tracking, chat or forums, comments and likes, photo gallery, SMS and push, waitlists, social login.
Still to fill in before building:
[ ] Committee post names (President, Secretary and so on) admin will have option to control these dropdown box as add an option
[ ] MFS providers to offer (for example bKash, Nagad, Rocket, Upay)
[ ] Starting lists of departments and upazilas


coding quality:
use design patter, do not write complex code, keep things simple. 