import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

interface SqlPreviewBoxProps {
  sql: string;
  label?: string;
  onCopy?: () => void;
}

const SQL_KEYWORDS = new Set([
  'CREATE',
  'ALTER',
  'DROP',
  'USER',
  'ROLE',
  'IDENTIFIED',
  'WITH',
  'BY',
  'ACCOUNT',
  'LOCK',
  'UNLOCK',
  'GRANT',
  'REVOKE',
  'ON',
  'TO',
  'FROM',
  'OPTION',
  'ALL',
  'PRIVILEGES',
  'SET',
  'GLOBAL',
  'SESSION',
  'DEFAULT',
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'SHOW',
  'WHERE',
  'AND',
  'OR',
  'AS',
  'MAX_QUERIES_PER_HOUR',
  'MAX_UPDATES_PER_HOUR',
  'MAX_CONNECTIONS_PER_HOUR',
  'MAX_USER_CONNECTIONS',
]);

function highlightSqlTokens(line: string) {
  const tokens = line.split(/(\s+|'[^']*'|`[^`]*`|[(),;])/g).filter(Boolean);
  return tokens.map((tok, i) => {
    const upper = tok.toUpperCase();
    if (tok.startsWith("'") && tok.endsWith("'")) {
      return (
        <span key={i} className="text-emerald-600 dark:text-emerald-400">
          {tok}
        </span>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <span key={i} className="text-amber-700 dark:text-amber-300">
          {tok}
        </span>
      );
    }
    if (SQL_KEYWORDS.has(upper)) {
      return (
        <span key={i} className="font-medium text-blue-600 dark:text-blue-400">
          {tok}
        </span>
      );
    }
    if (/^\d+$/.test(tok)) {
      return (
        <span key={i} className="text-violet-600 dark:text-violet-400">
          {tok}
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export function SqlPreviewBox({
  sql,
  label = 'SQL алдын ала қарау',
  onCopy,
}: SqlPreviewBoxProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2 dark:border-zinc-800">
        <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Көшірілді</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Көшіру</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-slate-800 dark:text-zinc-200">
        {sql.split('\n').map((line, idx) => (
          <div key={idx}>{highlightSqlTokens(line)}</div>
        ))}
      </pre>
    </div>
  );
}
