import { Linking } from 'react-native';

export const SUPPORT_TOLL_FREE = '1800 889 8791';
export const SUPPORT_TOLL_FREE_TEL = 'tel:18008898791';
export const SUPPORT_MOBILE = '72772 77275';
export const SUPPORT_MOBILE_TEL = 'tel:7277277275';
export const SUPPORT_EMAIL = 'support@evegah.com';

export function callTollFree() {
  return Linking.openURL(SUPPORT_TOLL_FREE_TEL).catch(() => {});
}

export function callSupportMobile() {
  return Linking.openURL(SUPPORT_MOBILE_TEL).catch(() => {});
}
