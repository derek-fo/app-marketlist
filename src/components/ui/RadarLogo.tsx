import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { PALETTE } from '@/theme/tokens';

interface RadarLogoProps {
  size?: number;
  color?: string;
  showCode?: boolean;
  code?: string;
}

/**
 * Emblema geométrico de 6 nós.
 */
export function RadarLogo({
  size = 28,
  color = PALETTE.sage[200],
  showCode = true,
  code = 'R053',
}: RadarLogoProps) {
  const nodes = [
    { cx: 16, cy: 5 },
    { cx: 25.5, cy: 10.5 },
    { cx: 25.5, cy: 21.5 },
    { cx: 16, cy: 27 },
    { cx: 6.5, cy: 21.5 },
    { cx: 6.5, cy: 10.5 },
  ];

  return (
    <View className="flex-row items-center">
      <Svg width={size} height={size} viewBox="0 0 32 32">
        <Circle
          cx="16"
          cy="16"
          r="3.2"
          stroke={PALETTE.signal[500]}
          strokeWidth="1.8"
          fill="none"
        />
        {nodes.map((node, idx) => {
          const next = nodes[(idx + 1) % nodes.length];
          return (
            <React.Fragment key={idx}>
              <Line
                x1={node.cx}
                y1={node.cy}
                x2={next.cx}
                y2={next.cy}
                stroke={color}
                strokeWidth="1.1"
                strokeOpacity={0.45}
              />
              <Circle
                cx={node.cx}
                cy={node.cy}
                r="2.6"
                stroke={color}
                strokeWidth="1.6"
                fill={PALETTE.carbon[900]}
              />
            </React.Fragment>
          );
        })}
      </Svg>

      {showCode && (
        <View className="flex-row items-center ml-2.5">
          <View className="w-[1px] h-4 bg-sage-400/50 mr-2.5" />
          <Text className="font-mono-bold text-xs tracking-[2.5px] text-sage-200">
            {code}
          </Text>
        </View>
      )}
    </View>
  );
}

interface HazardStripesProps {
  color?: string;
  width?: number;
  height?: number;
  count?: number;
}

/**
 * Crisp diagonal technical ticks (/////////) seen on top of the telemetry cards.
 */
export function HazardStripes({
  color = PALETTE.carbon[950],
  width = 68,
  height = 8,
  count = 10,
}: HazardStripesProps) {
  const step = width / count;
  const paths: string[] = [];

  for (let i = 0; i < count; i++) {
    const x = i * step;
    paths.push(`M ${x} ${height} L ${x + step * 0.48} 0`);
  }

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path
        d={paths.join(' ')}
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="square"
      />
    </Svg>
  );
}

/**
 * Decorative horizontal scanlines used behind recessed chassis strips.
 */
export function ChassisScanlines({ lines = 6 }: { lines?: number }) {
  return (
    <View className="w-full gap-1.5 py-1 opacity-35" pointerEvents="none">
      {Array.from({ length: lines }).map((_, idx) => (
        <View key={idx} className="w-full h-[1px] bg-sage-300/30" />
      ))}
    </View>
  );
}
