import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { colors, spacing, typography } from '@/theme/tokens';
import { formatPercent } from '@/utils/formatters';
import { formatPeriodShort } from '@/utils/periods';

export interface LineComparisonPoint {
  period: string;
  personalRate: number | null;
  officialRate: number | null;
}

export interface LineComparisonChartProps {
  data: readonly LineComparisonPoint[];
  officialLabel?: string;
  height?: number;
}

const PADDING_LEFT = 46;
const PADDING_RIGHT = 14;
const PADDING_TOP = 14;
const PADDING_BOTTOM = 28;

export function LineComparisonChart({
  data,
  officialLabel = 'IPCA Oficial',
  height = 200,
}: LineComparisonChartProps) {
  const [chartWidth, setChartWidth] = useState<number>(300);

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0) {
      setChartWidth(width);
    }
  };

  const validValues: number[] = [];
  for (const point of data) {
    if (point.personalRate !== null && Number.isFinite(point.personalRate)) {
      validValues.push(point.personalRate);
    }
    if (point.officialRate !== null && Number.isFinite(point.officialRate)) {
      validValues.push(point.officialRate);
    }
  }

  if (data.length === 0 || validValues.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          Dados insuficientes para exibir o gráfico comparativo.
        </Text>
      </View>
    );
  }

  const rawMin = Math.min(...validValues, 0);
  const rawMax = Math.max(...validValues, 0);
  const spread = rawMax - rawMin;
  const paddingVal = spread > 0 ? spread * 0.15 : 0.5;
  const minVal = rawMin - paddingVal;
  const maxVal = rawMax + paddingVal;
  const range = maxVal - minVal > 0 ? maxVal - minVal : 1;

  const plotWidth = Math.max(10, chartWidth - PADDING_LEFT - PADDING_RIGHT);
  const plotHeight = Math.max(10, height - PADDING_TOP - PADDING_BOTTOM);

  const getX = (index: number): number => {
    if (data.length <= 1) {
      return PADDING_LEFT + plotWidth / 2;
    }
    return PADDING_LEFT + (index / (data.length - 1)) * plotWidth;
  };

  const getY = (value: number): number => {
    const ratio = (value - minVal) / range;
    return PADDING_TOP + (1 - ratio) * plotHeight;
  };

  const personalCoords: Array<{ x: number; y: number }> = [];
  const officialCoords: Array<{ x: number; y: number }> = [];

  data.forEach((point, idx) => {
    const x = getX(idx);
    if (point.personalRate !== null && Number.isFinite(point.personalRate)) {
      personalCoords.push({ x, y: getY(point.personalRate) });
    }
    if (point.officialRate !== null && Number.isFinite(point.officialRate)) {
      officialCoords.push({ x, y: getY(point.officialRate) });
    }
  });

  const personalPolyline = personalCoords.map((p) => `${p.x},${p.y}`).join(' ');
  const officialPolyline = officialCoords.map((p) => `${p.x},${p.y}`).join(' ');

  const yTicks = [maxVal, (maxVal + minVal) / 2, minVal];
  const zeroY = getY(0);
  const xLabelIndices =
    data.length <= 3
      ? data.map((_, i) => i)
      : [0, Math.floor((data.length - 1) / 2), data.length - 1];

  return (
    <View onLayout={handleLayout} style={styles.container}>
      <Svg width={chartWidth} height={height}>
        {yTicks.map((tick, index) => {
          const y = getY(tick);
          return (
            <Line
              key={`grid-${index}`}
              x1={PADDING_LEFT}
              y1={y}
              x2={chartWidth - PADDING_RIGHT}
              y2={y}
              stroke={colors.border}
              strokeWidth={1}
            />
          );
        })}

        {zeroY >= PADDING_TOP && zeroY <= PADDING_TOP + plotHeight ? (
          <Line
            x1={PADDING_LEFT}
            y1={zeroY}
            x2={chartWidth - PADDING_RIGHT}
            y2={zeroY}
            stroke={colors.textMuted}
            strokeWidth={1}
            strokeDasharray="3,3"
          />
        ) : null}

        {yTicks.map((tick, index) => (
          <SvgText
            key={`ylabel-${index}`}
            x={PADDING_LEFT - 6}
            y={getY(tick) + 4}
            fontSize={10}
            fill={colors.textSecondary}
            textAnchor="end"
          >
            {formatPercent(tick, false)}
          </SvgText>
        ))}

        {officialCoords.length >= 2 ? (
          <Polyline
            points={officialPolyline}
            fill="none"
            stroke={colors.textMuted}
            strokeWidth={2}
            strokeDasharray="5,4"
          />
        ) : null}

        {officialCoords.map((pt, idx) => (
          <Circle
            key={`off-pt-${idx}`}
            cx={pt.x}
            cy={pt.y}
            r={3}
            fill={colors.textMuted}
          />
        ))}

        {personalCoords.length >= 2 ? (
          <Polyline
            points={personalPolyline}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2.5}
          />
        ) : null}

        {personalCoords.map((pt, idx) => (
          <Circle
            key={`pers-pt-${idx}`}
            cx={pt.x}
            cy={pt.y}
            r={3.5}
            fill={colors.primary}
          />
        ))}

        {xLabelIndices.map((idx) => {
          const point = data[idx];
          if (!point) return null;
          return (
            <SvgText
              key={`xlabel-${idx}`}
              x={getX(idx)}
              y={height - 6}
              fontSize={10}
              fill={colors.textSecondary}
              textAnchor={
                idx === 0
                  ? 'start'
                  : idx === data.length - 1
                    ? 'end'
                    : 'middle'
              }
            >
              {formatPeriodShort(point.period)}
            </SvgText>
          );
        })}
      </Svg>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: colors.primary }]} />
          <Text style={styles.legendText}>Meu IPCA</Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[styles.legendLineDashed, { borderColor: colors.textMuted }]}
          />
          <Text style={styles.legendText}>{officialLabel}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: spacing.xs,
  },
  emptyBox: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingTop: spacing.xs,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLine: {
    width: 16,
    height: 3,
    borderRadius: 2,
  },
  legendLineDashed: {
    width: 16,
    height: 0,
    borderTopWidth: 2,
    borderStyle: 'dashed',
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
