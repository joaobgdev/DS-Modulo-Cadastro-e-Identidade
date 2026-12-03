CREATE TYPE "PatientCareType" AS ENUM (
    'PARTICULAR',
    'PUBLICO_MUNICIPAL',
    'PUBLICO_ESTADUAL',
    'PUBLICO_FEDERAL',
    'CONVENIO'
);

ALTER TABLE "patient_profiles"
ADD COLUMN "careType" "PatientCareType",
ADD COLUMN "healthPlanName" TEXT,
ADD COLUMN "healthPlanNumber" TEXT,
ADD COLUMN "healthPlanExpiry" DATE,
ADD COLUMN "healthPlanCoverage" TEXT,
ADD COLUMN "referredBy" TEXT;
