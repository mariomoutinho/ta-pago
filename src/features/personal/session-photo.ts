import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { invalidPhotoMessage, validatePhotoInput } from './photo-input';
export async function selectSessionPhoto(camera = false) {
  try{return await prepareSessionPhoto(camera);}catch(e){if(e instanceof Error&&/decode|unsupported file|image could not|failed to load image/i.test(e.message))throw new Error(invalidPhotoMessage);throw e;}
}
async function prepareSessionPhoto(camera: boolean) {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Permita o acesso à câmera para tirar uma fotografia.');
  const result = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'],exif: false }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'],exif: false });
  if (result.canceled) return null;
  const source = result.assets[0]; validatePhotoInput(source);
  const scale = Math.min(1,1280/Math.max(source.width,source.height)), context = ImageManipulator.manipulate(source.uri);
  context.resize({ width: Math.max(1,Math.round(source.width*scale)),height: Math.max(1,Math.round(source.height*scale)) });
  const rendered = await context.renderAsync();
  let image = '';
  for (const quality of [0.8,0.6,0.4]) { const saved = await rendered.saveAsync({ format: SaveFormat.JPEG,compress: quality,base64: true }); image = 'data:image/jpeg;base64,'+saved.base64; if (image.length <= 350000) break; }
  rendered.release(); context.release(); if (image.length > 350000) throw new Error('Não foi possível reduzir a foto. Escolha outra imagem.');
  const side = Math.min(source.width,source.height), smallContext = ImageManipulator.manipulate(source.uri);
  smallContext.crop({ originX: Math.floor((source.width-side)/2),originY: Math.floor((source.height-side)/2),width: side,height: side }).resize({ width: 128,height: 128 });
  const small = await smallContext.renderAsync(), thumbnail = 'data:image/jpeg;base64,'+(await small.saveAsync({ format: SaveFormat.JPEG,compress: 0.7,base64: true })).base64;
  small.release(); smallContext.release();
  return { requestId: `photo:${Date.now()}:${Math.random().toString(36).slice(2)}`,image,thumbnail };
}
