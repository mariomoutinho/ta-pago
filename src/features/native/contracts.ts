export type RestAlarm = { key: string; deadline: number };
export type RestAlarmState = { supported: boolean; exact: boolean; notifications: boolean };
export type NativeResponse = { status: number; body: unknown };
export interface NativePlatformPlugin {
  migrationReady(): Promise<void>;
  request(value: { action: string; [key: string]: unknown }): Promise<Record<string, any>>;
  http(value: { path: string; method: string; body?: string }): Promise<NativeResponse>;
  readSnapshot(value: { key: string }): Promise<{ value: string | null }>;
  writeSnapshot(value: { key: string; value: string | null }): Promise<void>;
}
