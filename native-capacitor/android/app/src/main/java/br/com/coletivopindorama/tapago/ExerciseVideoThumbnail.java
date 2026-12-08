package br.com.coletivopindorama.tapago;

import android.graphics.Bitmap;
import android.media.*;
import android.util.Base64;
import java.io.*;

final class ExerciseVideoThumbnail {
    static String create(ExerciseVideoRanges ranges) throws Exception {
        MediaMetadataRetriever metadata=new MediaMetadataRetriever();
        try(ranges){
            metadata.setDataSource(new MediaDataSource(){
                public int readAt(long position,byte[] buffer,int offset,int size)throws IOException{return ranges.read(position,buffer,offset,size);}
                public long getSize()throws IOException{return ranges.size();}
                public void close(){ranges.close();}
            });
            Bitmap frame=android.os.Build.VERSION.SDK_INT>=27?metadata.getScaledFrameAtTime(0,MediaMetadataRetriever.OPTION_CLOSEST_SYNC,240,180):metadata.getFrameAtTime(0,MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
            if(frame==null)throw new IOException("Miniatura indisponível");
            if(frame.getWidth()>240||frame.getHeight()>180){float scale=Math.min(240f/frame.getWidth(),180f/frame.getHeight());Bitmap small=Bitmap.createScaledBitmap(frame,Math.max(1,Math.round(frame.getWidth()*scale)),Math.max(1,Math.round(frame.getHeight()*scale)),true);if(small!=frame)frame.recycle();frame=small;}
            try(ByteArrayOutputStream output=new ByteArrayOutputStream()){
                if(!frame.compress(Bitmap.CompressFormat.JPEG,75,output)||output.size()>128*1024)throw new IOException("Miniatura inválida");
                return "data:image/jpeg;base64,"+Base64.encodeToString(output.toByteArray(),Base64.NO_WRAP);
            }finally{frame.recycle();}
        }finally{metadata.release();}
    }
}
