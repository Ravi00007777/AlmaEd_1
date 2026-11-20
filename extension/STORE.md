# Chrome Web Store listing (not part of the extension zip)

Fill these in at https://chrome.google.com/webstore/devconsole after paying the one-time developer fee.
Upload `public/almaed-meet-notes.zip` (built with `cd extension && zip -qr ../public/almaed-meet-notes.zip . -x STORE.md`).

- **Name:** AlmaED Meet notes
- **Summary:** Records the teacher's own voice during an AlmaED class on Google Meet so AlmaED can write a short AI report.
- **Category:** Education
- **Description:**
  For AlmaED teachers. During an AlmaED class on Google Meet, this extension records the teacher's
  own microphone (paused while they are muted) and sends it to AlmaED in 5-minute pieces. About half
  an hour after class, the teacher sees a short report on their AlmaED Classes page: what was taught,
  the student's questions, homework and tips for the next class. The audio is deleted once the
  report is written. It only works for AlmaED teachers, with the token from their Classes page, and
  only in a Meet that is one of their scheduled AlmaED classes.
- **Icon:** icon128.png
- **Screenshots (1280x800):** the Meet notes card on Teacher → Classes, and a class's AI class summary.
- **Privacy policy URL:** https://alma-ed-1.vercel.app/privacy
- **Single purpose:** Record the teacher's voice in an AlmaED class so AlmaED can summarise the class for its teacher.
- **Permission justifications:**
  - `storage`: keeps the teacher's AlmaED token on this computer.
  - Host `alma-ed-1.vercel.app`: sends the class audio to the teacher's AlmaED account.
  - Content script on `meet.google.com`: records the teacher's microphone in an AlmaED class (Meet already has microphone access).
- **Remote code:** No.
- **Data use:** Audio (the teacher's voice in class). Not sold, not used for anything except the class report; deleted once it is written.
- **Visibility:** Unlisted (only people with the link can install it), so it is for AlmaED teachers only.
