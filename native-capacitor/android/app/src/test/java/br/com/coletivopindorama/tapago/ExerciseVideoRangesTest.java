package br.com.coletivopindorama.tapago;
import org.junit.Test;
import java.io.*;
import java.net.*;
import java.util.*;
import static org.junit.Assert.*;

public class ExerciseVideoRangesTest {
    static class Connection extends HttpURLConnection {
        byte[] data;int status=206;String invalidRange;boolean closed;int readBytes;
        Connection(byte[] data)throws Exception{super(new URL("https://example.test/video.mp4"));this.data=data;}
        long start(){return Long.parseLong(getRequestProperty("Range").substring(6).split("-")[0]);}
        long end(){return Math.min(data.length-1,Long.parseLong(getRequestProperty("Range").substring(6).split("-")[1]));}
        public int getResponseCode(){return status;}
        public String getHeaderField(String name){return invalidRange!=null?invalidRange:"bytes "+start()+"-"+end()+"/"+data.length;}
        public long getContentLengthLong(){return data.length;}
        public InputStream getInputStream(){int size=(int)(end()-start()+1);readBytes+=size;return new ByteArrayInputStream(data,(int)start(),size);}
        public void disconnect(){closed=true;}public boolean usingProxy(){return false;}public void connect(){}
    }
    @Test public void readsOnlyNeededBlocksCachesAndSeeks()throws Exception{
        byte[] data=new byte[400000];for(int i=0;i<data.length;i++)data[i]=(byte)(i%251);
        List<Connection> requests=new ArrayList<>();
        try(ExerciseVideoRanges source=new ExerciseVideoRanges(()->{try{Connection c=new Connection(data);requests.add(c);return c;}catch(Exception e){throw new IOException(e);}})){
            assertEquals(data.length,source.size());byte[] output=new byte[16];
            assertEquals(16,source.read(5,output,0,16));assertArrayEquals(Arrays.copyOfRange(data,5,21),output);
            source.read(10,output,0,16);assertEquals(2,requests.size());
            source.read(150000,output,0,16);assertArrayEquals(Arrays.copyOfRange(data,150000,150016),output);
            assertEquals(3,requests.size());assertEquals(-1,source.read(data.length,output,0,1));assertEquals(0,source.read(0,output,0,0));
        }
        assertTrue(requests.stream().allMatch(c->c.closed&&!c.getInstanceFollowRedirects()));
        assertTrue(requests.stream().mapToInt(c->c.readBytes).sum()<data.length);
    }
    @Test public void rejectsUnauthorizedRedirectAndInvalidRanges()throws Exception{
        for(int status:new int[]{401,403,404,302,500}){Connection c=new Connection(new byte[16]);c.status=status;reject(c);}
        for(String header:new String[]{"bytes 1-1/16","bytes 0-1/16","bytes 0-0/99999999","bytes 0-0/0","not-a-range"}){Connection c=new Connection(new byte[16]);c.invalidRange=header;reject(c);}
    }
    @Test public void refusesReadsAfterClose()throws Exception{
        ExerciseVideoRanges source=new ExerciseVideoRanges(()->{throw new IOException();});source.close();
        try{source.read(0,new byte[1],0,1);fail();}catch(IOException expected){}
    }
    private void reject(Connection c)throws Exception{
        try(ExerciseVideoRanges source=new ExerciseVideoRanges(()->c)){try{source.size();fail();}catch(IOException expected){}}
        assertTrue(c.closed);assertEquals(0,c.readBytes);
    }
}
