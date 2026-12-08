package br.com.coletivopindorama.tapago;

import org.junit.Test;
import java.io.*;
import java.net.*;
import java.nio.file.Files;
import static org.junit.Assert.*;

public class ExerciseVideoDownloadTest {
    static class Connection extends HttpURLConnection {
        int code=200; String type="video/mp4"; byte[] body={1,2,3}; long length=3; boolean closed;
        Connection() throws Exception { super(new URL("https://example.test/video.mp4")); }
        public int getResponseCode(){return code;}
        public String getContentType(){return type;}
        public long getContentLengthLong(){return length;}
        public InputStream getInputStream(){return new ByteArrayInputStream(body);}
        public void disconnect(){closed=true;}
        public boolean usingProxy(){return false;}
        public void connect(){}
    }
    @Test public void restrictsTheAuthorizedVideoPath() {
        String valid="/api/exercise-videos/"+"a".repeat(64)+"/"+"b".repeat(32)+".mp4";
        assertEquals(valid,ExerciseVideoDownload.path(valid));
        for(String path:new String[]{"https://evil.test"+valid,valid+"?token=secret","/api/auth/status",valid+"/../x",null}){
            try{ExerciseVideoDownload.path(path);fail();}catch(IllegalArgumentException expected){}
        }
    }
    @Test public void savesCompleteVideoAndClosesConnection() throws Exception {
        File folder=Files.createTempDirectory("tapago-video-test-").toFile();Connection connection=new Connection();
        try{File file=ExerciseVideoDownload.copy(connection,folder);assertArrayEquals(connection.body,Files.readAllBytes(file.toPath()));assertTrue(connection.closed);assertTrue(file.delete());}finally{folder.delete();}
    }
    @Test public void rejectsAccessErrorsRedirectsAndNonVideoWithoutLeavingFiles() throws Exception {
        File folder=Files.createTempDirectory("tapago-video-test-").toFile();
        try{
            for(int status:new int[]{401,403,404,302,500}){Connection connection=new Connection();connection.code=status;reject(connection,folder);}
            Connection html=new Connection();html.type="text/html";reject(html,folder);
            Connection large=new Connection();large.length=ExerciseVideoDownload.LIMIT+1;reject(large,folder);
            Connection partial=new Connection();partial.length=4;reject(partial,folder);
            Connection empty=new Connection();empty.body=new byte[0];empty.length=-1;reject(empty,folder);
        }finally{folder.delete();}
    }
    private void reject(Connection connection,File folder) throws Exception {
        try{ExerciseVideoDownload.copy(connection,folder);fail();}catch(IOException expected){}
        assertTrue(connection.closed);assertEquals(0,folder.list().length);
    }
}
