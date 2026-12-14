import React from 'react';
import { CrosshairSettings } from '../types/sensitivity';

interface CrosshairSvgProps {
  settings: CrosshairSettings;
  size?: number;
}

export const CrosshairSvg: React.FC<CrosshairSvgProps> = ({ settings, size = 64 }) => {
  const c = size / 2;
  const ot = settings.outlines ? settings.outlineThickness : 0;

  const renderRectWithOutline = (
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    opacity: number
  ) => (
    <g key={key}>
      {settings.outlines && (
        <rect
          x={x - ot}
          y={y - ot}
          width={w + ot * 2}
          height={h + ot * 2}
          fill="#000000"
          fillOpacity={settings.outlineOpacity * opacity}
        />
      )}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={settings.color}
        fillOpacity={opacity}
      />
    </g>
  );

  const renderArmGroup = (
    prefix: string,
    length: number,
    thickness: number,
    offset: number,
    opacity: number
  ) => {
    const halfT = thickness / 2;
    return (
      <>
        {/* Top */}
        {renderRectWithOutline(
          `${prefix}-t`,
          c - halfT,
          c - offset - length,
          thickness,
          length,
          opacity
        )}
        {/* Bottom */}
        {renderRectWithOutline(
          `${prefix}-b`,
          c - halfT,
          c + offset,
          thickness,
          length,
          opacity
        )}
        {/* Left */}
        {renderRectWithOutline(
          `${prefix}-l`,
          c - offset - length,
          c - halfT,
          length,
          thickness,
          opacity
        )}
        {/* Right */}
        {renderRectWithOutline(
          `${prefix}-r`,
          c + offset,
          c - halfT,
          length,
          thickness,
          opacity
        )}
      </>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="select-none overflow-visible"
      aria-hidden="true"
    >
      {settings.outerLines &&
        settings.outerLength > 0 &&
        settings.outerThickness > 0 &&
        renderArmGroup(
          'outer',
          settings.outerLength,
          settings.outerThickness,
          settings.outerOffset,
          settings.outerOpacity
        )}

      {settings.innerLines &&
        settings.innerLength > 0 &&
        settings.innerThickness > 0 &&
        renderArmGroup(
          'inner',
          settings.innerLength,
          settings.innerThickness,
          settings.innerOffset,
          settings.innerOpacity
        )}

      {settings.centerDot &&
        settings.centerDotSize > 0 &&
        renderRectWithOutline(
          'dot',
          c - settings.centerDotSize / 2,
          c - settings.centerDotSize / 2,
          settings.centerDotSize,
          settings.centerDotSize,
          settings.centerDotOpacity
        )}
    </svg>
  );
};
