import { Fragment } from "react";
import { Icon } from "@/components/Icon";

/** Tiny safe markdown subset: **bold** and *italic*. No HTML injection. */
export function Md({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : p.startsWith("*") && p.endsWith("*") && p.length > 2 ? (
          <em key={i}>{p.slice(1, -1)}</em>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export interface TipData {
  id: string;
  title: string;
  body: string;
  table: { headers: string[]; rows: string[][] } | null;
}

export function TipCard({ tip }: { tip: TipData }) {
  return (
    <article className="card" id={`tip-${tip.id}`}>
      <h3 className="h2 mb-1 flex items-center gap-2">
        <Icon name="bulb" size={18} className="text-honey" /> {tip.title}
      </h3>
      <p className="leading-relaxed">
        <Md text={tip.body} />
      </p>
      {tip.table && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {tip.table.headers.map((h, i) => (
                  <th key={i} scope="col" className="border-b-2 border-slate-200 p-2 text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tip.table.rows.map((r, i) => (
                <tr key={i} className="odd:bg-paper">
                  {r.map((c, j) => (
                    <td key={j} className="p-2">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
