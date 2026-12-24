package com.flagstoneos.api.auth;

public enum Role {
    PROJECT_DIRECTOR("Project Director", (short) 4),
    SAFETY_OFFICER("Safety / PTW Officer", (short) 3),
    ENGINEER("Commissioning Engineer", (short) 2),
    CONTRACTOR_MEP("MEP Contractor", (short) 1);

    private final String label;
    private final short tier;

    Role(String label, short tier) {
        this.label = label;
        this.tier = tier;
    }

    public String getLabel() {
        return label;
    }

    public short getTier() {
        return tier;
    }

    public static Role fromTier(Short authorityTier) {
        if (authorityTier == null) return CONTRACTOR_MEP;
        if (authorityTier >= 4) return PROJECT_DIRECTOR;
        if (authorityTier == 3) return SAFETY_OFFICER;
        if (authorityTier == 2) return ENGINEER;
        return CONTRACTOR_MEP;
    }
}
