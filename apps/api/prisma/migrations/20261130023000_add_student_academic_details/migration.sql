ALTER TABLE "student_profiles"
ADD COLUMN "period" TEXT,
ADD COLUMN "supervisor" TEXT,
ADD COLUMN "weeklyHours" TEXT;

ALTER TABLE "student_profiles"
ADD CONSTRAINT "student_profiles_period_check"
CHECK ("period" IS NULL OR "period" IN ('1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º', '10º'));

ALTER TABLE "student_profiles"
ADD CONSTRAINT "student_profiles_supervisor_check"
CHECK ("supervisor" IS NULL OR length(trim("supervisor")) >= 2);
