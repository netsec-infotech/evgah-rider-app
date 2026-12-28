import { createContext, forwardRef, useContext } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput } from 'react-native';
import { fontForWeight } from './index';

const NestedText = createContext(false);

function withAppFont(style, nested) {
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily) return style;
  if (nested && flat.fontWeight == null) return style;
  return [style, { fontFamily: fontForWeight(flat.fontWeight), fontWeight: 'normal' }];
}

export const Text = forwardRef(function Text({ style, children, ...rest }, ref) {
  const nested = useContext(NestedText);
  const node = (
    <RNText ref={ref} style={withAppFont(style, nested)} {...rest}>
      {children}
    </RNText>
  );
  return nested ? node : <NestedText.Provider value>{node}</NestedText.Provider>;
});

export const TextInput = forwardRef(function TextInput({ style, ...rest }, ref) {
  return <RNTextInput ref={ref} style={withAppFont(style, false)} {...rest} />;
});
TextInput.State = RNTextInput.State;

export default Text;
