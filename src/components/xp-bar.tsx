import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAnimatedXPNumbers } from '../hooks/use-animated-xp-numbers';
import { Colors } from '../utils/colors';
import { getRankColor } from '../utils/rank-utils';
import { getLevel, getLevelProgress, getLevelXpNumbers, MAX_RANK_LEVEL } from '../utils/xp-utils';
import { RankFill } from './rank-fill';
import { RankPill } from './rank-pill';
import { Text } from './text';

interface XPBarProps {
  xp: number;
  label?: string;
  animateNumbers?: boolean;
  motionEnabled?: boolean;
  /** Fixed width for the rank label column, to line up with a row below. */
  levelWidth?: number;
  /** Least width of the value column, likewise. */
  valueWidth?: number;
}

interface XPBarValues {
  /** Whole XP, shown instead of "x/y" at the top rank. */
  totalXp: number | null;
  level: number;
  progress: number;
  currentXp: number;
  levelXp: number;
}

export function XPBar({ xp, label, animateNumbers = false, motionEnabled = true, levelWidth, valueWidth }: XPBarProps) {
  const level = getLevel(xp);
  const progress = getLevelProgress(xp);
  const { current: currentXp, required: levelXp } = getLevelXpNumbers(xp);
  const values = { totalXp: level >= MAX_RANK_LEVEL ? Math.round(xp) : null, level, progress, currentXp, levelXp };

  if (!motionEnabled) {
    return (
      <StaticXPBar
        values={values}
        label={label}
        levelWidth={levelWidth}
        valueWidth={valueWidth}
      />
    );
  }

  return (
    <AnimatedXPBar
      xp={xp}
      values={values}
      label={label}
      animateNumbers={animateNumbers}
      levelWidth={levelWidth}
      valueWidth={valueWidth}
    />
  );
}

interface StaticXPBarProps {
  values: XPBarValues;
  label?: string;
  levelWidth?: number;
  valueWidth?: number;
}

function StaticXPBar({ values, label, levelWidth, valueWidth }: StaticXPBarProps) {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.title}>{label}</Text>}
      <View style={styles.row}>
        <View style={[styles.level, levelWidth != null && { minWidth: levelWidth }]}>
          <RankPill
            level={values.level}
            motionEnabled={false}
          />
        </View>
        <View style={styles.track}>
          <RankFill
            level={values.level}
            style={{ width: `${values.progress * 100}%` }}
            motionEnabled={false}
          />
        </View>
        <Text style={[styles.value, valueWidth != null && { minWidth: valueWidth }]}>
          {values.totalXp != null ? `${values.totalXp} XP` : `${values.currentXp}/${values.levelXp}`}
        </Text>
      </View>
    </View>
  );
}

interface AnimatedXPBarProps {
  xp: number;
  values: XPBarValues;
  label?: string;
  animateNumbers: boolean;
  levelWidth?: number;
  valueWidth?: number;
}

function AnimatedXPBar({ xp, values, label, animateNumbers, levelWidth, valueWidth }: AnimatedXPBarProps) {
  const animatedProgress = useSharedValue(values.progress);
  const prevLevel = useRef(values.level);
  const hasMounted = useRef(false);
  const glowOpacity = useSharedValue(0);
  const { displayedCurrentXp, displayedLevelXp } = useAnimatedXPNumbers({
    animateNumbers,
    xp,
    level: values.level,
    currentXp: values.currentXp,
    levelXp: values.levelXp,
  });

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      animatedProgress.value = values.progress;
      prevLevel.current = values.level;
      return;
    }

    animatedProgress.value = withSpring(values.progress, {
      damping: 18,
      stiffness: 120,
      mass: 0.8,
    });

    if (values.level > prevLevel.current) {
      glowOpacity.value = withSequence(withTiming(0.6, { duration: 180 }), withTiming(0, { duration: 500 }));
    }
    prevLevel.current = values.level;
  }, [values.level, values.progress, xp, animatedProgress, glowOpacity]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`,
    opacity: glowOpacity.value,
  }));

  return (
    <View style={styles.container}>
      {label && <Text style={styles.title}>{label}</Text>}
      <View style={styles.row}>
        <View style={[styles.level, levelWidth != null && { minWidth: levelWidth }]}>
          <RankPill level={values.level} />
        </View>
        <View style={styles.track}>
          <RankFill
            level={values.level}
            style={fillStyle}
          />
          <Animated.View style={[styles.glow, { backgroundColor: getRankColor(values.level) }, glowStyle]} />
        </View>
        <Text style={[styles.value, valueWidth != null && { minWidth: valueWidth }]}>
          {values.totalXp != null ? `${values.totalXp} XP` : `${displayedCurrentXp}/${displayedLevelXp}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
  },
  title: {
    color: Colors.text.faint,
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  level: {
    minWidth: 30,
    paddingRight: 8,
    alignItems: 'flex-start',
  },
  track: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.border.default,
    borderRadius: 2,
    overflow: 'hidden',
    position: 'relative',
  },
  glow: {
    position: 'absolute',
    left: 0,
    top: -2,
    height: 8,
    borderRadius: 4,
  },
  value: {
    color: Colors.text.faint,
    fontSize: 10,
    minWidth: 42,
    textAlign: 'right',
  },
});
