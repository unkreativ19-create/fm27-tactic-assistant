import type { AssignedSlot } from '../types';

const DUTY_COLOR: Record<string, string> = {
  Defend: '#64748b',
  Support: '#e3b341',
  Attack: '#4c9aff',
};

function surname(name: string): string {
  const parts = name.trim().split(' ');
  return parts.length > 1 ? parts[parts.length - 1] : name;
}

export function Pitch({ xi, formationName }: { xi: AssignedSlot[]; formationName: string }) {
  return (
    <div className="pitch-wrap">
      <svg className="pitch" viewBox="0 0 100 100" role="img" aria-label={`Aufstellung ${formationName}`}>
        <defs>
          <linearGradient id="turf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0e2a1e" />
            <stop offset="100%" stopColor="#0a1d15" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="100" height="100" fill="url(#turf)" />
        {[10, 30, 50, 70, 90].map((y) => (
          <rect key={y} x="0" y={y} width="100" height="10" fill="#ffffff" opacity="0.018" />
        ))}
        <g stroke="#2f6b4f" strokeWidth="0.5" fill="none" opacity="0.85">
          <rect x="3" y="3" width="94" height="94" rx="1" />
          <line x1="3" y1="50" x2="97" y2="50" />
          <circle cx="50" cy="50" r="10" />
          <circle cx="50" cy="50" r="0.9" fill="#2f6b4f" />
          <rect x="26" y="3" width="48" height="14" />
          <rect x="38" y="3" width="24" height="6" />
          <rect x="26" y="83" width="48" height="14" />
          <rect x="38" y="91" width="24" height="6" />
        </g>
        {xi.map((slot) => (
          <g key={slot.slotId}>
            <circle cx={slot.x} cy={100 - slot.y} r="4.4" fill={DUTY_COLOR[slot.duty]} opacity="0.16" />
            <circle cx={slot.x} cy={100 - slot.y} r="3.1" fill="#0c1116" stroke={DUTY_COLOR[slot.duty]} strokeWidth="0.9" />
            <text
              x={slot.x}
              y={100 - slot.y + 1.05}
              textAnchor="middle"
              fontSize="2.5"
              fontWeight="700"
              fill={DUTY_COLOR[slot.duty]}
              fontFamily="Inter, system-ui, sans-serif"
            >
              {slot.roleShort}
            </text>
            <text
              x={slot.x}
              y={100 - slot.y + 6.6}
              textAnchor="middle"
              fontSize="2.4"
              fill="#c8d4e0"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {surname(slot.playerName)}
            </text>
          </g>
        ))}
      </svg>
      <div className="pitch-legend">
        <span><i style={{ background: DUTY_COLOR.Defend }} /> Defend</span>
        <span><i style={{ background: DUTY_COLOR.Support }} /> Support</span>
        <span><i style={{ background: DUTY_COLOR.Attack }} /> Attack</span>
      </div>
    </div>
  );
}
