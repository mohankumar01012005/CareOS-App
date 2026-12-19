import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { LightColors } from '@/constants/theme';

/**
 * The landing picture: a phone showing today's medicines being ticked off, with the family
 * (elderly mother, son, daughter, doctor) around it and connected to it.
 * Explains the app without words. Vector, so it is sharp and tiny on every phone.
 */

const VB_W = 360;
const VB_H = 320;

const SKIN = { light: '#D9A27E', medium: '#C08560', deep: '#9C6644' };
const HAIR = { black: '#2A2522', grey: '#C9CCD1' };
const WHITE = '#FFFFFF';
const GREEN = LightColors.success;
const ORANGE = LightColors.warning;

type PersonProps = {
  id: string;
  cx: number;
  cy: number;
  skin: string;
  hair: string;
  outfit: string;
  bg: string;
  kind: 'elder' | 'man' | 'woman' | 'doctor';
};

const R = 32; // avatar radius
const H = 13; // head radius

/** Round avatar: head and shoulders inside a circle. */
function Person({ id, cx, cy, skin, hair, outfit, bg, kind }: PersonProps) {
  const hy = cy - 4; // head centre

  const shortHair = `M${cx - H} ${hy - 1} Q${cx - H} ${hy - H - 1.5} ${cx} ${hy - H - 1} Q${cx + H} ${hy - H - 1.5} ${cx + H} ${hy - 1} Q${cx + 5} ${hy - 7} ${cx - H} ${hy - 1} Z`;
  const fringe = `M${cx - H - 0.5} ${hy + 1} Q${cx - H} ${hy - H - 1.5} ${cx} ${hy - H - 1.5} Q${cx + H} ${hy - H - 1.5} ${cx + H + 0.5} ${hy + 1} Q${cx + 3} ${hy - 7} ${cx - H - 0.5} ${hy + 1} Z`;

  return (
    <G>
      <Defs>
        <ClipPath id={id}>
          <Circle cx={cx} cy={cy} r={R} />
        </ClipPath>
      </Defs>
      <Circle cx={cx} cy={cy} r={R + 4} fill={WHITE} />
      <Circle cx={cx} cy={cy} r={R} fill={bg} />
      <G clipPath={`url(#${id})`}>
        {/* Hair that sits behind the head */}
        {kind === 'woman' ? <Rect x={cx - H - 3} y={hy - H + 2} width={(H + 3) * 2} height={H * 2 + 12} rx={H} fill={hair} /> : null}
        {kind === 'elder' ? <Circle cx={cx} cy={hy - H - 3} r={7} fill={hair} /> : null}

        {/* Shoulders */}
        <Ellipse cx={cx} cy={cy + R + 1} rx={R * 0.82} ry={R * 0.55} fill={outfit} />
        {kind === 'doctor' ? (
          <>
            <Path d={`M${cx - 6} ${cy + 15} L${cx} ${cy + 27} L${cx + 6} ${cy + 15} Z`} fill={LightColors.primary} />
            <Path d={`M${cx - 10} ${cy + 16} Q${cx - 12} ${cy + 27} ${cx - 5} ${cy + 28}`} stroke={LightColors.textSecondary} strokeWidth={1.8} fill="none" />
            <Circle cx={cx - 5} cy={cy + 28} r={2.2} fill={LightColors.textSecondary} />
          </>
        ) : null}

        {/* Neck + head */}
        <Rect x={cx - 5} y={hy + H - 4} width={10} height={10} fill={skin} />
        <Circle cx={cx} cy={hy} r={H} fill={skin} />

        {/* Hair on top */}
        <Path d={kind === 'woman' ? fringe : shortHair} fill={hair} />

        {/* Reading glasses for the elder */}
        {kind === 'elder' ? (
          <G stroke={LightColors.text} strokeWidth={1.3} fill="none">
            <Circle cx={cx - 4.8} cy={hy + 1} r={3.2} />
            <Circle cx={cx + 4.8} cy={hy + 1} r={3.2} />
            <Line x1={cx - 1.6} y1={hy + 1} x2={cx + 1.6} y2={hy + 1} />
          </G>
        ) : null}
      </G>
    </G>
  );
}

/** One medicine row on the phone screen. */
function MedRow({ y, status }: { y: number; status: 'done' | 'due' }) {
  return (
    <G>
      <Rect x={134} y={y} width={92} height={30} rx={7} fill={LightColors.background} stroke={LightColors.border} strokeWidth={1} />
      {/* Capsule */}
      <Rect x={141} y={y + 11} width={16} height={8} rx={4} fill={LightColors.primarySoft} />
      <Rect x={141} y={y + 11} width={8} height={8} rx={4} fill={LightColors.primary} />
      <Rect x={146} y={y + 11} width={3} height={8} fill={LightColors.primary} />
      {/* Name + time */}
      <Rect x={163} y={y + 9} width={34} height={5} rx={2.5} fill={LightColors.text} opacity={0.75} />
      <Rect x={163} y={y + 17} width={22} height={4} rx={2} fill={LightColors.textDisabled} opacity={0.6} />
      {status === 'done' ? (
        <G>
          <Circle cx={213} cy={y + 15} r={8} fill={GREEN} />
          <Path d={`M209 ${y + 15} L212 ${y + 18} L217.5 ${y + 12}`} stroke={WHITE} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ) : (
        <G>
          <Circle cx={213} cy={y + 15} r={7} fill={WHITE} stroke={ORANGE} strokeWidth={2} />
          <Path d={`M213 ${y + 11.5} L213 ${y + 15} L215.5 ${y + 16.5}`} stroke={ORANGE} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        </G>
      )}
    </G>
  );
}

export function WelcomeIllustration({ height }: { height?: number } = {}) {
  const dash = { stroke: LightColors.primary, strokeWidth: 1.5, strokeDasharray: '3 5', opacity: 0.45, strokeLinecap: 'round' as const };

  return (
    <View style={[styles.wrap, height ? { height, width: undefined } : null]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {/* Soft background */}
        <Circle cx={180} cy={162} r={142} fill={LightColors.primarySoft} />

        {/* Family connected to the phone */}
        <Line x1={92} y1={100} x2={122} y2={118} {...dash} />
        <Line x1={268} y1={104} x2={238} y2={122} {...dash} />
        <Line x1={92} y1={232} x2={122} y2={214} {...dash} />
        <Line x1={268} y1={228} x2={238} y2={208} {...dash} />

        {/* Phone */}
        <Rect x={122} y={36} width={116} height={252} rx={22} fill={LightColors.primary} />
        <Rect x={128} y={48} width={104} height={228} rx={14} fill={WHITE} />
        <Rect x={164} y={41} width={32} height={4} rx={2} fill={LightColors.primaryPressed} />

        {/* Screen: patient card */}
        <Rect x={134} y={58} width={92} height={42} rx={9} fill={LightColors.primarySoft} />
        <Circle cx={152} cy={79} r={11} fill={WHITE} />
        <Circle cx={152} cy={77} r={5.5} fill={SKIN.medium} />
        <Path d="M145 88 Q152 80 159 88 Z" fill={LightColors.accent} />
        <Path d="M146.5 76 Q147 70.5 152 70.5 Q157 70.5 157.5 76 Q154 73 146.5 76 Z" fill={HAIR.grey} />
        <Rect x={168} y={71} width={44} height={6} rx={3} fill={LightColors.primary} />
        <Rect x={168} y={82} width={30} height={5} rx={2.5} fill={LightColors.primary} opacity={0.35} />

        {/* Screen: today's medicines */}
        <Rect x={134} y={110} width={38} height={5} rx={2.5} fill={LightColors.textSecondary} opacity={0.7} />
        <MedRow y={122} status="done" />
        <MedRow y={158} status="done" />
        <MedRow y={194} status="due" />

        {/* Screen: main button */}
        <Rect x={134} y={240} width={92} height={24} rx={8} fill={LightColors.primary} />
        <Rect x={160} y={249.5} width={40} height={5} rx={2.5} fill={WHITE} opacity={0.9} />

        {/* People around the phone */}
        <Person id="p-elder" kind="elder" cx={60} cy={86} skin={SKIN.medium} hair={HAIR.grey} outfit={LightColors.accent} bg={LightColors.accentSoft} />
        <Person id="p-son" kind="man" cx={300} cy={92} skin={SKIN.light} hair={HAIR.black} outfit={LightColors.primary} bg={LightColors.primarySoft} />
        <Person id="p-daughter" kind="woman" cx={60} cy={244} skin={SKIN.deep} hair={HAIR.black} outfit={GREEN} bg={LightColors.successSoft} />
        <Person id="p-doctor" kind="doctor" cx={300} cy={240} skin={SKIN.medium} hair={HAIR.black} outfit={WHITE} bg={LightColors.primarySoft} />

        {/* Badges on the phone's corners: care (heart) and done (tick) */}
        <Circle cx={238} cy={38} r={15} fill={WHITE} />
        <Path
          d="M238 45 C231 40 229 36.5 231.5 33.5 C233.5 31.2 236.6 31.8 238 34.2 C239.4 31.8 242.5 31.2 244.5 33.5 C247 36.5 245 40 238 45 Z"
          fill={LightColors.danger}
        />
        <Circle cx={122} cy={286} r={15} fill={WHITE} />
        <Circle cx={122} cy={286} r={12} fill={GREEN} />
        <Path d="M116.5 286 L120.5 290 L127.5 282.5" stroke={WHITE} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    aspectRatio: VB_W / VB_H,
    maxHeight: 360,
    alignSelf: 'center',
  },
});
