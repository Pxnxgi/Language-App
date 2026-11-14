import { CourseSchema, type ParsedCourse } from "../../src/lib/content/types";
import { spanish } from "./es";
import { japanese } from "./ja";

/** All launch courses, validated at import time. */
export const COURSES: ParsedCourse[] = [spanish, japanese].map((c) => CourseSchema.parse(c));

/** Public datasets the import pipeline supports (attribution shown on the Credits page). */
export const DATASET_SOURCES = [
  {
    id: "kaikki",
    dataset: "Kaikki.org (Wiktextract)",
    license: "CC BY-SA 4.0",
    url: "https://kaikki.org/dictionary/rawdata.html",
    attribution: "Wiktionary contributors, processed by Kaikki.org / Wiktextract",
  },
  {
    id: "tatoeba",
    dataset: "Tatoeba",
    license: "CC BY 2.0 FR",
    url: "https://tatoeba.org/en/downloads",
    attribution: "Tatoeba contributors",
  },
  {
    id: "kelly",
    dataset: "KELLY word lists",
    license: "CC BY-NC-SA 2.0",
    url: "https://spraakbanken.gu.se/en/resources/kelly",
    attribution: "Språkbanken Text, University of Gothenburg",
  },
];
