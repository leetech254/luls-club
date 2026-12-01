# LULS Scholar Portal outcomes

- [ ] Branded landing page introducing Laikipia University Linguistics Scholars, mission, focus areas, and membership call to action.
- [ ] Searchable public scholar directory with profile cards, photos, names, study levels or roles, linguistic interests, and short biographies.
- [ ] Member registration form collecting applicant details, academic information, contact details, linguistic interests, biography, and profile photo.
- [ ] Photo-rich scholar profile pages presenting approved member information accessibly.
- [ ] Events showcase with upcoming/past events, dates, descriptions, locations, and optional images.
- [x] Research and publications showcase for themes, projects, papers, and scholar contributions, with MongoDB-backed public research notes and community updates.
- [ ] Protected admin workspace for authorized administrators to review, approve, edit, archive, and delete member applications and profiles.
- [x] Admin controls for managing public research and update content, including drafts, publish/unpublish, featured controls, edit, and delete.
- [x] Share controls for the public website, research hub, and individual posts using native mobile sharing or link copy fallback.
- [ ] Secure MongoDB-ready server data layer using protected MONGODB_URI, with validation and error handling.
- [ ] Responsive, accessible, Vercel-ready production configuration with consistent LULS logo usage.
- [ ] Registration requires a university registration number such as ED/ART/1158/25, full name, and phone number.
- [ ] Registered users can search for their account using registration number plus phone number and receive a registration status result.
- [ ] Registration starts a KES 100 Lee Tec M-Pesa STK Push using server-only LEETEC_API_KEY and LEETEC_BASE_URL values.
- [ ] Payment status is tracked per registration, with Lee Tec status polling and admin verification controls.
- [ ] Admins can attach calendar/event/retreat photos and videos through direct uploads, with type and size validation, captions, alt text, cover-image selection, upload progress/error states, and MongoDB media metadata; public event and retreat pages render responsive photos and playable videos without exposing upload credentials, and existing posts without media continue to render normally.
- [ ] Admins can attach PDF, DOC, and DOCX calendar files through the same protected upload flow; public users can view PDFs inline and open or download PDF/Word calendar documents from event and retreat pages.
