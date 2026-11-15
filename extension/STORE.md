# Chrome Web Store listing (not part of the extension zip)

Fill these in at https://chrome.google.com/webstore/devconsole after paying the one-time developer fee.
Upload `public/almaed-meet-notes.zip` (built with `cd extension && zip -qr ../public/almaed-meet-notes.zip . -x STORE.md`).

- **Name:** AlmaED Meet notes
- **Summary:** Saves Google Meet captions during an AlmaED class so AlmaED can write a short AI summary for the teacher.
- **Category:** Education
- **Description:**
  For AlmaED teachers. During an AlmaED class on Google Meet, this extension turns on Meet's live
  captions and sends the words to AlmaED. About half an hour after class, the teacher sees a short
  summary on their AlmaED Classes page: what was taught, the student's questions, homework, how much
  the student took part, and how much of the class the teacher spoke.
  Speakers are saved only as "Teacher" or "Student", never by name. Phone numbers and email
  addresses are removed. It only works for AlmaED teachers, with the token from their Classes page,
  and only in a Meet that is one of their scheduled AlmaED classes.
- **Icon:** icon128.png
- **Screenshots (1280x800):** the Meet notes card on Teacher → Classes, and a class's AI class summary.
- **Privacy policy URL:** https://alma-ed-1.vercel.app/privacy
- **Single purpose:** Save Google Meet captions of an AlmaED class so AlmaED can summarise the class for its teacher.
- **Permission justifications:**
  - `storage`: keeps the teacher's AlmaED token on this computer.
  - Host `alma-ed-1.vercel.app`: sends the class captions to the teacher's AlmaED account.
  - Content script on `meet.google.com`: reads the live captions shown in the Meet call.
- **Remote code:** No.
- **Data use:** Website content (class captions). Not sold, not used for anything except the class summary.
- **Visibility:** Unlisted (only people with the link can install it), so it is for AlmaED teachers only.
