import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Pattern } from 'react-native-svg';

import type { DisbChart } from '../notepad';
import { palette } from '../palette';

import { NoteText } from './NoteText';

const R = 51.5;
const C = 52;
const SIZE = 88;
/** How far the not-yet-disbursed slice is pulled out of a partly disbursed pie. */
const EXPLODE = 4.5;

const point = (angle: number) => [C + R * Math.sin(angle), C - R * Math.cos(angle)] as const;

/** A pie slice from angle `from` to `to` (radians, clockwise from 12 o'clock). */
function slice(from: number, to: number) {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  const large = to - from > Math.PI ? 1 : 0;
  return `M ${C} ${C} L ${x1.toFixed(3)} ${y1.toFixed(3)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
}

/**
 * The web's disbursement chart: the disbursed part is hatched navy, the rest is an empty outline
 * pulled slightly out of the pie; below it the status in words. Drawn from the same numbers as
 * the web (`or` in the web bundle); nothing is computed beyond the ratio.
 */
export function DisbPie({ chart }: { chart: DisbChart }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { status, ratio } = chart;
  const partial = ratio > 0 && ratio < 1;
  const angle = ratio * 2 * Math.PI;
  const mid = angle / 2;
  const shift = `translate(${(EXPLODE * Math.sin(mid)).toFixed(3)}, ${(-EXPLODE * Math.cos(mid)).toFixed(3)})`;
  const ink = palette.link;

  return (
    <View style={styles.wrap} accessible accessibilityRole="image" accessibilityLabel={status}>
      {/* The view box has a margin all round for the slice that is pulled out of the pie, so the
          drawing can never leave its own box. */}
      <Svg width={SIZE} height={SIZE} viewBox="-5 -5 114 114" style={styles.svg}>
        <Defs>
          <Pattern
            id={`${id}hatch`}
            patternUnits="userSpaceOnUse"
            // Lines 7.5 apart instead of 5: a third fewer lines in the shaded part.
            width="7.5"
            height="7.5"
            patternTransform="rotate(45)"
          >
            <Line x1="0" y1="0" x2="0" y2="7.5" stroke={ink} strokeWidth="1" />
          </Pattern>
          <ClipPath id={`${id}clip`}>
            {ratio >= 1 ? (
              <Circle cx={C} cy={C} r={R} />
            ) : partial ? (
              <Path d={slice(0, angle)} />
            ) : null}
          </ClipPath>
        </Defs>
        {partial ? (
          <>
            <Path
              d={slice(angle, 2 * Math.PI)}
              fill="none"
              stroke={ink}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <G transform={shift}>
              <Path d={slice(0, angle)} fill={`url(#${id}hatch)`} clipPath={`url(#${id}clip)`} />
              <Path
                d={slice(0, angle)}
                fill="none"
                stroke={ink}
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </G>
          </>
        ) : (
          <>
            {ratio >= 1 ? (
              <Circle cx={C} cy={C} r={R} fill={`url(#${id}hatch)`} clipPath={`url(#${id}clip)`} />
            ) : null}
            <Circle cx={C} cy={C} r={R} fill="none" stroke={ink} strokeWidth="1" />
          </>
        )}
      </Svg>
      <NoteText style={styles.status}>{status}</NoteText>
    </View>
  );
}

const styles = StyleSheet.create({
  // Bigger than before, and pulled in 6px from the right edge. Its width plus that margin is all
  // the room the summary box leaves, so the box is not squeezed.
  wrap: {
    alignItems: 'center',
    gap: 4,
    width: 88,
    marginRight: 4,
    // The left edge stays where it was; the extra 4px grows to the right.
    transform: [{ translateX: -4 }],
  },
  svg: { overflow: 'visible' },
  status: { fontSize: 10, lineHeight: 14, textAlign: 'center' },
});
