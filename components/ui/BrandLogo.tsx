import { Image } from 'react-native';

const mark = require('../../assets/logo-mark.png');

export function BrandLogo({ size = 42, radius = 0 }: { size?: number; radius?: number }) {
  return <Image source={mark} style={{ width: size, height: size, borderRadius: radius }} resizeMode="cover" />;
}
