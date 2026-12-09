import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

export function ExerciseFlip({flipped,front,back}:{flipped:boolean;front:ReactNode;back:ReactNode}){
 const t=useTheme(),[rotation]=useState(()=>new Animated.Value(flipped?1:0)),[reduced,setReduced]=useState(true),[rotating,setRotating]=useState(false),[heights,setHeights]=useState([0,0]);
 useEffect(()=>{void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>listener.remove();},[]);
 useEffect(()=>{const animation=Animated.timing(rotation,{toValue:flipped?1:0,duration:reduced?0:480,easing:Easing.bezier(.22,.75,.25,1),useNativeDriver:true});const timer=setTimeout(()=>{setRotating(true);animation.start(()=>setRotating(false));},0);return()=>{clearTimeout(timer);animation.stop();};},[flipped,reduced,rotation]);
 return <View testID="exercise-flip" style={{height:heights[flipped?1:0]||undefined,minHeight:100}}>
  {[front,back].map((content,i)=><Animated.View key={i} accessibilityElementsHidden={flipped!==(i===1)} importantForAccessibility={flipped!==(i===1)?'no-hide-descendants':'auto'} pointerEvents={rotating||flipped!==(i===1)?'none':'auto'} onLayout={event=>{const h=event.nativeEvent.layout.height;setHeights(old=>old[i]===h?old:old.map((value,j)=>i===j?h:value));}} style={{position:'absolute',top:0,left:0,right:0,padding:12,borderWidth:1,borderColor:t.accent,borderRadius:12,backgroundColor:t.background,backfaceVisibility:'hidden',transform:[{perspective:1100},{rotateY:rotation.interpolate({inputRange:[0,1],outputRange:i===0?['0deg','180deg']:['-180deg','0deg']})}],opacity:rotation.interpolate({inputRange:[0,.49,.5,.51,1],outputRange:i===0?[1,1,0,0,0]:[0,0,0,1,1]})}}>{content}<Animated.View pointerEvents="none" style={{position:'absolute',right:0,top:0,bottom:0,width:4,backgroundColor:t.brand,opacity:rotation.interpolate({inputRange:[0,.5,1],outputRange:[0,.8,0]})}}/></Animated.View>)}
 </View>;
}
