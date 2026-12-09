import React from 'react';
import { Pressable, Text, View, ActivityIndicator } from 'react-native';
import { PALETTE } from '@/theme/tokens';

type ButtonVariant = 'primary' | 'sage' | 'outline' | 'danger';

interface CyberButtonProps {
  label: string;
  sublabel?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: React.ReactNode;
  rightCode?: string;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

export function CyberButton({
  label,
  sublabel,
  onPress,
  variant = 'primary',
  icon,
  rightCode,
  loading = false,
  disabled = false,
  className = '',
}: CyberButtonProps) {
  const styles: Record<
    ButtonVariant,
    { container: string; text: string; sub: string; loader: string }
  > = {
    primary: {
      container: 'bg-signal-500 border border-signal-400 active:bg-signal-600',
      text: 'text-carbon-950',
      sub: 'text-carbon-950/75',
      loader: PALETTE.carbon[950],
    },
    sage: {
      container: 'bg-sage-200 border border-sage-100 active:bg-sage-300',
      text: 'text-carbon-950',
      sub: 'text-carbon-950/75',
      loader: PALETTE.carbon[950],
    },
    outline: {
      container: 'bg-carbon-850 border border-carbon-600 active:bg-carbon-800',
      text: 'text-sage-200',
      sub: 'text-sage-400',
      loader: PALETTE.sage[200],
    },
    danger: {
      container: 'bg-signal-950 border border-telemetry-alert/60 active:bg-signal-900',
      text: 'text-telemetry-alert',
      sub: 'text-sage-400',
      loader: PALETTE.telemetry.alert,
    },
  };

  const current = styles[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={`rounded-xs px-4 py-3.5 flex-row items-center justify-between ${
        current.container
      } ${disabled ? 'opacity-50' : ''} ${className}`}
    >
      <View className="flex-row items-center gap-3 flex-1">
        {loading ? (
          <ActivityIndicator size="small" color={current.loader} />
        ) : (
          icon
        )}
        <View className="flex-1">
          <Text
            className={`font-display text-sm uppercase tracking-[1.2px] ${current.text}`}
          >
            {label}
          </Text>
          {sublabel ? (
            <Text className={`font-mono text-[10px] mt-0.5 ${current.sub}`}>
              {sublabel}
            </Text>
          ) : null}
        </View>
      </View>

      {rightCode ? (
        <Text className={`font-mono-bold text-[11px] tracking-[1.5px] ${current.sub}`}>
          {rightCode}
        </Text>
      ) : null}
    </Pressable>
  );
}
