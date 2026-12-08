import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import Dumbbell from 'lucide-react-native/icons/dumbbell';
import { nativeRequest } from '@/features/native/capacitor';
import { useTheme } from '@/hooks/use-theme';

export function NativeVideoThumbnail({path,title,onError}:{path:string;title:string;onError?:()=>void}) {
  const t=useTheme(), holder=useRef<View>(null), failed=useRef(onError);
  const [loaded,setLoaded]=useState<{path:string;image:string}|null>(null);
  const image=loaded?.path===path?loaded.image:'';
  useEffect(()=>{failed.current=onError;},[onError]);
  useEffect(()=>{
    let alive=true,started=false;
    const load=()=>{if(started)return;started=true;void nativeRequest('exerciseVideoThumbnail',{path}).then(value=>{if(alive&&typeof value.image==='string'&&value.image.startsWith('data:image/jpeg;base64,'))setLoaded({path,image:value.image});}).catch(()=>{if(alive)failed.current?.();});};
    const target=holder.current as unknown;
    let observer:IntersectionObserver|undefined;
    if(typeof IntersectionObserver!=='undefined'&&target instanceof Element){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();load();}},{rootMargin:'80px'});observer.observe(target);}else load();
    return()=>{alive=false;observer?.disconnect();};
  },[path]);
  return <View ref={holder} style={{width:'100%',height:'100%',alignItems:'center',justifyContent:'center',backgroundColor:t.backgroundSelected}}>{image?<Image source={{uri:image}} accessibilityLabel={'Miniatura: '+title} resizeMode="cover" style={{width:'100%',height:'100%'}}/>:<Dumbbell size={24} color={t.accent}/>}</View>;
}
