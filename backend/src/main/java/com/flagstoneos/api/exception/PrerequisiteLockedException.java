package com.flagstoneos.api.exception;

public class PrerequisiteLockedException extends RuntimeException {
    public PrerequisiteLockedException(String message) {
        super(message);
    }
}
