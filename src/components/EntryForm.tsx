import { useState, type FormEvent } from 'react';
import { Save, Trash, X } from 'lucide-react';
import {
  deleteEntry,
  KIND_LABEL,
  saveEntry,
  SYMPTOMS,
  today,
  type Day,
  type EntryInput,
  type EntryKind,
  type Flow,
  type JournalEntry,
} from '../lib/journal';
import { Notice } from './ui';

function Scale({ label, value, onChange, low, high }: { label: string; value: number; onChange: (n: number) => void; low: string; high: string }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex items-center gap-2">
        <span className="hidden w-14 text-right text-[11px] text-ink-4 sm:inline">{low}</span>
        <div role="radiogroup" aria-label={label} className="flex flex-1 gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={value === n} className="chip min-w-0 flex-1 justify-center px-0" onClick={() => onChange(n)}>
              {n}
            </button>
          ))}
        </div>
        <span className="hidden w-14 text-[11px] text-ink-4 sm:inline">{high}</span>
      </div>
      <p className="mt-1 text-[11px] text-ink-4 sm:hidden">1 = {low.toLowerCase()}, 5 = {high.toLowerCase()}</p>
    </fieldset>
  );
}

export function EntryForm({
  kinds,
  initial,
  defaultDate,
  onDone,
}: {
  kinds: EntryKind[];
  initial?: JournalEntry;
  defaultDate?: Day;
  onDone?: () => void;
}) {
  const [kind, setKind] = useState<EntryKind>(initial?.kind ?? kinds[0]);
  const [date, setDate] = useState<Day>(initial?.date ?? defaultDate ?? today());
  const [note, setNote] = useState(initial?.note ?? '');
  const [flow, setFlow] = useState<Flow>(initial?.kind === 'period' ? initial.flow : 'medium');
  const [symptoms, setSymptoms] = useState<string[]>(initial?.kind === 'symptom' ? initial.symptoms : []);
  const [hours, setHours] = useState(initial?.kind === 'sleep' ? String(initial.hours) : '');
  const [quality, setQuality] = useState(initial?.kind === 'sleep' ? initial.quality : 3);
  const [glasses, setGlasses] = useState(initial?.kind === 'hydration' ? String(initial.glasses) : '');
  const [mood, setMood] = useState(initial?.kind === 'mood' ? initial.mood : 3);
  const [stress, setStress] = useState(initial?.kind === 'mood' ? initial.stress : 3);
  const [energy, setEnergy] = useState(initial?.kind === 'mood' ? (initial.energy ?? 3) : 3);
  const [minutes, setMinutes] = useState(initial?.kind === 'activity' ? String(initial.minutes) : '');
  const [activity, setActivity] = useState(initial?.kind === 'activity' ? initial.activity : 'Walking');
  const [text, setText] = useState(initial?.kind === 'note' ? initial.text : '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!date || date > today()) return setError('Choose a date that is today or earlier.');
    const base = { id: initial?.id, createdAt: initial?.createdAt, date, note: note.trim() || undefined };
    const num = (v: string) => Number(v.replace(',', '.'));
    let entry: EntryInput;
    switch (kind) {
      case 'period':
        entry = { ...base, kind, flow };
        break;
      case 'symptom':
        if (!symptoms.length) return setError('Choose at least one symptom.');
        entry = { ...base, kind, symptoms };
        break;
      case 'sleep':
        if (!(num(hours) > 0 && num(hours) <= 24)) return setError('Enter hours of sleep between 0 and 24.');
        entry = { ...base, kind, hours: num(hours), quality };
        break;
      case 'hydration':
        if (!(Number.isInteger(num(glasses)) && num(glasses) >= 0 && num(glasses) <= 40)) return setError('Enter a whole number of glasses, from 0 to 40.');
        entry = { ...base, kind, glasses: num(glasses) };
        break;
      case 'mood':
        entry = { ...base, kind, mood, stress, energy };
        break;
      case 'activity':
        if (!(num(minutes) > 0 && num(minutes) <= 1440)) return setError('Enter active minutes greater than 0.');
        entry = { ...base, kind, minutes: Math.round(num(minutes)), activity: activity.trim() || 'Activity' };
        break;
      case 'note':
        if (!text.trim()) return setError('Write a note first.');
        entry = { ...base, kind, text: text.trim() };
        break;
    }
    if (!saveEntry(entry)) return setError('Your browser could not save this entry. Storage may be full or blocked.');
    setSaved(true);
    if (!initial) {
      setHours('');
      setGlasses('');
      setMinutes('');
      setText('');
      setNote('');
      setSymptoms([]);
    }
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" aria-label={initial ? `Edit ${KIND_LABEL[kind]}` : 'Add entry'}>
      {!initial && kinds.length > 1 && (
        <div role="tablist" aria-label="Entry type" className="flex flex-wrap gap-1.5">
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={k === kind}
              className="chip"
              onClick={() => {
                setKind(k);
                setError('');
                setSaved(false);
              }}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}

      <div>
        <label className="label" htmlFor="entry-date">Date</label>
        <input id="entry-date" type="date" className="input" value={date} max={today()} onChange={(e) => { setDate(e.target.value); setSaved(false); }} />
      </div>

      {kind === 'period' && (
        <fieldset>
          <legend className="label">Flow</legend>
          <div role="radiogroup" aria-label="Flow" className="flex flex-wrap gap-1.5">
            {(['spotting', 'light', 'medium', 'heavy'] as Flow[]).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={flow === f} className="chip capitalize" onClick={() => setFlow(f)}>
                {f}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-3">Log each day of your period. Spotting is not counted as a period start.</p>
        </fieldset>
      )}

      {kind === 'symptom' && (
        <fieldset>
          <legend className="label">Symptoms</legend>
          <div className="flex flex-wrap gap-1.5">
            {SYMPTOMS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={symptoms.includes(s)}
                className="chip"
                onClick={() => setSymptoms((list) => (list.includes(s) ? list.filter((x) => x !== s) : [...list, s]))}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {kind === 'sleep' && (
        <>
          <div>
            <label className="label" htmlFor="sleep-hours">Hours slept</label>
            <input id="sleep-hours" className="input" inputMode="decimal" placeholder="For example 7.5" value={hours} onChange={(e) => setHours(e.target.value)} />
          </div>
          <Scale label="Sleep quality" value={quality} onChange={setQuality} low="Poor" high="Great" />
        </>
      )}

      {kind === 'hydration' && (
        <div>
          <label className="label" htmlFor="glasses">Glasses of water (about 250 ml each)</label>
          <input id="glasses" className="input" inputMode="numeric" placeholder="For example 6" value={glasses} onChange={(e) => setGlasses(e.target.value)} />
        </div>
      )}

      {kind === 'mood' && (
        <>
          <Scale label="Mood" value={mood} onChange={setMood} low="Low" high="Good" />
          <Scale label="Stress" value={stress} onChange={setStress} low="Calm" high="High" />
          <Scale label="Energy" value={energy} onChange={setEnergy} low="Drained" high="Energetic" />
        </>
      )}

      {kind === 'activity' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="act-type">Activity</label>
            <input id="act-type" className="input" list="act-list" value={activity} onChange={(e) => setActivity(e.target.value)} />
            <datalist id="act-list">
              {['Walking', 'Running', 'Cycling', 'Yoga', 'Swimming', 'Strength training', 'Dancing', 'Sport'].map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label" htmlFor="act-min">Minutes</label>
            <input id="act-min" className="input" inputMode="numeric" placeholder="For example 30" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </div>
        </div>
      )}

      {kind === 'note' ? (
        <div>
          <label className="label" htmlFor="note-text">Note</label>
          <textarea id="note-text" rows={3} maxLength={500} className="input resize-none" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      ) : (
        <div>
          <label className="label" htmlFor="entry-note">Note <span className="font-normal text-ink-4">(optional)</span></label>
          <input id="entry-note" className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      )}

      {error && <Notice kind="warning">{error}</Notice>}
      {saved && !error && !onDone && <p role="status" className="text-xs font-semibold text-sage-700">Saved</p>}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary">
          <Save size={16} aria-hidden /> {initial ? 'Save changes' : `Save ${KIND_LABEL[kind].toLowerCase()}`}
        </button>
        {initial && (
          <button
            type="button"
            className="btn btn-secondary text-rose-700"
            onClick={() => {
              deleteEntry(initial.id);
              onDone?.();
            }}
          >
            <Trash size={16} aria-hidden /> Delete
          </button>
        )}
        {onDone && (
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            <X size={16} aria-hidden /> Cancel
          </button>
        )}
      </div>
    </form>
  );
}
