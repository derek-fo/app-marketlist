import React from 'react';
import { Pressable, View, Text } from 'react-native';

interface CyberSwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  label: string;
  description?: string;
  code?: string;
}

/**
 * Tactile industrial toggle row matching the blocky hardware instrumentation aesthetic.
 */
export function CyberSwitch({
  value,
  onValueChange,
  label,
  description,
  code,
}: CyberSwitchProps) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      className="flex-row items-center justify-between py-3.5 border-b border-carbon-700/70"
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      aria-checked={value}
    >
      <View className="flex-1 pr-4">
        <View className="flex-row items-center gap-2">
          {code ? (
            <Text className="font-mono text-[10px] text-signal-500 tracking-[1px]">
              {code}
            </Text>
          ) : null}
          <Text className="font-sans-semibold text-sm text-sage-100">
            {label}
          </Text>
        </View>
        {description ? (
          <Text className="font-sans text-xs text-sage-400 mt-1 leading-relaxed">
            {description}
          </Text>
        ) : null}
      </View>

      {/* Industrial dual-chamber toggle */}
      <View
        className={`flex-row items-center p-0.5 rounded-xs border ${
          value
            ? 'bg-carbon-950 border-signal-500'
            : 'bg-carbon-950 border-carbon-600'
        }`}
      >
        <View
          className={`px-2 py-1 rounded-[2px] ${
            !value ? 'bg-carbon-700' : 'bg-transparent'
          }`}
        >
          <Text
            className={`font-mono-bold text-[10px] tracking-[1px] ${
              !value ? 'text-sage-200' : 'text-sage-500'
            }`}
          >
            OFF
          </Text>
        </View>
        <View
          className={`px-2 py-1 rounded-[2px] ${
            value ? 'bg-signal-500' : 'bg-transparent'
          }`}
        >
          <Text
            className={`font-mono-bold text-[10px] tracking-[1px] ${
              value ? 'text-carbon-950' : 'text-sage-500'
            }`}
          >
            ON
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
