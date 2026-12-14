import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";

export type Role = "member" | "moderator" | "admin";
export type Visibility = "public" | "members" | "hidden";

/** The signed-in user, as returned by GET /api/auth/me. */
export type User = {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: Role;
  status: "active" | "suspended" | "deleted";
  mustChangePassword: boolean;
  // Member details; empty (null) for staff accounts.
  session: string | null;
  departmentId: number | null;
  upazilaId: number | null;
  isGraduated: boolean;
  photoUrl: string | null;
  bio: string | null;
  profession: string | null;
  address: string | null;
  country: string | null;
  phone: string | null;
  facebookUrl: string | null;
  linkedinUrl: string | null;
  emailVisibility: Visibility;
  addressVisibility: Visibility;
  phoneVisibility: Visibility;
  facebookVisibility: Visibility;
  linkedinVisibility: Visibility;
  listedInDirectory: boolean;
  theme: "light" | "dark" | "system";
};

export type RegisterInput = {
  fullName: string;
  username: string;
  email: string;
  session: string;
  departmentId: number;
  upazilaId: number;
  isGraduated: boolean;
  password: string;
  confirmPassword: string;
};

export type ListItem = { id: number; name: string };
/** Dropdown lists. `sessions` is 2028-29 down to 1990-91. */
export type Lists = {
  departments: ListItem[];
  upazilas: ListItem[];
  sessions: string[];
  countries: string[];
  degrees: string[];
};

const ME_KEY = ["auth", "me"] as const;

/** The current user, or null for visitors. */
export function useAuth() {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return await api<User>("/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const setUser = (user: User | null) => queryClient.setQueryData(ME_KEY, user);

  return {
    user: me.data ?? null,
    isLoading: me.isPending,
    isModerator: me.data?.role === "moderator" || me.data?.role === "admin",
    isAdmin: me.data?.role === "admin",

    async login(login: string, password: string) {
      const user = await api<User>("/auth/login", "POST", { login, password });
      setUser(user);
      return user;
    },
    async register(input: RegisterInput) {
      const user = await api<User>("/auth/register", "POST", input);
      setUser(user);
      return user;
    },
    async logout() {
      await api<void>("/auth/logout", "POST");
      setUser(null);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
    },
    /** Saves the given profile fields (only send what changed). */
    async updateProfile(changes: Partial<User>) {
      const user = await api<User>("/profile", "PATCH", changes);
      setUser(user);
      return user;
    },
    async deleteAccount(password: string) {
      await api<void>("/profile/delete-account", "POST", { password });
      setUser(null);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
    },
    async changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
      await api<void>("/auth/change-password", "POST", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
    },
  };
}

/** Plan: the profile ring shows until photo, bio, profession and address are filled in. */
export function missingProfileFields(user: User): string[] {
  if (user.role !== "member") return []; // staff accounts have no member profile
  const missing: string[] = [];
  if (!user.photoUrl) missing.push("photo");
  if (!user.bio) missing.push("bio");
  if (!user.profession) missing.push("profession");
  if (!user.phone) missing.push("phone");
  if (!user.address) missing.push("address");
  return missing;
}

/** Department and upazila dropdown options. */
export function useLists() {
  return useQuery({
    queryKey: ["lists"],
    queryFn: () => api<Lists>("/lists"),
    staleTime: 5 * 60_000,
  });
}
