import { z } from 'zod';
import { isValidTimezone } from '@/lib/timezone';

export const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  avatar: z.string().url().nullable().optional(),
  timezone: z
    .string()
    .min(1)
    .max(64)
    .refine(isValidTimezone, { message: 'Invalid IANA timezone' })
    .optional(),
});

const moduleCardSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(40),
  href: z.string().max(200),
  icon: z.string().max(40),
  visible: z.boolean(),
});

const themeColorSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(40),
  primary: z.string().min(1).max(80),
  primaryDark: z.string().min(1).max(80),
  custom: z.boolean().optional(),
});

export const updatePreferencesSchema = z
  .object({
    themeColorId: z.string().min(1).max(64).optional(),
    customThemeColors: z.array(themeColorSchema).max(50).optional(),
    moduleCards: z.array(moduleCardSchema).max(50).optional(),
    dueSoonEnabled: z.boolean().optional(),
    colorMode: z.enum(['light', 'dark', 'system']).optional(),
    sidebarCollapsed: z.boolean().optional(),
    // Last space/project picked in the task forms ('' = none yet).
    taskPrefs: z
      .object({
        quickSpaceId: z.union([z.string().uuid(), z.literal('')]).optional(),
        quickProjectId: z.union([z.string().uuid(), z.literal('')]).optional(),
        createSpaceId: z.union([z.string().uuid(), z.literal('')]).optional(),
        createProjectId: z.union([z.string().uuid(), z.literal('')]).optional(),
      })
      .strict()
      .optional(),
    // AI assistant history, capped so the preferences row stays small.
    aiChat: z
      .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(8000) }).strict())
      .max(40)
      .optional(),
  })
  .strict();

export type UpdateUserDTO = z.infer<typeof updateUserSchema>;
export type UpdatePreferencesDTO = z.infer<typeof updatePreferencesSchema>;

export interface UserResponse {
  id: string;
  name: string | null;
  email: string;
  createdAt: Date;
}
