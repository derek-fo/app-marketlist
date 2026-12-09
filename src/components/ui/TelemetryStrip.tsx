import React from 'react';
import { View, Text } from 'react-native';

export interface TelemetryCell {
  label: string;
  value: string;
  unit?: string;
}

interface TelemetryStripProps {
  brandTitle: string;
  brandSubtitle?: string;
  systemCode?: string;
  cells: [TelemetryCell, TelemetryCell, TelemetryCell] | TelemetryCell[];
  footerBigNumber?: string;
  footerCaption?: string;
}

/**
 * Faixa de telemetria rebaixada (marca + células de valores).
 */
export function TelemetryStrip({
  brandTitle,
  brandSubtitle,
  systemCode = 'PELOTAS // RS',
  cells,
  footerBigNumber,
  footerCaption,
}: TelemetryStripProps) {
  return (
    <View className="bg-carbon-950 border-2 border-carbon-700 rounded-md p-3 overflow-hidden">
      {/* Top micro bar with horizontal scanline grooves */}
      <View className="flex-row items-center justify-between mb-2.5">
        <View className="flex-row items-center gap-2">
          <View className="w-2 h-2 rounded-full bg-signal-500" />
          <Text className="font-mono-bold text-[10px] tracking-[2px] text-sage-200 uppercase">
            {systemCode}
          </Text>
        </View>
        <Text className="font-mono text-[10px] tracking-[1.5px] text-sage-400">
          TELEMETRIA ATIVA
        </Text>
      </View>

      {/* Decorative ribbed line */}
      <View className="w-full h-[1px] bg-carbon-700 mb-2.5" />

      {/* High-contrast solid orange telemetry ribbon */}
      <View className="bg-signal-500 rounded-xs px-3 py-3">
        <View className="flex-row items-center justify-between mb-2 pb-2 border-b border-carbon-950/25">
          <View>
            <Text className="font-display text-sm text-carbon-950 leading-tight">
              {brandTitle}
            </Text>
            {brandSubtitle ? (
              <Text className="font-mono text-[10px] text-carbon-950/80 uppercase tracking-[1px]">
                {brandSubtitle}
              </Text>
            ) : null}
          </View>
          <View className="px-2 py-0.5 bg-carbon-950 rounded-xs">
            <Text className="font-mono-bold text-[10px] text-signal-500 tracking-[1.5px]">
              ONLINE
            </Text>
          </View>
        </View>

        <View className="flex-row items-stretch">
          {cells.map((cell, index) => (
            <View
              key={cell.label}
              className={`flex-1 ${
                index > 0 ? 'pl-3 border-l border-carbon-950/25' : ''
              } ${index < cells.length - 1 ? 'pr-2' : ''}`}
            >
              <View className="flex-row items-baseline gap-1">
                <Text className="font-display text-xl text-carbon-950 tracking-tight">
                  {cell.value}
                </Text>
                {cell.unit ? (
                  <Text className="font-mono-bold text-[10px] text-carbon-950/80 uppercase">
                    {cell.unit}
                  </Text>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                className="font-mono-medium text-[9px] text-carbon-950/85 uppercase tracking-[1px] mt-0.5"
              >
                {cell.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Optional lower chassis readout ("79 Orbital Data System") */}
      {footerBigNumber && (
        <View className="flex-row items-center justify-between mt-2.5 pt-2 border-t border-carbon-800">
          <View className="flex-row items-center gap-3">
            <Text className="font-display text-3xl text-sage-200 tracking-tighter leading-none">
              {footerBigNumber}
            </Text>
            {footerCaption && (
              <Text className="font-mono text-[10px] text-sage-400 leading-tight max-w-[190px]">
                {footerCaption}
              </Text>
            )}
          </View>
          <View className="items-end gap-1">
            <View className="w-10 h-[2px] bg-signal-500" />
            <View className="w-6 h-[2px] bg-sage-400/50" />
          </View>
        </View>
      )}
    </View>
  );
}
