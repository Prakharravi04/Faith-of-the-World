import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

interface MobileControlsProps {
  onMove: (forward: number, strafe: number) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ onMove }) => {
  const btnStyle: React.CSSProperties = {
    width: 44,
    height: 44,
    borderRadius: 12,
    border: '1px solid rgba(0,0,0,0.12)',
    background: 'rgba(255,255,255,0.88)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#141416',
    touchAction: 'none',
    userSelect: 'none',
  };

  const bindTouch = (fwd: number, str: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onMove(fwd, str);
    },
    onPointerUp: () => onMove(0, 0),
    onPointerLeave: () => onMove(0, 0),
    onPointerCancel: () => onMove(0, 0),
  });

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 22,
        left: 16,
        zIndex: 22,
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 44px)',
        gridTemplateRows: 'repeat(2, 44px)',
        gap: 6,
      }}
      aria-label="Mobile movement controls"
    >
      <div />
      <button type="button" style={btnStyle} {...bindTouch(1, 0)} aria-label="Move forward">
        <ArrowUp size={18} />
      </button>
      <div />
      <button type="button" style={btnStyle} {...bindTouch(0, 1)} aria-label="Move left">
        <ArrowLeft size={18} />
      </button>
      <button type="button" style={btnStyle} {...bindTouch(-1, 0)} aria-label="Move backward">
        <ArrowDown size={18} />
      </button>
      <button type="button" style={btnStyle} {...bindTouch(0, -1)} aria-label="Move right">
        <ArrowRight size={18} />
      </button>
    </div>
  );
};
