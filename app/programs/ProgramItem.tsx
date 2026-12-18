'use client';
import Link from 'next/link';
import MyTooltip from '@/app/components/Tooltip';
import useIsClient from '@/app/hooks/useIsClient';
import { formatRelativeTimestamp } from '@/lib/dateUtils';
import DraftBadge from '@/app/components/DraftBadge';
import type { Program } from './types';

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

type ProgramItemProps = {
  program: Program;
  linkPrefix?: string;
  href?: string;
};

const ProgramItem = ({program, linkPrefix = '/programs', href: hrefOverride}: ProgramItemProps) => {
  const isClient = useIsClient();
  const firstVersionId = program.elementIds[0];
  const href = hrefOverride ?? (firstVersionId
    ? `${linkPrefix}/${program.id}/${firstVersionId}`
    : `${linkPrefix}/${program.id}/script`);
  return (
    <div className="flex items-center bg-black/30 gap-3 pl-3 sm:pl-4 pr-3 sm:pr-4 py-2.5 border-b border-white/10">
      <Link href={href} className="flex-1 text-xl leading-[1.3] font-georgia text-white hover:text-gray-300">
        {program.title}
      </Link>
      {program.draft && <DraftBadge />}
      {program.createdAt && (
        <MyTooltip content={<div>{isClient && formatDate(program.createdAt)}{program.createdBy && ` - ${program.createdBy}`}</div>} placement="left">
          <span className="text-gray-400 text-2xs tabular-nums">{formatRelativeTimestamp(program.createdAt)}</span>
        </MyTooltip>
      )}
    </div>
  );
};

export default ProgramItem;
