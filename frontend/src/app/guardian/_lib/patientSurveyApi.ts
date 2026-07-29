import {
  apiClient,
} from "@/lib/apiClient";


export type PatientSurveyPatient = {
  id: string;
  guardian_id: string;
  name: string;
  birth_date: string | null;
  gender: string | null;
  relation: string | null;
  phone: string | null;
  diagnosis: string | null;
  cognitive_status: string | null;
  mobility_status: string | null;
  address: string | null;
  memo: string | null;
  care_status: string;
  profile:
    Record<string, unknown>;
  created_at: string;
  updated_at: string;
};


export type PatientSurveyResponse = {
  id: string;
  user_id: string;
  survey_id: string;
  patient_id: string;
  status: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  answers:
    Record<string, unknown>;
};


export type PatientSurveyDetailResponse = {
  patient:
    PatientSurveyPatient;

  survey_response:
    PatientSurveyResponse;

  can_edit: boolean;

  edit_block_reason:
    string | null;
};


export type PatientSurveyUpdatePayload = {
  patient: {
    name: string;
    birth_date: string;
    gender: string;
    relation: string;
    diagnosis: string | null;
    cognitive_status: string;
    mobility_status: string;
    address: string;
    memo: string | null;
    profile:
      Record<string, unknown>;
  };

  answers:
    Record<string, unknown>;
};


export function getPatientSurvey(
  patientId: string
) {
  return apiClient<
    PatientSurveyDetailResponse
  >(
    `/api/survey-responses/patients/${patientId}`
  );
}


export function updatePatientSurvey(
  responseId: string,
  payload:
    PatientSurveyUpdatePayload
) {
  return apiClient<
    PatientSurveyDetailResponse
  >(
    `/api/survey-responses/${responseId}`,
    {
      method: "PATCH",
      body: JSON.stringify(
        payload
      ),
    }
  );
}