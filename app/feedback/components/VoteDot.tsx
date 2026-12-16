import type { ComponentProps } from 'react';
import Tooltip from '@/app/components/Tooltip';

/** One quality vote as a colored dot: big for ±3, primary for positive, white for 0, `negativeColor` for negative. */
const VoteDot = ({ vote, size, negativeColor = 'var(--secondary)', placement = 'top' }: {
  vote: { type: string; weight: number };
  /** Diameter in px of a ±3 dot; other weights get half. */
  size: number;
  negativeColor?: string;
  placement?: ComponentProps<typeof Tooltip>['placement'];
}) => {
  const px = Math.abs(vote.weight) === 3 ? size : size / 2;
  const color = vote.weight > 0 ? 'var(--primary)' : vote.weight === 0 ? '#fff' : negativeColor;
  const tooltip = `${vote.type} (${vote.weight > 0 ? '+' : ''}${vote.weight})`;
  return (
    <Tooltip content={tooltip} placement={placement}>
      <span
        className="inline-block rounded-full"
        role="img"
        aria-label={tooltip}
        style={{ width: `${px}px`, height: `${px}px`, backgroundColor: color }}
      />
    </Tooltip>
  );
};

export default VoteDot;
