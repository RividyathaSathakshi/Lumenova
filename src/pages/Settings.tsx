import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Cpu, Database, FileSpreadsheet, Globe, HardDrive, MessageCircle, ScrollText, ShieldCheck, Trash } from 'lucide-react';
import { ConfirmDialog, Notice, PageHeader } from '../components/ui';
import { Reveal } from '../components/Reveal';
import { clearRecords, storageAvailable, useRecords } from '../lib/records';
import { clearJournal, useJournal } from '../lib/journal';
import { exportJournalCsv } from '../lib/export';
import { exportCsv } from '../lib/export';
import { ServerStatus } from '../components/ServerStatus';

function Block({ id, icon, title, children }: { id?: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <section id={id} className="card card-pad scroll-mt-24">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-lavender-100 text-lavender-700">{icon}</span>
          <h2 className="h3">{title}</h2>
        </div>
        <div className="mt-4 flex flex-col gap-3 text-sm leading-relaxed text-ink-2">{children}</div>
      </section>
    </Reveal>
  );
}

function usedBytes() {
  try {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('lumenova')) n += (localStorage.getItem(k)?.length ?? 0) * 2;
    }
    return n;
  } catch {
    return 0;
  }
}

export default function Settings() {
  const records = useRecords();
  const journal = useJournal();
  const [confirm, setConfirm] = useState(false);
  const { hash } = useLocation();
  const available = storageAvailable();
  const kb = Math.round(usedBytes() / 1024);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Settings & Privacy" title="Your data, your control">
        How Lumenova handles your information, and what it can and cannot do.
      </PageHeader>

      <Block icon={<HardDrive size={18} aria-hidden />} title="Your records">
        <p>
          Results and notes are stored in this browser&apos;s local storage on this device. There is no account and no
          cloud copy, so records do not sync to other devices or browsers, and clearing your browser data deletes them.
        </p>
        {!available && <Notice kind="warning">Browser storage is blocked here, for example in a private window. Results will not be saved.</Notice>}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-lavender-50 p-4">
          <Database size={18} className="text-lavender-600" aria-hidden />
          <p className="flex-1 text-sm">
            <span className="font-semibold">{records.length}</span> record{records.length === 1 ? '' : 's'} and{' '}
            <span className="font-semibold">{journal.length}</span> journal entr{journal.length === 1 ? 'y' : 'ies'} saved · about {kb} KB
          </p>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!records.length} onClick={() => exportCsv(records)}>
            <FileSpreadsheet size={14} aria-hidden /> Export CSV
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!journal.length} onClick={() => exportJournalCsv(journal)}>
            <FileSpreadsheet size={14} aria-hidden /> Export journal
          </button>
          <button type="button" className="btn btn-secondary btn-sm text-rose-700" disabled={!records.length && !journal.length} onClick={() => setConfirm(true)}>
            <Trash size={14} aria-hidden /> Clear all
          </button>
        </div>
      </Block>

      <Block id="services" icon={<Globe size={18} aria-hidden />} title="Connected services">
        <ul className="flex flex-col gap-3">
          <li className="flex gap-3">
            <Cpu size={16} className="mt-1 shrink-0 text-lavender-600" aria-hidden />
            <span>
              <strong>Roboflow</strong> runs our YOLO26s detection model. When you tap Analyse on a urine strip, a resized
              copy of the photo is sent through the Lumenova server function to Roboflow to find the pads. Lumenova does
              not keep the photo on a server.
            </span>
          </li>
          <li className="flex gap-3">
            <MessageCircle size={16} className="mt-1 shrink-0 text-lavender-600" aria-hidden />
            <span>
              <strong>Google Gemini</strong> answers Ask Lumenova questions. Your messages, and readings only if you tick
              the share option, are sent to Gemini. Conversations are not saved by Lumenova.
            </span>
          </li>
          <li className="flex gap-3">
            <Globe size={16} className="mt-1 shrink-0 text-lavender-600" aria-hidden />
            <span>
              <strong>OpenStreetMap</strong> (Nominatim and Overpass) provides nearby places and map tiles. Your location
              or the area you type is sent to these services when you search.
            </span>
          </li>
        </ul>
        <p className="text-xs text-ink-3">
          Ovulation photos and pad colour matching (Culori, CIELAB and CIEDE2000) are processed on your device. Where a
          service is not connected, Lumenova says so instead of showing made up results.
        </p>
        <div className="rounded-2xl bg-lavender-50/70 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-4">Live status</p>
          <ServerStatus />
        </div>
      </Block>

      <Block icon={<Cpu size={18} aria-hidden />} title="How the analysis works">
        <p>
          <strong>Detection:</strong> our own YOLO26s model (<code>sathakshi2-gmail-com/lumenova-strips-1-yolo26s-t1</code>,
          Roboflow project lumenova-strips, version 1) finds the strip and the glucose and ketone pads. It was trained with
          transfer learning on 513 strip photos combined from public Roboflow and Kaggle datasets (duplicates removed,
          labels reduced to strip, glucose and ketone), split 70/20/10 and augmented three times. If it fails, the public
          model <code>urine-test-strips-main/24</code> is used as a backup and the result says so.
        </p>
        <p>
          On the 53 held out test photos, Roboflow's evaluation reports mAP50 98.1% and mAP50-95 75.8%; precision and
          recall are 100% and 100% for glucose and 100% and 96.3% for ketone. These numbers measure how well the pads are
          located, not how accurate a health reading is. Most training photos come from one source, so photos taken with
          other phones or in different light may do worse. Pads found with less than 50% confidence are not read; you are
          asked to retake the photo or enter the reading manually.
        </p>
        <p>
          <strong>Colour:</strong> the centre half of each pad is averaged and compared with a reference chart using the
          CIEDE2000 difference in CIELAB colour space. The chart is approximate, and strip brands differ.
        </p>
        <p>
          <strong>Ovulation:</strong> darkness is the average of one minus luminance around each line you mark, and the
          T/C ratio is grouped as Low (below 0.8), Rising (0.8 to 1.0) or Peak (1.0 or above). These cut offs are not
          clinically validated.
        </p>
      </Block>

      <Block icon={<ShieldCheck size={18} aria-hidden />} title="Safety">
        <p>
          Lumenova is a student health technology project. It is not a medical device, it does not diagnose any condition,
          and it never prescribes medicines or treatments. AI generated explanations are general information only.
        </p>
        <p>
          Always follow the instructions that came with your test kit, and talk to a healthcare professional about your
          results. If you feel very unwell, contact your local emergency services.
        </p>
      </Block>

      <Block icon={<ScrollText size={18} aria-hidden />} title="Terms of use">
        <p>
          Lumenova is provided free and as is, without warranty. Readings can be wrong because of lighting, timing, camera
          processing or kit differences. Do not change any treatment based on Lumenova alone.
        </p>
      </Block>

      <ConfirmDialog
        open={confirm}
        title="Clear all your data?"
        confirmLabel="Clear everything"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          clearRecords();
          clearJournal();
        }}
      >
        Every saved result, calendar entry, lifestyle log and note in this browser will be permanently removed.
      </ConfirmDialog>
    </div>
  );
}
