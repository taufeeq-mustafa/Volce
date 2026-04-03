import type { Metadata } from "next";
import { IntakeForm } from "@/components/intake/IntakeForm";

export const metadata: Metadata = {
  title: "Submit a Project Brief — Veloce",
};

export default function IntakePage() {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Submit a Project Brief
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Tell us about your project and we&apos;ll get back to you with an
          estimate.
        </p>
      </div>
      <IntakeForm />
    </div>
  );
}
