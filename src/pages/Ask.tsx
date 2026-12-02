import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Bot, Languages, RotateCcw, ShieldCheck, User } from 'lucide-react';
import { Notice, PageHeader, Segmented } from '../components/ui';
import { ApiError, chat, NotConnectedError, OfflineError, type ChatMessage, type Language } from '../lib/api';
import { syncsToAccount, useSession } from '../lib/session';
import { guideAnswer } from '../lib/guide';
import { getRecord, useRecords } from '../lib/records';
import { recordPlainText } from '../lib/summary';
import { formatDateTime } from '../lib/format';

const COPY: Record<Language, { hello: string; placeholder: string; disclaimer: string; suggestions: string[] }> = {
  en: {
    hello: "Hi, I'm Lumenova. Ask me about test strips and what results generally mean.",
    placeholder: 'Ask about your strips or results',
    disclaimer: 'General information only, not a diagnosis.',
    suggestions: [
      'What does a Trace ketone result mean?',
      'How should I photograph my test strip?',
      'What does a Peak ovulation result mean?',
      'Why can urine strip readings vary?',
    ],
  },
  kn: {
    hello: 'ನಮಸ್ಕಾರ, ನಾನು ಲುಮೆನೋವಾ. ಪರೀಕ್ಷಾ ಪಟ್ಟಿಗಳು ಮತ್ತು ಫಲಿತಾಂಶಗಳ ಸಾಮಾನ್ಯ ಅರ್ಥದ ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ.',
    placeholder: 'ನಿಮ್ಮ ಪರೀಕ್ಷೆ ಅಥವಾ ಫಲಿತಾಂಶದ ಬಗ್ಗೆ ಕೇಳಿ',
    disclaimer: 'ಸಾಮಾನ್ಯ ಮಾಹಿತಿ ಮಾತ್ರ, ರೋಗನಿರ್ಣಯವಲ್ಲ.',
    suggestions: [
      'ಕೀಟೋನ್ Trace ಫಲಿತಾಂಶ ಎಂದರೆ ಏನು?',
      'ನನ್ನ ಪರೀಕ್ಷಾ ಪಟ್ಟಿಯ ಫೋಟೋ ಹೇಗೆ ತೆಗೆಯಬೇಕು?',
      'ಅಂಡೋತ್ಪತ್ತಿ ಪರೀಕ್ಷೆಯಲ್ಲಿ Peak ಎಂದರೆ ಏನು?',
      'ಮೂತ್ರ ಪರೀಕ್ಷಾ ಪಟ್ಟಿಯ ಫಲಿತಾಂಶಗಳು ಏಕೆ ಬದಲಾಗಬಹುದು?',
    ],
  },
  hi: {
    hello: 'नमस्ते, मैं लुमेनोवा हूँ। टेस्ट स्ट्रिप और उनके परिणामों के सामान्य अर्थ के बारे में मुझसे पूछें।',
    placeholder: 'अपनी स्ट्रिप या परिणाम के बारे में पूछें',
    disclaimer: 'केवल सामान्य जानकारी, निदान नहीं।',
    suggestions: [
      'कीटोन का Trace परिणाम क्या दर्शाता है?',
      'मुझे अपनी टेस्ट स्ट्रिप की फोटो कैसे लेनी चाहिए?',
      'ओव्यूलेशन टेस्ट में Peak का क्या मतलब है?',
      'मूत्र स्ट्रिप के परिणाम क्यों बदल सकते हैं?',
    ],
  },
};

/** Minimal, safe rendering of **bold** and bullet lists from model text. */
function RichText({ text }: { text: string }) {
  const inline = (s: string): ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`l${blocks.length}`} className="list-disc space-y-1 pl-5">
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (bullet) list.push(bullet[1]);
    else {
      flush();
      if (line) blocks.push(<p key={`p${blocks.length}`}>{inline(line.replace(/^#+\s*/, ''))}</p>);
    }
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

function Bubble({ m }: { m: ChatMessage }) {
  const mine = m.role === 'user';
  return (
    <motion.li
      className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${mine ? 'bg-ink text-white' : 'bg-lavender-100 text-lavender-700'}`} aria-hidden>
        {mine ? <User size={16} /> : <Bot size={16} />}
      </span>
      <div
        className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed ${mine ? 'rounded-tr-lg bg-lavender-600 text-white' : 'rounded-tl-lg bg-white text-ink shadow-soft'}`}
      >
        <span className="sr-only">{mine ? 'You said: ' : 'Lumenova said: '}</span>
        {mine ? <p className="whitespace-pre-wrap">{m.text}</p> : <RichText text={m.text} />}
      </div>
    </motion.li>
  );
}

export default function Ask() {
  const [params] = useSearchParams();
  const records = useRecords();
  const [lang, setLang] = useState<Language>('en');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState(params.get('q') ?? '');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ text: string; notConnected?: boolean } | null>(null);
  const linked = params.get('record') ? getRecord(params.get('record')!) : undefined;
  const [share, setShare] = useState(!!linked);
  const listRef = useRef<HTMLUListElement>(null);
  const abort = useRef<AbortController | null>(null);
  const copy = COPY[lang];

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, pending]);

  const session = useSession();
  const account = syncsToAccount(session);
  const shared = linked ? [linked] : records.slice(0, 3);
  const context = share && shared.length ? shared.map(recordPlainText).join('\n') : undefined;

  async function send(text: string) {
    const q = text.trim();
    if (!q || pending) return;
    const next: ChatMessage[] = [...messages, { role: 'user', text: q }];
    setMessages(next);
    setInput('');
    setError(null);
    setPending(true);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      // Signed in: the server reads the selected records itself. Guest: a plain text summary.
      const res = await chat(
        account
          ? { messages: next, language: lang, share_records: share, record_ids: share ? shared.map((r) => r.id) : [] }
          : { messages: next, language: lang, share_records: !!context, context },
        ctrl.signal,
      );
      setMessages((m) => [...m, { role: 'model', text: res.reply }]);
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      if (e instanceof NotConnectedError || e instanceof OfflineError || (e instanceof ApiError && e.code === 'gemini_not_configured')) {
        // No AI on this site: answer from the fixed, reviewed Lumenova guide instead.
        setMessages((m) => [...m, { role: 'model', text: guideAnswer(q) + '\n\nAnswer from the built in Lumenova guide, not AI.' }]);
        return;
      }
      if (false) {
        setError({
          text: 'Ask Lumenova is not connected on this site yet. It needs the Lumenova server with a Gemini API key. Your question has not been answered by anyone, and no reply has been made up.',
          notConnected: true,
        });
      } else {
        setError({ text: e instanceof ApiError ? e.message : 'Lumenova could not answer right now. Please check your connection and try again.' });
      }
    } finally {
      setPending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Ask Lumenova" title="Ask a question">
        Gemini assisted explanations about test strips and results, in simple language.
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
          <Languages size={16} aria-hidden /> Language
        </span>
        <Segmented
          label="Language"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'kn', label: 'ಕನ್ನಡ' },
            { value: 'hi', label: 'हिन्दी' },
          ]}
        />
      </div>

      <section className="card flex min-h-[28rem] flex-col overflow-hidden" aria-label="Conversation">
        <div className="flex-1 overflow-y-auto bg-gradient-to-b from-lavender-50/60 to-white p-4 sm:p-6">
          <ul ref={listRef} className="flex flex-col gap-4" aria-live="polite">
            <Bubble m={{ role: 'model', text: copy.hello }} />
            {messages.map((m, i) => (
              <Bubble key={i} m={m} />
            ))}
            {pending && (
              <li className="flex gap-3" aria-label="Lumenova is writing">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lavender-100 text-lavender-700" aria-hidden>
                  <Bot size={16} />
                </span>
                <div className="flex w-48 flex-col gap-2 rounded-3xl rounded-tl-lg bg-white p-4 shadow-soft">
                  <div className="skeleton h-2.5 w-full" />
                  <div className="skeleton h-2.5 w-3/4" />
                </div>
              </li>
            )}
          </ul>

          <AnimatePresence>
            {messages.length === 0 && (
              <motion.div className="mt-6 grid gap-2 sm:grid-cols-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {copy.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-2xl border border-line bg-white px-4 py-3 text-left text-sm text-ink-2 transition-colors hover:border-lavender-300 hover:bg-lavender-50"
                  >
                    {s}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="border-t border-line bg-white p-3 sm:p-4">
          {error && (
            <div className="mb-3">
              <Notice
                kind="warning"
                action={
                  error.notConnected ? (
                    <Link to="/settings#services" className="btn btn-secondary btn-sm">
                      About connected services
                    </Link>
                  ) : undefined
                }
              >
                {error.text}
              </Notice>
            </div>
          )}
          <form onSubmit={onSubmit} className="flex items-end gap-2">
            <label htmlFor="ask-input" className="sr-only">
              Your question
            </label>
            <textarea
              id="ask-input"
              rows={1}
              maxLength={1000}
              className="input max-h-40 min-h-[48px] resize-none"
              placeholder={copy.placeholder}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <button type="submit" className="btn btn-primary btn-icon h-12 w-12 shrink-0" disabled={!input.trim() || pending} aria-label="Send">
              <ArrowUp size={20} aria-hidden />
            </button>
          </form>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-start gap-2 text-xs text-ink-2">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded accent-lavender-600"
                checked={share}
                disabled={!shared.length}
                onChange={(e) => setShare(e.target.checked)}
              />
              <span>
                Share {linked ? `the result from ${formatDateTime(linked.createdAt)}` : 'my 3 latest results'} with Gemini for context
                {!shared.length && ' (no saved results yet)'}
              </span>
            </label>
            {messages.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => { setMessages([]); setError(null); }}>
                <RotateCcw size={14} aria-hidden /> New conversation
              </button>
            )}
          </div>
        </div>
      </section>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-3">
        <ShieldCheck size={14} className="mt-0.5 shrink-0 text-sage-600" aria-hidden />
        <span>
          {copy.disclaimer} Lumenova does not prescribe medicines or treatments. Your questions are sent to Google Gemini to
          generate a reply, and conversations are not saved.
        </span>
      </p>
    </div>
  );
}
