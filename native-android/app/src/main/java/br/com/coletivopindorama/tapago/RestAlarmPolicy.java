package br.com.coletivopindorama.tapago;

final class RestAlarmPolicy {
    static boolean deliver(String active, String delivered, long deadline, long now) {
        return active != null && !active.isEmpty() && !active.equals(delivered) && deadline > 0 && deadline <= now + 100;
    }
}
