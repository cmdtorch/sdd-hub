import { useId } from 'react';
import type { TeamRef } from '../teams/api';

/** "Team: All teams | Billing | Mobile | …" — a segmented radio group; `''` is "All teams". */
export function TeamFilter({
  teams,
  value,
  onChange,
  label,
  allLabel,
}: {
  teams: TeamRef[];
  value: string;
  onChange: (teamId: string) => void;
  label: string;
  allLabel: string;
}) {
  const labelId = useId();
  const name = useId();
  const options = [{ id: '', name: allLabel }, ...teams];
  return (
    <div className="admin-filters__team">
      <span id={labelId} className="admin-filters__label">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="segmented">
        {options.map((option) => (
          <label key={option.id || 'all'} className="segmented__option">
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            <span className="segmented__label">{option.name}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
