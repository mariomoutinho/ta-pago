import {it,expect,vi,beforeEach} from 'vitest';
import {validatePhotoInput} from '../../src/features/personal/photo-input';
import {selectSessionPhoto} from '../../src/features/personal/session-photo';
const picker=vi.hoisted(()=>({requestCameraPermissionsAsync:vi.fn(),launchCameraAsync:vi.fn(),launchImageLibraryAsync:vi.fn()}));
vi.mock('expo-image-picker',()=>picker);
vi.mock('expo-image-manipulator',()=>({ImageManipulator:{manipulate:vi.fn()},SaveFormat:{JPEG:'jpeg'}}));
beforeEach(()=>vi.resetAllMocks());
it('rejeita MIME não fotográfico, imagem corrompida e arquivo acima de 15 MB antes da otimização',()=>{
  expect(()=>validatePhotoInput({width:50,height:50,mimeType:'image/svg+xml'})).toThrow('fotografia válida');
  expect(()=>validatePhotoInput({width:0,height:0,mimeType:'image/jpeg'})).toThrow('fotografia válida');
  expect(()=>validatePhotoInput({width:20,height:20,fileSize:15*1024*1024+1,mimeType:'image/jpeg'})).toThrow('15 MB');
  expect(()=>validatePhotoInput({width:50,height:40,fileSize:15*1024*1024,mimeType:'image/heic'})).not.toThrow();
});
it('não pede permissão de câmera para usar a galeria e trata cancelamento',async()=>{
  picker.launchImageLibraryAsync.mockResolvedValue({canceled:true});expect(await selectSessionPhoto()).toBeNull();expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
});
it('solicita a câmera apenas por ação explícita e trata recusa sem abrir captura',async()=>{
  picker.requestCameraPermissionsAsync.mockResolvedValue({granted:false});await expect(selectSessionPhoto(true)).rejects.toThrow('Permita o acesso');expect(picker.launchCameraAsync).not.toHaveBeenCalled();
});
it('aciona captura nativa após permissão e permite cancelá-la',async()=>{
  picker.requestCameraPermissionsAsync.mockResolvedValue({granted:true});picker.launchCameraAsync.mockResolvedValue({canceled:true});expect(await selectSessionPhoto(true)).toBeNull();expect(picker.launchCameraAsync).toHaveBeenCalledWith({mediaTypes:['images'],exif:false});
});
it('recusa metadados inválidos provenientes do seletor',async()=>{
  picker.launchImageLibraryAsync.mockResolvedValue({canceled:false,assets:[{width:0,height:0,mimeType:'text/plain'}]});await expect(selectSessionPhoto()).rejects.toThrow('fotografia válida');
});
