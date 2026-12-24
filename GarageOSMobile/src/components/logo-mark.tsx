import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme/tokens';

const LIGHT = '#FFC15E';

interface LogoMarkProps {
  size?: number;
}

// The same drawing as assets/images/logo.svg, which the launcher icons are rendered from.
export function LogoMark({ size = 40 }: LogoMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="112 112 800 800">
      <Path
        d="M512 150 L826 331 V693 L512 874 L198 693 V331Z"
        fill={colors.orange}
        stroke={colors.orange}
        strokeWidth={60}
        strokeLinejoin="round"
      />
      <Path
        d="M512 296 L716 424 V716 H308 V424Z"
        fill={colors.ink}
        stroke={colors.ink}
        strokeWidth={36}
        strokeLinejoin="round"
      />
      <G transform="translate(512, 722) scale(0.86)">
        <Rect x={-178} y={-60} width={70} height={60} rx={16} fill={colors.cream} />
        <Rect x={108} y={-60} width={70} height={60} rx={16} fill={colors.cream} />
        <Path
          d="M-150-140 L-112-236 Q-103-258-80-258 H80 Q103-258 112-236 L150-140Z"
          fill={colors.cream}
        />
        <Path d="M-108-150 L-82-216 H82 L108-150Z" fill={colors.ink} />
        <Rect x={-195} y={-156} width={390} height={122} rx={42} fill={colors.cream} />
        <Circle cx={-132} cy={-96} r={27} fill={LIGHT} />
        <Circle cx={132} cy={-96} r={27} fill={LIGHT} />
        <Rect x={-66} y={-106} width={132} height={20} rx={10} fill={colors.ink} />
      </G>
    </Svg>
  );
}
