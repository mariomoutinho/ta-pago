import { pickWorkoutPhoto } from './workout-photo.web';
import { launchCameraAsync } from 'expo-image-picker';
import { isAndroidApp } from './android-push.web';
import { captureBrowserPhoto } from './browser-camera.web';
export async function selectSessionPhoto(camera = false) {
  let image: string | null;
  if (camera && !isAndroidApp()) image = await captureBrowserPhoto();
  else if (camera) {
    const result = await launchCameraAsync({ mediaTypes: ['images'],base64: true,quality: 0.8 }); if (result.canceled) return null;
    const bitmap = await createImageBitmap(await (await fetch(result.assets[0].uri)).blob()), large = document.createElement('canvas'), scale = Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
    large.width = Math.round(bitmap.width*scale); large.height = Math.round(bitmap.height*scale); large.getContext('2d')!.drawImage(bitmap,0,0,large.width,large.height); bitmap.close(); image = large.toDataURL('image/jpeg',0.65);
    if (image.length > 350000) throw new Error('Não foi possível reduzir a foto. Escolha uma imagem da galeria.');
  } else image = await pickWorkoutPhoto();
  if (!image) return null;
  const source = new Image(); source.src = image; await source.decode();
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Não foi possível preparar a miniatura.');
  const side = Math.min(source.width, source.height);
  ctx.drawImage(source, (source.width-side)/2, (source.height-side)/2, side, side, 0, 0, 128, 128);
  return { requestId: `photo:${Date.now()}:${Math.random().toString(36).slice(2)}`, image, thumbnail: canvas.toDataURL('image/jpeg', 0.7) };
}
