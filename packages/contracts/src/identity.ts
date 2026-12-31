export type StoreAdminRole = "owner" | "admin" | "release_manager" | "support";
export type AdminMembershipStatus = "active" | "suspended" | "revoked";

export type AdminSessionUser = {
  id: string;
  email: string | null;
};

export type AdminIdentityResponse = {
  data: {
    user: AdminSessionUser;
    role: StoreAdminRole;
  };
  requestId: string;
};
