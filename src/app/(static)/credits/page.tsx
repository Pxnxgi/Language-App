import { COURSES, DATASET_SOURCES } from "../../../../data/content";

export const metadata = { title: "Credits" };

export default function Credits() {
  return (
    <>
      <h1 className="h1">Credits & content sources</h1>
      <p>LinguaQuest’s lesson and quiz formats are inspired by established language apps; all course content is written in-house or imported from the open datasets below.</p>
      <h2>Launch course content</h2>
      <ul>
        {COURSES.map((c) => (
          <li key={c.id}>
            {c.name}: {c.source.dataset} — {c.source.license}. {c.source.attribution}
          </li>
        ))}
      </ul>
      <h2>Supported open datasets</h2>
      <ul>
        {DATASET_SOURCES.map((s) => (
          <li key={s.id}>
            <a href={s.url} className="text-brand-dark underline" rel="noreferrer" target="_blank">
              {s.dataset}
            </a>{" "}
            — {s.license}. {s.attribution}
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-600">
        Material derived from CC BY-SA sources is shared under the same license. Sentence audio from Tatoeba is only imported when the contributor’s license permits it.
      </p>
      <h2>Speech</h2>
      <p>Pronunciation uses your browser’s built-in speech voices until recorded native audio is added.</p>
    </>
  );
}
