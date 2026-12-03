import * as DocumentPicker from 'expo-document-picker';
import {invalidPhotoMessage,validatePhotoFile} from './photo-input';
import { isCapacitor, nativePhoto } from '../native/capacitor';
export async function prepareNativePhoto(camera: boolean): Promise<string | null> {
  const value = await nativePhoto(camera); if (!value) return null;
  const match = value.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) throw new Error(invalidPhotoMessage);
  const bytes = Uint8Array.from(atob(match[2]), character => character.charCodeAt(0));
  validatePhotoFile({fileSize: bytes.length, mimeType: match[1]});
  return prepareWorkoutPhoto(new Blob([bytes], {type: match[1]}));
}
export async function pickWorkoutPhoto():Promise<string|null>{
  if (isCapacitor()) return prepareNativePhoto(false);
  const result=await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png','image/webp'],multiple:false,base64:false});
  if(result.canceled)return null;const file=result.assets[0].file;
  if(!file)throw new Error(invalidPhotoMessage);validatePhotoFile({fileSize:file.size,mimeType:file.type});
  return prepareWorkoutPhoto(file);
}
export async function prepareWorkoutPhoto(file:Blob):Promise<string>{
  const image=await createImageBitmap(file).catch(()=>{throw new Error(invalidPhotoMessage);});try{
    const canvas=document.createElement('canvas');let scale=Math.min(1,1280/Math.max(image.width,image.height)),quality=0.85;
    for(let attempt=0;attempt<12;attempt++){
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      const context=canvas.getContext('2d');if(!context)throw new Error('Não foi possível preparar a foto.');
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
      const photo=canvas.toDataURL('image/jpeg',quality);if(photo.length<=350000)return photo;
      if(quality>0.5)quality-=0.15;else scale*=0.75;
    }throw new Error('Não foi possível reduzir a foto. Escolha outra imagem.');
  }finally{image.close();}
}
