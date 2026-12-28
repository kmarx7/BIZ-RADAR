import { z } from "zod";

export const roleSchema = z.enum(["reviewer", "admin", "super_admin"]);
export type AppRole = z.infer<typeof roleSchema>;
export const authResultSchema = z.union([
  z.strictObject({ message: z.string() }),
  z.strictObject({
    redirectTo: z.enum([
      "/workspace",
      "/admin",
      "/admin/users",
      "/login?message=password_updated",
    ]),
    message: z.string().optional(),
  }),
]);
export const emailSchema = z
  .email()
  .max(254)
  .transform((s) => s.trim().toLowerCase());
export const passwordSchema = z
  .string()
  .min(12, "비밀번호는 12자 이상이어야 합니다.")
  .max(128)
  .regex(/[a-z]/, "영문 소문자를 포함해 주세요.")
  .regex(/[A-Z]/, "영문 대문자를 포함해 주세요.")
  .regex(/[0-9]/, "숫자를 포함해 주세요.");
export const signUpSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
});
export const signInSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
  next: z.string().max(120).optional(),
});
export const forgotSchema = z.strictObject({ email: emailSchema });
export const resetSchema = z.strictObject({ password: passwordSchema });
export const emptySchema = z.strictObject({});
export const uuidSchema = z.uuid();
export const roleChangeSchema = z.strictObject({
  roles: z
    .array(roleSchema)
    .max(3)
    .refine((r) => new Set(r).size === r.length, "중복된 역할입니다."),
  expectedRevision: z.number().int().min(0).max(2147483646),
  reason: z
    .string()
    .trim()
    .min(5, "변경 사유를 5자 이상 입력해 주세요.")
    .max(500),
});
export const roleSnapshotSchema = z.object({
  userId: uuidSchema,
  roles: z.array(roleSchema),
  revision: z.number().int().min(0),
});
export const adminAccountsSchema = z.object({
  items: z.array(
    z.object({
      userId: uuidSchema,
      createdAt: z.string(),
      emailConfirmed: z.boolean(),
      roles: z.array(roleSchema),
      revision: z.number().int(),
    }),
  ),
  nextCursor: uuidSchema.nullable(),
});
export type RoleSnapshot = z.infer<typeof roleSnapshotSchema>;
export type AdminAccount = z.infer<typeof adminAccountsSchema>["items"][number];

const destinations = new Set(["/workspace", "/admin", "/admin/users"]);
export function safeNext(value: string | null | undefined): string {
  return value && destinations.has(value) ? value : "/workspace";
}
