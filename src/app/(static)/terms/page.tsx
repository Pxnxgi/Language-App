export const metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <>
      <h1 className="h1">Terms of Service</h1>
      <p className="text-sm text-slate-500">Prototype terms — to be reviewed by counsel before launch.</p>
      <h2>Your account</h2>
      <ul>
        <li>You must give an accurate birth year. Accounts under 13 have restricted features (no Plaza publishing, no public profile).</li>
        <li>You can export or delete your data at any time from Profile → Your data.</li>
      </ul>
      <h2>Community content</h2>
      <ul>
        <li>You keep ownership of quizzes you create and license them to LinguaQuest to display to other learners.</li>
        <li>Every Plaza quiz is checked by an automated judge before publishing; moderators may remove content at any time.</li>
        <li>Content with profanity or adult themes is labelled MATURE and only shown to verified adults who opt in.</li>
      </ul>
      <h2>AI features</h2>
      <ul>
        <li>The Tutor, Translate, Writing Coach and “Explain this” use an AI model. AI help appears only when you ask for it.</li>
        <li>AI output can be wrong. Course content is reviewed by native speakers; AI explanations are not.</li>
      </ul>
      <h2>Prohibited</h2>
      <ul>
        <li>Hate speech, harassment, sexual content involving minors, sharing personal data, spam, or attempts to break the service.</li>
      </ul>
    </>
  );
}
