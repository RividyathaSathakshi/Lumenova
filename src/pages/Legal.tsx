import { PageHeader } from '../components/PageHeader';

function LegalPage({ eyebrow, title, sections }: { eyebrow: string; title: string; sections: { h: string; p: string }[] }) {
  return (
    <div className="mx-auto max-w-hero px-4 pb-20 pt-32">
      <PageHeader eyebrow={eyebrow} title={title} />
      <div className="mt-8 flex flex-col gap-8">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="title-2">{s.h}</h2>
            <p className="body-3 mt-2 text-ink-2">{s.p}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function Privacy() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="Your data stays yours"
      sections={[
        { h: 'No account', p: 'Lumenova has no signup and no login. We do not ask for your name, email or phone number.' },
        { h: 'Your photo', p: 'When you tap Analyse, your photo is sent over an encrypted connection to our detection model, hosted by Roboflow, only to locate the test pads. Lumenova does not store the photo on any server.' },
        { h: 'Your results', p: 'Results and a small thumbnail are saved in your browser storage on this device so you can see your history. You can delete them at any time from the History page, or by clearing your browser data.' },
        { h: 'Ovulation tests', p: 'LH strip photos are analysed entirely on your phone and are never uploaded.' },
        { h: 'No tracking', p: 'We do not use advertising trackers or sell any data.' },
      ]}
    />
  );
}

export function Terms() {
  return (
    <LegalPage
      eyebrow="Terms"
      title="Terms of use"
      sections={[
        { h: 'Not a medical device', p: 'Lumenova is an informational tool. It is not a medical device and does not provide a diagnosis. Always consult a healthcare professional about your health.' },
        { h: 'Accuracy', p: 'Results depend on the strip, the timing, the lighting and your camera. Readings can be wrong. Do not change any treatment or medication based on Lumenova alone.' },
        { h: 'Emergencies', p: 'If you feel unwell, or think you may have a medical emergency, contact your local emergency services right away.' },
        { h: 'Free service', p: 'Lumenova is provided free and as is, without any warranty. We may change or stop the service at any time.' },
      ]}
    />
  );
}
