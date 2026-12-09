import React from 'react';
import { View, Text } from 'react-native';
import { RadarLogo } from './RadarLogo';

interface SectionHeaderProps {
  overline: string;
  rightMeta?: string;
  title?: string;
  subtitle?: string;
  showLogo?: boolean;
}

/**
 * Cabeçalho de seção com régua e metadados.
 */
export function SectionHeader({
  overline,
  rightMeta = 'PELOTAS // RS',
  title,
  subtitle,
  showLogo = false,
}: SectionHeaderProps) {
  return (
    <View className="mb-5">
      {/* Top micro metadata bar */}
      <View className="flex-row items-center justify-between pb-2.5 border-b border-sage-200/35">
        <View className="flex-row items-center gap-2">
          <View className="w-2 h-2 rounded-full bg-sage-200" />
          <Text className="font-mono-medium text-[10px] uppercase tracking-[1.8px] text-sage-300">
            {overline}
          </Text>
        </View>
        <Text className="font-mono text-[10px] uppercase tracking-[1.5px] text-sage-400">
          {rightMeta}
        </Text>
      </View>

      {title && (
        <View className="flex-row items-start justify-between mt-3.5">
          <View className="flex-1 pr-3">
            <Text className="font-display text-3xl text-sage-200 tracking-tight leading-tight">
              {title}
            </Text>
            {subtitle ? (
              <Text className="font-sans-medium text-sm text-sage-300 mt-0.5">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {showLogo && (
            <View className="pt-1">
              <RadarLogo size={28} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}
