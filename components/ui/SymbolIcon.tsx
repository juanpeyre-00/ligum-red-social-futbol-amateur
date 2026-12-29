import { Text } from 'react-native';

// Material Symbols (font loaded in app/_layout.tsx). Rendered by ligature name: 'home', 'search', 'trophy'...
export function SymbolIcon({ name, color, size = 20 }: { name: string; color: string; size?: number }) {
  return <Text style={{ fontFamily: 'MaterialSymbols_400Regular', fontSize: size, color, lineHeight: size + 2, includeFontPadding: false }}>{name}</Text>;
}