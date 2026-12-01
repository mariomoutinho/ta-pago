export const invalidPhotoMessage='Escolha uma fotografia válida em formato JPEG, PNG, WebP, GIF, HEIC ou AVIF.';
export function validatePhotoFile(source:{fileSize?:number;mimeType?:string}){
  if((source.fileSize??0)>15*1024*1024)throw new Error('Escolha uma imagem de até 15 MB.');
  if(source.mimeType&&!/^image\/(?:jpeg|jpg|png|webp|gif|heic|heif|avif)$/i.test(source.mimeType))throw new Error(invalidPhotoMessage);
}
export function validatePhotoInput(source:{fileSize?:number;mimeType?:string;width:number;height:number}){
  validatePhotoFile(source);
  if(!Number.isFinite(source.width)||!Number.isFinite(source.height)||source.width<1||source.height<1)throw new Error(invalidPhotoMessage);
}
