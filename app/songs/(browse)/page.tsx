import PageTitle from '@/app/components/PageTitle';

// /songs — no selection. The persistent list (in the layout) renders below
// this title. The page must render an element: Next.js scrolls to the top
// of the first element of the new page on navigation, and skips scrolling
// entirely when the page renders nothing.
export default function SongsPage() {
  return <PageTitle>Songs &amp; Speeches</PageTitle>;
}
