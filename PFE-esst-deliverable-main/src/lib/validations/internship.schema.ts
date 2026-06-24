import { z } from 'zod';

const idSchema = z.string().min(1);

export const internshipSchema = z.object({
  topicId: idSchema,

  teacherId: idSchema.nullable().optional(),
  academicYear: z.string(),
  studentIds: z.array(idSchema).min(1).max(2),
  
  internshipType: z.enum(['PFE', 'NORMAL']).optional(),
});

export type InternshipInput = z.infer<typeof internshipSchema>;
