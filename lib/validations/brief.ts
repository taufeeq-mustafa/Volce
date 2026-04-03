import { z } from "zod";

export const intakeFormSchema = z.object({
  title: z
    .string()
    .min(3, "Title must be at least 3 characters")
    .max(100, "Title must be at most 100 characters"),
  description: z
    .string()
    .min(50, "Description must be at least 50 characters")
    .max(5000, "Description must be at most 5000 characters"),
  budgetRange: z.enum(
    ["UNDER_5K", "BETWEEN_5K_15K", "BETWEEN_15K_50K", "ABOVE_50K"],
    { error: "Please select a budget range" }
  ),
  urgency: z.enum(
    ["ASAP", "WITHIN_1_MONTH", "WITHIN_3_MONTHS", "FLEXIBLE"],
    { error: "Please select a timeline" }
  ),
  contactName: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be at most 80 characters"),
  contactEmail: z.string().email("Please enter a valid email address"),
});

export type IntakeFormInput = z.infer<typeof intakeFormSchema>;
