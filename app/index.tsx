import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  Alert,
  Platform,
  useColorScheme,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LineChart } from 'react-native-chart-kit';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_WIDTH = SCREEN_WIDTH - 40;

// ═══════════════════════════════════════════════════════════
// THEME SYSTEM
// ═══════════════════════════════════════════════════════════
const DARK_THEME = {
  bg: '#0D0F1A',
  card: '#161929',
  cardBorder: '#242842',
  accent: '#6C63FF',
  accentLight: '#8B83FF',
  accentGlow: 'rgba(108, 99, 255, 0.25)',
  secondary: '#00D4AA',
  secondaryDark: '#00A886',
  danger: '#FF6B6B',
  text: '#EAEAF5',
  textMuted: '#8B8DB0',
  textDim: '#555780',
  inputBg: '#1C1F36',
  inputBorder: '#2E3255',
  resultBg: '#1A2D3A',
  resultBorder: '#00D4AA',
  white: '#FFFFFF',
  chartGradientFrom: '#1A1D35',
  chartGradientTo: '#0F1120',
  chartLine: 'rgba(108, 99, 255, 1)',
  chartLineRgb: '108, 99, 255',
  chartLabel: 'rgba(139, 141, 176, 1)',
  chartLabelRgb: '139, 141, 176',
  chartGrid: 'rgba(139, 141, 176, 0.15)',
  toggleBg: '#2A2D4A',
  toggleKnob: '#EAEAF5',
  shadowColor: '#000000',
};

const LIGHT_THEME = {
  bg: '#F0F2F8',
  card: '#FFFFFF',
  cardBorder: '#E0E3EF',
  accent: '#5B52E0',
  accentLight: '#7B73FF',
  accentGlow: 'rgba(91, 82, 224, 0.15)',
  secondary: '#00B894',
  secondaryDark: '#009B7D',
  danger: '#E05555',
  text: '#1A1D2E',
  textMuted: '#6B6E8A',
  textDim: '#9B9DBB',
  inputBg: '#F7F8FC',
  inputBorder: '#D8DBE9',
  resultBg: '#E8F8F3',
  resultBorder: '#00B894',
  white: '#FFFFFF',
  chartGradientFrom: '#FFFFFF',
  chartGradientTo: '#F0F2F8',
  chartLine: 'rgba(91, 82, 224, 1)',
  chartLineRgb: '91, 82, 224',
  chartLabel: 'rgba(107, 110, 138, 1)',
  chartLabelRgb: '107, 110, 138',
  chartGrid: 'rgba(107, 110, 138, 0.12)',
  toggleBg: '#D8DBE9',
  toggleKnob: '#5B52E0',
  shadowColor: '#8B8DB0',
};

type Theme = typeof DARK_THEME;

// ─── Input Field Config ───────────────────────────────────
interface InputConfig {
  key: string;
  label: string;
  subscript?: string;
  hint: string;
}

const INPUT_FIELDS: InputConfig[] = [
  { key: 'phi1', label: 'φ', subscript: '1', hint: 'Al₂O₃ volume fraction' },
  { key: 'phi2', label: 'φ', subscript: '2', hint: 'Volume fraction' },
  { key: 'dp', label: 'd', subscript: 'p', hint: 'Particle diameter (nm)' },
  { key: 'kbf', label: 'k', subscript: 'bf', hint: 'Base fluid thermal cond.' },
  { key: 'k1', label: 'k', subscript: '1', hint: 'Al₂O₃ thermal cond.' },
  { key: 'k2', label: 'k', subscript: '2', hint: 'Thermal conductivity' },
];

// ─── Calculation Function ─────────────────────────────────
const calculateKNF = (
  phi1: number,
  phi2: number,
  dp: number,
  kbf: number,
  k1: number,
  k2: number
): number => {
  const sqrtDp = Math.sqrt(dp);
  const lnKbf = Math.log(kbf);
  const term1 = 0.0313824998565035 * phi1 * k2;
  const term2 = kbf;
  const numerator = (31.804483 - k1) * (phi1 + phi2);
  const denominator = kbf / (sqrtDp - k1 + k2) + lnKbf;
  const term3 = numerator / denominator;
  return term1 + term2 + term3;
};

// ─── Graph Data Generator ─────────────────────────────────
const generateGraphData = (
  phi1: number,
  phi2: number,
  dp: number,
  kbfCenter: number,
  k1: number,
  k2: number
): { labels: string[]; data: number[] } => {
  const points = 8;
  const spread = kbfCenter * 0.3;
  const step = (2 * spread) / (points - 1);
  const start = Math.max(kbfCenter - spread, 0.01);

  const labels: string[] = [];
  const data: number[] = [];

  for (let i = 0; i < points; i++) {
    const kbfVal = start + i * step;
    if (kbfVal <= 0) continue;
    const sqrtDp = Math.sqrt(dp);
    const denomCheck = kbfVal / (sqrtDp - k1 + k2) + Math.log(kbfVal);
    if (denomCheck === 0 || !isFinite(denomCheck)) continue;
    const knf = calculateKNF(phi1, phi2, dp, kbfVal, k1, k2);
    if (isFinite(knf)) {
      labels.push(kbfVal.toFixed(2));
      data.push(parseFloat(knf.toFixed(4)));
    }
  }

  return { labels, data };
};

// ─── Validation ───────────────────────────────────────────
const validateInputs = (values: Record<string, string>): string | null => {
  for (const field of INPUT_FIELDS) {
    const val = values[field.key];
    if (!val || val.trim() === '') {
      return `Please enter a value for ${field.label}${field.subscript || ''}`;
    }
    if (isNaN(Number(val))) {
      return `${field.label}${field.subscript || ''} must be a number`;
    }
  }
  const dp = Number(values.dp);
  if (dp <= 0) return 'dₚ must be greater than 0 (sqrt error)';
  const kbf = Number(values.kbf);
  if (kbf <= 0) return 'k_bf must be greater than 0 (log error)';
  return null;
};

// ═══════════════════════════════════════════════════════════
// THEME TOGGLE COMPONENT
// ═══════════════════════════════════════════════════════════
const ThemeToggle = ({
  isDark,
  onToggle,
  colors,
}: {
  isDark: boolean;
  onToggle: () => void;
  colors: Theme;
}) => (
  <TouchableOpacity
    onPress={onToggle}
    activeOpacity={0.7}
    style={[toggleStyles.container, { backgroundColor: colors.toggleBg }]}
  >
    <View
      style={[
        toggleStyles.knob,
        {
          backgroundColor: colors.toggleKnob,
          transform: [{ translateX: isDark ? 2 : 26 }],
        },
      ]}
    >
      <Text style={toggleStyles.icon}>{isDark ? '🌙' : '☀️'}</Text>
    </View>
  </TouchableOpacity>
);

const toggleStyles = StyleSheet.create({
  container: {
    width: 52,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
  },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 13,
  },
});

// ═══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════
export default function CalculatorScreen() {
  const systemScheme = useColorScheme();
  const [isDark, setIsDark] = useState(systemScheme !== 'light');
  const colors = isDark ? DARK_THEME : LIGHT_THEME;

  const [inputs, setInputs] = useState<Record<string, string>>({
    phi1: '',
    phi2: '',
    dp: '',
    kbf: '',
    k1: '',
    k2: '',
  });
  const [result, setResult] = useState<number | null>(null);
  const [graphData, setGraphData] = useState<{
    labels: string[];
    data: number[];
  } | null>(null);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const handleInputChange = useCallback((key: string, value: string) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleCalculate = useCallback(() => {
    const error = validateInputs(inputs);
    if (error) {
      Alert.alert('Validation Error', error);
      return;
    }
    const phi1 = Number(inputs.phi1);
    const phi2 = Number(inputs.phi2);
    const dp = Number(inputs.dp);
    const kbf = Number(inputs.kbf);
    const k1 = Number(inputs.k1);
    const k2 = Number(inputs.k2);

    const sqrtDp = Math.sqrt(dp);
    const denom = kbf / (sqrtDp - k1 + k2) + Math.log(kbf);
    if (denom === 0 || !isFinite(denom)) {
      Alert.alert(
        'Math Error',
        'Denominator evaluates to zero or infinity. Please check k₁, k₂, dₚ values.'
      );
      return;
    }

    const knf = calculateKNF(phi1, phi2, dp, kbf, k1, k2);
    if (!isFinite(knf)) {
      Alert.alert('Math Error', 'Result is not a finite number. Check inputs.');
      return;
    }
    setResult(knf);
    const gData = generateGraphData(phi1, phi2, dp, kbf, k1, k2);
    if (gData.data.length > 1) {
      setGraphData(gData);
    } else {
      setGraphData(null);
    }
  }, [inputs]);

  const resetFields = useCallback(() => {
    setInputs({ phi1: '', phi2: '', dp: '', kbf: '', k1: '', k2: '' });
    setResult(null);
    setGraphData(null);
  }, []);

  // ── Memoized chart config ─────────────────────────────────
  const chartConfig = useMemo(
    () => ({
      backgroundColor: colors.card,
      backgroundGradientFrom: colors.chartGradientFrom,
      backgroundGradientTo: colors.chartGradientTo,
      decimalPlaces: 3,
      color: (opacity = 1) => `rgba(${colors.chartLineRgb}, ${opacity})`,
      labelColor: (opacity = 1) => `rgba(${colors.chartLabelRgb}, ${opacity})`,
      style: { borderRadius: 16 },
      propsForDots: {
        r: '5',
        strokeWidth: '2',
        stroke: colors.accentLight,
      },
      propsForBackgroundLines: {
        strokeDasharray: '4 6',
        stroke: colors.chartGrid,
      },
    }),
    [colors]
  );

  // ── Dynamic styles ────────────────────────────────────────
  const ds = useMemo(() => createDynamicStyles(colors), [colors]);

  // ── Render ────────────────────────────────────────────────
  return (
    <View style={[s.container, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Header ──────────────────────────────── */}
        <View style={s.header}>
          <View style={s.headerTop}>
            <Text style={s.headerIcon}>⚛</Text>
            <ThemeToggle isDark={isDark} onToggle={toggleTheme} colors={colors} />
          </View>
          <Text style={[s.headerTitle, { color: colors.text }]}>
            Nanofluid Thermal{'\n'}Conductivity Calculator
          </Text>
          <Text style={[s.headerSubtitle, { color: colors.textMuted }]}>
            Symbolic Regression Model for Hybrid Nanofluids
          </Text>
        </View>

        {/* ── Input Section ───────────────────────── */}
        <View style={[s.card, ds.card]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>
            📐  Input Parameters
          </Text>
          <View style={s.inputGrid}>
            {INPUT_FIELDS.map((field) => (
              <View key={field.key} style={s.inputWrapper}>
                <View style={s.labelRow}>
                  <Text style={[s.inputLabel, { color: colors.accentLight }]}>
                    {field.label}
                    {field.subscript ? (
                      <Text style={[s.subscript, { color: colors.accentLight }]}>
                        {field.subscript}
                      </Text>
                    ) : null}
                  </Text>
                  <Text style={[s.inputHint, { color: colors.textDim }]}>
                    {field.hint}
                  </Text>
                </View>
                <TextInput
                  style={[
                    s.textInput,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.inputBorder,
                      color: colors.text,
                    },
                  ]}
                  value={inputs[field.key]}
                  onChangeText={(val: string) =>
                    handleInputChange(field.key, val)
                  }
                  placeholder="0.00"
                  placeholderTextColor={colors.textDim}
                  keyboardType="numeric"
                  returnKeyType="done"
                />
              </View>
            ))}
          </View>
        </View>

        {/* ── Buttons ───────────────────────────────── */}
        <View style={s.buttonRow}>
          <TouchableOpacity
            style={[
              s.calculateBtn,
              {
                backgroundColor: colors.accent,
                shadowColor: colors.accent,
              },
            ]}
            onPress={handleCalculate}
            activeOpacity={0.8}
          >
            <Text style={s.calculateBtnText}>⚡  Calculate</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.resetBtn, { borderColor: colors.danger }]}
            onPress={resetFields}
            activeOpacity={0.8}
          >
            <Text style={[s.resetBtnText, { color: colors.danger }]}>
              ↺  Reset
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Result Card ──────────────────────────── */}
        {result !== null && (
          <View
            style={[
              s.resultCard,
              {
                backgroundColor: colors.resultBg,
                borderColor: colors.resultBorder,
                shadowColor: colors.secondary,
              },
            ]}
          >
            <Text style={[s.resultLabel, { color: colors.textMuted }]}>
              Calculated Thermal Conductivity
            </Text>
            <View style={s.resultValueRow}>
              <Text style={[s.resultVar, { color: colors.secondary }]}>k</Text>
              <Text style={[s.resultSub, { color: colors.secondary }]}>nf</Text>
              <Text style={[s.resultEquals, { color: colors.textMuted }]}>
                {' = '}
              </Text>
              <Text style={[s.resultValue, { color: colors.secondary }]}>
                {result.toFixed(6)}
              </Text>
            </View>
            <Text style={[s.resultUnit, { color: colors.textDim }]}>
              W/(m·K)
            </Text>
          </View>
        )}

        {/* ── Graph Section ────────────────────────── */}
        {graphData && graphData.data.length > 1 && (
          <View style={[s.card, ds.card]}>
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              📈  Thermal Conductivity Variation
            </Text>
            <Text style={[s.graphSubtitle, { color: colors.textMuted }]}>
              k_bf  vs  k_nf
            </Text>
            <View style={s.chartContainer}>
              <LineChart
                data={{
                  labels: graphData.labels,
                  datasets: [
                    {
                      data: graphData.data,
                      color: (opacity = 1) =>
                        `rgba(${colors.chartLineRgb}, ${opacity})`,
                      strokeWidth: 3,
                    },
                  ],
                }}
                width={CHART_WIDTH}
                height={240}
                yAxisSuffix=""
                yAxisInterval={1}
                chartConfig={chartConfig}
                bezier
                style={s.chart}
                fromZero={false}
                withInnerLines
                withOuterLines={false}
                withVerticalLabels
                withHorizontalLabels
              />
            </View>
            <View style={s.axisLabels}>
              <Text style={[s.axisLabel, { color: colors.textDim }]}>
                x-axis: k_bf →
              </Text>
              <Text style={[s.axisLabel, { color: colors.textDim }]}>
                y-axis: k_nf ↑
              </Text>
            </View>
          </View>
        )}

        {/* ── Formula Section ─────────────────────── */}
        <View style={[s.card, ds.card]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>
            📜  Formula Used
          </Text>

          {/* ── k_nf = header ── */}
          <View style={s.fmlHeader}>
            <Text style={[s.fmlKnf, { color: colors.secondary }]}>k</Text>
            <Text style={[s.fmlKnfSub, { color: colors.secondary }]}>nf</Text>
            <Text style={[s.fmlEq, { color: colors.textMuted }]}> = </Text>
            <Text style={[s.fmlTermLabel, { color: colors.textDim }]}>
              Term 1  +  Term 2  +  Term 3
            </Text>
          </View>

          {/* ── Term 1 ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.accent }]}>
              <Text style={s.fmlBadgeText}>Term 1</Text>
            </View>
            <View style={s.fmlTermContent}>
              <Text style={[s.fmlConst, { color: colors.accent }]}>
                0.0313824998565035
              </Text>
              <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
              <Text style={[s.fmlVar, { color: colors.secondary }]}>φ</Text>
              <Text style={[s.fmlVarSub, { color: colors.secondary }]}>1</Text>
              <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
              <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
              <Text style={[s.fmlVarSub, { color: colors.secondary }]}>2</Text>
            </View>
          </View>

          {/* ── Plus separator ── */}
          <View style={s.fmlPlusSep}>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
            <Text style={[s.fmlPlusIcon, { color: colors.accent, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>+</Text>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
          </View>

          {/* ── Term 2 ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.secondary }]}>
              <Text style={s.fmlBadgeText}>Term 2</Text>
            </View>
            <View style={s.fmlTermContent}>
              <Text style={[s.fmlVar, { color: colors.secondary, fontSize: 20 }]}>k</Text>
              <Text style={[s.fmlVarSub, { color: colors.secondary }]}>bf</Text>
            </View>
          </View>

          {/* ── Plus separator ── */}
          <View style={s.fmlPlusSep}>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
            <Text style={[s.fmlPlusIcon, { color: colors.accent, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>+</Text>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
          </View>

          {/* ── Term 3 (Main Fraction) ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.accentLight }]}>
              <Text style={s.fmlBadgeText}>Term 3</Text>
            </View>

            {/* ── NUMERATOR ── */}
            <View style={s.fmlFracSection}>
              <Text style={[s.fmlFracLabel, { color: colors.textDim }]}>
                NUMERATOR
              </Text>
              <View style={s.fmlFracRow}>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
                <Text style={[s.fmlConst, { color: colors.accent }]}>31.804483</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> − </Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>1</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>φ</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>1</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> + </Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>φ</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>2</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
              </View>
            </View>

            {/* ── MAIN FRACTION BAR ── */}
            <View style={[s.fmlMainBar, { backgroundColor: colors.accent }]} />

            {/* ── DENOMINATOR ── */}
            <View style={s.fmlFracSection}>
              <Text style={[s.fmlFracLabel, { color: colors.textDim }]}>
                DENOMINATOR
              </Text>
              <View style={s.fmlDenomRow}>
                {/* Inner fraction:  k_bf / (√dp − k1 + k2) */}
                <View style={s.fmlInnerFrac}>
                  {/* Inner numerator */}
                  <View style={s.fmlInnerFracNum}>
                    <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                    <Text style={[s.fmlVarSub, { color: colors.secondary }]}>bf</Text>
                  </View>
                  {/* Inner fraction bar */}
                  <View style={[s.fmlInnerBar, { backgroundColor: colors.textMuted }]} />
                  {/* Inner denominator */}
                  <View style={s.fmlInnerFracDen}>
                    <Text style={[s.fmlSymbol, { color: colors.accentLight }]}>√</Text>
                    <Text style={[s.fmlVar, { color: colors.secondary }]}>d</Text>
                    <Text style={[s.fmlVarSub, { color: colors.secondary }]}>p</Text>
                    <Text style={[s.fmlOp, { color: colors.textMuted }]}> − </Text>
                    <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                    <Text style={[s.fmlVarSub, { color: colors.secondary }]}>1</Text>
                    <Text style={[s.fmlOp, { color: colors.textMuted }]}> + </Text>
                    <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                    <Text style={[s.fmlVarSub, { color: colors.secondary }]}>2</Text>
                  </View>
                </View>

                {/* Plus sign between inner fraction and ln */}
                <Text style={[s.fmlDenomPlus, { color: colors.textMuted }]}> + </Text>

                {/* ln(k_bf) */}
                <View style={s.fmlLnGroup}>
                  <Text style={[s.fmlSymbol, { color: colors.accentLight }]}>ln</Text>
                  <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
                  <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                  <Text style={[s.fmlVarSub, { color: colors.secondary }]}>bf</Text>
                  <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
                </View>
              </View>
            </View>
          </View>
        </View>


        <View style={[s.footer, { borderTopColor: colors.cardBorder }]}>
          <Text style={[s.footerText, { color: colors.textDim }]}>
            Nanofluid Thermal Conductivity Calculator
          </Text>
          <Text style={[s.footerSubtext, { color: colors.textDim }]}>
            Symbolic Regression Model · Al₂O₃ Hybrid Nanofluid
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════
// DYNAMIC STYLES (theme-dependent)
// ═══════════════════════════════════════════════════════════
const createDynamicStyles = (colors: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
    },
  });

// ═══════════════════════════════════════════════════════════
// STATIC STYLES (theme-independent)
// ═══════════════════════════════════════════════════════════
const s = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 48,
    paddingBottom: 40,
  },

  // ── Header ─────────────────────────────────
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  headerTop: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerIcon: {
    fontSize: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.5,
    lineHeight: 32,
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 6,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  // ── Cards ──────────────────────────────────
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 16,
    letterSpacing: 0.3,
  },

  // ── Input Grid ─────────────────────────────
  inputGrid: {
    gap: 12,
  },
  inputWrapper: {
    marginBottom: 2,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  subscript: {
    fontSize: 11,
  },
  inputHint: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  textInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontWeight: '500',
  },

  // ── Formula (redesigned) ────────────────────
  fmlHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  fmlKnf: {
    fontSize: 24,
    fontWeight: '800',
    fontStyle: 'italic',
  },
  fmlKnfSub: {
    fontSize: 15,
    fontWeight: '700',
  },
  fmlEq: {
    fontSize: 22,
    fontWeight: '600',
  },
  fmlTermLabel: {
    fontSize: 12,
    fontStyle: 'italic',
    letterSpacing: 0.5,
  },

  // Term boxes
  fmlTermBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    paddingTop: 28,
    position: 'relative',
  },
  fmlBadge: {
    position: 'absolute',
    top: -10,
    left: 14,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  fmlBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  fmlTermContent: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    flexWrap: 'wrap',
    paddingVertical: 4,
  },

  // Plus separators between terms
  fmlPlusSep: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  fmlPlusLine: {
    flex: 1,
    height: 1,
  },
  fmlPlusIcon: {
    fontSize: 18,
    fontWeight: '700',
    marginHorizontal: 12,
    width: 30,
    height: 30,
    textAlign: 'center',
    lineHeight: 28,
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
  },

  // Formula text elements
  fmlVar: {
    fontSize: 18,
    fontStyle: 'italic',
    fontWeight: '700',
  },
  fmlVarSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  fmlConst: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  fmlOp: {
    fontSize: 17,
    fontWeight: '500',
  },
  fmlSymbol: {
    fontSize: 17,
    fontWeight: '700',
  },
  fmlBracketLarge: {
    fontSize: 20,
    fontWeight: '300',
  },

  // Fraction sections (Term 3)
  fmlFracSection: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  fmlFracLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  fmlFracRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  fmlMainBar: {
    height: 2.5,
    width: '90%',
    alignSelf: 'center',
    borderRadius: 2,
  },

  // Denominator
  fmlDenomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  fmlDenomPlus: {
    fontSize: 18,
    fontWeight: '600',
    marginHorizontal: 6,
  },
  fmlInnerFrac: {
    alignItems: 'center',
    minWidth: 80,
  },
  fmlInnerFracNum: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingBottom: 4,
  },
  fmlInnerBar: {
    height: 1.5,
    width: '100%',
    borderRadius: 1,
  },
  fmlInnerFracDen: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingTop: 4,
  },
  fmlLnGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },

  // ── Buttons ────────────────────────────────
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  calculateBtn: {
    flex: 2,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  calculateBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  resetBtn: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  resetBtnText: {
    fontSize: 16,
    fontWeight: '600',
  },

  // ── Result Card ────────────────────────────
  resultCard: {
    borderRadius: 20,
    borderWidth: 2,
    padding: 24,
    marginBottom: 16,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 6,
  },
  resultLabel: {
    fontSize: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  resultValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  resultVar: {
    fontSize: 22,
    fontStyle: 'italic',
    fontWeight: '700',
  },
  resultSub: {
    fontSize: 14,
  },
  resultEquals: {
    fontSize: 22,
  },
  resultValue: {
    fontSize: 32,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: -0.5,
  },
  resultUnit: {
    fontSize: 13,
    marginTop: 8,
    letterSpacing: 0.5,
  },

  // ── Chart ──────────────────────────────────
  graphSubtitle: {
    fontSize: 13,
    marginBottom: 16,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  chartContainer: {
    alignItems: 'center',
    borderRadius: 16,
    overflow: 'hidden',
  },
  chart: {
    borderRadius: 16,
  },
  axisLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 8,
  },
  axisLabel: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },

  // ── Footer ─────────────────────────────────
  footer: {
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 20,
    borderTopWidth: 1,
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footerSubtext: {
    fontSize: 11,
    marginTop: 4,
    opacity: 0.6,
  },
});
