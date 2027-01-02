import React from 'react';
import { Image, type StyleProp, type ViewStyle } from 'react-native';
import { BODY_HEIGHT, BODY_WIDTH } from '../../data/parts-guide';

const FIGURE = require('../../../assets/body-figure.png');

interface BodyFigureProps {
  height: number;
  style?: StyleProp<ViewStyle>;
}

/** A dark outline of a body, BODY_WIDTH by BODY_HEIGHT in proportion. */
export function BodyFigure({ height, style }: BodyFigureProps) {
  return (
    <Image
      source={FIGURE}
      style={[{ width: (height * BODY_WIDTH) / BODY_HEIGHT, height }, style as object]}
      resizeMode="stretch"
      fadeDuration={0}
      accessible={false}
    />
  );
}
