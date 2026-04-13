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
  Image,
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
  { key: 'phi1', label: 'φ', subscript: '1', hint: 'Volume fraction 1 (%)' },
  { key: 'phi2', label: 'φ', subscript: '2', hint: 'Volume fraction 2 (%)' },
  { key: 'T', label: 'T', hint: 'Temperature (°C)' },
  { key: 'dp', label: 'd', subscript: 'p', hint: 'Particle diameter (nm)' },
  { key: 'kp_equiv', label: 'k', subscript: 'p,eq', hint: 'Equiv thermal cond. (W/(m·K))' },
  { key: 'kbf', label: 'k', subscript: 'bf', hint: 'Base fluid thermal cond. (W/(m·K))' },
  { key: 'muf', label: 'μ', subscript: 'f', hint: 'Base fluid viscosity (Pa·s)' },
];

// ─── Calculation Function ─────────────────────────────────
const calculateKNF = (
  phi1: number,
  phi2: number,
  T: number,
  dp: number,
  kp_equiv: number,
  kbf: number,
  muf: number
): number => {
  const logT = Math.log(T);
  const logKp = Math.log(kp_equiv);

  const term1 = (kp_equiv * (phi1 + phi2 * logT + 1.8845743e-5 * dp)) / logKp;
  const term2 = -0.0001564 * kp_equiv;
  const term3 = 1.0001564 * kbf;
  const term4 = -0.018861352 * logT;
  const term5 = 4.2108144683984e-5 / muf;

  return term1 + term2 + term3 + term4 + term5;
};

// ─── Format Helpers ───────────────────────────────────────
const getSuperscript = (exponent: number): string => {
  const superscripts: Record<string, string> = {
    '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
  };
  return exponent.toString().split('').map(char => superscripts[char] || char).join('');
};

// ─── Graph Data Generators ───────────────────────────────

/** Graph 1: Temperature vs knf – vary T, keep everything else fixed */
const generateTempGraphData = (
  phi1: number,
  phi2: number,
  TCenter: number,
  dp: number,
  kp_equiv: number,
  kbf: number,
  muf: number
): { labels: string[]; data: number[] } => {
  const points = 10;
  const spread = TCenter * 0.3;
  const start = Math.max(TCenter - spread, 1);
  const end = TCenter + spread;
  const step = (end - start) / (points - 1);

  const labels: string[] = [];
  const data: number[] = [];

  for (let i = 0; i < points; i++) {
    const TVal = start + i * step;
    if (TVal <= 0) continue;
    const knf = calculateKNF(phi1, phi2, TVal, dp, kp_equiv, kbf, muf);
    if (isFinite(knf)) {
      labels.push(TVal.toFixed(1));
      data.push(parseFloat(knf.toFixed(4)));
    }
  }

  return { labels, data };
};

/** Graph 2: Volume concentration (φ1+φ2) vs knf – vary both fractions proportionally */
const generatePhiGraphData = (
  phi1: number,
  phi2: number,
  T: number,
  dp: number,
  kp_equiv: number,
  kbf: number,
  muf: number
): { labels: string[]; data: number[]; xScaleExp?: number } => {
  const points = 10;
  const phiTotal = phi1 + phi2;
  const ratio = phiTotal > 0 ? phi1 / phiTotal : 0.5; // keep ratio of phi1:phi2 fixed

  // Range: 10% to 200% of current total concentration
  const start = Math.max(phiTotal * 0.1, 0.001);
  const end = phiTotal * 2;
  const step = (end - start) / (points - 1);

  let xScaleExp = 0;
  if (end > 0) xScaleExp = Math.floor(Math.log10(end));
  const useScale = xScaleExp <= -2 || xScaleExp >= 3;
  const scaleMultiplier = Math.pow(10, -xScaleExp);

  const labels: string[] = [];
  const data: number[] = [];

  for (let i = 0; i < points; i++) {
    const phiTot = start + i * step;
    const p1 = phiTot * ratio;
    const p2 = phiTot * (1 - ratio);
    const knf = calculateKNF(p1, p2, T, dp, kp_equiv, kbf, muf);
    if (isFinite(knf)) {
      if (useScale) {
        labels.push((phiTot * scaleMultiplier).toFixed(1));
      } else {
        labels.push(phiTot.toFixed(3));
      }
      data.push(parseFloat(knf.toFixed(4)));
    }
  }

  return { labels, data, xScaleExp: useScale ? xScaleExp : 0 };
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
  const T = Number(values.T);
  if (T <= 0) return 'T must be greater than 0 (log error)';
  const kp_equiv = Number(values.kp_equiv);
  if (kp_equiv <= 0 || kp_equiv === 1) return 'kp_equiv must be > 0 and ≠ 1 (log(kp_equiv) error)';
  const muf = Number(values.muf);
  if (muf === 0) return 'μf cannot be 0';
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
  const [isDark, setIsDark] = useState(false);
  const colors = isDark ? DARK_THEME : LIGHT_THEME;

  const [inputs, setInputs] = useState<Record<string, string>>({
    phi1: '',
    phi2: '',
    T: '',
    dp: '',
    kp_equiv: '',
    kbf: '',
    muf: '',
  });
  const [result, setResult] = useState<number | null>(null);
  const [kbfUsed, setKbfUsed] = useState<number | null>(null);
  const [tempGraphData, setTempGraphData] = useState<{
    labels: string[];
    data: number[];
  } | null>(null);
  const [phiGraphData, setPhiGraphData] = useState<{
    labels: string[];
    data: number[];
    xScaleExp?: number;
  } | null>(null);
  const [isDetailedFormula, setIsDetailedFormula] = useState(false);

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
    const T = Number(inputs.T);
    const dp = Number(inputs.dp);
    const kp_equiv = Number(inputs.kp_equiv);
    const kbf = Number(inputs.kbf);
    const muf = Number(inputs.muf);

    const denom = Math.log(kp_equiv);
    if (denom === 0 || !isFinite(denom)) {
      Alert.alert(
        'Math Error',
        'log(k_p,equiv) evaluates to zero or infinity.'
      );
      return;
    }

    const knf = calculateKNF(phi1, phi2, T, dp, kp_equiv, kbf, muf);
    if (!isFinite(knf)) {
      Alert.alert('Math Error', 'Result is not a finite number. Check inputs.');
      return;
    }
    setResult(knf);
    setKbfUsed(kbf);

    // Graph 1: Temperature vs knf
    const tData = generateTempGraphData(phi1, phi2, T, dp, kp_equiv, kbf, muf);
    setTempGraphData(tData.data.length > 1 ? tData : null);

    // Graph 2: Volume concentration vs knf
    const pData = generatePhiGraphData(phi1, phi2, T, dp, kp_equiv, kbf, muf);
    setPhiGraphData(pData.data.length > 1 ? pData : null);
  }, [inputs]);

  const resetFields = useCallback(() => {
    setInputs({ phi1: '', phi2: '', T: '', dp: '', kp_equiv: '', kbf: '', muf: '' });
    setResult(null);
    setKbfUsed(null);
    setTempGraphData(null);
    setPhiGraphData(null);
  }, []);

  const prefillDemoData = useCallback(() => {
    setInputs({
      phi1: '0.0002',
      phi2: '0.0008',
      T: '10',
      dp: '28.12899',
      kp_equiv: '10.33646',
      kbf: '0.5823',
      muf: '0.000955',
    });
    setResult(null);
    setKbfUsed(null);
    setTempGraphData(null);
    setPhiGraphData(null);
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
        <View style={s.header}>
          <View style={s.headerTop}>
            <View style={s.brandContainer}>
              {/* 👇 Add your circular logo image here! 👇 */}
              {/* 1. Put your image in your app folder, for example in 'assets/images/logo.png' */}
              {/* 2. Un-comment the <Image> below and change the path if necessary */}
              <Image source={require('../assets/images/logo.png')} style={s.headerLogo} />
              
              <Text style={s.brandTitle}>
                <Text style={{ color: colors.text }}>Thermo</Text>
                <Text style={{ color: colors.accent }}>Calco</Text>
              </Text>
            </View>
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
                  <Text style={[s.inputLabel, { color: colors.accent }]}>
                    {field.label}
                    {field.subscript ? (
                      <Text style={[s.subscript, { color: colors.accentLight }]}>
                        {field.subscript}
                      </Text>
                    ) : null}
                  </Text>
                  <Text style={[s.inputHint, { color: colors.textMuted }]}>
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
            style={[s.prefillBtn, { borderColor: colors.secondary }]}
            onPress={prefillDemoData}
            activeOpacity={0.8}
          >
            <Text style={[s.prefillBtnText, { color: colors.secondary }]}>
              Prefill
            </Text>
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
        {result !== null && kbfUsed !== null && (() => {
          const enhancement = ((result - kbfUsed) / kbfUsed) * 100;
          const isPositive = enhancement >= 0;
          const enhColor = isPositive ? colors.secondary : colors.danger;
          const enhBg = isPositive
            ? 'rgba(0, 212, 170, 0.12)'
            : 'rgba(255, 107, 107, 0.12)';
          const enhSymbol = isPositive ? '▲' : '▼';
          return (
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

              {/* ── Enhancement Badge ─────────────── */}
              <View style={[s.enhancementRow, { backgroundColor: enhBg, borderColor: enhColor }]}>
                <Text style={[s.enhancementSymbol, { color: enhColor }]}>{enhSymbol}</Text>
                <Text style={[s.enhancementPct, { color: enhColor }]}>
                  {Math.abs(enhancement).toFixed(2)}%
                </Text>
                <Text style={[s.enhancementLabel, { color: colors.textMuted }]}>
                  {isPositive ? 'enhancement' : 'reduction'}{' '}w.r.t. k
                  <Text style={{ fontSize: 9 }}>bf</Text>
                </Text>
              </View>

              {/* ── kbf reference line ────────────── */}
              <View style={s.kbfRow}>
                <Text style={[s.kbfRefText, { color: colors.textDim }]}>
                  k<Text style={{ fontSize: 9 }}>bf</Text>
                  {' = '}{kbfUsed.toFixed(6)}{' W/(m·K)'}
                </Text>
              </View>
            </View>
          );
        })()}

        {/* ── Graph 1: Temperature vs knf ───────────── */}
        {tempGraphData && tempGraphData.data.length > 1 && (
          <View style={[s.card, ds.card]}>
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              Temperature vs k
              <Text style={{ fontSize: 11 }}>nf</Text>
            </Text>
            <Text style={[s.graphSubtitle, { color: colors.textMuted }]}>
              T (°C)  →  k<Text style={{ fontSize: 10 }}>nf</Text>  (W/m·K)
            </Text>
            <View style={s.chartContainer}>
              <LineChart
                data={{
                  labels: tempGraphData.labels,
                  datasets: [
                    {
                      data: tempGraphData.data,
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
                x-axis: Temperature T (°C) →
              </Text>
              <Text style={[s.axisLabel, { color: colors.textDim }]}>
                y-axis: knf ↑
              </Text>
            </View>
          </View>
        )}

        {/* ── Graph 2: Volume Concentration vs knf ──── */}
        {phiGraphData && phiGraphData.data.length > 1 && (
          <View style={[s.card, ds.card]}>
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              Volume Concentration vs k
              <Text style={{ fontSize: 11 }}>nf</Text>
            </Text>
            <Text style={[s.graphSubtitle, { color: colors.textMuted }]}>
              (φ₁ + φ₂){phiGraphData.xScaleExp ? ` ×10${getSuperscript(phiGraphData.xScaleExp)}` : ''}  →  k<Text style={{ fontSize: 10 }}>nf</Text>  (W/m·K)
            </Text>
            <View style={s.chartContainer}>
              <LineChart
                data={{
                  labels: phiGraphData.labels,
                  datasets: [
                    {
                      data: phiGraphData.data,
                      color: (opacity = 1) =>
                        `rgba(0, 212, 170, ${opacity})`,
                      strokeWidth: 3,
                    },
                  ],
                }}
                width={CHART_WIDTH}
                height={240}
                yAxisSuffix=""
                yAxisInterval={1}
                chartConfig={{
                  ...chartConfig,
                  color: (opacity = 1) => `rgba(0, 212, 170, ${opacity})`,
                }}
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
                x-axis: φ₁ + φ₂ (vol. conc.{phiGraphData.xScaleExp ? ` ×10${getSuperscript(phiGraphData.xScaleExp)}` : ''}) →
              </Text>
              <Text style={[s.axisLabel, { color: colors.textDim }]}>
                y-axis: knf ↑
              </Text>
            </View>
          </View>
        )}

        {/* ── Formula Section ─────────────────────── */}
        <View style={[s.card, ds.card]}>
          <View style={s.sectionHeaderRow}>
            <Text style={[s.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
              📜  Formula Used
            </Text>
            <TouchableOpacity 
              onPress={() => setIsDetailedFormula(prev => !prev)}
              style={[s.viewToggleBtn, { backgroundColor: colors.toggleBg }]}
              activeOpacity={0.7}
            >
              <Text style={[s.viewToggleText, { color: colors.toggleKnob }]}>
                {isDetailedFormula ? 'Show Simple' : 'Show Detailed'}
              </Text>
            </TouchableOpacity>
          </View>

          {isDetailedFormula ? (
            <View style={{ marginTop: 16 }}>
              {/* ── k_nf = header ── */}
              <View style={s.fmlHeader}>
            <Text style={[s.fmlKnf, { color: colors.secondary }]}>k</Text>
            <Text style={[s.fmlKnfSub, { color: colors.secondary }]}>nf</Text>
            <Text style={[s.fmlEq, { color: colors.textMuted }]}> = </Text>
            <Text style={[s.fmlTermLabel, { color: colors.textDim }]}>
              Term A  −  Term B  +  Term C  −  Term D  +  Term E
            </Text>
          </View>

          {/* ── Term A ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.accent }]}>
              <Text style={s.fmlBadgeText}>Term A</Text>
            </View>
            <View style={s.fmlFracSection}>
              <View style={s.fmlFracRow}>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>p,eq</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>φ</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>1</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> + </Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>φ</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>2</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
                <Text style={[s.fmlSymbol, { color: colors.accentLight }]}>ln</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>T</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> + </Text>
                <Text style={[s.fmlConst, { color: colors.accent }]}>1.8845e-5</Text>
                <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>d</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>p</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
              </View>
              <View style={[s.fmlMainBar, { backgroundColor: colors.accent, marginTop: 4, marginBottom: 4 }]} />
              <View style={s.fmlDenomRow}>
                <Text style={[s.fmlSymbol, { color: colors.accentLight }]}>ln</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>p,eq</Text>
                <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
              </View>
            </View>
          </View>

          {/* ── Minus separator ── */}
          <View style={s.fmlPlusSep}>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
            <Text style={[s.fmlPlusIcon, { color: colors.danger, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>−</Text>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
          </View>

          {/* ── Term B ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.danger }]}>
              <Text style={s.fmlBadgeText}>Term B</Text>
            </View>
            <View style={s.fmlTermContent}>
              <Text style={[s.fmlConst, { color: colors.danger }]}>0.0001564</Text>
              <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
              <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
              <Text style={[s.fmlVarSub, { color: colors.secondary }]}>p,eq</Text>
            </View>
          </View>

          {/* ── Plus separator ── */}
          <View style={s.fmlPlusSep}>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
            <Text style={[s.fmlPlusIcon, { color: colors.accent, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>+</Text>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
          </View>

          {/* ── Term C ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.secondary }]}>
              <Text style={s.fmlBadgeText}>Term C</Text>
            </View>
            <View style={s.fmlTermContent}>
              <Text style={[s.fmlConst, { color: colors.secondary }]}>1.0001564</Text>
              <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
              <Text style={[s.fmlVar, { color: colors.secondary }]}>k</Text>
              <Text style={[s.fmlVarSub, { color: colors.secondary }]}>bf</Text>
            </View>
          </View>

          {/* ── Minus separator ── */}
          <View style={s.fmlPlusSep}>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
            <Text style={[s.fmlPlusIcon, { color: colors.danger, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>−</Text>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
          </View>

          {/* ── Term D ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.danger }]}>
              <Text style={s.fmlBadgeText}>Term D</Text>
            </View>
            <View style={s.fmlTermContent}>
              <Text style={[s.fmlConst, { color: colors.danger }]}>0.018861352</Text>
              <Text style={[s.fmlOp, { color: colors.textMuted }]}> × </Text>
              <Text style={[s.fmlSymbol, { color: colors.accentLight }]}>ln</Text>
              <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>(</Text>
              <Text style={[s.fmlVar, { color: colors.secondary }]}>T</Text>
              <Text style={[s.fmlBracketLarge, { color: colors.textDim }]}>)</Text>
            </View>
          </View>

          {/* ── Plus separator ── */}
          <View style={s.fmlPlusSep}>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
            <Text style={[s.fmlPlusIcon, { color: colors.accent, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>+</Text>
            <View style={[s.fmlPlusLine, { backgroundColor: colors.cardBorder }]} />
          </View>

          {/* ── Term E ── */}
          <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <View style={[s.fmlBadge, { backgroundColor: colors.secondary }]}>
              <Text style={s.fmlBadgeText}>Term E</Text>
            </View>
            <View style={s.fmlFracSection}>
              <View style={s.fmlFracRow}>
                <Text style={[s.fmlConst, { color: colors.secondary }]}>4.21081446e-5</Text>
              </View>
              <View style={[s.fmlMainBar, { backgroundColor: colors.accent, width: '40%', marginTop: 4, marginBottom: 4 }]} />
              <View style={s.fmlDenomRow}>
                <Text style={[s.fmlVar, { color: colors.secondary }]}>μ</Text>
                <Text style={[s.fmlVarSub, { color: colors.secondary }]}>f</Text>
              </View>
            </View>
          </View>
            </View>
          ) : (
            <View style={[s.fmlTermBox, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, marginTop: 16 }]}>
              <Text style={[{ color: colors.textMuted, fontSize: 16, lineHeight: 28, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }]}>
                knf =
                {'\n'}  [kp_eq * (φ1 + φ2 * ln(T) + 1.8845e-5 * dp)] / ln(kp_eq)
                {'\n'}  - 0.0001564 * kp_eq
                {'\n'}  + 1.0001564 * kbf
                {'\n'}  - 0.018861352 * ln(T)
                {'\n'}  + 4.21081446e-5 / μf
              </Text>
            </View>
          )}
        </View>


        <View style={[s.footer, { borderTopColor: colors.cardBorder }]}>
          <Text style={[s.footerText, { color: colors.textDim }]}>
            ThermoCalco
          </Text>
          <Text style={[s.footerSubtext, { color: colors.textDim }]}>
            Symbolic Regression Model · Al₂O₃ Hybrid Nanofluid
          </Text>
          <Text style={[s.footerSubtext, { color: colors.textDim, marginTop: 12, textAlign: 'center' }]}>
            ©️ Vishnu Sai · Shanmukh Sai · Atul Bhattad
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
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerLogo: {
    width: 36,
    height: 36,
    borderRadius: 18, // Makes it perfectly circular
    resizeMode: 'cover',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  headerIcon: {
    fontSize: 32, // temporary icon size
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewToggleText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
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
    fontSize: 17,
    fontWeight: '700',
  },
  subscript: {
    fontSize: 11,
  },
  inputHint: {
    fontSize: 13,
    fontWeight: '500',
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
  prefillBtn: {
    flex: 1,
    backgroundColor: 'transparent',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  prefillBtnText: {
    fontSize: 16,
    fontWeight: '600',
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

  // ── Enhancement Badge ──────────────────────
  enhancementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  enhancementSymbol: {
    fontSize: 13,
    fontWeight: '800',
  },
  enhancementPct: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: -0.5,
  },
  enhancementLabel: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.3,
    flexShrink: 1,
  },

  // ── kbf reference ──────────────────────────
  kbfRow: {
    marginTop: 8,
    alignItems: 'center',
  },
  kbfRefText: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    letterSpacing: 0.3,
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
