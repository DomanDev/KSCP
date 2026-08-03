import {
  apiClient,
} from "@/lib/apiClient";


export type PatientRegistrationDraftResponse = {
  id: string;
  guardian_id: string;
  survey_id: string | null;
  form_data: unknown;
  current_step: number;
  created_at: string;
  updated_at: string;
};


export type PatientRegistrationDraftUpsertPayload = {
  survey_id: string | null;
  form_data: object;
  current_step: number;
};


const draftPath =
  "/api/patient-registration-drafts/me";


export async function getPatientRegistrationDraft() {
  return apiClient<
    PatientRegistrationDraftResponse
  >(draftPath);
}


export async function upsertPatientRegistrationDraft(
  payload:
    PatientRegistrationDraftUpsertPayload
) {
  return apiClient<
    PatientRegistrationDraftResponse
  >(
    draftPath,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );
}


export async function deletePatientRegistrationDraft() {
  return apiClient<void>(
    draftPath,
    {
      method: "DELETE",
    }
  );
}