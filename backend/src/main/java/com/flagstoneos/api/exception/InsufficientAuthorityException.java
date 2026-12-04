package com.flagstoneos.api.exception;

public class InsufficientAuthorityException extends RuntimeException {
    public InsufficientAuthorityException(String message) {
        super(message);
    }
}
