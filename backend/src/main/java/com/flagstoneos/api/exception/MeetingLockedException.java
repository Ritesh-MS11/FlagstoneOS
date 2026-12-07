package com.flagstoneos.api.exception;

public class MeetingLockedException extends RuntimeException {
    public MeetingLockedException(String message) {
        super(message);
    }
}
