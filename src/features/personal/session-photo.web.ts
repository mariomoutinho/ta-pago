import { pickWorkoutPhoto, prepareWorkoutPhoto, prepareNativePhoto } from './workout-photo.web';
import { isCapacitor } from '../native/capacitor';
import { launchCameraAsync } from 'expo-image-picker';
import { isAndroidApp } from './android-push.web';
import { captureBrowserPhoto } from './browser-camera.web';
import { invalidPhotoMessage, validatePhotoFile } from './photo-input';
export async function selectSessionPhoto(camera = false) {
  let image: string | null;
  if (isCapacitor()) image = await prepareNativePhoto(camera);
  else if (camera && !isAndroidApp()) image = await captureBrowserPhoto(pickWorkoutPhoto);
  else if (camera) {
    const result = await launchCameraAsync({ mediaTypes: ['images'],base64: true,quality: 0.8 }); if (result.canceled) return null;
    const asset = result.assets[0];
    validatePhotoFile({ fileSize: asset.file?.size ?? asset.fileSize, mimeType: asset.file?.type || asset.mimeType });
    // O File da WebView é local. fetch(uri) fica sujeito à CSP e falha para blob:.
    let file: Blob;
    if (asset.file) file = asset.file;
    else if (asset.base64) {
      const binary = atob(asset.base64), bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      file = new Blob([bytes], { type: asset.mimeType || 'image/jpeg' });
    } else throw new Error(invalidPhotoMessage);
    image = await prepareWorkoutPhoto(file);
  } else image = await pickWorkoutPhoto();
  if (!image) return null;
  const source = new Image(); source.src = image; await source.decode();
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Não foi possível preparar a miniatura.');
  const side = Math.min(source.width, source.height);
  ctx.drawImage(source, (source.width-side)/2, (source.height-side)/2, side, side, 0, 0, 128, 128);
  return { requestId: `photo:${Date.now()}:${Math.random().toString(36).slice(2)}`, image, thumbnail: canvas.toDataURL('image/jpeg', 0.7) };
}
