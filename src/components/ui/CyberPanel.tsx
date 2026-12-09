import React from 'react';
import { View, Text, ViewProps } from 'react-native';
import { HazardStripes } from './RadarLogo';
import { PALETTE } from '@/theme/tokens';

type PanelVariant = 'carbon' | 'recessed' | 'orange' | 'sage' | 'ghost-orange';

interface CyberPanelProps extends ViewProps {
  variant?: PanelVariant;
  code?: string;
  tag?: string;
  showStripes?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function CyberPanel({
  variant = 'carbon',
  code,
  tag,
  showStripes = false,
  className = '',
  children,
  ...rest
}: CyberPanelProps) {
  const containerStyles: Record<PanelVariant, string> = {
    carbon: 'bg-carbon-850 border border-carbon-700',
    recessed: 'bg-carbon-950 border border-carbon-700',
    orange: 'bg-signal-500 border border-signal-400',
    sage: 'bg-sage-200 border border-sage-100',
    'ghost-orange': 'bg-signal-900/70 border border-signal-500/40',
  };

  const isLightFill = variant === 'orange' || variant === 'sage';
  const metaTextClass = isLightFill ? 'text-carbon-950/80' : 'text-sage-400';
  const dividerClass = isLightFill ? 'border-carbon-950/20' : 'border-carbon-700';
  const stripeColor = isLightFill
    ? PALETTE.carbon[950]
    : variant === 'ghost-orange'
      ? PALETTE.signal[500]
      : PALETTE.sage[400];

  const hasHeader = Boolean(code || tag || showStripes);

  return (
    <View
      className={`rounded-sm overflow-hidden ${containerStyles[variant]} ${className}`}
      {...rest}
    >
      {hasHeader && (
        <View
          className={`flex-row items-center justify-between gap-3 px-3.5 py-2 border-b ${dividerClass}`}
        >
          <View className="flex-row items-center gap-2.5 flex-1 overflow-hidden">
            {showStripes && <HazardStripes color={stripeColor} width={46} height={7} count={7} />}
            {tag && (
              <Text
                numberOfLines={1}
                className={`font-mono text-[10px] uppercase tracking-[1.4px] flex-1 ${metaTextClass}`}
              >
                {tag}
              </Text>
            )}
          </View>
          {code && (
            <Text className={`font-mono-bold text-[10px] tracking-[1.4px] shrink-0 ${metaTextClass}`}>
              {code}
            </Text>
          )}
        </View>
      )}
      <View className="p-4">{children}</View>
    </View>
  );
}
