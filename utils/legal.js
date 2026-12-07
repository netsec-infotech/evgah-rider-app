import { Linking } from 'react-native';

export const PRIVACY_POLICY_URL = 'https://evegah.com/privacy-policy';
export const TERMS_URL = 'https://evegah.cloud/terms';

export function openPrivacyPolicy() {
  return Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
}

export function openTerms() {
  return Linking.openURL(TERMS_URL).catch(() => {});
}
