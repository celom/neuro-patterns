import { useMemo } from 'react';
import { highlight } from 'sugar-high';

interface CodeBlockProps {
  code: string;
  /** Extra Tailwind classes on the outer wrapper */
  className?: string;
}

export function CodeBlock({ code, className = '' }: CodeBlockProps) {
  const html = useMemo(() => highlight(code), [code]);
  const lines = useMemo(() => html.split('\n'), [html]);

  return (
    <div className={`sh-theme bg-[#0c0f14] overflow-x-auto ${className}`}>
      <div className="p-4">
        <table className="text-[11px] leading-[1.7] font-mono border-collapse">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i}>
                <td className="select-none text-right pr-4 text-slate-700 align-top w-8 whitespace-nowrap">
                  {i + 1}
                </td>
                <td
                  className="whitespace-pre"
                  dangerouslySetInnerHTML={{ __html: line || '\u00a0' }}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
