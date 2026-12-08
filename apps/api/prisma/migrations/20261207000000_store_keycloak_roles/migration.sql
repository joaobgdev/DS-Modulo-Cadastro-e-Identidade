ALTER TABLE "user_profiles"
ADD COLUMN "keycloakRoles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
