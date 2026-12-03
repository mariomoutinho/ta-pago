import { androidPush, isAndroidApp } from './android-push.web';
import { isCapacitorAndroid } from '../native/capacitor';
export type RestAlarmState = { supported: boolean; exact: boolean; notifications: boolean };
export type RestAlarm = { key: string; deadline: number };
export const nativeRestAlarm = () => isCapacitorAndroid() || isAndroidApp() && Number(navigator.userAgent.match(/TaPagoAndroid\/(\d+\.\d+\.\d+)/)?.[1]?.split('.').reduce((n, v) => n * 100 + Number(v), 0) ?? 0) >= 10104;
export async function syncRestAlarm(value: RestAlarm | null): Promise<RestAlarmState> {
  if (!nativeRestAlarm()) return { supported: false, exact: false, notifications: false };
  return androidPush(value ? 'alarmSchedule' : 'alarmClear', value ?? {}) as unknown as Promise<RestAlarmState>;
}
export async function cancelRestAlarm() { if (nativeRestAlarm()) await androidPush('alarmCancel'); }
export async function enableRestAlarm(): Promise<RestAlarmState> {
  if (!nativeRestAlarm()) return { supported: false, exact: false, notifications: false };
  return androidPush('alarmEnable') as unknown as Promise<RestAlarmState>;
}
