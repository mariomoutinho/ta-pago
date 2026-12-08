package br.com.coletivopindorama.tapago;

import java.io.*;
import java.net.HttpURLConnection;
import java.util.*;
import java.util.regex.*;

/** Leitura parcial autenticada e limitada para extrair a capa sem baixar todo o vídeo. */
final class ExerciseVideoRanges implements Closeable {
    interface Open { HttpURLConnection connection() throws IOException; }
    private static final int BLOCK = 128 * 1024;
    private final Open open;
    private final LinkedHashMap<Long,byte[]> blocks = new LinkedHashMap<>(4,.75f,true);
    private long length = -1; private int requests; private boolean closed;
    private final long deadline=System.nanoTime()+java.util.concurrent.TimeUnit.SECONDS.toNanos(20);
    ExerciseVideoRanges(Open open) { this.open = open; }
    synchronized long size() throws IOException { if(length<0)fetch(0,1);return length; }
    synchronized int read(long position,byte[] output,int offset,int count) throws IOException {
        if(closed)throw new IOException("Leitura encerrada");
        if(position<0||offset<0||count<0||offset>output.length-count)throw new IOException("Leitura inválida");
        if(count==0)return 0;if(position>=size())return -1;
        long start=(position/BLOCK)*BLOCK;byte[] block=blocks.get(start);
        if(block==null){block=fetch(start,(int)Math.min(BLOCK,length-start));blocks.put(start,block);if(blocks.size()>4)blocks.remove(blocks.keySet().iterator().next());}
        int index=(int)(position-start),copied=Math.min(count,block.length-index);
        if(copied<=0)throw new IOException("Vídeo incompleto");System.arraycopy(block,index,output,offset,copied);return copied;
    }
    private byte[] fetch(long start,int count) throws IOException {
        if(closed||++requests>32||System.nanoTime()>deadline||Thread.currentThread().isInterrupted())throw new IOException("Limite de leitura da miniatura");
        HttpURLConnection connection=open.connection();
        try{
            connection.setInstanceFollowRedirects(false);connection.setRequestProperty("Range","bytes="+start+"-"+(start+count-1));
            int status=connection.getResponseCode();
            if(status!=206&&!(status==200&&start==0))throw new IOException("Miniatura indisponível");
            long total,end;
            if(status==206){Matcher range=Pattern.compile("bytes (\\d+)-(\\d+)/(\\d+)").matcher(Objects.toString(connection.getHeaderField("Content-Range"),""));
                if(!range.matches()||Long.parseLong(range.group(1))!=start)throw new IOException("Resposta parcial inválida");
                end=Long.parseLong(range.group(2));total=Long.parseLong(range.group(3));
                if(end<start||end>=total||end>start+count-1)throw new IOException("Intervalo inválido");
            }else{total=connection.getContentLengthLong();end=Math.min(total-1,start+count-1);}
            if(total<=0||total>ExerciseVideoDownload.LIMIT||(length>=0&&length!=total))throw new IOException("Tamanho inválido");length=total;
            int wanted=(int)(end-start+1);byte[] bytes=new byte[wanted];int used=0;
            try(InputStream input=connection.getInputStream()){while(used<wanted){int read=input.read(bytes,used,wanted-used);if(read<0)throw new IOException("Vídeo incompleto");used+=read;}}
            return bytes;
        }catch(NumberFormatException failure){throw new IOException("Resposta inválida",failure);}finally{connection.disconnect();}
    }
    @Override public synchronized void close(){closed=true;blocks.clear();}
}
