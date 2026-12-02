// O APK distribuído é uma WebView. Um futuro binário Expo/iOS requer um agendador local nativo.
export const nativeRestAlarm = () => false;
export async function cancelRestAlarm() {}
export async function syncRestAlarm(_value: { key: string; deadline: number } | null) { return { supported: false, exact: false, notifications: false }; }
export async function enableRestAlarm() { return { supported: false, exact: false, notifications: false }; }
