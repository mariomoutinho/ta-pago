package br.com.coletivopindorama.tapago;
import org.junit.Test;
import static org.junit.Assert.*;

public class RestAlarmPolicyTest {
    @Test public void neverDeliversCancelledOrClaimedTimers() {
        assertFalse(RestAlarmPolicy.deliver("", "previous", 1000, 2000));
        assertFalse(RestAlarmPolicy.deliver("one", "one", 1000, 2000));
        assertFalse(RestAlarmPolicy.deliver("one", "previous", 0, 2000));
    }
    @Test public void deliversOnlyAtTheElapsedDeadline() {
        assertFalse(RestAlarmPolicy.deliver("one", "previous", 60000, 30000));
        assertTrue(RestAlarmPolicy.deliver("one", "previous", 60000, 60000));
        assertTrue(RestAlarmPolicy.deliver("resumed", "previous", 60000, 120000));
    }
}
