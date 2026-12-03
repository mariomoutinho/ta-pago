package br.com.coletivopindorama.tapago;
import org.junit.Test;
import static org.junit.Assert.*;

public class ApiPolicyTest {
    @Test public void permitsExistingApi() { assertEquals("/api/social/posts?cursor=abc", ApiPolicy.path("/api/social/posts?cursor=abc")); }
    @Test public void rejectsOriginAndTraversal() {
        for (String path : new String[]{"https://evil.test/api/auth", "//evil.test/api/auth", "/api/../auth", "/api/%2e%2e/auth", "/api/%252e%252e/auth", "/api/a\\b", "/api/auth#secret", "/api//auth"}) {
            try { ApiPolicy.path(path); fail(path); } catch (IllegalArgumentException expected) { /* esperado */ }
        }
    }
    @Test public void scopesSnapshotAccess() { assertTrue(ApiPolicy.snapshotKey("tapago.execution.test.workout")); assertFalse(ApiPolicy.snapshotKey("tapago_session_php")); }
}
