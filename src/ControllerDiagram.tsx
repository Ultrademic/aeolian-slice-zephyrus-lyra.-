import React from 'react';

// A picture of a standard controller (Backbone-style phone controller) plus a
// simple list of what each button does. Pure SVG + HTML, no image files.

const LABEL = '#E0F7FF';

const ROWS: Array<[string, string, string]> = [
  ['D-pad / Left stick', 'Move', '#A8FFD2'],
  ['A (bottom)', 'Jump (hold to glide)', '#2CE88A'],
  ['B (right)', 'Gale Dash', '#FF4F93'],
  ['X (left)', 'Harmonic Pulse', '#A355F5'],
  ['Y (top)', 'Anchor Lyra', '#E0F7FF'],
  ['LB (left bumper)', 'Starlight Ward', '#E0F7FF'],
  ['RB (right bumper)', 'Lumen Sight', '#E0F7FF'],
  ['LT (left trigger)', "Lyra's Heal", '#2CE88A'],
  ['RT (right trigger)', 'Wind Blade slice', '#A8FFD2'],
  ['Start', 'Pause menu', '#A8FFD2'],
];

function ControllerSvg() {
  return (
    <svg viewBox="0 0 300 130" className="w-full h-auto" role="img" aria-label="Standard controller: D-pad and left stick on the left, A B X Y on the right, LB and RB on top, Start in the middle">
      <path
        d="M60 28 Q30 28 22 62 Q16 98 40 114 Q58 126 72 100 L88 84 L212 84 L228 100 Q242 126 260 114 Q284 98 278 62 Q270 28 240 28 Z"
        fill="#1B1438" stroke="#5B2A9D" strokeWidth={2}
      />
      <rect x={52} y={16} width={50} height={12} rx={5} fill="#39286E" stroke="#A355F5" />
      <rect x={198} y={16} width={50} height={12} rx={5} fill="#39286E" stroke="#A355F5" />
      <rect x={56} y={5} width={42} height={9} rx={4} fill="#188054" stroke="#2CE88A" />
      <rect x={202} y={5} width={42} height={9} rx={4} fill="#188054" stroke="#2CE88A" />
      <text x={77} y={12} fill={LABEL} fontSize={6} textAnchor="middle" fontWeight={700}>LT</text>
      <text x={223} y={12} fill={LABEL} fontSize={6} textAnchor="middle" fontWeight={700}>RT</text>
      <text x={77} y={25} fill={LABEL} fontSize={8} textAnchor="middle" fontWeight={700}>LB</text>
      <text x={223} y={25} fill={LABEL} fontSize={8} textAnchor="middle" fontWeight={700}>RB</text>
      <g fill="#39286E" stroke="#A8FFD2" strokeWidth={1}>
        <rect x={62} y={38} width={13} height={37} rx={2} />
        <rect x={50} y={50} width={37} height={13} rx={2} />
      </g>
      <circle cx={100} cy={80} r={12} fill="#2A1D56" stroke="#A8FFD2" strokeWidth={1.5} />
      <circle cx={100} cy={80} r={6} fill="#39286E" />
      <g fontWeight={700} fontSize={9} textAnchor="middle">
        <circle cx={232} cy={42} r={9} fill="#2A1D56" stroke="#E0F7FF" />
        <text x={232} y={45} fill={LABEL}>Y</text>
        <circle cx={214} cy={58} r={9} fill="#2A1D56" stroke="#A355F5" />
        <text x={214} y={61} fill={LABEL}>X</text>
        <circle cx={250} cy={58} r={9} fill="#2A1D56" stroke="#FF4F93" />
        <text x={250} y={61} fill={LABEL}>B</text>
        <circle cx={232} cy={74} r={9} fill="#188054" stroke="#2CE88A" />
        <text x={232} y={77} fill={LABEL}>A</text>
      </g>
      <rect x={168} y={54} width={20} height={8} rx={4} fill="#39286E" stroke="#A8FFD2" />
      <text x={178} y={74} fill={LABEL} fontSize={7} textAnchor="middle" fontWeight={700}>START</text>
    </svg>
  );
}

export function ControllerDiagram() {
  return (
    <div className="w-full flex flex-col sm:flex-row items-center gap-2">
      <div className="w-full sm:w-1/2 max-w-[300px]">
        <ControllerSvg />
      </div>
      <table className="w-full sm:w-1/2 text-[10px] sm:text-xs text-left border-collapse">
        <tbody>
          {ROWS.map(([btn, action, color]) => (
            <tr key={btn} className="border-b border-[#39286E]/60 last:border-0">
              <td className="py-0.5 pr-2 font-bold whitespace-nowrap" style={{color}}>{btn}</td>
              <td className="py-0.5 text-[#E0F7FF]/90">{action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
