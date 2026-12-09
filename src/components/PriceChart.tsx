import React, { useState } from 'react';
import { View, Text, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import type { DayPoint } from '@/domain/history';
import { formatBRL } from '@/domain/units';
import { PALETTE } from '@/theme/tokens';

const HEIGHT = 150;
const PAD = { top: 12, bottom: 18, left: 4, right: 4 };

const shortDate = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

/** Linhas de menor preço (vermelho) e mediana (cinza) por dia. Dias sem dado não são ligados. */
export function PriceChart({ points, unitLabel }: { points: DayPoint[]; unitLabel: string }) {
  const [width, setWidth] = useState(0);
  const values = points.flatMap((p) => [p.min, p.median]).filter((v): v is number => v !== undefined);

  if (values.length === 0) {
    return (
      <View className="h-[150px] items-center justify-center border border-dashed border-carbon-600 rounded-xs">
        <Text className="font-mono text-[11px] text-sage-500">Sem preços nos últimos dias.</Text>
      </View>
    );
  }

  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || hi * 0.1 || 1;
  const yMin = lo - span * 0.15;
  const yMax = hi + span * 0.15;
  const innerW = Math.max(1, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * innerH;

  const series = (pick: (p: DayPoint) => number | undefined) =>
    points.map((p, i) => ({ i, v: pick(p) })).filter((p): p is { i: number; v: number } => p.v !== undefined);
  const minSeries = series((p) => p.min);
  const medSeries = series((p) => p.median);
  const toPoints = (s: { i: number; v: number }[]) => s.map((p) => `${x(p.i)},${y(p.v)}`).join(' ');

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View className="flex-row justify-between mb-1">
        <Text className="font-mono text-[10px] text-sage-500">máx {formatBRL(hi)}{unitLabel}</Text>
        <Text className="font-mono text-[10px] text-sage-500">mín {formatBRL(lo)}{unitLabel}</Text>
      </View>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line
              key={f}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={PAD.top + f * innerH}
              y2={PAD.top + f * innerH}
              stroke={PALETTE.carbon[700]}
              strokeWidth={1}
            />
          ))}
          <Polyline points={toPoints(medSeries)} fill="none" stroke={PALETTE.sage[400]} strokeWidth={1.5} strokeDasharray="4 3" />
          <Polyline points={toPoints(minSeries)} fill="none" stroke={PALETTE.signal[500]} strokeWidth={2.2} />
          {minSeries.map((p) => (
            <Circle key={p.i} cx={x(p.i)} cy={y(p.v)} r={2.6} fill={PALETTE.signal[500]} />
          ))}
        </Svg>
      )}
      <View className="flex-row justify-between mt-1">
        <Text className="font-mono text-[10px] text-sage-500">{shortDate(points[0].day)}</Text>
        <View className="flex-row items-center gap-3">
          <View className="flex-row items-center gap-1">
            <View className="w-3 h-[2px] bg-signal-500" />
            <Text className="font-mono text-[10px] text-sage-400">menor</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <View className="w-3 h-[2px] bg-sage-400" />
            <Text className="font-mono text-[10px] text-sage-400">mediana</Text>
          </View>
        </View>
        <Text className="font-mono text-[10px] text-sage-500">{shortDate(points[points.length - 1].day)}</Text>
      </View>
    </View>
  );
}
