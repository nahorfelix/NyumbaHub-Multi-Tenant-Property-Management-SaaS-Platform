export type Role = "admin" | "landlord" | "tenant";

export interface AuthUser {
  id: string;
  role: Role;
  landlordId: string | null;
  suspended: boolean;
}
