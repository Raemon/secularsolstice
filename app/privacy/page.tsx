import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import PageTitle from '../components/PageTitle';

export const metadata: Metadata = {
  title: 'Privacy Policy – Secular Solstice',
};

const CONTACT_EMAIL = 'raemon777@gmail.com';

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <h2 className="text-white">{title}</h2>
    {children}
  </section>
);

// markdown-content gives the body the Garamond reading style of the homepage and song READMEs
const PrivacyPage = () => (
  <main className="markdown-content mx-auto max-w-2xl px-6 pb-12 flex flex-col gap-8 text-gray-300">
    <header className="flex flex-col gap-2">
      <PageTitle>Privacy Policy</PageTitle>
      <p className="text-sm text-gray-400 text-center">Last updated December 14, 2026</p>
    </header>

    <p>
      This site hosts songs, speeches and programs for Secular Solstice gatherings, and lets people vote and comment
      on them. It collects as little about you as it can, and never sells or shares it for advertising.
    </p>

    <Section title="What we store">
      <ul className="list-disc pl-6 flex flex-col gap-2">
        <li><strong className="text-white">Your account:</strong> a username and, if you set one, a password. Passwords are stored only as a one-way hash.</li>
        <li><strong className="text-white">Email address:</strong> only if you give us one or sign in with Google. It&apos;s used to recognize you when you sign in, and isn&apos;t shown to other users or used to send you marketing.</li>
        <li><strong className="text-white">Google sign-in:</strong> if you use it, we receive your name, email address and Google account ID from Google. We don&apos;t get your Google password or access to anything else in your Google account.</li>
        <li><strong className="text-white">What you contribute:</strong> votes, comments, songs, versions, programs and uploaded files, along with the username they were made under.</li>
        <li><strong className="text-white">Which programs you&apos;ve performed</strong>, if you mark them.</li>
      </ul>
      <p>
        If you vote or comment without signing in, the site creates a guest account with a randomly generated name.
        Your browser remembers which account is yours using local storage. The site uses no advertising or analytics
        trackers.
      </p>
    </Section>

    <Section title="What's public">
      <p>
        Songs, versions and programs are public, credited to the username that made them, and are included in daily
        public backups. Public votes and comments are shown on the site, but which account cast a given vote is not
        exposed. Your email address and password are never public.
      </p>
    </Section>

    <Section title="Services we rely on">
      <p>Your data is stored and processed by the services that run the site:</p>
      <ul className="list-disc pl-6 flex flex-col gap-2">
        <li>Vercel (hosting) and Neon (database)</li>
        <li>Vercel Blob, Cloudflare R2 and Backblaze B2 (file storage and backups)</li>
        <li>Google (only if you choose to sign in with Google)</li>
        <li>Anthropic (only if you use the Claude assistant; what you send it is processed to generate a reply)</li>
      </ul>
    </Section>

    <Section title="Deleting your data">
      <p>
        To have your account, email address or contributions removed, email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-link hover:underline">{CONTACT_EMAIL}</a>.
        Songs and programs already included in public backups may persist in those copies.
      </p>
    </Section>

    <Section title="Contact">
      <p>
        Questions about this policy go to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-link hover:underline">{CONTACT_EMAIL}</a>.
        If this policy changes, the date above will change with it.
      </p>
    </Section>
  </main>
);

export default PrivacyPage;
