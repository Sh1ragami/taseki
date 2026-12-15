import React from "react";

interface MarkdownViewerProps {
  markdown: string;
  repoOwner?: string;
  repoName?: string;
}

function resolveRepoImageUrl(src: string, repoOwner?: string, repoName?: string): string {
  const trimmed = src.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (repoOwner && repoName && repoOwner !== "local" && repoOwner !== "anonymous") {
    const clean = trimmed.replace(/^\.?\//, "");
    return `https://raw.githubusercontent.com/${repoOwner}/${repoName}/HEAD/${clean}`;
  }
  return trimmed;
}

/** Render inline markdown: bold, inline code, links, images */
function renderInline(text: string, repoOwner?: string, repoName?: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Match ![alt](url) | [label](url) | **bold** | `code`
  const re = /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(<span key={k++}>{text.slice(last, m.index)}</span>);
    }
    if (m[2] !== undefined && m[3] !== undefined) {
      // Image
      const src = resolveRepoImageUrl(m[3], repoOwner, repoName);
      parts.push(
        <img
          key={k++}
          src={src}
          alt={m[2]}
          className="inline-block max-h-24 rounded my-1 border border-white/10"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
      );
    } else if (m[4] !== undefined && m[5] !== undefined) {
      // Link
      parts.push(
        <a
          key={k++}
          href={m[5]}
          target="_blank"
          rel="noreferrer"
          className="text-sky-400 hover:underline font-semibold"
        >
          {m[4]}
        </a>
      );
    } else if (m[6] !== undefined) {
      // Bold
      parts.push(
        <strong key={k++} className="font-black text-white">
          {m[6]}
        </strong>
      );
    } else if (m[7] !== undefined) {
      // Inline code
      parts.push(
        <code
          key={k++}
          className="px-1.5 py-0.5 rounded bg-white/10 text-amber-200 font-mono text-[11px]"
        >
          {m[7]}
        </code>
      );
    }
    last = m.index + m[0].length;
  }

  if (last < text.length) {
    parts.push(<span key={k++}>{text.slice(last)}</span>);
  }
  return parts;
}

/**
 * Clean, lightweight GitHub-style Markdown README renderer.
 * Strips raw HTML <picture>/<source>/<div> wrappers while cleanly displaying
 * headings, lists, links, bold text, code blocks, and resolved repository images.
 */
export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({
  markdown,
  repoOwner,
  repoName,
}) => {
  // Preprocess common GitHub HTML tags (<picture>, <source>, <img src="...">, <br>)
  const cleaned = markdown
    .replace(/\r\n/g, "\n")
    .replace(/<picture[^>]*>[\s\S]*?<img[^>]*src=["']([^"']+)["'][^>]*alt=["']([^"']*)["'][^>]*\/?>[\s\S]*?<\/picture>/gi, "![$2]($1)")
    .replace(/<picture[^>]*>[\s\S]*?<img[^>]*alt=["']([^"']*)["'][^>]*src=["']([^"']+)["'][^>]*\/?>[\s\S]*?<\/picture>/gi, "![$1]($2)")
    .replace(/<img[^>]*src=["']([^"']+)["'][^>]*\/?>/gi, "![]($1)")
    .replace(/<\/?(div|p|span|picture|source|center|align|a|table|tr|td|th|thead|tbody)[^>]*>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n");

  const lines = cleaned.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push(
        <pre
          key={key++}
          className="bg-black/55 border border-white/10 rounded-lg p-3 my-2 overflow-x-auto font-mono text-[11px] text-emerald-200 leading-relaxed"
        >
          {codeLines.join("\n")}
        </pre>
      );
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const content = renderInline(hMatch[2], repoOwner, repoName);
      if (level === 1) {
        blocks.push(
          <h1 key={key++} className="text-lg font-black text-white border-b border-white/15 pb-1.5 mt-2 mb-2">
            {content}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2 key={key++} className="text-sm font-black text-amber-200 mt-3 mb-1.5">
            {content}
          </h2>
        );
      } else {
        blocks.push(
          <h3 key={key++} className="text-xs font-black text-sky-300 mt-2.5 mb-1">
            {content}
          </h3>
        );
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      blocks.push(
        <blockquote
          key={key++}
          className="border-l-2 border-sky-400/60 pl-3 py-0.5 my-1.5 text-xs text-slate-300 italic"
        >
          {renderInline(trimmed.replace(/^>\s*/, ""), repoOwner, repoName)}
        </blockquote>
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      const listItems: React.ReactNode[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, "");
        listItems.push(
          <li key={listItems.length} className="leading-relaxed">
            {renderInline(itemText, repoOwner, repoName)}
          </li>
        );
        i++;
      }
      blocks.push(
        <ul key={key++} className="list-disc list-inside space-y-1 my-1.5 text-xs text-slate-200">
          {listItems}
        </ul>
      );
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(<hr key={key++} className="border-white/15 my-2.5" />);
      i++;
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={key++} className="text-xs text-slate-200 leading-relaxed my-1.5">
        {renderInline(trimmed, repoOwner, repoName)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
};
