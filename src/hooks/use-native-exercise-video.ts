import { useEffect, useRef, useState } from 'react';
import { isCapacitorAndroid, nativeMediaUrl, nativeRequest } from '@/features/native/capacitor';
import { exerciseVideoPrivatePath } from '@/features/personal/exercise-video';

export function nativeExerciseVideoPath(url: string) {
  return isCapacitorAndroid() && typeof window !== 'undefined' ? exerciseVideoPrivatePath(nativeMediaUrl(url), window.location.origin) : null;
}
export function useNativeExerciseVideo(url: string) {
  const path = nativeExerciseVideoPath(url), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pending = useRef<string | null>(null);
  useEffect(()=>()=>{if(pending.current)void nativeRequest('cancelExerciseVideo',{requestId:pending.current}).catch(()=>{});},[path]);
  async function play() {
    if(!path || pending.current)return;
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    pending.current=requestId;setBusy(true);setError('');
    try { await nativeRequest('playExerciseVideo',{path,requestId}); }
    catch(failure){setError(failure instanceof Error?failure.message:'Não foi possível carregar o vídeo.');}
    finally {if(pending.current===requestId)pending.current=null;setBusy(false);}
  }
  return {path,busy,error,play};
}
