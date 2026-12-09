import React, { useState } from 'react';
import { View, Text, TextInput, TextInputProps, Pressable } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { PALETTE } from '@/theme/tokens';

interface CyberInputProps extends TextInputProps {
  label: string;
  fieldCode?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  isPassword?: boolean;
}

export function CyberInput({
  label,
  fieldCode,
  error,
  hint,
  icon,
  isPassword = false,
  ...rest
}: CyberInputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(isPassword);

  const borderClass = error
    ? 'border-telemetry-alert'
    : focused
      ? 'border-signal-500'
      : 'border-carbon-700';

  return (
    <View className="mb-4">
      <View className="flex-row items-center justify-between mb-1.5">
        <Text className="font-mono-medium text-[11px] uppercase tracking-[1.5px] text-sage-300">
          {label}
        </Text>
        {fieldCode && (
          <Text className="font-mono text-[10px] tracking-[1.5px] text-sage-500">
            {fieldCode}
          </Text>
        )}
      </View>

      <View
        className={`flex-row items-center bg-carbon-950 border ${borderClass} rounded-xs overflow-hidden`}
      >
        {/* Left active indicator bar */}
        <View
          className={`w-1 self-stretch ${
            error
              ? 'bg-telemetry-alert'
              : focused
                ? 'bg-signal-500'
                : 'bg-carbon-700'
          }`}
        />

        {icon && <View className="pl-3 pr-1">{icon}</View>}

        <TextInput
          placeholderTextColor={PALETTE.sage[500]}
          secureTextEntry={isPassword ? hidden : false}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          className="flex-1 px-3 py-3.5 font-sans text-sm text-sage-100"
          style={{ outlineStyle: 'none' } as any}
          {...rest}
        />

        {isPassword && (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            className="px-3.5 py-3"
            hitSlop={8}
            accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}
          >
            {hidden ? (
              <Eye size={17} color={PALETTE.sage[400]} />
            ) : (
              <EyeOff size={17} color={PALETTE.signal[500]} />
            )}
          </Pressable>
        )}
      </View>

      {error ? (
        <Text className="font-mono text-[11px] text-telemetry-alert mt-1.5">
          ! {error}
        </Text>
      ) : hint ? (
        <Text className="font-mono text-[10px] text-sage-500 mt-1.5">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
