package com.aiBased.convo_host.dto;

public interface StudentIntakeProjection {
    Long getId();
    String getMatricNumber();
    String getStudentName();
    String getProgramme();
    String getFaculty();
    String getIntakeReadiness();
    Object getLastUpload();
    Boolean getHasReferencePhotos();
    Boolean getHasPronunciation();
    String getPhoneticSpelling();
    String getPhoneticOptions();
}
