"use client";

import {
  useParams,
} from "next/navigation";

import PatientSurveyFormPage
  from "../../../_components/PatientSurveyFormPage";


export default function GuardianPatientSurveyEditPage() {
  const params =
    useParams<{
      patientId: string;
    }>();

  return (
    <PatientSurveyFormPage
      editPatientId={
        params.patientId
      }
    />
  );
}